import { keptFile } from '@/lib/kept-file';
import { noteRun } from '@/lib/model-runs';
import type { RunContext } from '@/tools/define';
import { OBJECT_FILES, OBJECT_MODEL } from '@/tools/images/model-needs';
import type { FinderAsk, FinderFiles, FinderReply } from '@/tools/images/object-finder.worker';
import type { Found } from '@/tools/images/report';

let worker: Worker | undefined;
let ready: Promise<unknown> | undefined;
let last = 0;
const waiting = new Map<number, (reply: FinderReply) => void>();
const seen = new WeakMap<Blob, Promise<Found>>();

function stop(error: string) {
    worker?.terminate();
    worker = undefined;
    ready = undefined;
    for (const [seq, answer] of waiting) answer({ seq, error });
    waiting.clear();
}

function open() {
    const made = new Worker(new URL('./object-finder.worker.ts', import.meta.url), {
        type: 'module',
    });
    made.addEventListener('message', ({ data }: MessageEvent<FinderReply>) => {
        waiting.get(data.seq)?.(data);
        waiting.delete(data.seq);
    });
    made.addEventListener('error', (event) =>
        stop(event.message || 'The image analyzer stopped. Try again'),
    );
    return made;
}

const ask = (message: Omit<FinderAsk, 'seq'>, moved: Transferable[]) =>
    new Promise<FinderReply>((resolve, reject) => {
        const seq = ++last;
        waiting.set(seq, (reply) =>
            reply.error ? reject(new Error(reply.error)) : resolve(reply),
        );
        worker ??= open();
        worker.postMessage({ ...message, seq }, moved);
    });

const isFile = (hash: string) => async (bytes: Uint8Array<ArrayBuffer>) => {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('') === hash;
};

async function start(progress?: RunContext['progress']) {
    const { script, engine, model } = OBJECT_FILES;
    const files: FinderFiles = {
        script: await keptFile(script.url, isFile(script.hash)),
        engine: await keptFile(engine.url, isFile(engine.hash)),
        model: await keptFile(model.url, isFile(model.hash), progress),
    };
    await ask(
        { files },
        Object.values(files).map((bytes) => bytes.buffer),
    );
}

export const loadObjectFinder = (progress?: RunContext['progress']) =>
    (ready ??= start(progress)).catch((error: unknown) => {
        stop('The image analyzer could not start');
        throw error;
    });

async function look(picture: Blob, place: string, context: Pick<RunContext, 'progress'>) {
    await loadObjectFinder(context.progress);
    const bitmap = await createImageBitmap(picture);
    const { found, ms = 0 } = await ask({ picture: bitmap }, [bitmap]);
    void noteRun({ model: OBJECT_MODEL, place, ms });
    return found ?? { objects: [], words: [], scene: {} };
}

export function findObjects(
    source: Blob,
    picture: Blob,
    place: string,
    context: Pick<RunContext, 'progress'>,
) {
    const known = seen.get(source);
    if (known) return known;
    const looking = look(picture, place, context);
    seen.set(source, looking);
    looking.catch(() => seen.delete(source));
    return looking;
}
