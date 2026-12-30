import { ToolError, type RunContext, type ToolHelp } from '@/tools/define';

export type WorkerJob = { job: number; tool: string; input: unknown; options: unknown };

export type WorkerReply =
    | { job: number; kind: 'progress'; done: number; total: number }
    | { job: number; kind: 'stage'; label: string }
    | { job: number; kind: 'done'; result: unknown }
    | { job: number; kind: 'error'; title: string; detail: string; help?: ToolHelp };

type Waiting = {
    message: WorkerJob;
    context: RunContext;
    resolve: (result: unknown) => void;
    reject: (error: unknown) => void;
};

type Slot = { worker: Worker; busy?: Waiting };

const size = () => Math.max(1, (globalThis.navigator?.hardwareConcurrency ?? 2) - 1);

const slots: Slot[] = [];
const queue: Waiting[] = [];
let nextJob = 0;

export const transferablesOf = (value: unknown): Transferable[] =>
    value instanceof ArrayBuffer
        ? [value]
        : ArrayBuffer.isView(value) && value.buffer instanceof ArrayBuffer
          ? [value.buffer]
          : Array.isArray(value)
            ? value.flatMap(transferablesOf)
            : [];

console.assert(transferablesOf([new ArrayBuffer(2), 'x']).length === 1, 'buffers are transferred');

const startWorker = () =>
    new Worker(new URL('./tool.worker.ts', import.meta.url), { type: 'module' });

function finish(slot: Slot) {
    slot.busy = undefined;
    pump();
}

function listen(slot: Slot) {
    slot.worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        const waiting = slot.busy;
        const reply = event.data;
        if (!waiting || reply.job !== waiting.message.job) return;
        if (reply.kind === 'progress') {
            waiting.context.progress(reply.done, reply.total);
            return;
        }
        if (reply.kind === 'stage') {
            waiting.context.stage?.(reply.label);
            return;
        }
        finish(slot);
        if (reply.kind === 'done') waiting.resolve(reply.result);
        else waiting.reject(new ToolError(reply.title, reply.detail, reply.help));
    };
}

function freeSlot() {
    const idle = slots.find((slot) => !slot.busy);
    if (idle) return idle;
    if (slots.length >= size()) return undefined;
    const slot: Slot = { worker: startWorker() };
    listen(slot);
    slots.push(slot);
    return slot;
}

function pump() {
    while (queue.length) {
        const slot = freeSlot();
        if (!slot) return;
        const waiting = queue.shift();
        if (!waiting) return;
        slot.busy = waiting;
        slot.worker.postMessage(waiting.message, transferablesOf(waiting.message.input));
    }
}

function cancel(waiting: Waiting) {
    const queued = queue.indexOf(waiting);
    if (queued >= 0) queue.splice(queued, 1);
    const slot = slots.find((one) => one.busy === waiting);
    if (slot) {
        slot.worker.terminate();
        slots.splice(slots.indexOf(slot), 1);
        pump();
    }
    waiting.reject(new DOMException('Cancelled', 'AbortError'));
}

export function runInWorker(
    tool: string,
    input: unknown,
    options: unknown,
    context: RunContext,
): Promise<unknown> {
    return new Promise((resolve, reject) => {
        if (context.signal.aborted) {
            reject(new DOMException('Cancelled', 'AbortError'));
            return;
        }
        nextJob += 1;
        const waiting: Waiting = {
            message: { job: nextJob, tool, input, options },
            context,
            resolve,
            reject,
        };
        context.signal.addEventListener('abort', () => cancel(waiting), { once: true });
        queue.push(waiting);
        pump();
    });
}

export function runAllInWorkers<Item, Result>(
    tool: string,
    items: Item[],
    options: unknown,
    context: RunContext,
): Promise<Result[]> {
    let done = 0;
    return Promise.all(
        items.map((item) =>
            runInWorker(tool, item, options, {
                signal: context.signal,
                progress: () => undefined,
            }).then((result) => {
                done += 1;
                context.progress(done, items.length);
                return result as Result;
            }),
        ),
    );
}
