/**
 * ⌘K search by meaning: a small sentence-embedding model that runs on this device, in a worker.
 * Nothing typed is sent anywhere; only the model and its runtime are downloaded, once, and the
 * browser keeps them (Cache API, "transformers-cache").
 */
export const SEARCH_MODEL = 'Xenova/all-MiniLM-L6-v2';
/** Model (23 MB) and tokenizer (0.7 MB); the 14 MB runtime is shared with other models. */
export const SEARCH_MODEL_MB = 24;

export interface SearchItem {
    id: string;
    text: string;
}
export interface Hit {
    id: string;
    score: number;
}

export type WorkerIn =
    | { type: 'load' }
    | { type: 'index'; items: SearchItem[] }
    | { type: 'query'; seq: number; text: string }
    | { type: 'rank'; seq: number; text: string; items: SearchItem[] }
    | { type: 'embed'; seq: number; texts: string[] }
    /** The example requests the AI Workspace matches against, embedded once and cached. */
    | { type: 'examples'; items: SearchItem[] }
    /** The text's closeness to every example, in the order they were given. */
    | { type: 'match'; seq: number; text: string };
export type WorkerOut =
    | { type: 'progress'; loaded: number; total: number }
    | { type: 'loaded' }
    | { type: 'indexing'; done: number; total: number }
    | { type: 'indexed' }
    | { type: 'results'; seq: number; hits: Hit[] }
    /** One 384-number row per text, normalized. */
    | { type: 'vectors'; seq: number; vectors: Float32Array }
    | { type: 'examples-progress'; done: number; total: number }
    | { type: 'examples-ready' }
    /** `tokens`: how many the model read from the text. */
    | { type: 'scores'; seq: number; scores: Float32Array; tokens: number }
    /** The model read `tokens` in `ms`; `prep` when it was preparing a list, not answering. */
    | { type: 'usage'; tokens: number; ms: number; prep: boolean }
    | { type: 'error'; message: string };
