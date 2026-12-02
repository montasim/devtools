import { z } from 'zod';

import {
    type Json,
    type Change,
    parseJson,
    toJsonPatch,
    unifiedDiff,
    validateAgainstSchema,
} from '@/features/json/engine';
import { DEFAULT_OPTIONS, type TaskOptions } from '@/features/json/tasks/options';
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { readInput, runTask, type TaskResult } from '@/features/json/tasks/run-task';

/**
 * The JSON tool's REST API (/api/v1/tools/json/<slug>): one endpoint per task on the JSON page, with
 * the same settings. Each runs the page's own engine (runTask), so the API and the page always agree.
 * The OpenAPI document and the page's API tab are built from this list too.
 */

const indent = z
    .union([z.literal(2), z.literal(4), z.literal('tab')])
    .default(2)
    .describe('Indentation: 2 or 4 spaces, or "tab"');
const noOptions = z.object({}).strict();

/** What an endpoint gets, already read and checked. */
interface Ran {
    result: TaskResult;
    text: string;
    value?: Json;
}

export interface JsonEndpoint {
    slug: string;
    task: TaskId;
    summary: string;
    description: string;
    /** `json`: input may be JSON text or any JSON value. `text`: input must be a string. */
    input: 'json' | 'text';
    /** Compare takes two inputs, `a` and `b`, instead of `input`. */
    pair?: boolean;
    options: z.ZodObject;
    /** Copy the API's options onto the page's settings. */
    apply?: (o: Record<string, unknown>, into: TaskOptions) => void;
    /** The JSON response's `result`. */
    shape: (r: Ran, options: Record<string, unknown>) => object;
    /** What `?raw=` can ask for besides the default ("diff", "patch"…). */
    raws?: Record<string, { mime: string; build: (r: Ran) => string }>;
    example: { body: object; result: object };
}

const output = ({ result }: Ran) => ({ output: result.copy ?? '' });
const bytes = (s: string) => new TextEncoder().encode(s).length;

const changesMarkdown = (changes: Change[]) => {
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

const compareOf = (r: Ran) => {
    const view = r.result.view;
    if (view.kind !== 'compare') throw new Error('Not a comparison');
    return view;
};

const sample = { name: 'Ada', tags: ['math', 'code'], active: true };

export const JSON_ENDPOINTS: JsonEndpoint[] = [
    {
        slug: 'format',
        task: 'format',
        summary: 'Format',
        description: 'Pretty-print JSON with 2 or 4 spaces or tabs, and optionally sort keys.',
        input: 'json',
        options: z.object({
            indent,
            sortKeys: z.boolean().default(false).describe('Sort object keys alphabetically'),
        }),
        apply: (o, into) => {
            into.indent = o.indent as TaskOptions['indent'];
            into.sortKeys = o.sortKeys as boolean;
        },
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
        },
        example: {
            body: { input: { name: 'Ada', tags: ['math', 'code'] }, options: { indent: 2 } },
            result: {
                output: '{\n  "name": "Ada",\n  "tags": [\n    "math",\n    "code"\n  ]\n}',
                lines: 7,
                bytes: 59,
            },
        },
    },
    {
        slug: 'minify',
        task: 'minify',
        summary: 'Minify',
        description: 'Remove all whitespace to make the JSON as small as possible.',
        input: 'json',
        options: noOptions,
        shape: ({ result, text }) => {
            const s = result.copy ?? '';
            const before = bytes(text);
            const after = bytes(s);
            return {
                output: s,
                bytesBefore: before,
                bytesAfter: after,
                savedPercent: before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0,
            };
        },
        example: {
            body: { input: '{\n  "name": "Ada",\n  "active": true\n}' },
            result: {
                output: '{"name":"Ada","active":true}',
                bytesBefore: 37,
                bytesAfter: 28,
                savedPercent: 24,
            },
        },
    },
    {
        slug: 'validate',
        task: 'validate',
        summary: 'Validate',
        description:
            'Check that the text is valid JSON. Invalid JSON is still a 200: valid is false and error says where and how to fix it.',
        input: 'json',
        options: noOptions,
        shape: ({ result }) => {
            if (result.view.kind !== 'validate') return { valid: true };
            const { paths: _paths, ...stats } = result.view.report;
            return { valid: true, stats };
        },
        example: {
            body: { input: '{"name":"Ada","tags":["math","code"]}' },
            result: {
                valid: true,
                stats: {
                    rootType: 'object',
                    topLevel: 2,
                    keys: 2,
                    depth: 2,
                    counts: { object: 1, array: 1, string: 3, number: 0, boolean: 0, null: 0 },
                    bytes: 37,
                    minBytes: 37,
                },
            },
        },
    },
    {
        slug: 'compare',
        task: 'compare',
        summary: 'Compare',
        description:
            'Every difference between two JSON documents (a and b): added, removed, changed and moved values, as a list, a JSON Patch (RFC 6902) and a unified diff.',
        input: 'json',
        pair: true,
        options: z.object({
            ignoreOrder: z
                .boolean()
                .default(true)
                .describe('Ignore key order (objects with the same keys in another order match)'),
            ignoreCase: z.boolean().default(false).describe('Compare text without case'),
        }),
        apply: (o, into) => {
            into.compare = {
                ...into.compare,
                ignoreOrder: o.ignoreOrder as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: (r) => {
            const { changes, a, b } = compareOf(r);
            return {
                identical: changes.length === 0,
                count: changes.length,
                changes,
                patch: toJsonPatch(changes),
                diff: unifiedDiff(a, b),
            };
        },
        raws: {
            diff: {
                mime: 'text/x-diff',
                build: (r) => {
                    const { a, b } = compareOf(r);
                    return unifiedDiff(a, b) ?? '';
                },
            },
            patch: {
                mime: 'application/json-patch+json',
                build: (r) => JSON.stringify(toJsonPatch(compareOf(r).changes), null, 2),
            },
            markdown: {
                mime: 'text/markdown',
                build: (r) => changesMarkdown(compareOf(r).changes),
            },
        },
        example: {
            body: { a: { name: 'Ada', age: 36 }, b: { name: 'Ada', age: 37, city: 'London' } },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$.age', from: 36, to: 37 },
                    { kind: 'added', path: '$.city', to: 'London' },
                ],
                patch: [
                    { op: 'replace', path: '/age', value: 37 },
                    { op: 'add', path: '/city', value: 'London' },
                ],
                diff: '--- a/original.json\n+++ b/changed.json\n@@ -1,4 +1,5 @@\n {\n   "name": "Ada",\n-  "age": 36\n+  "age": 37,\n+  "city": "London"\n }\n',
            },
        },
    },
    {
        slug: 'schema',
        task: 'schema',
        summary: 'Schema',
        description:
            'mode "generate" creates a JSON Schema (draft-07) from the data; mode "check" checks the data against the schema you send.',
        input: 'json',
        options: z.object({
            mode: z
                .enum(['generate', 'check'])
                .default('generate')
                .describe('"generate" a schema from the data, or "check" the data against one'),
            schema: z
                .unknown()
                .optional()
                .describe('Check only: the JSON Schema, as an object or as JSON text'),
        }),
        apply: (o, into) => {
            into.schemaMode = o.mode as TaskOptions['schemaMode'];
        },
        shape: ({ result, value }, o) => {
            if (o.mode === 'generate') return { schema: JSON.parse(result.copy ?? '{}') as Json };
            const problems = validateAgainstSchema(value as Json, o.schema as Json);
            return { valid: problems.length === 0, problems };
        },
        example: {
            body: { input: sample, options: { mode: 'generate' } },
            result: {
                schema: {
                    $schema: 'http://json-schema.org/draft-07/schema#',
                    type: 'object',
                    properties: {
                        name: { type: 'string' },
                        tags: { type: 'array', items: { type: 'string' } },
                        active: { type: 'boolean' },
                    },
                    required: ['name', 'tags', 'active'],
                },
            },
        },
    },
    {
        slug: 'tree',
        task: 'tree',
        summary: 'Tree view',
        description:
            'The parsed document, for walking it in your own code; the same data the page draws as a tree.',
        input: 'json',
        options: noOptions,
        shape: ({ value }) => ({ value }),
        example: { body: { input: '{"name":"Ada"}' }, result: { value: { name: 'Ada' } } },
    },
    {
        slug: 'inspect',
        task: 'inspect',
        summary: 'Inspect',
        description:
            'Types, size, depth and every path in the document (the first 400 paths) with a preview of each value.',
        input: 'json',
        options: noOptions,
        shape: ({ result }) =>
            result.view.kind === 'inspect' ? { report: result.view.report } : {},
        example: {
            body: { input: '{"name":"Ada"}' },
            result: {
                report: {
                    rootType: 'object',
                    topLevel: 1,
                    keys: 1,
                    depth: 1,
                    counts: { object: 1, array: 0, string: 1, number: 0, boolean: 0, null: 0 },
                    paths: [
                        { path: '$', type: 'object', preview: '1 keys' },
                        { path: '$.name', type: 'string', preview: '"Ada"' },
                    ],
                    bytes: 14,
                    minBytes: 14,
                },
            },
        },
    },
    {
        slug: 'typescript',
        task: 'typescript',
        summary: 'TypeScript',
        description: 'TypeScript interfaces that describe the data.',
        input: 'json',
        options: z.object({
            rootName: z
                .string()
                .regex(/^[A-Za-z_$][\w$]*$/, 'A type name: letters, digits, _ or $')
                .max(64)
                .default('Root')
                .describe('Name of the top-level type'),
        }),
        apply: (o, into) => {
            into.rootName = o.rootName as string;
        },
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, interfaces: (s.match(/interface /g) ?? []).length };
        },
        example: {
            body: { input: '{"name":"Ada","age":36}', options: { rootName: 'Person' } },
            result: {
                output: 'export interface Person {\n  name: string;\n  age: number;\n}',
                interfaces: 1,
            },
        },
    },
    {
        slug: 'yaml',
        task: 'yaml',
        summary: 'YAML',
        description: 'The same data as YAML.',
        input: 'json',
        options: noOptions,
        shape: output,
        example: {
            body: { input: '{"name":"Ada","tags":["math"]}' },
            result: { output: 'name: Ada\ntags:\n  - math' },
        },
    },
    {
        slug: 'csv',
        task: 'csv',
        summary: 'CSV',
        description:
            'A list of objects as CSV: each item is a row, nested fields become columns like customer.name.',
        input: 'json',
        options: noOptions,
        shape: ({ result }) =>
            result.view.kind === 'table'
                ? { output: result.copy ?? '', columns: result.view.cols, rows: result.view.rows }
                : output({ result } as Ran),
        example: {
            body: {
                input: [
                    { name: 'Ada', age: 36 },
                    { name: 'Alan', age: 41 },
                ],
            },
            result: {
                output: 'name,age\nAda,36\nAlan,41',
                columns: ['name', 'age'],
                rows: [
                    { name: 'Ada', age: 36 },
                    { name: 'Alan', age: 41 },
                ],
            },
        },
    },
    {
        slug: 'xml',
        task: 'xml',
        summary: 'XML',
        description: 'The same data as XML.',
        input: 'json',
        options: noOptions,
        shape: output,
        example: {
            body: { input: '{"name":"Ada"}' },
            result: {
                output: '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <name>Ada</name>\n</root>',
            },
        },
    },
    {
        slug: 'toon',
        task: 'toon',
        summary: 'TOON',
        description: 'TOON, a compact format for AI prompts, and how much shorter it is.',
        input: 'json',
        options: noOptions,
        shape: ({ result, value }) => {
            const s = result.copy ?? '';
            const min = JSON.stringify(value).length;
            return { output: s, savedPercent: min ? Math.round((1 - s.length / min) * 100) : 0 };
        },
        example: {
            body: { input: '{"name":"Ada","tags":["math","code"]}' },
            result: { output: 'name: Ada\ntags[2]: math,code', savedPercent: 24 },
        },
    },
    {
        slug: 'escape',
        task: 'escape',
        summary: 'Escaped string',
        description: 'Any text as a JSON string literal, ready to paste inside JSON.',
        input: 'text',
        options: noOptions,
        shape: output,
        example: {
            body: { input: 'Line one\nShe said "hi"' },
            result: { output: '"Line one\\nShe said \\"hi\\""' },
        },
    },
    {
        slug: 'from-toon',
        task: 'from-toon',
        summary: 'From TOON',
        description: 'TOON back into JSON.',
        input: 'text',
        options: noOptions,
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: 'name: Ada\ntags[2]: math,code' },
            result: {
                output: '{\n  "name": "Ada",\n  "tags": [\n    "math",\n    "code"\n  ]\n}',
                value: { name: 'Ada', tags: ['math', 'code'] },
            },
        },
    },
    {
        slug: 'unescape',
        task: 'unescape',
        summary: 'Unescape string',
        description: 'A JSON string literal (with \\n, \\" …) back into plain text.',
        input: 'text',
        options: noOptions,
        shape: output,
        example: {
            body: { input: '"Line one\\nShe said \\"hi\\""' },
            result: { output: 'Line one\nShe said "hi"' },
        },
    },
];

export const jsonEndpoint = (slug: string) => JSON_ENDPOINTS.find((e) => e.slug === slug);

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
          /** Validate answers invalid JSON with 200. */ result?: object;
      };

const fail = (status: number, code: string, message: string, extra: Partial<ApiError> = {}) =>
    ({ ok: false, error: { status, code, message, ...extra } }) as const;

function textOf(e: JsonEndpoint, value: unknown, field: string): string | ApiError {
    if (value === undefined)
        return { status: 400, code: 'missing_input', message: `Send ${field}`, field };
    if (typeof value !== 'string' && e.input === 'text')
        return { status: 400, code: 'bad_input', message: `${field} must be a string`, field };
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    if (text.length > MAX_INPUT)
        return {
            status: 413,
            code: 'too_large',
            message: `${field} is longer than ${MAX_INPUT.toLocaleString('en')} characters`,
            field,
        };
    return text;
}

/** Run one endpoint on a request body. Never throws. */
export function runJsonEndpoint(e: JsonEndpoint, body: unknown): ApiOutcome {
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
        const text = textOf(e, b[field], field);
        if (typeof text !== 'string') return { ok: false, error: text };
        const r = readInput(text, TASKS[e.task].input);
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
            if (e.task === 'validate')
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

    try {
        const result = runTask(e.task, read[0], settings, read[1]);
        const ran: Ran = { result, text: read[0].text, value: read[0].value };
        return { ok: true, result: e.shape(ran, o), ran };
    } catch (err) {
        return fail(422, 'cannot_convert', (err as Error).message);
    }
}
