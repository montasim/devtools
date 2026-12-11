/**
 * Dev-only bench: can the app's MiniLM search model pick the right tool among every REST task
 * (JSON, CSV, text, encoders, generators…) from a request, and can code fill the settings?
 * Run: pnpm bench:tools → http://localhost:3199, then Run all (or window.runAll()).
 * Method and results: docs/tool-routing-bench.md.
 */
import { ACTIONS, shortlistText } from '@/features/ai/file-commands/actions';
import { fillSettings } from '@/features/ai/file-commands/settings';
import { checkSearchModel, embedTexts, useSearchModel } from '@/features/ai/semantic-search';

import oldTests from '../model-bench/tests.json';
import catalogue from './catalogue.json';
import { mixedMessages, splitMessage } from './mixed';
import { detect } from '@/features/ai/tool-commands/detect';
import { runE2E } from './e2e';
import { kindsOf, narrow } from './narrow';
import { actionsFor, settingsScore, type Task, type Test } from './task-actions';
import noneTests from './none.json';
import testSet from './tests.json';

interface NoneTest {
    request: string;
    input: string | null;
    why: string;
}

const DIM = 384;
const tasks = (catalogue as unknown as Task[]).filter((t) => !t.live);
const actionOf = actionsFor(tasks);
const tests = testSet as Test[];
const nones = noneTests as NoneTest[];
const $ = (id: string) => document.getElementById(id)!;
const log = (s: string) => {
    $('log').textContent += s + '\n';
    console.log(s);
};
const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '–');

// ── What MiniLM reads for each task: two wordings, measured side by side
const VARIANTS = {
    name: (t: Task) => `${t.toolName}: ${t.label}`,
    // The endpoint's own name: a page's task label can be shared (jwt verify sits on the Decode page)
    described: (t: Task) => `${t.toolName}: ${t.summary}. ${t.description}`,
} as const;
type Variant = keyof typeof VARIANTS;

/** The tasks a request can go to, given what was pasted (null: nothing). */
const pool = (input: string | null | undefined, narrowed: boolean) =>
    narrowed ? narrow(tasks, input) : tasks.map((_, i) => i);

// ── MiniLM
async function vectors(texts: string[]) {
    const out: Float32Array[] = [];
    for (let i = 0; i < texts.length; i += 64) out.push(await embedTexts(texts.slice(i, i + 64)));
    const all = new Float32Array(texts.length * DIM);
    let at = 0;
    for (const v of out) {
        all.set(v, at);
        at += v.length;
    }
    return all;
}
const dot = (a: Float32Array, i: number, b: Float32Array, j: number) => {
    let s = 0;
    for (let d = 0; d < DIM; d++) s += a[i * DIM + d] * b[j * DIM + d];
    return s;
};

const results: Record<string, unknown> = {};
(window as unknown as { results: typeof results }).results = results;

async function runAll() {
    $('log').textContent = '';
    await checkSearchModel({ warm: false });
    const { status } = useSearchModel.getState();
    if (status !== 'downloaded' && status !== 'ready')
        return log(`MiniLM is not on this origin (${status}): stopped, nothing downloaded.`);

    log(`${tasks.length} tasks, ${tests.length} tests, ${nones.length} out of scope`);
    const t0 = performance.now();
    const requestVecs = await vectors([...tests, ...nones].map((t) => t.request));
    const perQuery = (performance.now() - t0) / (tests.length + nones.length);
    log(`MiniLM: ${perQuery.toFixed(1)} ms a request (batched)`);
    const taskVecs = Object.fromEntries(
        await Promise.all(
            (Object.keys(VARIANTS) as Variant[]).map(async (v) => [
                v,
                await vectors(tasks.map(VARIANTS[v])),
            ]),
        ),
    ) as Record<Variant, Float32Array>;

    const rankFor = (q: number, v: Variant, ids: number[]) =>
        ids
            .map((i) => ({ i, score: dot(requestVecs, q, taskVecs[v], i) }))
            .sort((a, b) => b.score - a.score);

    for (const v of Object.keys(VARIANTS) as Variant[])
        for (const narrow of [false, true]) {
            const key = `${v}${narrow ? '+narrowed' : ''}`;
            const by: Record<string, [number, number, number]> = {}; // top1, top3, n
            const add = (k: string, top1: boolean, top3: boolean) => {
                by[k] ??= [0, 0, 0];
                by[k][0] += +top1;
                by[k][1] += +top3;
                by[k][2]++;
            };
            const confusions: Record<string, number> = {};
            const families: Record<string, [number, number]> = {};
            const kept: number[] = [];
            let settingsRight = 0;
            let settingsN = 0;
            const inScopeBest: number[] = [];
            const t1 = performance.now();
            tests.forEach((t, q) => {
                const ids = pool(t.input ?? t.a, narrow);
                const ranked = rankFor(q, v, ids);
                const ok = new Set([t.id, ...t.alsoOk]);
                const top1 = ok.has(tasks[ranked[0]?.i]?.id);
                const top3 = ranked.slice(0, 3).some((r) => ok.has(tasks[r.i].id));
                const copies = t.request
                    .toLowerCase()
                    .includes(tasks.find((x) => x.id === t.id)!.label.toLowerCase());
                kept.push(ids.length);
                inScopeBest.push(ranked[0]?.score ?? 0);
                add('all', top1, top3);
                add(t.kind, top1, top3);
                add(copies ? 'names the label' : 'own words', top1, top3);
                add(t.input == null && !t.a ? 'no input' : 'with input', top1, top3);
                add(
                    ids.some((i) => ok.has(tasks[i].id)) ? 'answer kept' : 'answer dropped',
                    top1,
                    top3,
                );
                const fam = t.id.split('/')[0];
                families[fam] ??= [0, 0];
                families[fam][0] += +top1;
                families[fam][1]++;
                if (!top1 && ranked[0])
                    confusions[`${t.id} → ${tasks[ranked[0].i].id}`] =
                        (confusions[`${t.id} → ${tasks[ranked[0].i].id}`] ?? 0) + 1;
                if (top1 && Object.keys(t.settings).length) {
                    const s = settingsScore(t, actionOf);
                    if (s.readable) {
                        settingsN++;
                        settingsRight += +s.all;
                    }
                }
            });
            // Out of scope: the best score each gets; the cut-off sweep trades refusals for misses
            const noneBest = nones.map((n, k) => {
                const ranked = rankFor(tests.length + k, v, pool(n.input, narrow));
                return ranked[0]?.score ?? 0;
            });
            const sweep = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6].map((cut) => ({
                cut,
                refused: pct(noneBest.filter((s) => s < cut).length, nones.length),
                lost: pct(inScopeBest.filter((s) => s < cut).length, tests.length),
            }));
            results[key] = {
                by: Object.fromEntries(
                    Object.entries(by).map(([k, [a, b, n]]) => [
                        k,
                        { top1: pct(a, n), top3: pct(b, n), n },
                    ]),
                ),
                settingsWhenRight: `${pct(settingsRight, settingsN)} of ${settingsN}`,
                poolSize: {
                    median: kept.sort((a, b) => a - b)[kept.length >> 1],
                    max: kept[kept.length - 1],
                },
                rankMs: ((performance.now() - t1) / tests.length).toFixed(2),
                worstFamilies: Object.entries(families)
                    .filter(([, [, n]]) => n >= 6)
                    .map(([f, [r, n]]) => [f, pct(r, n), n] as const)
                    .sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]))
                    .slice(0, 12),
                confusions: Object.entries(confusions)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 25),
                sweep,
            };
            log(`\n${key}: ${JSON.stringify((results[key] as { by: { all: unknown } }).by.all)}`);
        }

    // Settings with the right task given: the code alone
    let sr = 0;
    let sn = 0;
    let keysRight = 0;
    let keysN = 0;
    const misses: string[] = [];
    for (const t of tests) {
        if (!Object.keys(t.settings).length) continue;
        const s = settingsScore(t, actionOf);
        if (!s.readable) continue;
        sn++;
        sr += +s.all;
        keysN += s.readable;
        keysRight += s.right;
        if (!s.all && misses.length < 30)
            misses.push(
                `${t.id}: "${t.request}" want ${JSON.stringify(t.settings)} got ${JSON.stringify(fillSettings(t.request, actionOf.get(t.id)!))}`,
            );
    }
    results.settingsGivenTask = {
        allRight: `${pct(sr, sn)} of ${sn}`,
        values: `${pct(keysRight, keysN)} of ${keysN}`,
        misses,
    };
    // ── Kind bonus: a task made for the pasted kind (CSV to JSON for CSV) over one taking any text
    const taskKinds = tasks.map(kindsOf);
    const bonusRuns: Record<string, unknown> = {};
    for (const bonus of [0, 0.02, 0.04, 0.06, 0.1]) {
        const by: Record<string, [number, number, number]> = {};
        tests.forEach((t, q) => {
            const input = t.input ?? t.a;
            const kind = detect(input);
            const ranked = pool(input, true)
                .map((i) => ({
                    i,
                    score:
                        dot(requestVecs, q, taskVecs.described, i) +
                        (kind && kind !== 'text' && taskKinds[i].has(kind) ? bonus : 0),
                }))
                .sort((a, b) => b.score - a.score);
            const ok = new Set([t.id, ...t.alsoOk]);
            for (const k of [
                'all',
                input == null ? 'no input' : kind === 'text' ? 'text input' : 'data input',
            ]) {
                by[k] ??= [0, 0, 0];
                by[k][0] += +ok.has(tasks[ranked[0]?.i]?.id);
                by[k][1] += +ranked.slice(0, 3).some((x) => ok.has(tasks[x.i].id));
                by[k][2]++;
            }
        });
        bonusRuns[bonus] = Object.fromEntries(
            Object.entries(by).map(([k, [a, b, n]]) => [k, `${pct(a, n)} / ${pct(b, n)} of ${n}`]),
        );
    }
    // Naming the pasted kind in the request instead ("convert to json (CSV)") did worse: 78.9% first
    // Settings re-rank on top (as for images and PDFs): an action the request gives values for
    // moves up, at most two settings counting, among the top 8 after the kind bonus
    for (const weight of [0.02, 0.04, 0.06]) {
        const by: Record<string, [number, number, number]> = {};
        tests.forEach((t, q) => {
            const input = t.input ?? t.a;
            const kind = detect(input);
            const ranked = pool(input, true)
                .map((i) => ({
                    i,
                    score:
                        dot(requestVecs, q, taskVecs.described, i) +
                        (kind && kind !== 'text' && taskKinds[i].has(kind) ? 0.06 : 0),
                }))
                .sort((a, b) => b.score - a.score)
                .slice(0, 8)
                .map((h) => ({
                    ...h,
                    score:
                        h.score +
                        weight *
                            Math.min(
                                2,
                                Object.keys(fillSettings(t.request, actionOf.get(tasks[h.i].id)!))
                                    .length,
                            ),
                }))
                .sort((a, b) => b.score - a.score);
            const ok = new Set([t.id, ...t.alsoOk]);
            for (const k of [
                'all',
                input == null ? 'no input' : kind === 'text' ? 'text input' : 'data input',
            ]) {
                by[k] ??= [0, 0, 0];
                by[k][0] += +ok.has(tasks[ranked[0]?.i]?.id);
                by[k][1] += +ranked.slice(0, 3).some((x) => ok.has(tasks[x.i].id));
                by[k][2]++;
            }
        });
        bonusRuns[`kind 0.06 + settings ${weight}`] = Object.fromEntries(
            Object.entries(by).map(([k, [a, b, n]]) => [k, `${pct(a, n)} / ${pct(b, n)} of ${n}`]),
        );
    }
    results.kindBonus = bonusRuns;
    log(`\nkind bonus (top 1 / top 3): ${JSON.stringify(bonusRuns, null, 1)}`);

    log(`\nsettings, right task given: ${JSON.stringify(results.settingsGivenTask).slice(0, 200)}`);

    // Image and PDF: do the new tasks pull old requests away? (actions only vs actions + tasks)
    type Old = { kind: string; text: string; answers: { name: string }[][] };
    const singles = (oldTests as Old[]).filter((t) => t.kind === 'single');
    const oldVecs = await vectors(singles.map((t) => t.text));
    const actionVecs = await vectors(ACTIONS.map(shortlistText));
    let alone = 0;
    let mixed = 0;
    const pulled: Record<string, number> = {};
    singles.forEach((t, q) => {
        const ok = new Set(t.answers.map((a) => a[0]?.name));
        let best = { name: '', score: -1 };
        ACTIONS.forEach((a, i) => {
            const s = dot(oldVecs, q, actionVecs, i);
            if (s > best.score) best = { name: a.name, score: s };
        });
        alone += +ok.has(best.name);
        let other = { id: '', score: -1 };
        tasks.forEach((_, i) => {
            const s = dot(oldVecs, q, taskVecs.described, i);
            if (s > other.score) other = { id: tasks[i].id, score: s };
        });
        const win = other.score > best.score ? other.id : best.name;
        mixed += +ok.has(win);
        if (other.score > best.score) pulled[other.id] = (pulled[other.id] ?? 0) + 1;
    });
    results.imagePdf = {
        n: singles.length,
        actionsOnly: pct(alone, singles.length),
        withAllTasks: pct(mixed, singles.length),
        pulledTo: Object.entries(pulled)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12),
    };
    log(`\nimage/PDF regression: ${JSON.stringify(results.imagePdf)}`);

    // Engines: every task's documented example, run here in the browser
    try {
        const { API_ENDPOINTS } = await import('@/features/api/endpoints');
        const { runEndpoint } = await import('@/features/api/endpoint');
        const typesOf = (x: unknown): unknown =>
            Array.isArray(x)
                ? x.slice(0, 1).map(typesOf)
                : x && typeof x === 'object'
                  ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, typesOf(y)]))
                  : typeof x;
        const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
        const failed: string[] = [];
        let ran = 0;
        for (const [tool, list] of Object.entries(API_ENDPOINTS))
            for (const e of list ?? []) {
                if (e.example.live) continue;
                ran++;
                try {
                    await e.ready?.();
                    const out = await runEndpoint(e, e.example.body);
                    const ok =
                        out.ok &&
                        (e.example.varies
                            ? same(typesOf(out.result), typesOf(e.example.result))
                            : same({ ...out.result }, { ...e.example.result }));
                    if (!ok)
                        failed.push(
                            `${tool}/${e.slug}: ${out.ok ? 'different result' : out.error.message}`,
                        );
                } catch (err) {
                    failed.push(`${tool}/${e.slug}: threw ${(err as Error).message}`);
                }
            }
        results.engines = { ran, passed: ran - failed.length, failed };
    } catch (err) {
        results.engines = { loadFailed: (err as Error).message };
    }
    log(`\nengines: ${JSON.stringify(results.engines).slice(0, 400)}`);
    // ── Request and input in one message: split it, then route as above (described, narrowed)
    {
        const asText = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));
        const cases: { t: Test; shape: string; message: string }[] = [];
        for (const t of tests) {
            if (t.a != null) continue; // compare: two inputs, pasted apart
            if (t.input == null) cases.push({ t, shape: 'no input', message: t.request });
            else
                for (const m of mixedMessages(t.request, asText(t.input)))
                    cases.push({ t, shape: m.shape, message: m.message });
        }
        const splits = cases.map((c) => splitMessage(c.message));
        const [splitVecs, wholeVecs] = [
            await vectors(splits.map((x) => x.request || x.input)),
            await vectors(cases.map((c) => c.message)),
        ];
        const by: Record<string, Record<string, [number, number, number]>> = {};
        const score = (
            vecs: Float32Array,
            q: number,
            ids: number[],
            t: Test,
            how: string,
            shape: string,
        ) => {
            const ranked = ids
                .map((i) => ({ i, score: dot(vecs, q, taskVecs.described, i) }))
                .sort((a, b) => b.score - a.score);
            const ok = new Set([t.id, ...t.alsoOk]);
            for (const k of [shape, 'all']) {
                by[how] ??= {};
                const row = (by[how][k] ??= [0, 0, 0]);
                row[0] += +ok.has(tasks[ranked[0]?.i]?.id);
                row[1] += +ranked.slice(0, 3).some((x) => ok.has(tasks[x.i].id));
                row[2]++;
            }
        };
        cases.forEach((c, q) => {
            const all = tasks.map((_, i) => i);
            score(wholeVecs, q, all, c.t, 'whole message, all tasks', c.shape);
            score(
                wholeVecs,
                q,
                narrow(tasks, splits[q].input || null),
                c.t,
                'whole message, narrowed by split input',
                c.shape,
            );
            score(
                splitVecs,
                q,
                narrow(tasks, splits[q].input || null),
                c.t,
                'split request, narrowed by split input',
                c.shape,
            );
        });
        results.mixed = Object.fromEntries(
            Object.entries(by).map(([how, rows]) => [
                how,
                Object.fromEntries(
                    Object.entries(rows).map(([k, [a, b, n]]) => [
                        k,
                        `${pct(a, n)} / ${pct(b, n)} of ${n}`,
                    ]),
                ),
            ]),
        );
        log(`\nmixed (top 1 / top 3): ${JSON.stringify(results.mixed, null, 1)}`);
    }
    log('\ndone: window.results');
}

(window as unknown as { runAll: typeof runAll }).runAll = runAll;
$('run').addEventListener('click', () => void runAll());
(window as unknown as { runE2E: typeof runE2E }).runE2E = runE2E;
$('e2e').addEventListener('click', () => void runE2E());
