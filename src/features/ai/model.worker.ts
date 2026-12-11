/// <reference lib="webworker" />
import { env, pipeline, RawImage } from '@huggingface/transformers';

import type { ModelWorkerIn, ModelWorkerOut, RawPixels } from './models';
import { setupRuntime } from './runtime';

setupRuntime(env);

const post = (message: ModelWorkerOut, transfer: Transferable[] = []) =>
    self.postMessage(message, transfer);

type Run = ((input: unknown, options?: Record<string, unknown>) => Promise<unknown>) & {
    tokenizer?: (text: string) => { input_ids: { dims: number[] } };
};
const pipes = new Map<string, Promise<Run>>();
function load(repo: string, task: string, dtype: string) {
    let pipe = pipes.get(repo);
    if (!pipe) {
        pipe = pipeline(task as 'image-to-image', repo, {
            dtype: dtype as 'q8',
            device: 'wasm',
            progress_callback: (p) => {
                if (p.status === 'progress_total')
                    post({ type: 'progress', repo, loaded: p.loaded, total: p.total });
            },
        }) as unknown as Promise<Run>;
        pipes.set(repo, pipe);
        pipe.catch(() => pipes.delete(repo));
    }
    return pipe;
}

const pixels = (image: RawImage): RawPixels => ({
    width: image.width,
    height: image.height,
    channels: image.channels,
    data: new Uint8ClampedArray(image.data),
});

/** Images and depth maps become plain pixels the page can draw; text results pass as they are. */
function plain(out: unknown): unknown {
    if (out instanceof RawImage) return pixels(out);
    if (Array.isArray(out)) return out.map(plain);
    if (out && typeof out === 'object' && 'depth' in out && out.depth instanceof RawImage)
        return pixels(out.depth);
    return out;
}

self.onmessage = async ({ data }: MessageEvent<ModelWorkerIn>) => {
    const { seq, repo, task, dtype } = data;
    try {
        const run = await load(repo, task, dtype);
        if (data.type === 'load') return post({ type: 'done', seq, result: null });
        const input = data.input instanceof Blob ? await RawImage.fromBlob(data.input) : data.input;
        const result = plain(await run(input, data.options));
        // Speech and translation models write text: count its tokens (image models have none)
        const text =
            (result as { text?: unknown } | null)?.text ??
            (result as { translation_text?: unknown }[] | null)?.[0]?.translation_text;
        const tokens =
            typeof text === 'string' && run.tokenizer
                ? (run.tokenizer(text).input_ids.dims.at(-1) ?? 0)
                : undefined;
        const transfer = [result, ...(Array.isArray(result) ? result : [])]
            .map((r) => (r as RawPixels | null)?.data?.buffer)
            .filter((b): b is ArrayBuffer => b instanceof ArrayBuffer);
        post({ type: 'done', seq, result, tokens }, transfer);
    } catch (e) {
        post({ type: 'error', seq, message: e instanceof Error ? e.message : String(e) });
    }
};
