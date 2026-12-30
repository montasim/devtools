import { isPartKey, MODEL_CACHE } from '@/lib/model-cache';
import { forgetModels } from '@/lib/model-consent';
import { readerFiles, removeReaderFiles } from '@/lib/reader-storage';

const FACE_ID = 'face-finder';
const READER_ID = 'text-reader';
const FINDER_ID = 'mirage';
const MATCHER_ID = 'face_recognition_sface';
const CHANGED = 'devtools:models-changed';

export type StoredModel = { id: string; name: string; use: string; bytes: number };

export function modelIdOf(url: string) {
    if (/\/(?:blaze_face_short_range\.tflite|vision_wasm_internal[^/]*\.wasm)/.test(url))
        return FACE_ID;
    if (/\/Cactus-Compute\//.test(url)) return FINDER_ID;
    if (/\/models\/face-detector\.onnx|\/opencv\/face_recognition_sface\//.test(url))
        return MATCHER_ID;
    return url.match(/\/(?:Xenova|onnx-community)\/([^/]+)\//)?.[1];
}

export function describeModel(id: string) {
    if (id === 'm2m100_418M') return { name: 'Translation model', use: 'Translator' };
    if (id === 'all-MiniLM-L6-v2')
        return {
            name: 'Meaning model',
            use: 'Search, AI workspace, Group lines by meaning, Find similar lines, Key phrase extractor',
        };
    if (id === 'moonshine-base-ONNX')
        return { name: 'Voice typing model', use: 'The microphone in the AI chat and search' };
    if (id === 'whisper-tiny') return { name: 'Speech model', use: 'Speech to text' };
    if (/^modnet/i.test(id)) return { name: 'Background remover', use: 'Remove background' };
    if (/^depth-anything/i.test(id))
        return { name: 'Depth reader', use: 'Portrait background blur' };
    if (/^swin2SR/i.test(id)) return { name: 'Image upscaler', use: 'Upscale image 2×' };
    if (id === FACE_ID) return { name: 'Face finder', use: 'Blur & redact, Redact PDF' };
    if (id === FINDER_ID) return { name: 'Image analyzer', use: 'Image viewer, Photo editor' };
    if (id === MATCHER_ID) return { name: 'Face matcher', use: 'Find photos of a person' };
    if (id === READER_ID)
        return { name: 'Text reader', use: 'Image to text, OCR PDF and scanned PDF pages' };
    return { name: id, use: 'On-device AI' };
}

console.assert(
    modelIdOf('https://huggingface.co/Xenova/m2m100_418M/resolve/main/onnx/x.onnx') ===
        'm2m100_418M',
    'a model is named by its folder',
);
console.assert(
    modelIdOf(
        'https://huggingface.co/onnx-community/moonshine-base-ONNX/resolve/main/onnx/x.onnx',
    ) === 'moonshine-base-ONNX',
    'voice typing is found in the model cache',
);
console.assert(
    describeModel('all-MiniLM-L6-v2').name === 'Meaning model',
    'known models have names',
);

async function sizeOf(response: Response | undefined) {
    if (!response) return 0;
    const told = Number(response.headers.get('content-length'));
    return told > 0 ? told : (await response.blob()).size;
}

export async function storedModels(): Promise<StoredModel[]> {
    if (typeof caches === 'undefined') return [];
    const cache = await caches.open(MODEL_CACHE);
    const totals = new Map<string, number>();
    for (const request of await cache.keys()) {
        const id = modelIdOf(request.url);
        if (!id || isPartKey(request.url)) continue;
        totals.set(id, (totals.get(id) ?? 0) + (await sizeOf(await cache.match(request))));
    }
    for (const { bytes } of await readerFiles())
        totals.set(READER_ID, (totals.get(READER_ID) ?? 0) + bytes);
    return [...totals]
        .map(([id, bytes]) => ({ id, bytes, ...describeModel(id) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

const REMOVED = 'devtools.meaning-removed';
export const meaningRemoved = () => globalThis.localStorage?.getItem(REMOVED) === '1';
export const meaningWanted = () => globalThis.localStorage?.removeItem(REMOVED);

export async function removeModel(id: string) {
    if (id === 'all-MiniLM-L6-v2') globalThis.localStorage?.setItem(REMOVED, '1');
    if (id === READER_ID) await removeReaderFiles();
    const cache = await caches.open(MODEL_CACHE);
    for (const request of await cache.keys())
        if (modelIdOf(request.url) === id) await cache.delete(request);
    forgetModels([id, `Xenova/${id}`, `onnx-community/${id}`]);
    writeUses(Object.fromEntries(Object.entries(modelUses()).filter(([key]) => key !== id)));
    modelsChanged();
}

export function modelsChanged() {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGED));
}

export function onModelsChanged(listener: () => void, onFocus = true) {
    window.addEventListener(CHANGED, listener);
    if (onFocus) window.addEventListener('focus', listener);
    return () => {
        window.removeEventListener(CHANGED, listener);
        window.removeEventListener('focus', listener);
    };
}

export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

const USED = 'devtools.model-used';
const DAY_MS = 86_400_000;

export const shortModelId = (model: string) =>
    model.startsWith(READER_ID) ? READER_ID : (model.split('/').pop() ?? model);

export function modelUses(): Record<string, number> {
    try {
        const uses: unknown = JSON.parse(globalThis.localStorage?.getItem(USED) ?? '{}');
        return uses && typeof uses === 'object' ? (uses as Record<string, number>) : {};
    } catch {
        return {};
    }
}

function writeUses(uses: Record<string, number>) {
    try {
        globalThis.localStorage?.setItem(USED, JSON.stringify(uses));
    } catch {
        return;
    }
}

export function markModelUsed(model: string, at = Date.now()) {
    if (!globalThis.localStorage) return;
    writeUses({ ...modelUses(), [shortModelId(model)]: at });
}

export function usedAgo(at: number | undefined, now = Date.now()) {
    if (!at) return 'Not used here yet';
    const days = Math.floor((now - at) / DAY_MS);
    if (days <= 0) return 'Last used today';
    if (days === 1) return 'Last used yesterday';
    return `Last used ${days} days ago`;
}

console.assert(
    usedAgo(Date.now() - 3 * DAY_MS) === 'Last used 3 days ago' &&
        usedAgo(undefined) === 'Not used here yet',
    'last use reads in days',
);

export function staleModels(
    ids: string[],
    uses: Record<string, number>,
    days: number,
    now: number,
) {
    return ids.filter((id) => uses[id] !== undefined && now - uses[id] > days * DAY_MS);
}

console.assert(
    staleModels(['a', 'b', 'c'], { a: 0, b: 40 * DAY_MS }, 30, 45 * DAY_MS).join() === 'a',
    'only models past the limit are removed, and never ones with no recorded use',
);

export async function removeUnusedModels(days: number, now = Date.now()) {
    const ids = (await storedModels()).map((model) => model.id);
    const uses = modelUses();
    const unseen = ids.filter((id) => uses[id] === undefined);
    if (unseen.length) writeUses({ ...uses, ...Object.fromEntries(unseen.map((id) => [id, now])) });
    for (const id of staleModels(ids, uses, days, now)) await removeModel(id);
}

export async function storageEstimate() {
    const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
    return { usage: estimate?.usage ?? 0, quota: estimate?.quota ?? 0 };
}
