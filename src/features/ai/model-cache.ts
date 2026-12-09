import { isRuntimeFile, MODEL_CACHE } from './runtime';

/** Bytes of the cached files whose URL passes `keep`. */
export async function cacheBytes(name: string, keep: (url: string) => boolean = () => true) {
    if (!(await caches.has(name))) return 0;
    const cache = await caches.open(name);
    let bytes = 0;
    for (const r of await cache.keys())
        if (keep(r.url)) bytes += (await (await cache.match(r))?.blob())?.size ?? 0;
    return bytes;
}

/** Is any file passing `match` in the cache? */
export async function inCache(name: string, match: (url: string) => boolean) {
    if (!(await caches.has(name))) return false;
    return (await (await caches.open(name)).keys()).some((r) => match(r.url));
}

/**
 * Removes a Transformers.js model's files. The shared runtime goes too once no model is left; an
 * emptied cache still counts in the storage estimate until the cache itself is deleted.
 */
export async function dropModelFiles(match: (url: string) => boolean) {
    if (!(await caches.has(MODEL_CACHE))) return;
    const cache = await caches.open(MODEL_CACHE);
    for (const r of await cache.keys()) if (match(r.url)) await cache.delete(r);
    const left = await cache.keys();
    if (!left.some((r) => !isRuntimeFile(r.url))) for (const r of left) await cache.delete(r);
    if (!(await cache.keys()).length) await caches.delete(MODEL_CACHE);
}

export const runtimeOnDevice = () => inCache(MODEL_CACHE, isRuntimeFile);
export const runtimeBytes = () => cacheBytes(MODEL_CACHE, isRuntimeFile);

/** Downloads files into our own cache (skipping those already there), reporting 0–1 progress. */
export async function downloadToCache(
    name: string,
    urls: string[],
    expectedBytes: number,
    onProgress: (share: number) => void,
) {
    const cache = await caches.open(name);
    const loaded = urls.map(() => 0);
    const totals = urls.map(() => 0);
    const report = () => {
        const total = Math.max(
            totals.reduce((a, b) => a + b, 0),
            expectedBytes,
        );
        onProgress(Math.min(1, loaded.reduce((a, b) => a + b, 0) / total));
    };
    await Promise.all(
        urls.map(async (url, i) => {
            if (await cache.match(url)) return;
            const response = await fetch(url);
            if (!response.ok || !response.body)
                throw new Error(`Download failed (${response.status})`);
            totals[i] = Number(response.headers.get('content-length')) || 0;
            const chunks: Uint8Array[] = [];
            const reader = response.body.getReader();
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                loaded[i] += value.byteLength;
                report();
            }
            const type = response.headers.get('content-type') ?? 'application/octet-stream';
            await cache.put(url, new Response(new Blob(chunks as BlobPart[], { type })));
        }),
    );
}

/** The cached files, in order; throws when one is missing. */
export async function cachedBlobs(name: string, urls: string[]) {
    const cache = await caches.open(name);
    return Promise.all(
        urls.map(async (url) => {
            const hit = await cache.match(url);
            if (!hit) throw new Error('The model is not on this device');
            return hit.blob();
        }),
    );
}
