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
const { readZipDirectory, readZipEntry } = await vite.ssrLoadModule('/src/lib/zip.ts');
const docs = JSON.parse(
    await readFile(new URL('../src/data/api-docs.json', import.meta.url), 'utf8'),
);

const sameAnswer = async (tool, output, expected, options) => {
    if (!tool.varies || options.at !== undefined || options.time !== undefined)
        return assert.deepEqual(output, expected);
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

const { mcpReply, mcpTools } = await vite.ssrLoadModule('/src/tools/mcp.ts');
const { MCP_GROUPS } = await vite.ssrLoadModule('/src/components/app-pages/mcp-tools.ts');
const listed = MCP_GROUPS.flatMap(([, tools]) => tools.map(([name]) => name));

await check('the MCP page lists exactly the tools the server has', () => {
    assert.deepEqual(listed.toSorted(), [...mcpTools().keys()].sort());
});

await check('the MCP server answers as the protocol asks', async () => {
    const ask = (message) => mcpReply({ jsonrpc: '2.0', id: 1, ...message });
    const hello = await ask({ method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    assert.equal(hello.result.protocolVersion, '2025-06-18');
    const { result } = await ask({ method: 'tools/list' });
    assert.equal(result.tools.length, listed.length);
    assert.ok(result.tools.every((tool) => tool.inputSchema.type === 'object'));
    const made = await ask({
        method: 'tools/call',
        params: { name: 'json_minify', arguments: { input: '{ "a": 1 }' } },
    });
    assert.equal(made.result.content[0].text, '{"a":1}');
    assert.equal(
        (await ask({ method: 'tools/call', params: { name: 'nope' } })).error.code,
        -32602,
    );
    assert.equal((await ask({ method: 'nope' })).error.code, -32601);
    assert.equal((await mcpReply({ hello: 1 })).error.code, -32600);
    assert.equal(await mcpReply({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});

await check('every documented endpoint has a tool', async () => {
    const real = new Set(
        Object.values(TOOLS).flatMap(({ api }) => (api ? [`${api.group}/${api.slug}`] : [])),
    );
    const missing = Object.entries(docs.api).flatMap(([group, endpoints]) =>
        endpoints.map(({ slug }) => `${group}/${slug}`).filter((path) => !real.has(path)),
    );
    assert.deepEqual(missing, []);
});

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
        if (tool.effects === 'network') {
            tool.options.strict().parse(body.options);
            assert.ok(JSON.parse(documented.res).output, 'a documented answer');
            return;
        }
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

await check('the resume API writes a Word file and names what it can’t read', async () => {
    const [example] = TOOLS['resume-builder'].examples;
    const ask = (options) => runApi(TOOLS['resume-builder'], { options });
    const made = await ask({ ...example.options, format: 'Word' });
    const file = new Blob([Buffer.from(made.body.output, 'base64')]);
    const { records } = await readZipDirectory(file);
    const text = records.find(({ path }) => path === 'word/document.xml');
    assert.match(new TextDecoder().decode(await readZipEntry(file, text)), /Led the redesign/);
    const wrong = await ask({ resume: { entries: { jobs: [] } } });
    assert.match(wrong.body.error.message, /resume\.entries: Unrecognized key: "jobs"/);
    assert.equal((await ask({ resume: {} })).body.error.message, 'Your resume is empty');
});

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

const toolSettings = JSON.parse(
    await readFile(new URL('../src/data/tool-settings.json', import.meta.url), 'utf8'),
);
const limit = (value) => (Number.isFinite(value) ? value : undefined);
const engineField = (schema) => {
    let field = schema;
    let initial;
    while (['default', 'optional', 'pipe'].includes(field.def.type)) {
        if (field.def.type === 'default') initial = field.def.defaultValue;
        field = field.def.innerType ?? field.def.out;
    }
    const choices =
        field.def.type === 'enum'
            ? Object.values(field.def.entries)
            : field.def.type === 'union'
              ? field.def.options.flatMap((option) => option.def.values ?? [])
              : undefined;
    return {
        initial,
        choices,
        min: field.def.type === 'number' ? limit(field.minValue) : undefined,
        max: field.def.type === 'number' ? limit(field.maxValue) : undefined,
    };
};
const plain = (value) =>
    (typeof value === 'string' ? value : JSON.stringify(value)).toLowerCase().replace(/\s/g, '');
for (const tool of Object.values(TOOLS)) {
    const fields = toolSettings[tool.id]?.f ?? [];
    for (const field of fields.filter(
        (item) => item.k !== 'canvas' && item.key in tool.options.shape,
    )) {
        await check(`${tool.id} setting ${field.key} matches the engine`, () => {
            const engine = engineField(tool.options.shape[field.key]);
            if (engine.initial !== undefined && engine.initial?.length !== 0)
                assert.equal(
                    plain(
                        field.k === 'switch'
                            ? field.i === true || field.i === 'On'
                            : (field.i ?? ''),
                    ),
                    plain(engine.initial),
                    'default',
                );
            if (field.k === 'number') {
                assert.equal(field.min, engine.min, 'smallest value');
                assert.equal(field.max, engine.max, 'largest value');
            }
            if (field.c && engine.choices)
                assert.deepEqual(
                    [...new Set(field.c.map(plain))].sort(),
                    [...new Set(engine.choices.map(plain))].sort(),
                    'choices',
                );
        });
    }
}

await vite.close();
console.log(`API checks pass: ${checks}`);
