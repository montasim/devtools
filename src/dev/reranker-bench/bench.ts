/**
 * Stage 2 bench (docs/ai-request-understanding-plan.md): does a cross-encoder reranker
 * (Xenova/ms-marco-MiniLM-L-6-v2, q8) re-ordering MiniLM's top 8 route requests better?
 * Ranks every test the way the chat does — planToolRequest for text (narrowing, kind bonus),
 * planRequest for images and PDFs — then scores the same 8 candidates with the reranker.
 * Results: docs/reranker-bench.md.
 *
 * Run inside the app (MiniLM must already be on that origin; the reranker, 24 MB, downloads once):
 *   (await import('/src/dev/reranker-bench/bench.ts')).runRerankerBench()
 * About 9 minutes. The scores are kept in localStorage; rerankerReport() re-scores them in seconds.
 */
import {
    ACTION_BY_NAME,
    ACTIONS,
    acceptsFile,
    shortlistText,
    type Action,
} from '@/features/ai/file-commands/actions';
import { rerank } from '@/features/ai/file-commands/settings';
import { checkSearchModel, rankByMeaning, useSearchModel } from '@/features/ai/semantic-search';
import { detect } from '@/features/ai/tool-commands/detect';
import { loadToolActions, toolPool, TOOL_PREFIX } from '@/features/ai/tool-commands/tool-actions';

import type { Test as ImageTest } from '../model-bench/score';
import imageTestSet from '../model-bench/tests.json';
import noneTests from '../tool-bench/none.json';
import type { Test } from '../tool-bench/task-actions';
import testSet from '../tool-bench/tests.json';
import type { RerankIn, RerankOut } from './rerank.worker';

// The chat's constants (src/features/ai/tool-commands/plan.ts, file-commands/plan.ts)
const CANDIDATES = 8;
const KIND_BONUS = 0.06;
const FITS = { text: 0.45, image: 0.5 } as const;

/**
 * Near-twin tasks: opposite directions or neighbouring steps of one format. A test is a
 * near-twin request when its answer is in one of these groups.
 */
const TWINS: string[][] = [
    // encode / decode, and other opposites
    ['text-bytes/hex-encode', 'text-bytes/hex-decode'],
    ['base64/encode', 'base64/decode'],
    ['url-encode/encode', 'url-encode/decode'],
    ['url-encode/query-build', 'url-encode/query-parse'],
    ['html-entity/encode', 'html-entity/decode'],
    ['fancy-text/generate', 'fancy-text/decode'],
    ['leet-text/encode', 'leet-text/decode'],
    ['text-art/generate', 'text-art/decode'],
    ['binary/msgpack-encode', 'binary/msgpack-decode'],
    ['binary/cbor-encode', 'binary/cbor-decode'],
    ['encrypt/encrypt', 'encrypt/decrypt'],
    ['json/escape', 'json/unescape'],
    ['sql/escape', 'sql/unescape'],
    ['json/flatten', 'json/unflatten'],
    ['json/toon', 'json/from-toon'],
    ['password/hash', 'password/verify'],
    ['jwt/decode', 'jwt/verify', 'jwt/sign'],
    ['text/add-line-numbers', 'text/remove-line-numbers'],
    // to / from
    ['yaml/to-json', 'yaml/from-json', 'json/yaml'],
    ['toml/to-json', 'toml/from-json'],
    ['env/to-json', 'env/from-json'],
    ['csv/to-json', 'csv/from-json', 'json/csv'],
    ['xml/to-json', 'json/xml'],
    ['csv/to-excel', 'csv/from-excel'],
    ['csv/to-tsv', 'csv/from-tsv'],
    ['markdown/to-html', 'markdown/from-html'],
    // format / validate / minify
    ['json/format', 'json/minify', 'json/validate'],
    ['xml/format', 'xml/minify', 'xml/validate'],
    ['yaml/format', 'yaml/validate'],
    ['toml/format', 'toml/validate'],
    ['csv/format', 'csv/validate'],
    ['sql/format', 'sql/minify'],
    ['graphql/format', 'graphql/minify', 'graphql/validate'],
    ['css/format', 'css/minify'],
    ['javascript/format', 'javascript/minify', 'javascript/validate'],
    ['html/format', 'html/minify', 'html/validate'],
    ['env/check', 'env/format'],
    // images and PDFs
    ['image_jpg_to_png', 'image_png_to_jpg'],
    ['image_jpg_to_webp', 'image_webp_to_jpg'],
    ['image_png_to_webp', 'image_webp_to_png'],
    ['image_stitch_horizontal', 'image_stitch_vertical'],
    ['image_rotate', 'image_flip'],
    ['image_blur', 'image_sharpen'],
    ['image_pixelate', 'image_pixelate_region'],
    ['image_remove_background', 'image_remove_white', 'image_cutout'],
    ['pdf_delete_pages', 'pdf_remove_range', 'pdf_extract_pages', 'pdf_duplicate_pages'],
    ['pdf_merge', 'pdf_split'],
    ['pdf_to_jpg', 'pdf_to_png', 'pdf_to_webp'],
    ['pdf_word_to_pdf', 'pdf_word_to_markdown'],
];
const TWIN = new Set(TWINS.flat().map((id) => (id.includes('/') ? TOOL_PREFIX + id : id)));

// ── The reranker worker

let worker: Worker | null = null;
let seq = 0;
const waits = new Map<number, (out: RerankOut) => void>();
function crossScores(query: string, docs: string[]) {
    worker ??= Object.assign(
        new Worker(new URL('./rerank.worker.ts', import.meta.url), { type: 'module' }),
        {
            onmessage: ({ data }: MessageEvent<RerankOut>) =>
                data.type === 'progress'
                    ? console.log(
                          `reranker download ${((100 * data.loaded) / data.total).toFixed(0)}%`,
                      )
                    : waits.get(data.seq)?.(data),
        },
    );
    const id = ++seq;
    return new Promise<{ scores: number[]; ms: number }>((resolve, reject) => {
        waits.set(id, (out) => {
            waits.delete(id);
            if (out.type === 'scores') resolve(out);
            else if (out.type === 'error') reject(new Error(out.message));
        });
        worker!.postMessage({ seq: id, query, docs } satisfies RerankIn);
    });
}

// ── Collecting: each request's 8 candidates with both scores

interface Candidate {
    action: Action;
    /** MiniLM's score as the chat ranks it (with the kind bonus for text). */
    mini: number;
    /** The reranker's logit. */
    ce: number;
}
interface Row {
    set: 'text' | 'image';
    text: string;
    /** Right answers (action names); empty: out of scope. */
    ok: Set<string>;
    twin: boolean;
    cands: Candidate[];
    miniMs: number;
    ceMs: number;
    /** Round trip to the reranker worker, tokenizing included. */
    ceTripMs: number;
}

async function collect(
    set: Row['set'],
    text: string,
    ok: string[],
    ranked: { action: Action; mini: number }[],
    docOf: (a: Action) => string,
    miniMs: number,
): Promise<Row> {
    const t0 = performance.now();
    const { scores, ms } = await crossScores(
        text,
        ranked.map((r) => docOf(r.action)),
    );
    return {
        set,
        text,
        ok: new Set(ok),
        twin: ok.some((n) => TWIN.has(n)),
        cands: ranked.map((r, i) => ({ ...r, ce: scores[i] })),
        miniMs,
        ceMs: ms,
        ceTripMs: performance.now() - t0,
    };
}

/** planToolRequest's ranking: pool narrowed by input, MiniLM, kind bonus, top 8. */
async function rankText(actions: readonly Action[], text: string, inputs: string[]) {
    const pool = toolPool(actions, inputs);
    const byName = new Map(pool.map((a) => [a.name, a]));
    const detected = inputs[0] ? detect(inputs[0].trim()) : null;
    const kind = detected && detected !== 'text' ? detected : null;
    return (
        await rankByMeaning(
            text,
            pool.map((a) => ({ id: a.name, text: a.description })),
        )
    )
        .map((hit) => {
            const action = byName.get(hit.id)!;
            const bonus = kind && action.tool!.kinds.has(kind) ? KIND_BONUS : 0;
            return { action, mini: hit.score + bonus };
        })
        .sort((a, b) => b.mini - a.mini)
        .slice(0, CANDIDATES);
}

/** planRequest's ranking for one step: the file's actions, MiniLM, top 8. */
async function rankImage(text: string, file: Pick<File, 'name' | 'type'>) {
    const items = ACTIONS.filter((a) => acceptsFile(a, file));
    return (
        await rankByMeaning(
            text,
            items.map((a) => ({ id: a.name, text: shortlistText(a) })),
        )
    )
        .map((hit) => ({ action: ACTION_BY_NAME.get(hit.id)!, mini: hit.score }))
        .sort((a, b) => b.mini - a.mini)
        .slice(0, CANDIDATES);
}

/** A file the answer's action takes (its first accepted type); a PNG for out-of-scope requests. */
function fileFor(name: string | undefined): Pick<File, 'name' | 'type'> {
    const first = (name && ACTION_BY_NAME.get(name)?.accept.split(',')[0]?.trim()) || 'image/png';
    return first.startsWith('.')
        ? { name: `file${first}`, type: '' }
        : { name: 'file', type: first };
}

const timed = async <T>(work: Promise<T>) => {
    const t0 = performance.now();
    const out = await work;
    return [out, performance.now() - t0] as const;
};

async function collectAll(progress: (s: string) => void) {
    const rows: Row[] = [];
    const actions = await loadToolActions();
    const tests = testSet as Test[];
    for (const [i, t] of tests.entries()) {
        const inputs =
            t.a !== undefined ? [t.a, (t as { b?: string }).b ?? ''] : t.input ? [t.input] : [];
        const [ranked, ms] = await timed(rankText(actions, t.request, inputs));
        const ok = [t.id, ...t.alsoOk].map((id) => TOOL_PREFIX + id);
        rows.push(await collect('text', t.request, ok, ranked, (a) => a.description, ms));
        if (i % 100 === 0) progress(`text ${i}/${tests.length}`);
    }
    for (const n of noneTests as { request: string; input: string | null }[]) {
        const [ranked, ms] = await timed(rankText(actions, n.request, n.input ? [n.input] : []));
        rows.push(await collect('text', n.request, [], ranked, (a) => a.description, ms));
    }
    // Images and PDFs: single requests and out of scope (chains are split first; not measured here)
    const imageTests = (imageTestSet as ImageTest[]).filter((t) => t.kind !== 'chain');
    for (const [i, t] of imageTests.entries()) {
        const ok = t.kind === 'none' ? [] : t.answers.map((a) => a[0].name);
        const [ranked, ms] = await timed(rankImage(t.text, fileFor(ok[0])));
        rows.push(await collect('image', t.text, ok, ranked, shortlistText, ms));
        if (i % 100 === 0) progress(`images ${i}/${imageTests.length}`);
    }
    return rows;
}

// ── Scoring

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
type Scorer = (c: Candidate) => number;
interface Variant {
    name: string;
    score: Scorer;
    /** Apply the chat's settings re-rank (rerank()) on top, as it would be wired. */
    settings: boolean;
}

const order = (row: Row, v: Variant) => {
    const scored = row.cands.map((c) => ({ action: c.action, score: v.score(c) }));
    return v.settings
        ? rerank(row.text, scored).map((h) => h.action.name)
        : scored.sort((a, b) => b.score - a.score).map((h) => h.action.name);
};

const pct = (n: number, d: number) => (d ? +((100 * n) / d).toFixed(1) : NaN);
function accuracy(rows: Row[], v: Variant) {
    let top1 = 0;
    let top3 = 0;
    for (const r of rows) {
        const names = order(r, v);
        top1 += +r.ok.has(names[0]);
        top3 += +names.slice(0, 3).some((n) => r.ok.has(n));
    }
    return { n: rows.length, top1: pct(top1, rows.length), top3: pct(top3, rows.length) };
}

/** Best score of a request: what the "fits" cut-off reads. */
const best = (r: Row, s: Scorer) => Math.max(...r.cands.map(s));
const quantiles = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const q = (p: number) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3);
    return { p10: q(0.1), p25: q(0.25), p50: q(0.5), p75: q(0.75), p90: q(0.9) };
};
/** Share of out-of-scope requests refused and of real ones turned away, at cut-off t. */
const split = (real: number[], none: number[], t: number) => ({
    noneRefused: pct(none.filter((x) => x < t).length, none.length),
    realTurnedAway: pct(real.filter((x) => x < t).length, real.length),
});

function outOfScope(rows: Row[], s: Scorer, fixed?: number) {
    const even = rows.filter((_, i) => i % 2 === 0);
    const odd = rows.filter((_, i) => i % 2 === 1);
    const scores = (rs: Row[], none: boolean) =>
        rs.filter((r) => (r.ok.size === 0) === none).map((r) => best(r, s));
    const [realE, noneE, realO, noneO] = [
        scores(even, false),
        scores(even, true),
        scores(odd, false),
        scores(odd, true),
    ];
    // Cut-off chosen on the even half: the one that best separates (refused − turned away)
    const candidates = [...new Set([...realE, ...noneE])].sort((a, b) => a - b);
    let tuned = candidates[0];
    let gain = -Infinity;
    for (const t of candidates) {
        const { noneRefused, realTurnedAway } = split(realE, noneE, t);
        if (noneRefused - realTurnedAway > gain) [gain, tuned] = [noneRefused - realTurnedAway, t];
    }
    return {
        real: quantiles([...realE, ...realO]),
        none: quantiles([...noneE, ...noneO]),
        tuned: {
            cutoff: +tuned.toFixed(3),
            even: split(realE, noneE, tuned),
            odd: split(realO, noneO, tuned),
        },
        ...(fixed === undefined
            ? {}
            : { fixed: { cutoff: fixed, odd: split(realO, noneO, fixed) } }),
    };
}

const mean = (xs: number[]) => +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
const p90 = (xs: number[]) =>
    +[...xs].sort((a, b) => a - b)[Math.floor(0.9 * xs.length)].toFixed(1);

function report(rows: Row[]) {
    const minilm: Variant = { name: 'MiniLM (today)', score: (c) => c.mini, settings: true };
    const ce: Variant = { name: 'reranker', score: (c) => sigmoid(c.ce), settings: true };
    const ceRaw: Variant = {
        name: 'reranker, no settings re-rank',
        score: (c) => c.ce,
        settings: false,
    };
    const blendOf = (w: number): Variant => ({
        name: `blend ${w}·MiniLM + ${+(1 - w).toFixed(2)}·σ(reranker)`,
        score: (c) => w * c.mini + (1 - w) * sigmoid(c.ce),
        settings: true,
    });
    // σ flattens the logits that tell close candidates apart: also MiniLM plus a little raw logit
    const linearOf = (b: number): Variant => ({
        name: `MiniLM + ${b}·reranker logit`,
        score: (c) => c.mini + b * c.ce,
        settings: true,
    });

    const out: Record<string, unknown> = {};
    for (const set of ['text', 'image'] as const) {
        const all = rows.filter((r) => r.set === set);
        const real = all.filter((r) => r.ok.size > 0);
        const even = real.filter((_, i) => i % 2 === 0);
        const odd = real.filter((_, i) => i % 2 === 1);
        // Blend weights tuned on the even requests, reported on the odd
        const tune = (xs: number[], make: (x: number) => Variant) => {
            const onEven = Object.fromEntries(xs.map((x) => [x, accuracy(even, make(x)).top1]));
            return { onEven, chosen: make(xs.reduce((a, b) => (onEven[b] > onEven[a] ? b : a))) };
        };
        const sig = tune([0.1, 0.3, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95], blendOf);
        const lin = tune([0.002, 0.005, 0.01, 0.015, 0.02, 0.03, 0.05], linearOf);
        const blend = sig.chosen;
        const variants = [minilm, ce, ceRaw, blend, lin.chosen];
        const table = (rs: Row[]) =>
            Object.fromEntries(variants.map((v) => [v.name, accuracy(rs, v)]));
        out[set] = {
            inTop8: pct(
                real.filter((r) => r.cands.some((c) => r.ok.has(c.action.name))).length,
                real.length,
            ),
            top1OnEven: { sigmoidBlend: sig.onEven, linearBlend: lin.onEven },
            all: table(real),
            odd: table(odd),
            nearTwins: table(real.filter((r) => r.twin)),
            nearTwinsOdd: table(odd.filter((r) => r.twin)),
            outOfScope: {
                MiniLM: outOfScope(all, (c) => c.mini, FITS[set]),
                reranker: outOfScope(all, (c) => c.ce),
                blend: outOfScope(all, blend.score),
                linear: outOfScope(all, lin.chosen.score),
            },
            ms: {
                miniLM: {
                    mean: mean(all.map((r) => r.miniMs)),
                    p90: p90(all.map((r) => r.miniMs)),
                },
                rerankerModel: {
                    mean: mean(all.map((r) => r.ceMs)),
                    p90: p90(all.map((r) => r.ceMs)),
                },
                rerankerRoundTrip: {
                    mean: mean(all.map((r) => r.ceTripMs)),
                    p90: p90(all.map((r) => r.ceTripMs)),
                },
            },
            // What each fixes and breaks against today, first pick
            changes: {
                reranker: changes(real, minilm, ce),
                blend: changes(real, minilm, blend),
                linear: changes(real, minilm, lin.chosen),
            },
        };
    }
    return out;
}

function changes(rows: Row[], a: Variant, b: Variant) {
    const fixed: string[] = [];
    const broke: string[] = [];
    for (const r of rows) {
        const [x, y] = [order(r, a)[0], order(r, b)[0]];
        const line = `${r.text.slice(0, 70)} | ${[...r.ok][0]} | ${x} → ${y}`;
        if (!r.ok.has(x) && r.ok.has(y)) fixed.push(line);
        if (r.ok.has(x) && !r.ok.has(y)) broke.push(line);
    }
    return {
        fixed: fixed.length,
        broke: broke.length,
        fixedSample: fixed.slice(0, 25),
        brokeSample: broke.slice(0, 25),
    };
}

// ── Entry

export async function runRerankerBench() {
    await checkSearchModel({ warm: true });
    const status = useSearchModel.getState().status;
    if (status !== 'ready' && status !== 'preparing')
        return console.log(
            `MiniLM is not on this origin (${status}): stopped, nothing downloaded.`,
        );
    if (status !== 'ready')
        await new Promise<void>((resolve) => {
            const stop = useSearchModel.subscribe(
                (s) => s.status === 'ready' && (stop(), resolve()),
            );
        });
    await crossScores('warm up', ['load the model']); // download and load before timing
    const t0 = performance.now();
    const rows = await collectAll((s) => console.log(s));
    const out = { seconds: Math.round((performance.now() - t0) / 1000), ...report(rows) };
    // Kept so the scoring can change without re-running the models (rerankerReport)
    localStorage.setItem(SAVED, JSON.stringify(rows.map(slim)));
    Object.assign(window, { rerankerBench: out });
    console.log(JSON.stringify(out, null, 1));
    return out;
}

const SAVED = 'rerankerRows';
type SavedRow = Omit<Row, 'ok' | 'cands'> & {
    ok: string[];
    cands: { name: string; mini: number; ce: number }[];
};
const slim = (r: Row): SavedRow => ({
    ...r,
    ok: [...r.ok],
    cands: r.cands.map((c) => ({ name: c.action.name, mini: c.mini, ce: c.ce })),
});

/** The report again from the last run's saved scores, without the models. */
export async function rerankerReport() {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? '[]') as SavedRow[];
    const byName = new Map([...(await loadToolActions()), ...ACTIONS].map((a) => [a.name, a]));
    const rows = saved.map((r) => ({
        ...r,
        ok: new Set(r.ok),
        cands: r.cands.map((c) => ({ ...c, action: byName.get(c.name)! })),
    }));
    const out = report(rows);
    Object.assign(window, { rerankerBench: out });
    return out;
}
