import { readFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { build } from 'vite';

const asked = Object.fromEntries(
    process.argv.slice(2).map((part) => part.replace(/^--/, '').split('=')),
);
const count = Number(asked.count ?? 30);
const PER_MINUTE = 18;

const read = (name) =>
    JSON.parse(
        readFileSync(new URL(`../tests/requests/unseen/${name}.json`, import.meta.url), 'utf8'),
    );
const all = [...read('english'), ...read('other-languages')];
const step = Math.max(1, all.length / count);
const sample = Array.from({ length: Math.min(count, all.length) }, (_, at) => {
    return all[Math.floor(at * step)];
});

const made = new URL('../node_modules/.compare-models/', import.meta.url);
await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    build: {
        ssr: true,
        outDir: fileURLToPath(made),
        rollupOptions: {
            input: {
                catalog: fileURLToPath(new URL('../src/lib/catalog.ts', import.meta.url)),
                understand: fileURLToPath(
                    new URL('../src/server/understand.server.ts', import.meta.url),
                ),
            },
            output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' },
        },
    },
});
const { matchTools } = await import(new URL('catalog.mjs', made));

const score = (name, results) => {
    const first = results.filter(({ ids, tools }) => ids.includes(tools[0])).length;
    const three = results.filter(({ ids, tools }) => tools.some((id) => ids.includes(id))).length;
    const part = (n) => `${n} of ${results.length} (${((n / results.length) * 100).toFixed(1)}%)`;
    const times = results.map(({ ms }) => ms).sort((a, b) => a - b);
    console.log(
        `${name}\n  right first: ${part(first)}\n  in the first three: ${part(three)}\n  usual time: ${Math.round(times[Math.floor(times.length / 2)])} ms, slowest ${Math.round(times.at(-1))} ms`,
    );
};

const words = (list) =>
    list.map(([ids, ask]) => {
        const began = performance.now();
        const tools = matchTools(ask).map((hit) => hit.tool.id);
        return { ids, ask, tools, ms: performance.now() - began };
    });
score('Word matching, every request', words(all));
score('Word matching, the same sample', words(sample));

if (process.env.OPENROUTER_API_KEY) {
    const { askModels, ONLINE_MODELS } = await import(new URL('understand.mjs', made));
    const chains = asked.model ? [[asked.model]] : [ONLINE_MODELS];
    for (const models of chains) {
        const results = [];
        for (const [ids, ask] of sample) {
            const began = performance.now();
            const answer = await askModels(ask, [], models).catch((problem) => ({
                status: problem.name,
            }));
            const ms = performance.now() - began;
            results.push({ ids, ask, ...answer, ms });
            await pause(Math.max(0, 60_000 / PER_MINUTE - ms));
        }
        const answered = results.filter(({ tools }) => tools);
        console.log(
            `Asked ${models.join(', then ')}: ${answered.length} of ${results.length} answered`,
        );
        if (answered.length) score('Online AI, when it answered', answered);
        const by = Map.groupBy(results, ({ model, status }) => model ?? `no answer (${status})`);
        for (const [name, list] of by) console.log(`  ${name}: ${list.length}`);
        for (const { ids, ask, tools } of answered.filter((r) => !r.ids.includes(r.tools[0])))
            console.log(`  ${ask} → ${tools.join(', ') || 'nothing'}, not ${ids.join(' or ')}`);
    }
} else console.log('Set OPENROUTER_API_KEY to compare the online models.');
