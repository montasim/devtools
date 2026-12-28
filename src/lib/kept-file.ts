import { MODEL_CACHE } from '@/lib/model-cache';

export const hasHash = (hash: string) => async (bytes: Uint8Array<ArrayBuffer>) => {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('') === hash;
};

export async function keptFile(
    url: string,
    isWhole: (bytes: Uint8Array<ArrayBuffer>) => boolean | Promise<boolean>,
    progress?: (done: number, total: number) => void,
) {
    const cache = await caches.open(MODEL_CACHE).catch(() => null);
    const kept = await cache?.match(url);
    if (kept) return new Uint8Array(await kept.arrayBuffer());
    const answer = await fetch(url);
    if (!answer.ok || !answer.body) throw new Error(`The server answered ${answer.status}`);
    const total = Number(answer.headers.get('content-length')) || 0;
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let done = 0;
    const reader = answer.body.getReader();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
        parts.push(next.value);
        done += next.value.length;
        progress?.(done, Math.max(total, done));
    }
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    if (!(await isWhole(bytes))) throw new Error('The file that arrived isn’t the model');
    await cache
        ?.put(url, new Response(bytes, { headers: { 'content-length': String(bytes.length) } }))
        .catch(() => undefined);
    return bytes;
}
