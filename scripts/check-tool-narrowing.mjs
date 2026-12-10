// Narrowing half of the tool-routing bench, in Node (no model): how often does the pasted input
// remove the right task, and how many tasks stay? Run: pnpm check:tool-narrowing [--drops]
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-check-narrowing',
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
const { narrow, kindsOf } = await vite.ssrLoadModule('/src/dev/tool-bench/narrow.ts');
const { detect } = await vite.ssrLoadModule('/src/features/ai/tool-commands/detect.ts');
const tasks = (await vite.ssrLoadModule('/src/dev/tool-bench/catalogue.json')).default.filter(
    (t) => !t.live,
);
const tests = (await vite.ssrLoadModule('/src/dev/tool-bench/tests.json')).default;
await vite.close();

const drops = {};
const sizes = [];
let dropped = 0;
for (const t of tests) {
    const input = t.input ?? t.a;
    const kept = narrow(tasks, input).map((i) => tasks[i].id);
    sizes.push(kept.length);
    if (![t.id, ...t.alsoOk].some((id) => kept.includes(id))) {
        dropped++;
        const task = tasks.find((x) => x.id === t.id);
        const key = `${t.id} [takes ${[...kindsOf(task)].join('/') || 'nothing'}] given ${detect(input) ?? 'nothing'}`;
        drops[key] = (drops[key] ?? 0) + 1;
    }
}
sizes.sort((a, b) => a - b);
if (process.argv.includes('--drops')) console.log(drops);
console.log(
    `right task removed: ${dropped} of ${tests.length} (${((100 * dropped) / tests.length).toFixed(1)}%) · tasks kept: median ${sizes[sizes.length >> 1]}, max ${sizes[sizes.length - 1]}`,
);
