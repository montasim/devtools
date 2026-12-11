/// <reference lib="webworker" />
/**
 * Dev-only: the cross-encoder reranker the stage-2 bench measures (docs/reranker-bench.md). It reads
 * the request together with each candidate's text and gives one relevance logit per pair. Loaded
 * like the app's MiniLM worker (Transformers.js, q8, WASM, the shared runtime setup).
 */
import {
    AutoModelForSequenceClassification,
    AutoTokenizer,
    env,
    type PreTrainedModel,
    type PreTrainedTokenizer,
} from '@huggingface/transformers';

import { setupRuntime } from '@/features/ai/runtime';

const RERANK_MODEL = 'Xenova/ms-marco-MiniLM-L-6-v2';

export type RerankIn = { seq: number; query: string; docs: string[] };
export type RerankOut =
    | { type: 'progress'; loaded: number; total: number }
    | { type: 'scores'; seq: number; scores: number[]; ms: number }
    | { type: 'error'; seq: number; message: string };

setupRuntime(env);
const post = (m: RerankOut) => self.postMessage(m);

let loaded: Promise<[PreTrainedTokenizer, PreTrainedModel]> | null = null;
const load = () =>
    (loaded ??= Promise.all([
        AutoTokenizer.from_pretrained(RERANK_MODEL),
        AutoModelForSequenceClassification.from_pretrained(RERANK_MODEL, {
            dtype: 'q8',
            device: 'wasm',
            progress_callback: (p) => {
                if (p.status === 'progress_total')
                    post({ type: 'progress', loaded: p.loaded, total: p.total });
            },
        }),
    ]));

self.onmessage = async ({ data }: MessageEvent<RerankIn>) => {
    try {
        const [tokenizer, model] = await load();
        const t0 = performance.now();
        const inputs = tokenizer(new Array<string>(data.docs.length).fill(data.query), {
            text_pair: data.docs,
            padding: true,
            truncation: true,
        });
        const { logits } = (await model(inputs)) as { logits: { data: Float32Array } };
        post({
            type: 'scores',
            seq: data.seq,
            scores: [...logits.data],
            ms: performance.now() - t0,
        });
    } catch (e) {
        post({ type: 'error', seq: data.seq, message: e instanceof Error ? e.message : String(e) });
    }
};
