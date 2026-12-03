import { z } from 'zod';

import type { TaskOptions } from '@/features/json/tasks/options';

import { bytes, compareParts, type Endpoint, indent, noOptions } from './endpoint';

/** The TOML tool's REST API (/api/v1/tools/toml/<slug>): one endpoint per task on the TOML page. */

const about = 'TOML text';
const setIndent = (o: Record<string, unknown>, into: TaskOptions) => {
    into.indent = o.indent as TaskOptions['indent'];
};
export const compareOptions = z.object({
    ignoreOrder: z
        .boolean()
        .default(true)
        .describe('Ignore key order (tables with the same keys in another order match)'),
    ignoreCase: z.boolean().default(false).describe('Compare text without case'),
});
export const applyCompare = (o: Record<string, unknown>, into: TaskOptions) => {
    into.compare = {
        ...into.compare,
        ignoreOrder: o.ignoreOrder as boolean,
        ignoreCase: o.ignoreCase as boolean,
    };
};
const compare = compareParts('toml', true);
const doc = 'name = "app"\n\n[server]\nport = 8080\n';

export const TOML_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'toml-format',
        summary: 'Format',
        description: 'Lay TOML out the standard way. Comments are not kept.',
        input: 'text',
        inputAbout: about,
        output: 'toml',
        options: noOptions,
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
        },
        example: {
            body: { input: 'name="app"\n[server]\nport=8080' },
            result: { output: 'name = "app"\n\n[server]\nport = 8080', lines: 4, bytes: 34 },
        },
    },
    {
        slug: 'validate',
        task: 'toml-validate',
        summary: 'Validate',
        description:
            'Check that the text is valid TOML 1.0. Broken TOML is still a 200: valid is false and error says where.',
        input: 'text',
        inputAbout: about,
        answersInvalid: true,
        options: noOptions,
        shape: ({ result }) => {
            if (result.view.kind !== 'validate') return { valid: true };
            const { paths: _paths, ...stats } = result.view.report;
            return { valid: true, stats };
        },
        example: {
            body: { input: doc },
            result: {
                valid: true,
                stats: {
                    rootType: 'object',
                    topLevel: 2,
                    keys: 3,
                    depth: 2,
                    counts: { object: 2, array: 0, string: 1, number: 1, boolean: 0, null: 0 },
                    bytes: 35,
                    minBytes: 37,
                },
            },
        },
    },
    {
        slug: 'tree',
        task: 'toml-tree',
        summary: 'Tree view',
        description:
            'The parsed document as JSON (dates as ISO text), for walking it in your own code.',
        input: 'text',
        inputAbout: about,
        options: noOptions,
        shape: ({ value }) => ({ value }),
        example: {
            body: { input: doc },
            result: { value: { name: 'app', server: { port: 8080 } } },
        },
    },
    {
        slug: 'to-json',
        task: 'toml-to-json',
        summary: 'To JSON',
        description: 'The same data as JSON. Dates become ISO text.',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ indent }),
        apply: setIndent,
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: doc },
            result: {
                output: '{\n  "name": "app",\n  "server": {\n    "port": 8080\n  }\n}',
                value: { name: 'app', server: { port: 8080 } },
            },
        },
    },
    {
        slug: 'from-json',
        task: 'toml-from-json',
        summary: 'From JSON',
        description:
            'A JSON object as TOML. The top level must be an object; null values are left out (TOML has no null).',
        input: 'json',
        output: 'toml',
        options: noOptions,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: { name: 'app', server: { port: 8080 } } },
            result: { output: 'name = "app"\n\n[server]\nport = 8080' },
        },
    },
    {
        slug: 'compare',
        task: 'toml-compare',
        summary: 'Compare',
        description:
            'Every difference between two TOML documents (a and b), as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: compareOptions,
        apply: applyCompare,
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: 'name = "app"\nport = 80\n', b: 'name = "app"\nport = 81\ndebug = true\n' },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$.port', from: 80, to: 81 },
                    { kind: 'added', path: '$.debug', to: true },
                ],
                patch: [
                    { op: 'replace', path: '/port', value: 81 },
                    { op: 'add', path: '/debug', value: true },
                ],
                diff: '--- a/original.toml\n+++ b/changed.toml\n@@ -1,2 +1,3 @@\n name = "app"\n-port = 80\n+port = 81\n+debug = true\n',
            },
        },
    },
];
