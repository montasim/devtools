/**
 * Dev-only bench: can the app's MiniLM search model pick the right tool among every REST task
 * (JSON, CSV, text, encoders, generators…) from a request, and can code fill the settings?
 * Run: pnpm bench:tools → http://localhost:3199, then Run all (or window.runAll()).
 * Method and results: docs/tool-routing-bench.md.
 */
import {
    ACTIONS,
    shortlistText,
    type Action,
    type Param,
} from '@/features/ai/file-commands/actions';
import { fillSettings } from '@/features/ai/file-commands/settings';
import { checkSearchModel, embedTexts, useSearchModel } from '@/features/ai/semantic-search';

import oldTests from '../model-bench/tests.json';
import catalogue from './catalogue.json';
import { detect, type Kind } from './detect';
import noneTests from './none.json';
import testSet from './tests.json';

interface Option {
    type?: string;
    enum?: unknown[];
    anyOf?: { const?: unknown; type?: string }[];
    minimum?: number;
    maximum?: number;
    description?: string;
}
interface Task {
    id: string;
    tool: string;
    toolName: string;
    label: string;
    summary: string;
    description: string;
    input: 'json' | 'text' | 'none';
    pair: boolean;
    live: boolean;
    options: Record<string, Option>;
    example: Record<string, unknown>;
}
interface Test {
    id: string;
    kind: 'plain' | 'casual' | 'settings';
    request: string;
    input?: string | null;
    a?: string;
    settings: Record<string, unknown>;
    alsoOk: string[];
}
interface NoneTest {
    request: string;
    input: string | null;
    why: string;
}

const DIM = 384;
const tasks = (catalogue as unknown as Task[]).filter((t) => !t.live);
const tests = testSet as Test[];
const nones = noneTests as NoneTest[];
const $ = (id: string) => document.getElementById(id)!;
const log = (s: string) => {
    $('log').textContent += s + '\n';
    console.log(s);
};
const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '–');
const asText = (v: unknown) => (v == null ? null : typeof v === 'string' ? v : JSON.stringify(v));

// ── What MiniLM reads for each task: two wordings, measured side by side
const VARIANTS = {
    name: (t: Task) => `${t.toolName}: ${t.label}`,
    described: (t: Task) => `${t.toolName}: ${t.label}. ${t.description}`,
} as const;
type Variant = keyof typeof VARIANTS;

// ── Input narrowing: a task's kind is the detector on its own documented example
const taskKind = new Map<string, Kind | null>(
    tasks.map((t) => [
        t.id,
        t.input === 'none' ? null : detect(asText(t.example.input ?? t.example.a) ?? ''),
    ]),
);
/** The tasks a request can go to, given what was pasted (null: nothing). */
function pool(input: string | null | undefined, narrow: boolean) {
    if (!narrow) return tasks.map((_, i) => i);
    const kind = detect(input);
    return tasks
        .map((t, i) => [t, i] as const)
        .filter(([t]) =>
            kind === null
                ? t.input === 'none'
                : t.input !== 'none' && [kind, 'text'].includes(taskKind.get(t.id)!),
        )
        .map(([, i]) => i);
}

// ── Settings: each task's options as the file actions' parameters, so the shipped code reads them
const humanize = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
function paramOf(key: string, o: Option): Param | null {
    const description = humanize(key) + (o.description ? ` (${o.description})` : '');
    const consts = o.anyOf?.map((x) => x.const).filter((x) => x !== undefined);
    if (o.enum) return { type: 'string', description, enum: o.enum.map(String) };
    if (consts?.length) return { type: 'string', description, enum: consts.map(String) };
    if (o.type === 'boolean') return { type: 'string', description, enum: ['On', 'Off'] };
    if (o.type === 'number' || o.type === 'integer')
        return { type: 'number', description, minimum: o.minimum, maximum: o.maximum };
    if (o.type === 'string') return { type: 'string', description };
    return null; // arrays and objects: not read from words
}
const actionOf = new Map<string, Action>(
    tasks.map((t) => {
        const properties = Object.fromEntries(
            Object.entries(t.options).flatMap(([k, o]) => {
                const p = paramOf(k, o);
                return p ? [[k, p]] : [];
            }),
        );
        return [
            t.id,
            {
                name: t.id,
                task: t.id as Action['task'],
                accept: '',
                description: t.label,
                parameters: { type: 'object', properties, required: [] },
                defaults: {},
            },
        ];
    }),
);
function sameValue(expected: unknown, got: unknown) {
    if (got === undefined) return false;
    if (typeof expected === 'boolean') return got === (expected ? 'On' : 'Off');
    if (typeof expected === 'number') return Number(got) === expected;
    return String(got).toLowerCase() === String(expected).toLowerCase();
}
/** Expected settings the code can read (not arrays/objects), and how many it got right. */
function settingsScore(t: Test) {
    const action = actionOf.get(t.id)!;
    const readable = Object.entries(t.settings).filter(([k]) => k in action.parameters.properties);
    const got = fillSettings(t.request, action);
    const right = readable.filter(([k, v]) => sameValue(v, got[k])).length;
    return { readable: readable.length, right, all: right === readable.length };
}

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
                    const s = settingsScore(t);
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
        const s = settingsScore(t);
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
    log('\ndone: window.results');
}

(window as unknown as { runAll: typeof runAll }).runAll = runAll;
$('run').addEventListener('click', () => void runAll());
