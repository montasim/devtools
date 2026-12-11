import { create } from 'zustand';

import { catalogueSearchItems } from './catalogue-items';
import { cacheBytes, dropModelFiles } from './model-cache';
import { recordModelUse } from './model-stats';
import { MODEL_CACHE, RUNTIME_MB } from './runtime';
import {
    type Hit,
    SEARCH_MODEL,
    SEARCH_MODEL_MB,
    type SearchItem,
    type WorkerIn,
    type WorkerOut,
} from './search-model';

export { SEARCH_MODEL, SEARCH_MODEL_MB } from './search-model';
export type { Hit, SearchItem } from './search-model';

export type ModelStatus =
    | 'unknown' // not checked yet
    | 'unsupported'
    | 'absent' // not downloaded: offer it
    | 'downloaded' // on this device, not loaded (⌘K loads it when opened)
    | 'downloading'
    | 'preparing' // loading it and reading the tool list
    | 'ready'
    | 'error';

interface State {
    status: ModelStatus;
    /** 0–1 while downloading or preparing. */
    progress: number;
    error?: string;
}

export const useSearchModel = create<State>()(() => ({ status: 'unknown', progress: 0 }));
const set = (s: Partial<State>) => useSearchModel.setState(s);

const INDEX_CACHE = 'devtools-search-index';
const isModelFile = (url: string) => url.includes(SEARCH_MODEL);

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { kind: WorkerIn['type']; resolve: (hits: Hit[]) => void }>();

/** Tokens the model has read from AI Workspace requests. */
const requestUsage = { tokens: 0 };

/** Starts measuring one reply: call the result when it is ready, for its time and tokens read. */
export function measureReply() {
    const started = performance.now();
    const tokens = requestUsage.tokens;
    return () => ({
        ms: performance.now() - started,
        tokens: requestUsage.tokens - tokens || undefined,
    });
}

const scoreWaits = new Map<number, (scores: Float32Array | null) => void>();
/** The AI Workspace's examples: idle, being embedded (0–1), or ready to match against. */
export const useExampleIndex = create<{
    status: 'idle' | 'building' | 'ready';
    progress: number;
}>()(() => ({ status: 'idle', progress: 0 }));

const vectorWaits = new Map<
    number,
    { resolve: (v: Float32Array) => void; reject: (e: Error) => void }
>();

function stop() {
    worker?.terminate();
    worker = null;
    vectorWaits.forEach((w) => w.reject(new Error('The search model stopped')));
    vectorWaits.clear();
    pending.forEach((p) => p.resolve([]));
    pending.clear();
    scoreWaits.forEach((resolve) => resolve(null));
    scoreWaits.clear();
    useExampleIndex.setState({ status: 'idle', progress: 0 });
}

function start(downloading: boolean) {
    if (worker) return;
    set({ status: downloading ? 'downloading' : 'preparing', progress: 0, error: undefined });
    const w = new Worker(new URL('./embed.worker.ts', import.meta.url), { type: 'module' });
    worker = w;
    const fail = (message: string) => {
        if (worker !== w) return;
        stop();
        set({ status: 'error', error: message });
    };
    w.onerror = (e) => fail(e.message || 'The search model could not start');
    w.onmessage = ({ data }: MessageEvent<WorkerOut>) => {
        switch (data.type) {
            case 'progress':
                if (downloading && data.total) set({ progress: data.loaded / data.total });
                break;
            case 'loaded':
                set({ status: 'preparing', progress: 0 });
                w.postMessage({ type: 'index', items: catalogueSearchItems() } satisfies WorkerIn);
                break;
            case 'indexing':
                set({ progress: data.done / data.total });
                break;
            case 'indexed':
                set({ status: 'ready', progress: 1 });
                break;
            case 'results':
                pending.get(data.seq)?.resolve(data.hits);
                pending.delete(data.seq);
                break;
            case 'examples-progress':
                useExampleIndex.setState({ progress: data.done / data.total });
                break;
            case 'examples-ready':
                useExampleIndex.setState({ status: 'ready', progress: 1 });
                break;
            case 'scores':
                requestUsage.tokens += data.tokens;
                scoreWaits.get(data.seq)?.(data.scores);
                scoreWaits.delete(data.seq);
                break;
            case 'vectors':
                vectorWaits.get(data.seq)?.resolve(data.vectors);
                vectorWaits.delete(data.seq);
                break;
            case 'usage':
                recordModelUse('search', {
                    tokens: data.tokens,
                    ms: data.ms,
                    where: data.prep ? 'Preparing search' : undefined,
                });
                break;
            case 'error':
                fail(data.message);
        }
    };
    w.postMessage({ type: 'load' } satisfies WorkerIn);
}

/**
 * Is the model on this device? `warm` (⌘K) also loads it, without asking, so it is ready to use;
 * Settings only wants to know.
 */
export async function checkSearchModel({ warm }: { warm: boolean }) {
    const { status } = useSearchModel.getState();
    if (status === 'downloaded' && warm) return start(false);
    if (status !== 'unknown') return;
    if (
        typeof Worker === 'undefined' ||
        typeof WebAssembly === 'undefined' ||
        !('caches' in self)
    ) {
        set({ status: 'unsupported' });
        return;
    }
    const keys = await (await caches.open(MODEL_CACHE)).keys();
    const cached = keys.some((r) => r.url.includes(SEARCH_MODEL) && r.url.endsWith('.onnx'));
    if (useSearchModel.getState().status !== 'unknown') return; // a download started meanwhile
    if (!cached) set({ status: 'absent' });
    else if (warm) start(false);
    else set({ status: 'downloaded' });
}

/** The user agreed to download it. */
export function downloadSearchModel() {
    void navigator.storage?.persist?.(); // so a low-disk clean-up doesn't silently drop it
    start(true);
}

/** MB the search download takes: the model, plus the shared runtime when it isn't here yet. */
export const searchDownloadMb = (runtime: boolean | undefined) =>
    SEARCH_MODEL_MB + (runtime ? 0 : RUNTIME_MB);

/** Deletes the model and the saved tool list from this device (the runtime too, when no model needs it). */
export async function removeSearchModel() {
    stop();
    await dropModelFiles(isModelFile);
    await caches.delete(INDEX_CACHE);
    void (await import('./models')).checkRuntime();
    set({ status: 'absent', progress: 0, error: undefined });
}

/** Bytes the model and the saved tool list take on this device (the shared runtime is counted apart). */
export async function searchModelBytes() {
    return (await cacheBytes(MODEL_CACHE, isModelFile)) + (await cacheBytes(INDEX_CACHE));
}

/** Sends a query; an older one of the same kind still waiting resolves to [] (⌘K and Library don't cancel each other). */
function ask(message: (seq: number) => WorkerIn): Promise<Hit[]> {
    if (!worker || useSearchModel.getState().status !== 'ready') return Promise.resolve([]);
    const id = ++seq;
    const out = message(id);
    for (const [old, p] of pending)
        if (p.kind === out.type) {
            p.resolve([]);
            pending.delete(old);
        }
    return new Promise((resolve) => {
        pending.set(id, { kind: out.type, resolve });
        worker?.postMessage(out);
    });
}

/** Catalogue ids ranked by how close they are to the text in meaning. Older queries resolve to []. */
export const searchByMeaning = (text: string) => ask((seq) => ({ type: 'query', seq, text }));

/**
 * Normalized vectors for the texts, one 384-number row each. Starts the model if it is on the
 * device, or downloads it when it isn't (call only after the person agreed to the download).
 */
export function embedTexts(texts: string[]): Promise<Float32Array> {
    const { status } = useSearchModel.getState();
    if (!worker) {
        if (status === 'absent' || status === 'error') void navigator.storage?.persist?.();
        start(status === 'absent' || status === 'error');
    }
    const id = ++seq;
    return new Promise((resolve, reject) => {
        vectorWaits.set(id, { resolve, reject });
        worker?.postMessage({ type: 'embed', seq: id, texts } satisfies WorkerIn);
    });
}

/** Embeds the AI Workspace's example requests (cached after the first time); once per worker. */
export function indexExamples(items: SearchItem[]) {
    if (!worker || useSearchModel.getState().status !== 'ready') return;
    if (useExampleIndex.getState().status !== 'idle') return;
    useExampleIndex.setState({ status: 'building', progress: 0 });
    worker.postMessage({ type: 'examples', items } satisfies WorkerIn);
}

/** The text's closeness to each example, in indexExamples' order; null until they are ready. */
export async function matchExamples(text: string): Promise<Float32Array | null> {
    // While they're being learnt (the first request), wait: answering without them is often wrong
    if (useExampleIndex.getState().status === 'building')
        await new Promise<void>((resolve) => {
            const off = useExampleIndex.subscribe(({ status }) => {
                if (status === 'building') return;
                off();
                resolve();
            });
        });
    if (!worker || useExampleIndex.getState().status !== 'ready') return null;
    const id = ++seq;
    return new Promise((resolve) => {
        scoreWaits.set(id, resolve);
        worker?.postMessage({ type: 'match', seq: id, text } satisfies WorkerIn);
    });
}

/** Every item with its closeness in meaning to the text (unsorted; Library search). */
export const rankByMeaning = (text: string, items: SearchItem[]) =>
    ask((seq) => ({ type: 'rank', seq, text, items }));
