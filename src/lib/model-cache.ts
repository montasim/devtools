export const MODEL_CACHE = 'transformers-cache';
const PART = 100e6;

export const partKey = (key: string, index: number) =>
    `${key}${key.includes('?') ? '&' : '?'}part=${index}`;

export const isPartKey = (url: string) => /[?&]part=\d+$/.test(url);

export const splitCache = {
    async match(key: string) {
        const cache = await caches.open(MODEL_CACHE);
        const hit = await cache.match(key);
        const parts = Number(hit?.headers.get('x-parts'));
        if (!hit || !parts) return hit;
        const blobs: Blob[] = [];
        for (let index = 0; index < parts; index++) {
            const part = await cache.match(partKey(key, index));
            if (!part) return undefined;
            blobs.push(await part.blob());
        }
        const headers = new Headers(hit.headers);
        headers.delete('x-parts');
        headers.set('content-length', String(blobs.reduce((sum, blob) => sum + blob.size, 0)));
        return new Response(new Blob(blobs), { headers });
    },
    async put(key: string, response: Response) {
        try {
            const cache = await caches.open(MODEL_CACHE);
            const body = await response.blob();
            if (body.size <= PART)
                return await cache.put(key, new Response(body, { headers: response.headers }));
            const parts = Math.ceil(body.size / PART);
            for (let index = 0; index < parts; index++)
                await cache.put(
                    partKey(key, index),
                    new Response(body.slice(index * PART, (index + 1) * PART)),
                );
            const headers = new Headers(response.headers);
            headers.set('x-parts', String(parts));
            headers.set('content-length', String(body.size));
            await cache.put(key, new Response(null, { headers }));
        } catch (cause) {
            console.warn('A model file could not be kept on this device.', cause);
        }
    },
};

export function keepLargeFiles(env: { useCustomCache: boolean; customCache: unknown }) {
    env.useCustomCache = true;
    env.customCache = splitCache;
}

console.assert(
    partKey('https://x/a.onnx', 2) === 'https://x/a.onnx?part=2' &&
        partKey('https://x/a.onnx?v=1', 0) === 'https://x/a.onnx?v=1&part=0' &&
        isPartKey('https://x/a.onnx?part=3') &&
        !isPartKey('https://x/a.onnx'),
    'large model files are kept in numbered parts',
);
