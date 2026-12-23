import type { Jq } from 'jq-wasm';

export type JqAnswer = { output: string; problem?: string };

const LIMIT_MS = 5000;
const TOO_LONG = `The filter ran longer than ${LIMIT_MS / 1000} seconds, so it was stopped. An endless repeat or range is the usual cause.`;
const TOO_BIG = 'The filter used too much memory. An endless repeat or range is the usual cause.';

const readable = (text: string) =>
    text
        .trim()
        .split('\n')
        .filter((line) => !line.startsWith('Use jq --help'))
        .join('\n')
        .replace(/^jq: (?:error(?: \(at [^)]*\))?: )?/gm, '');

export function runOn(
    jq: Jq,
    input: string,
    filter: string,
    flags: string[],
): JqAnswer & { broken?: boolean } {
    try {
        const { stdout, stderr, exitCode } = jq.raw(input, filter, flags);
        const output = stdout.replace(/\n$/, '');
        return exitCode
            ? { output, problem: readable(stderr) || `Exit code ${exitCode}` }
            : { output };
    } catch (error) {
        const text =
            (error as { stderr?: string }).stderr ||
            (error instanceof Error ? error.message : String(error));
        return text.startsWith('Aborted(')
            ? { output: '', problem: TOO_BIG, broken: true }
            : { output: '', problem: readable(text) };
    }
}

let loaded: Promise<Jq> | undefined;

async function onServer(input: string, filter: string, flags: string[]): Promise<JqAnswer> {
    const vm = await import('node:vm');
    loaded ??= import('jq-wasm/inline').then((module) => module.loadJq());
    const jq = await loaded;
    try {
        const answer = vm.runInNewContext(
            'work()',
            { work: () => runOn(jq, input, filter, flags) },
            { timeout: LIMIT_MS },
        ) as ReturnType<typeof runOn>;
        if (answer.broken) loaded = undefined;
        return answer;
    } catch (error) {
        loaded = undefined;
        if ((error as { code?: string }).code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw error;
        return { output: '', problem: TOO_LONG };
    }
}

let worker: Worker | undefined;
let last = 0;

function inBrowser(input: string, filter: string, flags: string[], signal: AbortSignal) {
    const running = (worker ??= new Worker(new URL('./jq.worker.ts', import.meta.url), {
        type: 'module',
    }));
    const id = ++last;
    return new Promise<JqAnswer>((resolve, reject) => {
        const drop = () => {
            running.terminate();
            if (worker === running) worker = undefined;
        };
        const done = () => {
            clearTimeout(timer);
            running.removeEventListener('message', hear);
            running.removeEventListener('error', broke);
            signal.removeEventListener('abort', leave);
        };
        const hear = ({ data }: MessageEvent<JqAnswer & { id: number; ready?: boolean }>) => {
            if (data.id !== id) return;
            if (data.ready) {
                clearTimeout(timer);
                timer = setTimeout(late, LIMIT_MS);
                return;
            }
            done();
            resolve(data);
        };
        const broke = () => {
            done();
            drop();
            reject(new Error('jq couldn’t be loaded. Check the connection and try again.'));
        };
        const late = () => {
            done();
            drop();
            resolve({ output: '', problem: TOO_LONG });
        };
        const leave = () => {
            done();
            reject(new DOMException('Stopped', 'AbortError'));
        };
        let timer = setTimeout(broke, 60_000);
        running.addEventListener('message', hear);
        running.addEventListener('error', broke);
        signal.addEventListener('abort', leave);
        running.postMessage({ id, input, filter, flags });
    });
}

export const runJq = (input: string, filter: string, flags: string[], signal: AbortSignal) =>
    typeof window === 'undefined'
        ? onServer(input, filter, flags)
        : inBrowser(input, filter, flags, signal);
