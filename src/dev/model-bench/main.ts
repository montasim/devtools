/**
 * Dev-only bench for small tool-calling models on the image and PDF actions.
 * Run: pnpm bench:models → http://localhost:3199. Not part of the app's routes or build.
 */
import { embedTexts } from '@/features/ai/semantic-search';

import type { BenchIn, BenchOut } from './bench.worker';
import {
    ACTION_BY_NAME,
    ACTIONS,
    shortlistText,
    type Action,
} from '@/features/ai/file-commands/actions';
import { fillSettings, rerank, splitSteps } from '@/features/ai/file-commands/settings';
import { type Call, checkTests, type Format, score, type Score, type Test } from './score';
import testSet from './tests.json';

const tests = testSet as Test[];

interface Candidate {
    id: string;
    repo: string;
    format: Format;
    /** Model file MB per weight type, from the Hub listing. */
    mb: { q4f16: number; q4: number };
    licence: string;
    system?: string;
    template?: Record<string, unknown>;
}
const CANDIDATES: Candidate[] = [
    {
        id: 'functiongemma-270m',
        repo: 'onnx-community/functiongemma-270m-it-ONNX',
        format: 'gemma',
        mb: { q4f16: 426, q4: 801 },
        licence: 'Gemma Terms of Use',
        // Its model card's required opening line for function calling
        system: 'You are a model that can do function calling with the following functions',
    },
    {
        id: 'lfm2-350m',
        repo: 'onnx-community/LFM2-350M-ONNX',
        format: 'lfm',
        mb: { q4f16: 255, q4: 294 },
        licence: 'LFM Open License v1.0',
    },
    {
        id: 'lfm2-1.2b-tool',
        repo: 'onnx-community/LFM2-1.2B-Tool-ONNX',
        format: 'lfm',
        mb: { q4f16: 868, q4: 1218 },
        licence: 'LFM Open License v1.0',
    },
    {
        id: 'qwen3-0.6b',
        repo: 'onnx-community/Qwen3-0.6B-ONNX',
        format: 'qwen',
        mb: { q4f16: 570, q4: 919 },
        licence: 'Apache 2.0',
        template: { enable_thinking: false },
    },
    {
        id: 'qwen3-1.7b',
        repo: 'onnx-community/Qwen3-1.7B-ONNX',
        format: 'qwen',
        mb: { q4f16: 1426, q4: 2147 },
        licence: 'Apache 2.0',
        template: { enable_thinking: false },
    },
];

const SYSTEM =
    'You run tools on the files the user dropped (images and PDFs). Call the function that does what the user asks. ' +
    'Set only the settings the user states; leave the others out. ' +
    'If the request has several steps, call one function per step, in order. ' +
    'If no function can do it, answer in one short sentence without calling a function.';
const SHORTLIST = 5;

/** The OpenAI-style tool list chat templates take. */
const asTools = (actions: readonly Action[]) =>
    actions.map(({ name, description, parameters }) => ({
        type: 'function' as const,
        function: { name, description, parameters },
    }));

// ── Page

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const log = (line: string) => {
    const el = $('log');
    el.textContent = `${new Date().toLocaleTimeString()}  ${line}\n` + el.textContent;
};

interface Row extends Score {
    id: number;
    reply: string;
    ms: number;
    promptTokens: number;
    newTokens: number;
    /** Was a right action in the shortlist the model saw? */
    offered: boolean;
}
interface Run {
    model: string;
    repo: string;
    dtype: string;
    device: string;
    mode: string;
    loadMs: number;
    /** What the loader fetched (model, tokenizer, config); the weights' .onnx_data isn't kept in the Cache API. */
    downloadMb: number;
    rows: Row[];
    error?: string;
}
const STORE = 'model-bench-runs';
const runs: Run[] = JSON.parse(localStorage.getItem(STORE) ?? '[]');
const save = () => localStorage.setItem(STORE, JSON.stringify(runs));

let device: 'webgpu' | 'wasm' = 'wasm';
let dtype = 'q4';
async function detect() {
    const gpu = (
        navigator as Navigator & {
            gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> };
        }
    ).gpu;
    const adapter = await gpu?.requestAdapter().catch(() => null);
    const f16 = adapter?.features.has('shader-f16');
    // q4f16 needs shader-f16; without it WebGPU still runs the q4 weights (fp32 activations)
    device = adapter ? 'webgpu' : 'wasm';
    dtype = f16 ? 'q4f16' : 'q4';
    $('device').textContent = adapter
        ? `WebGPU, ${f16 ? 'with shader-f16: q4f16 weights' : 'without shader-f16: q4 weights'}`
        : 'No WebGPU: WASM, q4 weights';
}

// ── Shortlist: the shipped MiniLM model ranks the actions by meaning

const DIM = 384;
let actionVectors: Float32Array | null = null;
/** Actions by meaning for each text, best first, with MiniLM's cosine score. */
async function rank(texts: string[]) {
    actionVectors ??= await embedTexts(ACTIONS.map(shortlistText));
    const av = actionVectors;
    const tv = await embedTexts(texts);
    return texts.map((_, i) =>
        ACTIONS.map((a, k) => {
            let s = 0;
            for (let d = 0; d < DIM; d++) s += tv[i * DIM + d] * av[k * DIM + d];
            return { name: a.name, score: s };
        })
            .sort((x, y) => y.score - x.score)
            .slice(0, 12),
    );
}

let shortlists: Map<number, string[]> | null = null;
async function makeShortlists() {
    if (shortlists) return shortlists;
    log('MiniLM: embedding the actions and the requests…');
    const ranked = await rank(tests.map((t) => t.text));
    const map = new Map<number, string[]>();
    tests.forEach((t, i) =>
        map.set(
            t.id,
            ranked[i].map((r) => r.name),
        ),
    );
    shortlists = map;
    const needs = tests.filter((t) => t.kind !== 'none');
    const recall = (k: number) =>
        needs.filter((t) =>
            t.answers.some((a) => a.every((c) => map.get(t.id)!.slice(0, k).includes(c.name))),
        ).length / needs.length;
    $('recall').textContent = [1, 3, 5, 8]
        .map((k) => `top ${k}: ${(recall(k) * 100).toFixed(1)}%`)
        .join(' · ');
    log('MiniLM shortlists ready');
    return map;
}

const offeredFor = (t: Test, names: string[]) =>
    t.kind === 'none' || t.answers.some((a) => a.every((c) => names.includes(c.name)));

// ── Running one model

function startWorker() {
    return new Worker(new URL('./bench.worker.ts', import.meta.url), { type: 'module' });
}

/** own: only the model card's own system line, without the bench's instructions. */
async function runModel(c: Candidate, mode: 'shortlist' | 'all', limit: number, own: boolean) {
    const system = own && c.system ? c.system : c.system ? `${c.system}\n${SYSTEM}` : SYSTEM;
    const run: Run = {
        model: c.id,
        repo: c.repo,
        dtype,
        device,
        mode: own && c.system ? mode + ', own prompt' : mode,
        loadMs: 0,
        downloadMb: 0,
        rows: [],
    };
    const lists = mode === 'shortlist' ? await makeShortlists() : null;
    const chosen = limit > 0 ? spread(tests, limit) : tests;
    const worker = startWorker();
    let seq = 0;
    const waits = new Map<number, (m: BenchOut) => void>();
    let loaded: (ms: number) => void;
    let failed: (e: Error) => void;
    const ready = new Promise<number>((res, rej) => ((loaded = res), (failed = rej)));
    worker.onmessage = ({ data }: MessageEvent<BenchOut>) => {
        if (data.type === 'progress') {
            run.downloadMb = data.total / 1e6;
            $('progress').textContent =
                `${c.id}: ${((data.loaded / data.total) * 100).toFixed(0)}% of ${(data.total / 1e6).toFixed(0)} MB`;
        } else if (data.type === 'loaded') loaded(data.ms);
        else if (data.type === 'error' && data.seq === undefined) failed(new Error(data.message));
        else if ('seq' in data && data.seq !== undefined) waits.get(data.seq)?.(data);
    };
    worker.onerror = (e) => failed(new Error(e.message || 'worker failed'));
    const ask = (actions: readonly Action[], text: string) =>
        new Promise<BenchOut>((resolve) => {
            const id = ++seq;
            waits.set(id, resolve);
            worker.postMessage({
                type: 'run',
                seq: id,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: text },
                ],
                tools: asTools(actions),
                template: c.template ?? {},
                maxNew: 200,
            } satisfies BenchIn);
        });
    try {
        log(`${c.id}: loading ${c.repo} (${dtype}, ${device})`);
        worker.postMessage({ type: 'load', repo: c.repo, dtype, device } satisfies BenchIn);
        run.loadMs = await ready;

        log(
            `${c.id}: loaded in ${(run.loadMs / 1000).toFixed(1)} s, ${run.downloadMb.toFixed(0)} MB fetched`,
        );
        await ask(ACTIONS.slice(0, SHORTLIST), 'rotate this image'); // warm-up: shader compile
        for (const t of chosen) {
            const names = lists ? lists.get(t.id)!.slice(0, SHORTLIST) : ACTIONS.map((a) => a.name);
            const offered = names.map((n) => ACTION_BY_NAME.get(n)!);
            const reply = await ask(offered, t.text);
            if (reply.type !== 'reply')
                throw new Error(reply.type === 'error' ? reply.message : 'no reply');
            run.rows.push({
                id: t.id,
                reply: reply.text,
                ms: reply.ms,
                promptTokens: reply.promptTokens,
                newTokens: reply.newTokens,
                offered: offeredFor(t, names),
                ...score(t, reply.text, c.format, ACTION_BY_NAME),
            });
            $('progress').textContent = `${c.id} ${mode}: ${run.rows.length}/${chosen.length}`;
        }
    } catch (e) {
        run.error = e instanceof Error ? e.message : String(e);
        log(`${c.id}: ${run.error}`);
    } finally {
        worker.terminate();
    }
    const old = runs.findIndex(
        (r) => r.model === run.model && r.mode === run.mode && r.device === run.device,
    );
    if (old >= 0) runs.splice(old, 1);
    runs.push(run);
    save();
    render();
}

// ── The model-free setup: MiniLM picks each step's action, code fills its settings

const asReply = (calls: Call[]) =>
    calls
        .map((c) => `<tool_call>${JSON.stringify({ name: c.name, arguments: c.args })}</tool_call>`)
        .join('');
const isDev = (t: Test) => t.id % 2 === 0;

/**
 * Splits each request into steps, lets MiniLM pick each step's action and fills its settings with
 * code. A step whose best MiniLM score is under the cut-off gets no action; the cut-off is chosen
 * on the even-numbered requests only, so the odd ones show how it does on requests it wasn't tuned on.
 */
async function runRules() {
    const lists = await makeShortlists();
    log('No model: splitting, ranking and filling settings…');
    const steps: {
        test: Test;
        ms: number;
        parts: { text: string; score: number; hits: { action: Action; score: number }[] }[];
    }[] = [];
    for (const t of tests) {
        let parts = splitSteps(t.text);
        let ranked = await rank(parts);
        // Two steps landing on the same action were one step ("crop it and keep the left side")
        if (parts.length > 1 && new Set(ranked.map((r) => r[0].name)).size < parts.length) {
            parts = [t.text];
            ranked = await rank(parts);
        }
        steps.push({
            test: t,
            ms: 0,
            parts: parts.map((text, i) => ({
                text,
                score: ranked[i][0].score,
                hits: ranked[i]
                    .slice(0, 8)
                    .map((h) => ({ action: ACTION_BY_NAME.get(h.name)!, score: h.score })),
            })),
        });
        $('progress').textContent = `no model: ${steps.length}/${tests.length}`;
    }
    // The embedding worker keeps texts it has seen (the shortlist embedded these), so time each
    // request again as text it hasn't seen
    for (const [i, s] of steps.entries()) {
        const text = `${s.test.text} ${i}`;
        const t0 = performance.now();
        const parts = splitSteps(text);
        const ranked = await rank(parts);
        parts.forEach((part, j) =>
            rerank(
                part,
                ranked[j]
                    .slice(0, 8)
                    .map((h) => ({ action: ACTION_BY_NAME.get(h.name)!, score: h.score })),
            ),
        );
        s.ms = performance.now() - t0;
    }
    // weight: how much each stated setting re-ranks MiniLM's top 8 (0 = MiniLM's order)
    const callsAt = (cut: number, s: (typeof steps)[number], weight = 0) =>
        s.parts
            .filter((p) => p.score >= cut)
            .map((p) => {
                const [top] = rerank(p.text, p.hits, weight);
                return { name: top.action.name, args: top.settings };
            });
    // Cut-off: the one that gets most dev requests' "act or not" right
    const dev = steps.filter((s) => isDev(s.test));
    let cut = 0;
    let best = -1;
    for (let c = 0.1; c <= 0.8; c += 0.005) {
        const right = dev.filter(
            (s) => callsAt(c, s).length > 0 === (s.test.kind !== 'none'),
        ).length;
        if (right > best) [best, cut] = [right, c];
    }
    const rowsAt = (weight: number) =>
        steps.map((s): Row => {
            const reply = asReply(callsAt(cut, s, weight));
            return {
                id: s.test.id,
                reply,
                ms: s.ms,
                promptTokens: 0,
                newTokens: 0,
                offered: offeredFor(s.test, lists.get(s.test.id)!.slice(0, SHORTLIST)),
                ...score(s.test, reply, 'qwen', ACTION_BY_NAME),
            };
        });
    // Re-ranking weight: the one that gets most dev requests' settings right
    let weight = 0;
    let bestRight = -1;
    const sweep: string[] = [];
    for (let w = 0; w <= 0.2001; w += 0.01) {
        const rows = rowsAt(w);
        const right = rows.filter(
            (r) => r.settings && isDev(tests.find((t) => t.id === r.id)!),
        ).length;
        sweep.push(`${w.toFixed(2)}:${right}`);
        if (right > bestRight) [bestRight, weight] = [right, w];
    }
    log(`re-rank sweep (dev settings right): ${sweep.join(' ')}`);
    // The card shows three: how often is a right action among them, before and after re-ranking?
    const singles = steps.filter((s) => s.test.kind === 'single');
    const inTop3 = (w: number, keep: (t: Test) => boolean) => {
        const xs = singles.filter((s) => keep(s.test));
        const hit = xs.filter((s) => {
            const top = rerank(s.parts[0].text, s.parts[0].hits, w)
                .slice(0, 3)
                .map((h) => h.action.name);
            return s.parts.length === 1 && s.test.answers.some((a) => top.includes(a[0].name));
        }).length;
        return ((hit / xs.length) * 100).toFixed(1);
    };
    log(
        `top 3 holds a right action (single requests, dev / held-out): MiniLM ${inTop3(0, isDev)} / ${inTop3(0, (t) => !isDev(t))}, re-ranked ${inTop3(weight, isDev)} / ${inTop3(weight, (t) => !isDev(t))}`,
    );
    const rows = rowsAt(0);
    const reranked = rowsAt(weight);
    // Code alone: the right actions given, only the settings filled by code
    const oracle: Row[] = tests
        .filter((t) => t.kind !== 'none')
        .map((t) => {
            const answer = t.answers[0];
            const parts = splitSteps(t.text);
            const texts = parts.length === answer.length ? parts : answer.map(() => t.text);
            const reply = asReply(
                answer.map((c, i) => ({
                    name: c.name,
                    args: fillSettings(texts[i], ACTION_BY_NAME.get(c.name)!),
                })),
            );
            return {
                id: t.id,
                reply,
                ms: 0,
                promptTokens: 0,
                newTokens: 0,
                offered: true,
                ...score(t, reply, 'qwen', ACTION_BY_NAME),
            };
        });
    const base = {
        model: 'no model',
        repo: 'MiniLM + code',
        dtype: '',
        device: 'wasm/webgpu',
        loadMs: 0,
        downloadMb: 0,
    };
    store({ ...base, mode: `MiniLM top 1, cut-off ${cut.toFixed(3)}`, rows });
    store({ ...base, mode: `re-ranked by settings, weight ${weight.toFixed(2)}`, rows: reranked });
    store({ ...base, mode: 'right actions given (code only)', rows: oracle });
    log(`no model: done, cut-off ${cut.toFixed(3)} from ${dev.length} dev requests`);
}

function store(run: Run) {
    const old = runs.findIndex(
        (r) => r.model === run.model && r.mode.split(',')[0] === run.mode.split(',')[0],
    );
    if (old >= 0) runs.splice(old, 1);
    runs.push(run);
    save();
    render();
}

/** n tests spread evenly over the set, so every kind and action family is in a short run. */
const spread = <T>(xs: T[], n: number) =>
    Array.from(
        { length: Math.min(n, xs.length) },
        (_, i) => xs[Math.floor((i * xs.length) / Math.min(n, xs.length))],
    );

// ── Results

const pct = (n: number, d: number) => (d ? ((n / d) * 100).toFixed(1) + '%' : '–');
const quantile = (xs: number[], q: number) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};
export function summary(run: Run) {
    const byId = new Map(tests.map((t) => [t.id, t]));
    const of = (keep: (t: Test, r: Row) => boolean) =>
        run.rows.filter((r) => keep(byId.get(r.id)!, r));
    const rate = (rows: Row[], key: 'action' | 'settings') =>
        pct(rows.filter((r) => r[key]).length, rows.length);
    const single = of((t) => t.kind === 'single');
    const offered = of((t, r) => t.kind !== 'none' && r.offered);
    return {
        model: run.model,
        mode: run.mode,
        device: `${run.device} ${run.dtype}`,
        n: run.rows.length,
        action: rate(run.rows, 'action'),
        settings: rate(run.rows, 'settings'),
        invalid: pct(run.rows.filter((r) => r.invalid).length, run.rows.length),
        single: `${rate(single, 'action')} / ${rate(single, 'settings')}`,
        withValues: rate(
            of((t) => t.values && t.kind === 'single'),
            'settings',
        ),
        reworded: rate(
            of((t) => t.style !== 'plain'),
            'settings',
        ),
        none: rate(
            of((t) => t.kind === 'none'),
            'action',
        ),
        chain: `${rate(
            of((t) => t.kind === 'chain'),
            'action',
        )} / ${rate(
            of((t) => t.kind === 'chain'),
            'settings',
        )}`,
        whenOffered: rate(offered, 'settings'),
        devHeldOut: `${rate(of(isDev), 'settings')} / ${rate(
            of((t) => !isDev(t)),
            'settings',
        )}`,
        medianMs: Math.round(
            quantile(
                run.rows.map((r) => r.ms),
                0.5,
            ),
        ),
        p90Ms: Math.round(
            quantile(
                run.rows.map((r) => r.ms),
                0.9,
            ),
        ),
        promptTokens: Math.round(
            quantile(
                run.rows.map((r) => r.promptTokens),
                0.5,
            ),
        ),
        loadS: +(run.loadMs / 1000).toFixed(1),
        downloadMb: Math.round(run.downloadMb),
        error: run.error ?? '',
    };
}

function render() {
    const rows = runs.map(summary);
    const keys = Object.keys(rows[0] ?? {});
    $('results').innerHTML = rows.length
        ? `<table><tr>${keys.map((k) => `<th>${k}</th>`).join('')}</tr>${rows
              .map(
                  (r) =>
                      `<tr>${keys.map((k) => `<td>${String(r[k as keyof typeof r])}</td>`).join('')}</tr>`,
              )
              .join('')}</table>`
        : 'No runs yet.';
}

function download() {
    const blob = new Blob([JSON.stringify({ runs, summaries: runs.map(summary) }, null, 1)], {
        type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'model-bench-results.json';
    a.click();
}

// ── Wiring

const problems = checkTests(tests, ACTION_BY_NAME);
$('tests').textContent =
    `${tests.length} requests, ${ACTIONS.length} actions. ` +
    (problems.length
        ? `Test set problems:\n${problems.join('\n')}`
        : 'Every answer fits the schema.');
$('models').innerHTML = CANDIDATES.map(
    (c) =>
        `<label><input type="checkbox" value="${c.id}"> ${c.id} <small>${c.repo} · ${c.mb.q4f16} MB q4f16 / ${c.mb.q4} MB q4 · ${c.licence}</small></label>`,
).join('');
$<HTMLButtonElement>('shortlist').onclick = () =>
    void makeShortlists().catch((e) => log(String(e)));
$<HTMLButtonElement>('run').onclick = async () => {
    const ids = [...document.querySelectorAll<HTMLInputElement>('#models input:checked')].map(
        (i) => i.value,
    );
    const mode = $<HTMLSelectElement>('mode').value as 'shortlist' | 'all';
    const limit = Number($<HTMLInputElement>('limit').value) || 0;
    for (const c of CANDIDATES.filter((c) => ids.includes(c.id)))
        await runModel(c, mode, limit, $<HTMLSelectElement>('prompt').value === 'own');
    log('done');
};
$<HTMLButtonElement>('download').onclick = download;
$<HTMLButtonElement>('rules').onclick = () => void runRules().catch((e) => log(String(e)));
$<HTMLButtonElement>('clear').onclick = () => {
    runs.length = 0;
    save();
    render();
};
// For reading results from the console or a script
Object.assign(window, {
    bench: {
        runs,
        summary,
        tests,
        ACTIONS,
        asTools,
        fillSettings,
        splitSteps,
        ACTION_BY_NAME,
        rank,
    },
});
void detect();
render();
