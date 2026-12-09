import type { env as Env } from '@huggingface/transformers';

/** Where Transformers.js keeps model and runtime files (its default Cache API name). */
export const MODEL_CACHE = 'transformers-cache';

/** The ONNX runtime's files, shared by every Transformers.js model. */
export const isRuntimeFile = (url: string) => url.includes('onnxruntime-web');
export const RUNTIME_MB = 14;

/** Worker-side setup shared by every model worker. */
export function setupRuntime(env: typeof Env) {
    env.allowLocalModels = false;
    // The plain SIMD runtime (14 MB) is enough on the CPU; the default asyncify build (27 MB) is for WebGPU
    const onnx = env.backends.onnx;
    const ortVersion = onnx.versions?.web;
    if (onnx.wasm && ortVersion) {
        const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/ort-wasm-simd-threaded`;
        onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
    }
}
