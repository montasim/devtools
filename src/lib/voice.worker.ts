import type { AutomaticSpeechRecognitionPipeline, ProgressInfo } from '@huggingface/transformers';

import { keepLargeFiles } from '@/lib/model-cache';
import type { HeardPart, VoiceOptions } from '@/lib/voice-model';

const models = new Map<string, Promise<AutomaticSpeechRecognitionPipeline>>();

async function open(name: string) {
    const { env, pipeline } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    keepLargeFiles(env);
    const onnx = env.backends.onnx;
    const version = onnx.versions?.web;
    if (onnx.wasm && version) {
        const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/ort-wasm-simd-threaded`;
        onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
    }
    return (await pipeline('automatic-speech-recognition', name, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info: ProgressInfo) => {
            if (info.status === 'progress_total')
                postMessage({ type: 'progress', done: info.loaded, total: info.total });
        },
    })) as AutomaticSpeechRecognitionPipeline;
}

function load(name: string) {
    const known = models.get(name);
    if (known) return known;
    const opened = open(name);
    models.set(name, opened);
    opened.catch(() => models.delete(name));
    return opened;
}

type LanguageConfig = { lang_to_id?: Record<string, number>; decoder_start_token_id?: number };
type Scores = { logits: { data: ArrayLike<number>; dims: number[] } };

async function languageOf(run: AutomaticSpeechRecognitionPipeline, audio: Float32Array) {
    const { Tensor } = await import('@huggingface/transformers');
    const config = run.model.generation_config as LanguageConfig | null;
    const ids = Object.entries(config?.lang_to_id ?? {});
    const start = config?.decoder_start_token_id;
    if (!ids.length || start === undefined) return 'en';
    const { input_features } = (await run.processor(audio)) as { input_features: unknown };
    const { logits } = (await run.model({
        input_features,
        decoder_input_ids: new Tensor('int64', [BigInt(start)], [1, 1]),
    })) as Scores;
    const offset = logits.data.length - (logits.dims.at(-1) ?? 0);
    const score = (id: number) => logits.data[offset + id] ?? -Infinity;
    const [best] = ids.reduce((top, one) => (score(one[1]) > score(top[1]) ? one : top));
    return best.replace(/[<|>]/g, '');
}

self.onmessage = async (
    event: MessageEvent<{
        seq: number;
        model: string;
        audio: Float32Array | null;
        options: VoiceOptions;
    }>,
) => {
    const { seq, model, audio, options } = event.data;
    try {
        const run = await load(model);
        if (!audio) return postMessage({ type: 'text', seq, text: '', parts: [] });
        const started = performance.now();
        const { detect, ...rest } = options;
        const language = detect ? await languageOf(run, audio) : rest.language;
        const out = await run(audio, { ...rest, ...(language ? { language } : {}) });
        const heard = Array.isArray(out) ? out[0] : out;
        const parts = (
            (heard?.chunks ?? []) as { text: string; timestamp: HeardPart['time'] }[]
        ).map((part): HeardPart => ({ text: part.text, time: part.timestamp }));
        const text = heard?.text ?? '';
        const ms = performance.now() - started;
        const tokens = run.tokenizer.encode(text, { add_special_tokens: false }).length;
        postMessage({ type: 'text', seq, text, parts, language, ms, tokens });
    } catch (cause) {
        postMessage({
            type: 'error',
            seq,
            message: cause instanceof Error ? cause.message : String(cause),
        });
    }
};
