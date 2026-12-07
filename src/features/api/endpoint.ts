import { z } from 'zod';

import {
    type Change,
    type Json,
    type Language,
    parseJson,
    toJsonPatch,
    unifiedTextDiff,
} from '@/features/json/engine';
import { DEFAULT_OPTIONS, type TaskOptions } from '@/features/json/tasks/options';
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { readInput, runTask, type TaskResult } from '@/features/json/tasks/run-task';

/**
 * One REST endpoint (/api/v1/tools/<tool>/<slug>): a task of a tool page with the page's settings.
 * It runs the page's own engine (runTask, or `run` for pages without an input), so the API and the
 * page always agree. The OpenAPI document and each tool's API tab are built from these lists too.
 */

/** What an endpoint gets, already read and checked. */
export interface Ran {
    result: TaskResult;
    text: string;
    value?: Json;
}

export interface Endpoint {
    slug: string;
    task: TaskId;
    summary: string;
    description: string;
    /** `json`: JSON text or any JSON value. `text`: a string. `none`: options only (generators). */
    input: 'json' | 'text' | 'none';
    /** Searches: `input` may be left out or empty (everything is listed). */
    optionalInput?: boolean;
    /** What `input` is, in words ("XML text"); defaults by `input`. */
    inputAbout?: string;
    /** Longest input, when it isn't MAX_INPUT (a file sent as base64). */
    maxInput?: number;
    /** The language `result.output` is in (the API tab highlights and downloads it as that). */
    output?: Language | ((options: Record<string, unknown>) => Language);
    /** Compare takes two inputs, `a` and `b`, instead of `input`. */
    pair?: boolean;
    options: z.ZodObject;
    /** Copy the API's options onto the page's settings. */
    apply?: (o: Record<string, unknown>, into: TaskOptions) => void;
    /**
     * Make the result here instead of with runTask: pages without an input, and pages whose engine
     * is async (WebCrypto, bcrypt) or big (loaded with import() so the API tab's bundle stays small).
     */
    run?: (o: Record<string, unknown>, input: string) => TaskResult | Promise<TaskResult>;
    /** Load what `run` needs before a call (server only: big data stays out of the page's bundle). */
    ready?: () => Promise<unknown>;
    /** What ?raw=1 sends, when it isn't the result's text (a decoded file). */
    raw?: (r: Ran) => { body: string | Uint8Array<ArrayBuffer>; mime: string };
    /** The reply holds secrets (new passwords, a private key): Save, Share and email leave it out. */
    secretReply?: boolean;
    /** Validate: unreadable input is the answer (200, valid: false), not a failed call. */
    answersInvalid?: boolean;
    /** The JSON response's `result`. */
    shape: (r: Ran, options: Record<string, unknown>) => object;
    /** What `?raw=` can ask for besides the default ("diff", "patch"…). */
    raws?: Record<string, { mime: string; build: (r: Ran) => string }>;
    /** `varies`: the result is random (new keys, salts); the example shows one, checked by shape. */
    /** `live`: it needs the running server (database), so the self-check does not run it. */
    example: { body: object; result: object; varies?: boolean; live?: boolean };
}

export const inputAbout = (e: Endpoint) =>
    e.inputAbout ?? (e.input === 'text' ? 'text' : 'JSON text, or any JSON value');

// ---------- Helpers the endpoint lists share ----------

export const indent = z
    .union([z.literal(2), z.literal(4), z.literal('tab')])
    .default(2)
    .describe('Indentation: 2 or 4 spaces, or "tab"');
export const noOptions = z.object({}).strict();

export const bytes = (s: string) => new TextEncoder().encode(s).length;
export const output = ({ result }: Ran) => ({ output: result.copy ?? '' });
export const percentSmaller = (before: number, after: number) =>
    before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;

export const changesMarkdown = (changes: Change[]) => {
    const cell = (v: unknown) =>
        String(v ?? '')
            .replace(/\|/g, '\\|')
            .replace(/\n/g, ' ');
    return `| Change | Path | Before | After |\n|---|---|---|---|\n${changes
        .map(
            (c) =>
                `| ${c.kind} | \`${cell(c.path)}\` | ${c.kind === 'added' ? '' : `\`${cell(JSON.stringify(c.from))}\``} | ${c.kind === 'removed' ? '' : `\`${cell(JSON.stringify(c.to))}\``} |`,
        )
        .join('\n')}\n`;
};

export const compareOf = (r: Ran) => {
    const view = r.result.view;
    if (view.kind !== 'compare') throw new Error('Not a comparison');
    return view;
};

/** ?raw=patch and ?raw=markdown for compares of data (JSON, XML, YAML, CSV). */
export const dataCompareRaws = {
    patch: {
        mime: 'application/json-patch+json',
        build: (r: Ran) => JSON.stringify(toJsonPatch(compareOf(r).changes), null, 2),
    },
    markdown: { mime: 'text/markdown', build: (r: Ran) => changesMarkdown(compareOf(r).changes) },
};

// ---------- Running a call ----------

export interface ApiError {
    status: number;
    code: string;
    message: string;
    /** Which input the problem is in (compare: "a" or "b"). */
    field?: string;
    line?: number;
    col?: number;
    hint?: string;
}

/** Longest input accepted, in characters (each of a and b for compare). */
export const MAX_INPUT = 1_000_000;

export type ApiOutcome =
    | { ok: true; result: object; ran: Ran }
    | {
          ok: false;
          error: ApiError;
          /** Validate answers unreadable input with 200. */ result?: object;
      };

const fail = (status: number, code: string, message: string, extra: Partial<ApiError> = {}) =>
    ({ ok: false, error: { status, code, message, ...extra } }) as const;

function textOf(e: Endpoint, value: unknown, field: string): string | ApiError {
    if (value === undefined)
        return { status: 400, code: 'missing_input', message: `Send ${field}`, field };
    if (typeof value !== 'string' && e.input === 'text')
        return { status: 400, code: 'bad_input', message: `${field} must be a string`, field };
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    const max = e.maxInput ?? MAX_INPUT;
    if (text.length > max)
        return {
            status: 413,
            code: 'too_large',
            message: `${field} is longer than ${max.toLocaleString('en')} characters`,
            field,
        };
    return text;
}

/** Run one endpoint on a request body. Never throws (async endpoints: never rejects). */
export function runEndpoint(e: Endpoint, body: unknown): ApiOutcome | Promise<ApiOutcome> {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        return fail(400, 'bad_request', 'The body must be a JSON object');
    const b = body as Record<string, unknown>;

    const parsedOptions = e.options.safeParse(b.options ?? {});
    if (!parsedOptions.success) {
        const issue = parsedOptions.error.issues[0];
        return fail(
            400,
            'bad_options',
            `options${issue.path.length ? `.${issue.path.join('.')}` : ''}: ${issue.message}`,
        );
    }
    const o = parsedOptions.data as Record<string, unknown>;

    const ranBy = (
        run: NonNullable<Endpoint['run']>,
        text: string,
    ): ApiOutcome | Promise<ApiOutcome> => {
        const failed = (err: unknown) => fail(422, 'cannot_run', (err as Error).message);
        const done = (result: TaskResult): ApiOutcome => {
            const ran: Ran = { result, text };
            return { ok: true, result: e.shape(ran, o), ran };
        };
        try {
            const result = run(o, text);
            return result instanceof Promise ? result.then(done).catch(failed) : done(result);
        } catch (err) {
            return failed(err);
        }
    };
    if (e.run && e.input === 'none') return ranBy(e.run, '');

    const settings: TaskOptions = structuredClone(DEFAULT_OPTIONS);
    e.apply?.(o, settings);

    // Check against a schema: the schema must be there and be JSON
    if (e.task === 'schema' && o.mode === 'check') {
        if (o.schema === undefined)
            return fail(400, 'missing_schema', 'options.schema is needed when mode is "check"');
        if (typeof o.schema === 'string') {
            const s = parseJson(o.schema);
            if (!s.ok)
                return fail(422, 'invalid_schema', 'options.schema is not valid JSON', {
                    field: 'options.schema',
                    ...(s.empty ? {} : s.error),
                });
            o.schema = s.value;
        }
    }

    const fields = e.pair ? ['a', 'b'] : ['input'];
    const read = [];
    for (const field of fields) {
        const given = b[field];
        if (
            e.optionalInput &&
            (given === undefined || (typeof given === 'string' && !given.trim()))
        ) {
            read.push({ status: 'ok', kind: TASKS[e.task].input, text: '' } as const);
            continue;
        }
        const text = textOf(e, given, field);
        if (typeof text !== 'string') return { ok: false, error: text };
        const r = readInput(text, TASKS[e.task].input, {
            csvDelimiter: settings.csvDelimiter,
            csvStrict: e.task === 'csv-validate',
            sqlDialect: settings.sqlDialect,
            preserveWhitespace: TASKS[e.task].preserveWhitespace,
        });
        if (r.status === 'empty') return fail(400, 'empty_input', `${field} is empty`, { field });
        if (r.status === 'error') {
            const err = {
                status: 422,
                code: 'invalid_input',
                message: `${field} is not valid: ${r.error.message}`,
                field,
                line: r.error.line,
                col: r.error.col,
                hint: r.error.hint,
            };
            if (e.answersInvalid)
                return {
                    ok: false,
                    error: err,
                    result: {
                        valid: false,
                        error: {
                            line: err.line,
                            col: err.col,
                            message: r.error.message,
                            hint: err.hint,
                        },
                    },
                };
            return { ok: false, error: err };
        }
        read.push(r);
    }

    if (e.run) return ranBy(e.run, read[0].text);
    try {
        const result = runTask(e.task, read[0], settings, read[1]);
        const ran: Ran = { result, text: read[0].text, value: read[0].value };
        return { ok: true, result: e.shape(ran, o), ran };
    } catch (err) {
        return fail(422, 'cannot_convert', (err as Error).message);
    }
}

/**
 * Compare for a tool: every change, a unified diff of the two (formatted) texts, and for data
 * (XML, YAML, CSV) a JSON Patch. ?raw=diff, ?raw=markdown and, for data, ?raw=patch.
 */
export function compareParts(ext: string, data: boolean) {
    const diffOf = (r: Ran) => {
        const { sides } = compareOf(r);
        return sides
            ? (unifiedTextDiff(sides.a, sides.b, [`original.${ext}`, `changed.${ext}`]) ?? '')
            : '';
    };
    return {
        shape: (r: Ran) => {
            const { changes } = compareOf(r);
            return {
                identical: changes.length === 0,
                count: changes.length,
                changes,
                ...(data ? { patch: toJsonPatch(changes) } : {}),
                diff: diffOf(r),
            };
        },
        raws: {
            diff: { mime: 'text/x-diff', build: diffOf },
            ...(data ? { patch: dataCompareRaws.patch } : {}),
            markdown: dataCompareRaws.markdown,
        },
    };
}
