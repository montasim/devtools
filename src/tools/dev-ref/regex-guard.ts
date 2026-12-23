import { ToolError } from '@/tools/define';
import { runRegexJob, type RegexJob, type RegexOutcome } from '@/tools/dev-ref/regex-match';

const SECONDS = 2;

const tooSlow = () =>
    new ToolError(
        'Pattern is too slow',
        `Stopped after ${SECONDS} seconds. Repeats inside repeats, such as (a+)+, try every combination. Make one of them exact, or test on less text.`,
    );

let spare: Promise<Worker> | undefined;

const startWorker = () =>
    new Promise<Worker>((resolve, reject) => {
        const worker = new Worker(new URL('./regex.worker.ts', import.meta.url), {
            type: 'module',
        });
        worker.onmessage = () => resolve(worker);
        worker.onerror = () => {
            worker.terminate();
            reject(new ToolError('The pattern couldn’t run', 'Reload the page and try again.'));
        };
    });

async function inWorker(job: RegexJob, signal: AbortSignal) {
    const ready = spare ?? startWorker();
    spare = undefined;
    const worker = await ready;
    return new Promise<RegexOutcome>((resolve, reject) => {
        const stop = (error: unknown) => {
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
            worker.terminate();
            reject(error as Error);
        };
        const cancel = () => stop(new DOMException('Cancelled', 'AbortError'));
        const timer = setTimeout(() => stop(tooSlow()), SECONDS * 1000);
        worker.onerror = () =>
            stop(new ToolError('The pattern couldn’t finish', 'Try it on less text.'));
        worker.onmessage = (event: MessageEvent<RegexOutcome>) => {
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
            if (spare) worker.terminate();
            else spare = Promise.resolve(worker);
            resolve(event.data);
        };
        if (signal.aborted) {
            cancel();
            return;
        }
        signal.addEventListener('abort', cancel, { once: true });
        worker.postMessage(job);
    });
}

function onServer(job: RegexJob) {
    const vm = process.getBuiltinModule('node:vm');
    try {
        return vm.runInNewContext(
            'work()',
            { work: () => runRegexJob(job) },
            { timeout: SECONDS * 1000 },
        ) as RegexOutcome;
    } catch (error) {
        if ((error as { code?: string }).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw tooSlow();
        throw error;
    }
}

export async function guardedRegex(job: RegexJob, signal: AbortSignal) {
    const outcome = typeof document === 'undefined' ? onServer(job) : await inWorker(job, signal);
    if (!outcome.ok) throw new ToolError(outcome.title, outcome.detail);
    return outcome.result;
}
