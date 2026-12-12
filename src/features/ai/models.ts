import { create } from 'zustand';

import {
    cacheBytes,
    downloadToCache,
    dropModelFiles,
    inCache,
    runtimeOnDevice,
} from './model-cache';
import { readSetting } from '@/features/settings/app-settings';

import { recordModelUse, useModelStats } from './model-stats';
import { MODEL_CACHE, RUNTIME_MB } from './runtime';
import type { ModelStatus } from './semantic-search';

/**
 * The on-device models besides search. Each downloads only after the person presses a button that
 * names its size, then stays on the device until removed in Settings. Transformers.js models share
 * one 14 MB runtime, so a second one costs less; the others keep their files in their own cache.
 */
interface Base {
    name: string;
    /** What it does, for Settings. */
    about: string;
    /** The model behind it (Settings tooltip). */
    credit: string;
    /** Download size without the shared runtime. */
    mb: number;
}
type Transformers = Base & {
    kind: 'transformers';
    repo: string;
    task: string;
    /** Weights to load; q8 unless full precision is faster for this model on the CPU. */
    dtype?: 'q8' | 'fp32';
};
type Files = Base & { kind: 'files'; cache: string; files: () => Promise<string[]> };
export type ModelInfo = Transformers | Files;

export const MODELS = {
    face: {
        kind: 'files',
        name: 'Face finder',
        about: 'Mark every face to blur in image redaction',
        credit: 'MediaPipe BlazeFace',
        mb: 16,
        cache: 'devtools-face-model',
        files: async () => (await import('./face-model')).FACE_FILES,
    },
    ocr: {
        kind: 'files',
        name: 'Text reader',
        about: 'Read English text in images',
        credit: 'Tesseract (LSTM, English)',
        mb: 7,
        cache: 'devtools-ocr-model',
        files: async () => (await import('./ocr')).OCR_FILES,
    },
    ocria: {
        kind: 'files',
        name: 'Document reader',
        about: 'Read scanned PDF pages in Latin, CJK, Arabic, Hebrew and 17 more scripts',
        credit: 'OCRia-nano-1.5 by LlamaIndex',
        mb: 52,
        cache: 'devtools-ocria-model',
        files: async () => (await import('./ocria-files')).OCRIA_FILES,
    },
    cutout: {
        kind: 'transformers',
        name: 'Background remover',
        about: 'Cut people out of photos',
        credit: 'MODNet',
        mb: 7,
        repo: 'Xenova/modnet',
        task: 'background-removal',
    },
    depth: {
        kind: 'transformers',
        name: 'Depth reader',
        about: 'Blur photo backgrounds like a portrait lens',
        credit: 'Depth Anything V2 (small)',
        mb: 27,
        repo: 'onnx-community/depth-anything-v2-small',
        task: 'depth-estimation',
    },
    upscale: {
        kind: 'transformers',
        name: 'Image upscaler',
        about: 'Enlarge small images 2× with sharper detail',
        credit: 'Swin2SR (lightweight, 2×)',
        mb: 8,
        repo: 'Xenova/swin2SR-lightweight-x2-64',
        task: 'image-to-image',
        dtype: 'fp32',
    },
    speech: {
        kind: 'transformers',
        name: 'Speech to text',
        about: 'Transcribe audio and video',
        credit: 'Whisper tiny (multilingual)',
        mb: 41,
        repo: 'onnx-community/whisper-tiny',
        task: 'automatic-speech-recognition',
    },
    // Spoken requests: English, short. Measured in src/dev/voice-bench (docs/voice-bench.md): 10× faster than Whisper base at about its accuracy
    voice: {
        kind: 'transformers',
        name: 'Voice typing',
        about: 'Speak requests and searches (English)',
        credit: 'Moonshine base (English)',
        mb: 63,
        repo: 'onnx-community/moonshine-base-ONNX',
        task: 'automatic-speech-recognition',
    },
    // Used only when the browser's own Translator API can't do the language pair (translate.ts)
    translate: {
        kind: 'transformers',
        name: 'Translator',
        about: 'Translate text between 34 languages when the browser can’t',
        credit: 'M2M100 418M',
        mb: 632,
        repo: 'Xenova/m2m100_418M',
        task: 'translation',
    },
} satisfies Record<string, ModelInfo>;
export type ModelId = keyof typeof MODELS;
export const MODEL_IDS = Object.keys(MODELS) as ModelId[];
const info = (id: ModelId): ModelInfo => MODELS[id];

interface ModelState {
    status: ModelStatus;
    /** 0–1 while downloading. */
    progress: number;
    error?: string;
}
interface State {
    models: Record<ModelId, ModelState>;
    /** Is the shared Transformers.js runtime on this device? (undefined until checked) */
    runtime?: boolean;
}
export const useModels = create<State>()(() => ({
    models: Object.fromEntries(
        MODEL_IDS.map((id) => [id, { status: 'unknown', progress: 0 }]),
    ) as State['models'],
}));
const setModel = (id: ModelId, s: Partial<ModelState>) =>
    useModels.setState((old) => ({ models: { ...old.models, [id]: { ...old.models[id], ...s } } }));
export const useModel = (id: ModelId) => useModels((s) => s.models[id]);
export const onDevice = (status: ModelStatus) => status === 'downloaded' || status === 'ready';

const supported = () =>
    typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && 'caches' in self;

const modelFile = (m: Transformers) => (url: string) => url.includes(`/${m.repo}/`);
const refreshRuntime = async () => useModels.setState({ runtime: await runtimeOnDevice() });
/** Learn whether the shared runtime is here, so download sizes can leave it out. */
export const checkRuntime = () => ('caches' in self ? refreshRuntime() : Promise.resolve());

/** Is the model on this device? Never downloads. */
export async function checkModel(id: ModelId) {
    if (useModels.getState().models[id].status !== 'unknown') return;
    if (!supported()) return setModel(id, { status: 'unsupported' });
    const m = info(id);
    const here =
        m.kind === 'files'
            ? (
                  await Promise.all(
                      // cache keys are absolute; same-origin files (OCR) are listed as paths
                      (await m.files()).map((url) =>
                          inCache(m.cache, (u) => u === new URL(url, location.href).href),
                      ),
                  )
              ).every(Boolean)
            : await inCache(MODEL_CACHE, (u) => modelFile(m)(u) && u.endsWith('.onnx'));
    if (m.kind === 'transformers') await refreshRuntime();
    if (useModels.getState().models[id].status !== 'unknown') return; // a download started meanwhile
    setModel(id, { status: here ? 'downloaded' : 'absent' });
}

/** MB the next download takes: the model, plus the shared runtime when it isn't here yet. */
export function downloadMb(id: ModelId, runtime = useModels.getState().runtime) {
    const m = info(id);
    return m.mb + (m.kind === 'transformers' && runtime !== true ? RUNTIME_MB : 0);
}

// One worker runs every Transformers.js model; requests are answered by sequence number
let worker: Worker | null = null;
let seq = 0;
const waits = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
const downloading = new Map<string, ModelId>();

export interface RawPixels {
    width: number;
    height: number;
    channels: number;
    data: Uint8ClampedArray;
}
export type ModelWorkerIn =
    | { type: 'load'; seq: number; repo: string; task: string; dtype: string }
    | {
          type: 'run';
          seq: number;
          repo: string;
          task: string;
          dtype: string;
          input: Blob | Float32Array | string;
          options?: Record<string, unknown>;
      };
export type ModelWorkerOut =
    | { type: 'progress'; repo: string; loaded: number; total: number }
    /** `tokens`: the text tokens a speech model wrote. */
    | { type: 'done'; seq: number; result: unknown; tokens?: number }
    | { type: 'error'; seq: number; message: string };

function modelWorker() {
    if (worker) return worker;
    const w = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' });
    w.onerror = (e) => {
        worker = null;
        w.terminate();
        const error = new Error(e.message || 'The model could not start');
        waits.forEach((p) => p.reject(error));
        waits.clear();
    };
    w.onmessage = ({ data }: MessageEvent<ModelWorkerOut>) => {
        if (data.type === 'progress') {
            const id = downloading.get(data.repo);
            if (id && data.total) setModel(id, { progress: data.loaded / data.total });
            return;
        }
        const wait = waits.get(data.seq);
        waits.delete(data.seq);
        if (data.type === 'done') wait?.resolve(data);
        else wait?.reject(new Error(data.message));
    };
    return (worker = w);
}

type Request = {
    [K in ModelWorkerIn['type']]: Omit<Extract<ModelWorkerIn, { type: K }>, 'seq'>;
}[ModelWorkerIn['type']];
function ask(message: Request): Promise<unknown> {
    const id = ++seq;
    return new Promise((resolve, reject) => {
        waits.set(id, { resolve, reject });
        const full = { ...message, seq: id } as ModelWorkerIn;
        modelWorker().postMessage(
            full,
            full.type === 'run' && full.input instanceof Float32Array ? [full.input.buffer] : [],
        );
    });
}

const loading = new Map<ModelId, Promise<void>>();
/** Makes sure the model is on this device, downloading it (with progress) if needed. The person agreed. */
export function ensureModel(id: ModelId): Promise<void> {
    if (onDevice(useModels.getState().models[id].status) && info(id).kind === 'files')
        return Promise.resolve();
    let job = loading.get(id);
    if (job) return job;
    const m = info(id);
    const wasHere = onDevice(useModels.getState().models[id].status);
    // Settings → Ask before every download (big models ask in their own pages already)
    if (
        !wasHere &&
        readSetting('model-ask') &&
        !window.confirm(
            `Download the ${m.name} model (${downloadMb(id)} MB)? It stays on this device.`,
        )
    )
        return Promise.reject(new Error('The download was cancelled'));
    if (!wasHere) {
        void navigator.storage?.persist?.(); // so a low-disk clean-up doesn't silently drop it
        setModel(id, { status: 'downloading', progress: 0, error: undefined });
    }
    job = (async () => {
        try {
            if (m.kind === 'files')
                await downloadToCache(m.cache, await m.files(), m.mb * 1e6, (progress) =>
                    setModel(id, { progress }),
                );
            else {
                downloading.set(m.repo, id);
                await ask({ type: 'load', repo: m.repo, task: m.task, dtype: m.dtype ?? 'q8' });
                downloading.delete(m.repo);
                await refreshRuntime();
            }
            setModel(id, { status: 'downloaded', progress: 1 });
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            setModel(id, { status: wasHere ? 'downloaded' : 'error', error: message });
            throw e;
        } finally {
            loading.delete(id);
        }
    })();
    loading.set(id, job);
    return job;
}

/** Runs a Transformers.js model on an image (Blob), 16 kHz audio or text; downloads it first if needed. */
export async function runModel<T>(
    id: ModelId,
    input: Blob | Float32Array | string,
    options?: Record<string, unknown>,
): Promise<T> {
    const m = info(id);
    if (m.kind !== 'transformers') throw new Error(m.name + ' runs on its own');
    await ensureModel(id);
    const started = performance.now();
    const done = (await ask({
        type: 'run',
        repo: m.repo,
        task: m.task,
        dtype: m.dtype ?? 'q8',
        input,
        options,
    })) as { result: T; tokens?: number };
    recordModelUse(id, { tokens: done.tokens, ms: Math.round(performance.now() - started) });
    return done.result;
}

/** Bytes the model takes on this device (the shared runtime is counted apart). */
export function modelBytes(id: ModelId) {
    const m = info(id);
    return m.kind === 'files' ? cacheBytes(m.cache) : cacheBytes(MODEL_CACHE, modelFile(m));
}

export async function removeModel(id: ModelId) {
    const m = info(id);
    if (m.kind === 'files') {
        if (id === 'face') (await import('./face-model')).closeFaceDetector();
        if (id === 'ocr') await (await import('./ocr')).closeOcr();
        await caches.delete(m.cache);
    } else {
        // The worker holds the model in memory: start a fresh one next time
        worker?.terminate();
        worker = null;
        waits.forEach((p) => p.reject(new Error('The model was removed')));
        waits.clear();
        await dropModelFiles(modelFile(m));
        await refreshRuntime();
    }
    setModel(id, { status: 'absent', progress: 0, error: undefined });
}

/**
 * Settings → Remove models not used for: removes the models on this device whose last use is older
 * than that many days (a tool downloads them again when it needs them). Models never used are kept.
 */
export async function removeUnusedModels() {
    const days = Number(readSetting('model-unused'));
    if (!days) return;
    const cutoff = Date.now() - days * 86_400_000;
    const used = useModelStats.getState().models;
    for (const id of Object.keys(MODELS) as ModelId[]) {
        const last = used[id]?.last;
        if (!last || last > cutoff) continue;
        await checkModel(id);
        if (onDevice(useModels.getState().models[id].status)) await removeModel(id);
    }
    // The search model is kept apart (semantic-search), with the same rule
    const searchLast = used.search?.last;
    if (searchLast && searchLast <= cutoff) {
        const search = await import('./semantic-search');
        await search.checkSearchModel({ warm: false });
        const { status } = search.useSearchModel.getState();
        if (status === 'downloaded' || status === 'ready') {
            await search.removeSearchModel();
            (await import('./model-usage')).useModelUsage.getState().reset();
        }
    }
}
