import { isPartKey } from '@/lib/model-cache';
import { forgetModels } from '@/lib/model-consent';

const CACHE = 'transformers-cache';
const CHANGED = 'devtools:models-changed';

export type StoredModel = { id: string; name: string; use: string; bytes: number };

export function modelIdOf(url: string) {
    return url.match(/\/(?:Xenova|onnx-community)\/([^/]+)\//)?.[1];
}

export function describeModel(id: string) {
    if (id === 'm2m100_418M') return { name: 'Translation model', use: 'Translator' };
    if (id === 'all-MiniLM-L6-v2')
        return {
            name: 'Meaning model',
            use: 'Group lines by meaning, Find similar lines, Key phrase extractor',
        };
    if (id === 'moonshine-base-ONNX')
        return { name: 'Voice typing model', use: 'The microphone in the AI chat and search' };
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
    const cache = await caches.open(CACHE);
    const totals = new Map<string, number>();
    for (const request of await cache.keys()) {
        const id = modelIdOf(request.url);
        if (!id || isPartKey(request.url)) continue;
        totals.set(id, (totals.get(id) ?? 0) + (await sizeOf(await cache.match(request))));
    }
    return [...totals]
        .map(([id, bytes]) => ({ id, bytes, ...describeModel(id) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export async function removeModel(id: string) {
    const cache = await caches.open(CACHE);
    for (const request of await cache.keys())
        if (modelIdOf(request.url) === id) await cache.delete(request);
    forgetModels([id, `Xenova/${id}`, `onnx-community/${id}`]);
    modelsChanged();
}

export function modelsChanged() {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGED));
}

export function onModelsChanged(listener: () => void) {
    window.addEventListener(CHANGED, listener);
    window.addEventListener('focus', listener);
    return () => {
        window.removeEventListener(CHANGED, listener);
        window.removeEventListener('focus', listener);
    };
}

export async function storageQuota() {
    const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
    return estimate?.quota ?? 0;
}
export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
