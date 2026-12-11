import type { env as Env } from '@huggingface/transformers';

/** Where Transformers.js keeps model and runtime files (its default Cache API name). */
export const MODEL_CACHE = 'transformers-cache';

/** The ONNX runtime's files, shared by every Transformers.js model. */
export const isRuntimeFile = (url: string) => url.includes('onnxruntime-web');
export const RUNTIME_MB = 14;

// Browsers can refuse one Cache API entry of a few hundred MB ("Unexpected internal error"), so
// larger files are kept as parts under a marker entry that has no body
const PART = 100e6;
const partKey = (key: string, i: number) => `${key}${key.includes('?') ? '&' : '?'}part=${i}`;

/** MODEL_CACHE for Transformers.js, keeping files over 100 MB in parts. */
export const splitCache = {
    async match(key: string) {
        const cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(key);
        const parts = Number(hit?.headers.get('x-parts'));
        if (!hit || !parts) return hit;
        const blobs: Blob[] = [];
        for (let i = 0; i < parts; i++) {
            const part = await cache.match(partKey(key, i));
            if (!part) return undefined; // a part went missing: download it again
            blobs.push(await part.blob());
        }
        const headers = new Headers(hit.headers);
        headers.delete('x-parts');
        headers.set('content-length', String(blobs.reduce((n, b) => n + b.size, 0)));
        return new Response(new Blob(blobs), { headers });
    },
    async put(key: string, response: Response) {
        try {
            const cache = await caches.open(MODEL_CACHE);
            const body = await response.blob();
            if (body.size <= PART)
                return await cache.put(key, new Response(body, { headers: response.headers }));
            const parts = Math.ceil(body.size / PART);
            for (let i = 0; i < parts; i++)
                await cache.put(
                    partKey(key, i),
                    new Response(body.slice(i * PART, (i + 1) * PART)),
                );
            const headers = new Headers(response.headers);
            headers.set('x-parts', String(parts));
            await cache.put(key, new Response(null, { headers })); // last, so a half-stored file isn't found
        } catch (e) {
            console.warn(
                'Couldn’t keep a model file on this device; it downloads again next time.',
                e,
            );
        }
    },
};

/** Worker-side setup shared by every model worker. */
export function setupRuntime(env: typeof Env) {
    env.allowLocalModels = false;
    env.useCustomCache = true;
    env.customCache = splitCache;
    // The plain SIMD runtime (14 MB) is enough on the CPU; the default asyncify build (27 MB) is for WebGPU
    const onnx = env.backends.onnx;
    const ortVersion = onnx.versions?.web;
    if (onnx.wasm && ortVersion) {
        const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/ort-wasm-simd-threaded`;
        onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
    }
}
