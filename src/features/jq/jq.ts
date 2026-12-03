/*
 * jq (1.8, compiled to WebAssembly), loaded on first use. The page and the REST API share it.
 *
 * A filter can run forever (repeat, range(1e12)), so it never runs unguarded: the page runs it in a
 * Web Worker that is stopped after a time limit, the server inside node:vm with a timeout. jq's
 * state can't be trusted after a stop, so a stopped instance is thrown away and loaded again.
 */
import type { Jq, JqResult } from 'jq-wasm';

export const JQ_FLAGS = [
    { value: 'raw', flag: '-r', label: 'Raw strings', title: 'Strings without quotes (-r)' },
    { value: 'compact', flag: '-c', label: 'Compact', title: 'One line per result (-c)' },
    {
        value: 'slurp',
        flag: '-s',
        label: 'Slurp',
        title: 'Read every JSON value into one array (-s)',
    },
    { value: 'sort', flag: '-S', label: 'Sort keys', title: 'Sort object keys (-S)' },
] as const;
export type JqFlag = (typeof JQ_FLAGS)[number]['value'];

/** Longest a filter may run. */
export const JQ_TIMEOUT_MS = 2000;

export interface JqOutput {
    output: string;
    /** How many results the filter gave. */
    results: number;
}

const args = (flags: readonly JqFlag[]) =>
    JQ_FLAGS.filter((f) => flags.includes(f.value)).map((f) => f.flag);

/** jq's raw answer as output, or its message (with “jq: error…” trimmed) as an Error. */
export function readResult(r: JqResult): JqOutput {
    if (r.exitCode !== 0) {
        const msg = r.stderr
            .trim()
            .split('\n')
            .filter((l) => !/^Use jq --help/.test(l))
            .join('\n')
            .replace(/^jq: (error( \(at [^)]*\))?: )?/, '')
            .replace(/^jq: /gm, '');
        throw new Error(msg || `jq stopped with exit code ${r.exitCode}`);
    }
    const output = r.stdout.replace(/\n$/, '');
    return { output, results: output ? countValues(output) : 0 };
}

/** Exit code of a run that crashed jq (out of memory): the instance must be loaded again. */
export const JQ_ABORTED = 134;

/** Run jq once, synchronously, on a loaded instance (the worker and the server call this). */
export function runOn(jq: Jq, input: string, filter: string, flags: readonly JqFlag[]): JqResult {
    try {
        return jq.raw(input, filter, args(flags));
    } catch (e) {
        const stderr = (e as { stderr?: string }).stderr || (e as Error).message;
        if (stderr.startsWith('Aborted('))
            return {
                stdout: '',
                stderr: 'The filter used too much memory and was stopped (an endless repeat or range?).',
                exitCode: JQ_ABORTED,
            };
        return { stdout: '', stderr, exitCode: 1 };
    }
}

const tooLong = () =>
    new Error(
        `The filter ran longer than ${JQ_TIMEOUT_MS / 1000} s and was stopped (an endless repeat or range?).`,
    );

// ---------- Server: node:vm with a timeout ----------

let serverJq: Promise<Jq> | null = null;
async function onServer(input: string, filter: string, flags: readonly JqFlag[]) {
    const vm = await import('node:vm');
    serverJq ??= import('jq-wasm/inline').then((m) => m.loadJq());
    const jq = await serverJq;
    try {
        const r = vm.runInNewContext(
            'work()',
            { work: () => runOn(jq, input, filter, flags) },
            { timeout: JQ_TIMEOUT_MS },
        ) as JqResult;
        if (r.exitCode === JQ_ABORTED) serverJq = null;
        return r;
    } catch (e) {
        if ((e as { code?: string }).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') {
            serverJq = null;
            throw tooLong();
        }
        throw e;
    }
}

// ---------- Browser: a worker, replaced when it runs too long ----------

let worker: Worker | null = null;
let seq = 0;
function inBrowser(input: string, filter: string, flags: readonly JqFlag[]) {
    worker ??= new Worker(new URL('./jq.worker.ts', import.meta.url), { type: 'module' });
    const w = worker;
    const id = ++seq;
    return new Promise<JqResult>((resolve, reject) => {
        const timer = window.setTimeout(() => {
            w.terminate();
            if (worker === w) worker = null;
            reject(tooLong());
        }, JQ_TIMEOUT_MS);
        const onMessage = (e: MessageEvent<{ id: number; result?: JqResult; error?: string }>) => {
            if (e.data.id !== id) return;
            window.clearTimeout(timer);
            w.removeEventListener('message', onMessage);
            if (e.data.result) resolve(e.data.result);
            else reject(new Error(e.data.error ?? 'jq failed to load'));
        };
        w.addEventListener('message', onMessage);
        w.postMessage({ id, input, filter, flags });
    });
}

/** Run a filter over JSON text. Throws jq's message on a bad filter or input. */
export async function runJq(
    input: string,
    filter: string,
    flags: readonly JqFlag[] = [],
): Promise<JqOutput> {
    if (!filter.trim()) throw new Error('Enter a jq filter, like .items[] | .name');
    const r =
        typeof window === 'undefined'
            ? await onServer(input, filter, flags)
            : await inBrowser(input, filter, flags);
    return readResult(r);
}

/** Top-level JSON values in jq's output (pretty ones span lines; raw strings are one a line). */
function countValues(text: string) {
    let depth = 0;
    let n = 0;
    let inString = false;
    let atStart = true;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inString) {
            if (c === '\\') i++;
            else if (c === '"') inString = false;
            continue;
        }
        if (c === '\n') {
            if (depth === 0) atStart = true;
            continue;
        }
        if (atStart && depth === 0 && !/\s/.test(c)) {
            n++;
            atStart = false;
        }
        if (c === '"') inString = true;
        else if (c === '{' || c === '[') depth++;
        else if (c === '}' || c === ']') depth--;
    }
    return n;
}
