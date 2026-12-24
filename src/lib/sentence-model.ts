import type { FeatureExtractionPipeline, ProgressInfo } from '@huggingface/transformers';

import { DIM } from '@/lib/meaning';
import { keepLargeFiles } from '@/lib/model-cache';
import { inModelCache, type ModelNeed } from '@/lib/model-consent';
import { markModelUsed } from '@/lib/model-storage';

export const SENTENCE_MODEL = 'Xenova/all-MiniLM-L6-v2';

export const MEANING_NEED: ModelNeed = {
    id: SENTENCE_MODEL,
    name: 'meaning model',
    size: 'about 23 MB',
    present: () => inModelCache(`/${SENTENCE_MODEL}/`),
};

let extractor: Promise<FeatureExtractionPipeline> | undefined;
let report: (done: number, total: number) => void = () => undefined;

const load = () =>
    (extractor ??= import('@huggingface/transformers').then(({ env, pipeline }) => {
        env.allowLocalModels = false;
        keepLargeFiles(env);
        const onnx = env.backends.onnx;
        const version = onnx.versions?.web;
        if (onnx.wasm && version) {
            const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/ort-wasm-simd-threaded`;
            onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
        }
        return pipeline('feature-extraction', SENTENCE_MODEL, {
            dtype: 'q8',
            device: 'wasm',
            progress_callback: (info: ProgressInfo) => {
                if (info.status === 'progress_total') report(info.loaded, info.total);
            },
        });
    })).catch((cause: unknown) => {
        extractor = undefined;
        throw cause;
    });

export async function embedSentences(
    texts: string[],
    progress: (done: number, total: number) => void,
) {
    report = progress;
    const model = await load();
    markModelUsed(SENTENCE_MODEL);
    const out = new Float32Array(texts.length * DIM);
    for (let i = 0; i < texts.length; i += 32) {
        const batch = await model(texts.slice(i, i + 32), { pooling: 'mean', normalize: true });
        out.set(batch.data as Float32Array, i * DIM);
    }
    return out;
}
