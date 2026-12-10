// Writes src/dev/tool-bench/catalogue.json: every REST endpoint's task, words, options and example,
// for the tool-routing bench (docs/tool-routing-bench.md). Run: pnpm bench:catalogue
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-check-api',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
    resolve: {
        alias: {
            '@legacy': fileURLToPath(new URL('../src/legacy', import.meta.url)),
            '@': fileURLToPath(new URL('../src', import.meta.url)),
        },
    },
});
const { API_ENDPOINTS } = await vite.ssrLoadModule('/src/features/api/endpoints.ts');
const { TASKS, TOOLS } = await vite.ssrLoadModule('/src/features/json/tasks/registry.ts');
const { z } = await vite.ssrLoadModule('zod');

const out = [];
for (const [tool, list] of Object.entries(API_ENDPOINTS))
    for (const e of list) {
        const schema = z.toJSONSchema(e.options, { unrepresentable: 'any' });
        out.push({
            id: `${tool}/${e.slug}`,
            tool,
            toolName: TOOLS[tool]?.name ?? tool,
            task: e.task,
            label: TASKS[e.task]?.label ?? '',
            summary: e.summary,
            description: e.description,
            input: e.input,
            inputAbout: e.inputAbout ?? '',
            pair: !!e.pair,
            optional: !!e.optionalInput,
            secret: !!e.secretReply,
            // Needs the network or the server (DNS, short links, webhooks): the workspace stays on the device
            live: !!e.example.live,
            options: schema.properties ?? {},
            example: e.example.body,
        });
    }
await writeFile(
    fileURLToPath(new URL('../src/dev/tool-bench/catalogue.json', import.meta.url)),
    JSON.stringify(out, null, 1) + '\n',
);
console.log(out.length, 'endpoints');
await vite.close();
