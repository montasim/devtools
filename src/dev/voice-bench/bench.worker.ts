/// <reference lib="webworker" />
import { env, pipeline } from '@huggingface/transformers';

import { setupRuntime } from '@/features/ai/runtime';

setupRuntime(env);

export type BenchIn =
    | { type: 'load'; repo: string; dtype: Record<string, string> }
    | { type: 'run'; audio: Float32Array; options: Record<string, unknown> }
    | { type: 'free' };
export type BenchOut =
    | { type: 'loaded'; ms: number }
    | { type: 'progress'; loaded: number; total: number }
    | { type: 'ran'; text: string; ms: number }
    | { type: 'freed' }
    | { type: 'error'; message: string };

type Asr = ((
    audio: Float32Array,
    options?: Record<string, unknown>,
) => Promise<{ text: string }>) & {
    dispose: () => Promise<void>;
};
let asr: Asr | undefined;
const post = (m: BenchOut) => self.postMessage(m);

self.onmessage = async ({ data }: MessageEvent<BenchIn>) => {
    try {
        if (data.type === 'load') {
            const t = performance.now();
            asr = (await pipeline('automatic-speech-recognition', data.repo, {
                dtype: data.dtype as never,
                device: 'wasm',
                progress_callback: (p: { status: string; loaded?: number; total?: number }) => {
                    if (p.status === 'progress_total')
                        post({ type: 'progress', loaded: p.loaded!, total: p.total! });
                },
            })) as unknown as Asr;
            post({ type: 'loaded', ms: performance.now() - t });
        } else if (data.type === 'run') {
            const t = performance.now();
            const out = await asr!(data.audio, data.options);
            post({ type: 'ran', text: out.text, ms: performance.now() - t });
        } else {
            await asr?.dispose();
            asr = undefined;
            post({ type: 'freed' });
        }
    } catch (e) {
        post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    }
};
