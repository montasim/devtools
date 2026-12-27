import { shortModelId } from '@/lib/model-storage';

export type ModelRuns = {
    model: string;
    hour: number;
    place: string;
    runs: number;
    tokens: number;
    ms: number;
    fastest: number;
    slowest: number;
};

export type OneRun = { model: string; place: string; ms: number; tokens?: number };

const DATABASE = 'devtools-model-runs';
const STORE = 'hours';
const CHANNEL = 'devtools-model-runs';
const HOUR_MS = 3_600_000;

export function withRun(before: ModelRuns | undefined, run: OneRun, at: number): ModelRuns {
    return {
        model: shortModelId(run.model),
        hour: new Date(at).setMinutes(0, 0, 0),
        place: run.place,
        runs: (before?.runs ?? 0) + 1,
        tokens: (before?.tokens ?? 0) + (run.tokens ?? 0),
        ms: (before?.ms ?? 0) + run.ms,
        fastest: Math.min(before?.fastest ?? Infinity, run.ms),
        slowest: Math.max(before?.slowest ?? 0, run.ms),
    };
}

const settled = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('The counts can’t be read.'));
    });

function openRuns() {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () =>
        opening.result.createObjectStore(STORE, { keyPath: ['model', 'hour', 'place'] });
    return settled(opening);
}

async function inStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => Promise<T>) {
    const database = await openRuns();
    try {
        const change = database.transaction(STORE, mode);
        const finished = new Promise<void>((resolve, reject) => {
            change.oncomplete = () => resolve();
            change.onabort = () => reject(change.error ?? new Error('The counts weren’t kept.'));
        });
        const [result] = await Promise.all([work(change.objectStore(STORE)), finished]);
        return result;
    } finally {
        database.close();
    }
}

const ofModel = (model: string) => IDBKeyRange.bound([model], [model, []]);

function tellPages() {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage('changed');
    channel.close();
}

export async function noteRun(run: OneRun, at = Date.now()) {
    if (typeof indexedDB === 'undefined') return;
    try {
        await inStore('readwrite', async (store) => {
            const { model, hour, place } = withRun(undefined, run, at);
            const before = await settled<ModelRuns | undefined>(store.get([model, hour, place]));
            await settled(store.put(withRun(before, run, at)));
        });
        tellPages();
    } catch {
        return;
    }
}

export const runsOf = (model: string) =>
    inStore('readonly', (store) => settled<ModelRuns[]>(store.getAll(ofModel(model))));

export async function resetRuns(model: string) {
    await inStore('readwrite', (store) => settled(store.delete(ofModel(model))));
    tellPages();
}

export function onRunsChanged(listener: () => void) {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = listener;
    return () => channel.close();
}

const once = withRun(undefined, { model: 'Xenova/a', place: 'x', ms: 30, tokens: 5 }, HOUR_MS + 1);
const twice = withRun(once, { model: 'Xenova/a', place: 'x', ms: 10 }, HOUR_MS + 2);
console.assert(
    twice.model === 'a' &&
        twice.hour === new Date(HOUR_MS).setMinutes(0, 0, 0) &&
        [twice.runs, twice.tokens, twice.ms, twice.fastest, twice.slowest].join() ===
            '2,5,40,10,30',
    'runs in one hour and place are added together',
);
