import { DIM } from '@/lib/meaning';
import { fillIndex } from '@/lib/meaning-index';
import { embedSentences } from '@/lib/sentence-model';

type Ask =
    | { type: 'index'; key: string; texts: string[] }
    | { type: 'query'; seq: number; text: string; limit: number; place: string };

const CACHE = 'devtools-meaning-index';
let index: Float32Array | undefined;

async function stored(key: string) {
    try {
        const found = await (await caches.open(CACHE)).match(key);
        return found ? new Float32Array(await found.arrayBuffer()) : undefined;
    } catch {
        return undefined;
    }
}

async function keep(key: string, vectors: Float32Array) {
    try {
        await (await caches.open(CACHE)).put(key, new Response(vectors.slice().buffer));
    } catch {
        return;
    }
}

function closest(query: Float32Array, limit: number) {
    if (!index) return [];
    const scores: { at: number; score: number }[] = [];
    for (let at = 0; at * DIM < index.length; at += 1) {
        let score = 0;
        for (let i = 0; i < DIM; i += 1) score += (index[at * DIM + i] ?? 0) * (query[i] ?? 0);
        scores.push({ at, score });
    }
    return scores.sort((a, b) => b.score - a.score).slice(0, limit);
}

const progress = (done: number, total: number) => postMessage({ type: 'progress', done, total });

self.onmessage = async (event: MessageEvent<Ask>) => {
    const ask = event.data;
    try {
        if (ask.type === 'index') {
            index = await stored(ask.key);
            if (!index) {
                const { default: ready } = await import('@/data/meaning-vectors.json');
                index = await fillIndex(ask.texts, ready, (missing) =>
                    embedSentences(missing, progress),
                );
                await keep(ask.key, index);
            }
            await embedSentences(['ready'], progress);
            postMessage({ type: 'ready' });
            return;
        }
        const query = await embedSentences([ask.text], () => undefined, ask.place);
        postMessage({ type: 'hits', seq: ask.seq, hits: closest(query, ask.limit) });
    } catch (cause) {
        postMessage({
            type: 'error',
            message: cause instanceof Error ? cause.message : String(cause),
        });
    }
};
