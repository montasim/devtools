import type { AutomaticSpeechRecognitionPipeline, ProgressInfo } from '@huggingface/transformers';

import { keepLargeFiles } from '@/lib/model-cache';
import { VOICE_MODEL } from '@/lib/voice-model';

let model: Promise<AutomaticSpeechRecognitionPipeline> | undefined;

const load = () =>
    (model ??= import('@huggingface/transformers').then(({ env, pipeline }) => {
        env.allowLocalModels = false;
        keepLargeFiles(env);
        const onnx = env.backends.onnx;
        const version = onnx.versions?.web;
        if (onnx.wasm && version) {
            const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/ort-wasm-simd-threaded`;
            onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
        }
        return pipeline('automatic-speech-recognition', VOICE_MODEL, {
            dtype: 'q8',
            device: 'wasm',
            progress_callback: (info: ProgressInfo) => {
                if (info.status === 'progress_total')
                    postMessage({ type: 'progress', done: info.loaded, total: info.total });
            },
        }) as Promise<AutomaticSpeechRecognitionPipeline>;
    })).catch((cause: unknown) => {
        model = undefined;
        throw cause;
    });

self.onmessage = async (
    event: MessageEvent<{ seq: number; audio: Float32Array | null; maxTokens: number }>,
) => {
    const { seq, audio, maxTokens } = event.data;
    try {
        const run = await load();
        if (!audio) return postMessage({ type: 'text', seq, text: '' });
        const out = await run(audio, { max_new_tokens: maxTokens });
        const text = (Array.isArray(out) ? out[0] : out)?.text ?? '';
        postMessage({ type: 'text', seq, text });
    } catch (cause) {
        postMessage({
            type: 'error',
            seq,
            message: cause instanceof Error ? cause.message : String(cause),
        });
    }
};
