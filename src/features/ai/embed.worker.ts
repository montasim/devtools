/// <reference lib="webworker" />
import { env, type FeatureExtractionPipeline, pipeline } from '@huggingface/transformers';

import { setupRuntime } from './runtime';
import { SEARCH_MODEL, type SearchItem, type WorkerIn, type WorkerOut } from './search-model';

setupRuntime(env);

const post = (message: WorkerOut) => self.postMessage(message);
const DIM = 384;

let extractor: Promise<FeatureExtractionPipeline> | null = null;
const load = () =>
    (extractor ??= pipeline('feature-extraction', SEARCH_MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p) => {
            if (p.status === 'progress_total')
                post({ type: 'progress', loaded: p.loaded, total: p.total });
        },
    }));

async function embed(texts: string[], prep = false) {
    const started = performance.now();
    const model = await load();
    const out = await model(texts, { pooling: 'mean', normalize: true });
    // Tokens read: the real ones, not the padding
    const mask = model.tokenizer(texts, { padding: true }).attention_mask.data as ArrayLike<
        number | bigint
    >;
    let tokens = 0;
    for (let i = 0; i < mask.length; i++) tokens += Number(mask[i]);
    post({ type: 'usage', tokens, ms: Math.round(performance.now() - started), prep });
    return out.data as Float32Array;
}

/**
 * Vectors for a list: read from this device's cache, else shipped with the app, else embedded once
 * here and cached (the catalogue ~20 s, the AI Workspace's examples longer).
 */
async function indexFor(
    items: SearchItem[],
    name: 'search-index' | 'examples-index',
    progress: (done: number, total: number) => void,
) {
    const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(SEARCH_MODEL + JSON.stringify(items)),
    );
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const key = `/${name}/${hex}`; // a changed list gets a new key
    const cache = await caches.open('devtools-search-index');
    const hit = await cache.match(key);
    if (hit) return new Float32Array(await hit.arrayBuffer());
    const shipped = await shippedVectors(name, hex, items.length);
    if (shipped) return shipped;

    const out = new Float32Array(items.length * DIM);
    const BATCH = 32;
    for (let i = 0; i < items.length; i += BATCH) {
        out.set(
            await embed(
                items.slice(i, i + BATCH).map((x) => x.text),
                true,
            ),
            i * DIM,
        );
        progress(Math.min(i + BATCH, items.length), items.length);
    }
    for (const old of await cache.keys())
        if (new URL(old.url).pathname.startsWith(`/${name}/`)) await cache.delete(old);
    await cache.put(key, new Response(out.buffer));
    return out;
}

/**
 * The list's vectors as embedded at build time (scripts/build-search-vectors.mjs), when they are
 * for this exact list; null otherwise, and the list is embedded here instead.
 */
async function shippedVectors(name: string, hex: string, rows: number) {
    try {
        const response = await fetch(`/ai/${name}.bin`);
        if (!response.ok) return null;
        const bytes = await response.arrayBuffer();
        const head = new DataView(bytes, 0, 40);
        const digest = [...new Uint8Array(bytes, 0, 32)]
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
        if (digest !== hex || head.getUint32(36, true) !== rows) return null;
        const scale = head.getFloat32(32, true);
        return Float32Array.from(new Int8Array(bytes, 40, rows * DIM), (v) => v * scale);
    } catch {
        return null;
    }
}

/** Vectors of texts ranked on the fly (Library items), kept while the worker lives. */
const seen = new Map<string, Float32Array>();
async function vectorsOf(texts: string[]) {
    if (seen.size > 20_000) seen.clear(); // pasted text can be long: don't keep it all
    const missing = [...new Set(texts.filter((t) => !seen.has(t)))];
    for (let i = 0; i < missing.length; i += 32) {
        const chunk = missing.slice(i, i + 32);
        const out = await embed(chunk);
        chunk.forEach((t, k) => seen.set(t, out.slice(k * DIM, (k + 1) * DIM)));
    }
    return texts.map((t) => seen.get(t)!);
}
const dot = (a: Float32Array, b: Float32Array, offset = 0) => {
    let s = 0;
    for (let d = 0; d < DIM; d++) s += a[d] * b[offset + d];
    return s;
};

let ids: string[] = [];
let vectors = new Float32Array(0);
let examples = new Float32Array(0);

self.onmessage = async ({ data }: MessageEvent<WorkerIn>) => {
    try {
        if (data.type === 'load') {
            await load();
            post({ type: 'loaded' });
        } else if (data.type === 'index') {
            ids = data.items.map((x) => x.id);
            vectors = await indexFor(data.items, 'search-index', (done, total) =>
                post({ type: 'indexing', done, total }),
            );
            post({ type: 'indexed' });
        } else if (data.type === 'examples') {
            examples = await indexFor(data.items, 'examples-index', (done, total) =>
                post({ type: 'examples-progress', done, total }),
            );
            post({ type: 'examples-ready' });
        } else if (data.type === 'match') {
            const q = await embed([data.text]);
            const tokens = (await load()).tokenizer(data.text).input_ids.dims.at(-1) ?? 0;
            const scores = new Float32Array(examples.length / DIM);
            for (let row = 0; row < scores.length; row++) scores[row] = dot(q, examples, row * DIM);
            self.postMessage(
                { type: 'scores', seq: data.seq, scores, tokens } satisfies WorkerOut,
                [scores.buffer],
            );
        } else if (data.type === 'embed') {
            const rows = await vectorsOf(data.texts);
            const flat = new Float32Array(rows.length * DIM);
            rows.forEach((row, i) => flat.set(row, i * DIM));
            self.postMessage(
                { type: 'vectors', seq: data.seq, vectors: flat } satisfies WorkerOut,
                [flat.buffer],
            );
        } else if (data.type === 'rank') {
            const [q] = await vectorsOf([data.text]);
            const items = await vectorsOf(data.items.map((x) => x.text));
            const hits = data.items.map((x, i) => ({ id: x.id, score: dot(q, items[i]) }));
            post({ type: 'results', seq: data.seq, hits });
        } else {
            const q = await embed([data.text]);
            // Vectors are normalized, so the dot product is the cosine similarity
            const hits = ids.map((id, row) => ({ id, score: dot(q, vectors, row * DIM) }));
            hits.sort((a, b) => b.score - a.score);
            post({ type: 'results', seq: data.seq, hits: hits.slice(0, 12) });
        }
    } catch (e) {
        post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    }
};
