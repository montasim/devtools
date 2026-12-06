import { z } from 'zod';

import {
    CODE_LANGUAGES,
    toJsonPatch,
    unifiedDiff,
    validateAgainstSchema,
    type CodeLanguage,
    type Json,
} from '@/features/json/engine';
import { queryJsonPath } from '@/features/json/engine/jsonpath';
import type { TaskOptions } from '@/features/json/tasks/options';

import {
    bytes,
    changesMarkdown,
    compareOf,
    type Endpoint,
    indent,
    noOptions,
    output,
    percentSmaller,
    type Ran,
} from './endpoint';

/** The JSON tool's REST API (/api/v1/tools/json/<slug>): one endpoint per task on the JSON page. */

const sample = { name: 'Ada', tags: ['math', 'code'], active: true };

export const JSON_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'format',
        summary: 'Format',
        description: 'Pretty-print JSON with 2 or 4 spaces or tabs, and optionally sort keys.',
        input: 'json',
        output: 'json',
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
        output: 'json',
        options: noOptions,
        shape: ({ result, text }) => {
            const s = result.copy ?? '';
            const before = bytes(text);
            const after = bytes(s);
            return {
                output: s,
                bytesBefore: before,
                bytesAfter: after,
                savedPercent: percentSmaller(before, after),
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
        answersInvalid: true,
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
        slug: 'query',
        task: 'json-query',
        summary: 'Query',
        description:
            "Every value a JSONPath query matches, with its path: $, .key, ['key'], [0], [-1], [*], .., [start:end:step], unions [a,b], and filters [?(@.price < 10 && @.tags)].",
        input: 'json',
        options: z.object({
            path: z.string().min(1).max(2000).describe('The JSONPath query, starting with $'),
        }),
        apply: (o, into) => {
            into.jsonPath = o.path as string;
        },
        shape: ({ value }, o) => {
            const matches = queryJsonPath(value as Json, o.path as string);
            return { count: matches.length, matches };
        },
        example: {
            body: {
                input: '{"books":[{"title":"Emma","price":8},{"title":"Dracula","price":12}]}',
                options: { path: '$.books[?(@.price < 10)].title' },
            },
            result: { count: 1, matches: [{ path: "$['books'][0]['title']", value: 'Emma' }] },
        },
    },
    {
        slug: 'typescript',
        task: 'typescript',
        summary: 'TypeScript',
        description: 'TypeScript interfaces that describe the data.',
        input: 'json',
        output: 'typescript',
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
        slug: 'code',
        task: 'json-code',
        summary: 'Code types',
        description:
            'Generate types from JSON in TypeScript, Go, Python, Rust, Swift, Kotlin, JSON Schema, Zod or C#. Missing keys become optional and nulls nullable.',
        input: 'json',
        output: 'text',
        options: z.object({
            language: z
                .enum(CODE_LANGUAGES.map((l) => l.value) as [CodeLanguage, ...CodeLanguage[]])
                .default('go')
                .describe('Target language'),
            tsStyle: z.enum(['interface', 'type']).default('interface'),
            tsReadonly: z.boolean().default(false),
            pythonStyle: z.enum(['dataclass', 'pydantic']).default('dataclass'),
            rootName: z
                .string()
                .regex(/^[A-Za-z_]\w*$/, 'A type name: letters, digits and _')
                .max(64)
                .default('Root')
                .describe('Name of the top-level type'),
        }),
        apply: (o, into) => {
            into.codeLanguage = o.language as CodeLanguage;
            into.tsStyle = o.tsStyle as TaskOptions['tsStyle'];
            into.tsReadonly = o.tsReadonly as boolean;
            into.pythonStyle = o.pythonStyle as TaskOptions['pythonStyle'];
            into.rootName = o.rootName as string;
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: {
                input: '[{"id":1,"name":"Ada"},{"id":2,"name":"Grace","email":null}]',
                options: { language: 'go', rootName: 'User' },
            },
            result: {
                output: 'type UserItem struct {\n\tId    int64       `json:"id"`\n\tName  string      `json:"name"`\n\tEmail interface{} `json:"email,omitempty"`\n}\n\ntype User []UserItem',
            },
        },
    },
    {
        slug: 'yaml',
        task: 'yaml',
        summary: 'YAML',
        description: 'The same data as YAML.',
        input: 'json',
        output: 'yaml',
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
        output: 'csv',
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
        output: 'xml',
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
        output: 'toon',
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
        output: 'string',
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
        output: 'json',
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
        output: 'text',
        options: noOptions,
        shape: output,
        example: {
            body: { input: '"Line one\\nShe said \\"hi\\""' },
            result: { output: 'Line one\nShe said "hi"' },
        },
    },
];
