// Request and input in one message (docs/ai-workspace-tools-plan.md, piece 1): how often does the
// rule-based split get the input back exactly, by how the message was written? No model.
// Run: pnpm check:tool-mixed [--misses]
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    cacheDir: 'node_modules/.vite-check-narrowing',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
});
const { mixedMessages, splitMessage } = await vite.ssrLoadModule('/src/dev/tool-bench/mixed.ts');
const tests = (await vite.ssrLoadModule('/src/dev/tool-bench/tests.json')).default;
const none = (await vite.ssrLoadModule('/src/dev/tool-bench/none.json')).default;
await vite.close();

const asText = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
const same = (a, b) => a.trim().replace(/\s+/g, ' ') === b.trim().replace(/\s+/g, ' ');
const by = {};
const misses = [];
const add = (key, ok) => {
    by[key] ??= { right: 0, n: 0 };
    by[key].n++;
    if (ok) by[key].right++;
};
for (const t of tests) {
    if (t.input == null) continue;
    const input = asText(t.input);
    const size = input.includes('\n')
        ? 'several lines'
        : input.length <= 60
          ? 'short'
          : 'long line';
    for (const m of mixedMessages(t.request, input)) {
        const got = splitMessage(m.message);
        const ok = same(got.input, input);
        add(m.shape, ok);
        add(size, ok);
        add('all', ok);
        if (!ok && misses.length < 400)
            misses.push(
                `${m.shape}: ${JSON.stringify(m.message).slice(0, 90)} → ${JSON.stringify(got.input).slice(0, 50)}`,
            );
    }
}
// Requests without an input must not lose words to a made-up input
let falseInputs = 0;
const plain = [
    ...tests.filter((t) => t.input == null && t.a == null).map((t) => t.request),
    ...none.map((n) => n.request),
];
for (const request of plain) if (splitMessage(request).input) falseInputs++;

const pct = ({ right, n }) => `${((100 * right) / n).toFixed(1)}% of ${n}`;
if (process.argv.includes('--misses')) console.log(misses.join('\n'));
for (const [key, v] of Object.entries(by)) console.log(`${key.padEnd(14)} ${pct(v)}`);
console.log(`requests with no input given one anyway: ${falseInputs} of ${plain.length}`);
