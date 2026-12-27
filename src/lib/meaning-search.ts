import { meaningTexts } from '@/lib/catalog';
import { SENTENCE_MODEL } from '@/lib/sentence-model';

export type MeaningHit = { id: string; score: number };

type Reply =
    | { type: 'progress'; done: number; total: number }
    | { type: 'ready' }
    | { type: 'hits'; seq: number; hits: { at: number; score: number }[] }
    | { type: 'error'; message: string };

export const MEANING_FLOOR = 0.3;

let worker: Worker | undefined;
let seq = 0;
const waiting = new Map<number, (hits: MeaningHit[]) => void>();
const TEXTS = meaningTexts();

const hashOf = (text: string) => {
    let a = 0x811c9dc5;
    let b = 0x01000193;
    for (let i = 0; i < text.length; i += 1) {
        a = Math.imul(a ^ text.charCodeAt(i), 16777619);
        b = Math.imul(b + text.charCodeAt(i), 2246822519);
    }
    return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
};

export function startMeaningSearch(events: {
    progress: (done: number, total: number) => void;
    ready: () => void;
    failed: (message: string) => void;
}) {
    worker?.terminate();
    worker = new Worker(new URL('./meaning-search.worker.ts', import.meta.url), {
        type: 'module',
    });
    worker.onmessage = (event: MessageEvent<Reply>) => {
        const reply = event.data;
        if (reply.type === 'progress') events.progress(reply.done, reply.total);
        else if (reply.type === 'ready') events.ready();
        else if (reply.type === 'error') events.failed(reply.message);
        else {
            waiting.get(reply.seq)?.(
                reply.hits
                    .filter((hit) => hit.score >= MEANING_FLOOR)
                    .map((hit) => ({ id: TEXTS[hit.at]?.id ?? '', score: hit.score })),
            );
            waiting.delete(reply.seq);
        }
    };
    worker.onerror = (event) => {
        event.preventDefault();
        worker?.terminate();
        worker = undefined;
        events.failed('it stopped unexpectedly');
    };
    const texts = TEXTS.map((item) => item.text);
    worker.postMessage({
        type: 'index',
        key: `https://meaning.index/${hashOf(SENTENCE_MODEL + texts.join('\n'))}`,
        texts,
    });
}

export function askMeaning(text: string, limit: number, place: string): Promise<MeaningHit[]> {
    if (!worker) return Promise.resolve([]);
    seq += 1;
    const id = seq;
    return new Promise((resolve) => {
        waiting.set(id, resolve);
        worker?.postMessage({ type: 'query', seq: id, text, limit, place });
    });
}

export const wantsMeaning = (query: string) => query.trim().split(/\s+/).length >= 2;

console.assert(
    wantsMeaning('make my photo smaller') && !wantsMeaning('json'),
    'meaning search starts at two words',
);
