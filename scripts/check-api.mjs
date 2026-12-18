import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-check-api',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
});

const { TOOLS } = await vite.ssrLoadModule('/src/tools/index.ts');
const { runApi } = await vite.ssrLoadModule('/src/tools/api-run.ts');
const { aiTools, callTool } = await vite.ssrLoadModule('/src/tools/ai.ts');
const { idleContext } = await vite.ssrLoadModule('/src/tools/define.ts');
const docs = JSON.parse(
    await readFile(new URL('../src/data/api-docs.json', import.meta.url), 'utf8'),
);

const sameAnswer = async (tool, output, expected, options) => {
    if (!tool.varies) return assert.deepEqual(output, expected);
    assert.equal(typeof output, typeof expected, 'a varying answer keeps its type');
    const reader = tool.id === 'encrypt-text' ? TOOLS['decrypt-text'] : undefined;
    if (reader) {
        const back = await runApi(reader, {
            input: output,
            options: { password: options.password, key: options.key },
        });
        assert.equal(back.status, 200, 'what encrypt writes, decrypt reads');
    }
};

let checks = 0;
const check = async (name, run) => {
    await run();
    checks += 1;
    console.log('ok', name);
};

for (const tool of Object.values(TOOLS)) {
    if (!tool.api) continue;
    const { group, slug } = tool.api;
    const where = `${group}/${slug}`;
    for (const example of tool.examples) {
        await check(`${where} example ${JSON.stringify(example.options)}`, async () => {
            const answer = await runApi(tool, { input: example.input, options: example.options });
            assert.equal(answer.status, 200);
            await sameAnswer(tool, answer.body.output, example.result, example.options);
        });
    }
    const documented = docs.api[group]?.find((endpoint) => endpoint.slug === slug);
    await check(`${where} documented example`, async () => {
        assert.ok(documented, `${where} is documented in api-docs.json`);
        const body = JSON.parse(documented.body);
        const answer = await runApi(tool, body);
        assert.equal(answer.status, 200);
        await sameAnswer(
            tool,
            answer.body.output,
            JSON.parse(documented.res).output,
            body.options ?? {},
        );
    });
    await check(`${where} refuses a body that isn't an object`, async () => {
        assert.equal((await runApi(tool, 'text')).body.error.code, 'bad_request');
    });
    await check(`${where} refuses unknown option values`, async () => {
        const answer = await runApi(tool, {
            input: 'x',
            options: { [Object.keys(tool.options.shape)[0] ?? 'unknown']: { not: 'a setting' } },
        });
        assert.equal(answer.body.error.code, 'bad_options');
    });
    if (tool.input === 'text')
        await check(`${where} refuses input that isn't text`, async () => {
            assert.equal((await runApi(tool, { input: 42 })).body.error.code, 'bad_input');
        });
}

for (const listed of aiTools()) {
    const tool = TOOLS[listed.name];
    await check(`${listed.name} is described for the AI`, () => {
        assert.ok(listed.description.length > 20, 'a description the AI can choose by');
        assert.equal(listed.input_schema.type, 'object');
        assert.ok(listed.input_schema.properties.input, 'the schema has the input');
        for (const key of Object.keys(tool.options.shape))
            assert.ok(
                listed.input_schema.properties.options.properties[key].description,
                `option ${key} is described`,
            );
    });
    for (const [index, example] of tool.examples.entries())
        await check(`${listed.name} runs when the AI calls example ${index + 1}`, async () => {
            const answer = await callTool(listed.name, listed.examples[index], idleContext());
            assert.equal(answer.kind, 'done');
            await sameAnswer(tool, answer.output, example.result, example.options);
            assert.ok(answer.summary.length > 0, 'the AI gets a summary to show');
        });
    await check(`${listed.name} refuses wrong AI arguments`, async () => {
        const wrong =
            tool.input === 'none'
                ? {
                      options: {
                          [Object.keys(tool.options.shape)[0] ?? 'unknown']: { not: 'a setting' },
                      },
                  }
                : { input: 1 };
        assert.equal((await callTool(listed.name, wrong, idleContext())).kind, 'error');
    });
}

await vite.close();
console.log(`API checks pass: ${checks}`);
