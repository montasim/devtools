// Settings, with the right task given (no model): does the code read every value the request
// states? For the REST tasks of the tool-routing bench, and as a guard, the image and PDF actions
// of the model bench (docs/model-bench.md: 94%). Run: pnpm check:tool-settings [--misses]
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
const load = (p) => vite.ssrLoadModule(p);
const { actionsFor, settingsScore, stated } = await load('/src/dev/tool-bench/task-actions.ts');
const { fillSettings, splitSteps } = await load('/src/features/ai/file-commands/settings.ts');
const { ACTION_BY_NAME } = await load('/src/features/ai/file-commands/actions.ts');
const { score } = await load('/src/dev/model-bench/score.ts');
const catalogue = (await load('/src/dev/tool-bench/catalogue.json')).default;
const tests = (await load('/src/dev/tool-bench/tests.json')).default;
const oldTests = (await load('/src/dev/model-bench/tests.json')).default;
await vite.close();

const pct = (a, b) => ((100 * a) / b).toFixed(1) + '%';
const tasks = catalogue.filter((t) => !t.live);
const actionOf = actionsFor(tasks);
const rows = { stated: [0, 0, 0, 0], implied: [0, 0, 0, 0] };
const misses = [];
for (const t of tests) {
    if (!Object.keys(t.settings).length) continue;
    const s = settingsScore(t, actionOf);
    if (!s.readable) continue;
    const row = rows[stated(t, actionOf) ? 'stated' : 'implied'];
    row[0]++;
    row[1] += +s.all;
    row[2] += s.readable;
    row[3] += s.right;
    if (!s.all && stated(t, actionOf))
        misses.push(
            `${t.id}: "${t.request}"\n  want ${JSON.stringify(t.settings)}\n  got  ${JSON.stringify(s.got)}`,
        );
}

// Settings nobody asked for: values read for a setting the request doesn't set (in the chat they
// change the result). Test settings list what each request states, so any other key counts.
let unasked = 0;
const extras = [];
for (const t of tests) {
    const got = fillSettings(t.request, actionOf.get(t.id));
    const extra = Object.keys(got).filter((k) => !(k in t.settings));
    if (!extra.length) continue;
    unasked++;
    extras.push(`${t.id}: "${t.request}" → ${extra.map((k) => `${k}=${got[k]}`).join(', ')}`);
}

// Image and PDF: the right actions given, settings by code, scored as the model bench does
let right = 0;
let n = 0;
for (const t of oldTests.filter((t) => t.kind !== 'none')) {
    const answer = t.answers[0];
    const parts = splitSteps(t.text);
    const texts = parts.length === answer.length ? parts : answer.map(() => t.text);
    const reply = answer
        .map(
            (c, i) =>
                `<tool_call>\n${JSON.stringify({ name: c.name, arguments: fillSettings(texts[i], ACTION_BY_NAME.get(c.name)) })}\n</tool_call>`,
        )
        .join('\n');
    n++;
    right += +score(t, reply, 'qwen', ACTION_BY_NAME).settings;
}

if (process.argv.includes('--misses')) console.log(misses.join('\n'));
if (process.argv.includes('--extras')) console.log(extras.join('\n'));
for (const [k, [a, b, c, d]] of Object.entries(rows))
    console.log(
        `tools, values ${k} in the request: every value ${pct(b, a)} of ${a} · each value ${pct(d, c)} of ${c}`,
    );
console.log(
    `tools, a setting nobody asked for: ${pct(unasked, tests.length)} of ${tests.length} requests`,
);
console.log(`image and PDF (guard, was 94.0%): ${pct(right, n)} of ${n}`);
