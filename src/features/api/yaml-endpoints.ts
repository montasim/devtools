import { z } from 'zod';

import type { TaskOptions } from '@/features/json/tasks/options';

import { bytes, compareParts, type Endpoint, indent, noOptions } from './endpoint';

/** The YAML tool's REST API (/api/v1/tools/yaml/<slug>): one endpoint per task on the YAML page. */

const about = 'YAML text';
/** YAML can't be indented with tabs. */
const yamlIndent = z
    .union([z.literal(2), z.literal(4)])
    .default(2)
    .describe('Indentation: 2 or 4 spaces');
const setIndent = (o: Record<string, unknown>, into: TaskOptions) => {
    into.indent = o.indent as TaskOptions['indent'];
};
const compare = compareParts('yaml', true);
const doc = 'name: Ada\ntags:\n- math\n- code\n';

export const YAML_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'yaml-format',
        summary: 'Format',
        description: 'Re-indent YAML with 2 or 4 spaces; comments are kept.',
        input: 'text',
        inputAbout: about,
        output: 'yaml',
        options: z.object({ indent: yamlIndent }),
        apply: setIndent,
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
        },
        example: {
            body: { input: doc, options: { indent: 2 } },
            result: { output: 'name: Ada\ntags:\n  - math\n  - code', lines: 4, bytes: 33 },
        },
    },
    {
        slug: 'validate',
        task: 'yaml-validate',
        summary: 'Validate',
        description:
            'Check that the text is valid YAML. Broken YAML is still a 200: valid is false and error says where.',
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
                    keys: 2,
                    depth: 2,
                    counts: { object: 1, array: 1, string: 3, number: 0, boolean: 0, null: 0 },
                    bytes: 30,
                    minBytes: 37,
                },
            },
        },
    },
    {
        slug: 'tree',
        task: 'yaml-tree',
        summary: 'Tree view',
        description: 'The parsed document as JSON, for walking it in your own code.',
        input: 'text',
        inputAbout: about,
        options: noOptions,
        shape: ({ value }) => ({ value }),
        example: {
            body: { input: 'name: Ada\nage: 36\n' },
            result: { value: { name: 'Ada', age: 36 } },
        },
    },
    {
        slug: 'to-json',
        task: 'yaml-to-json',
        summary: 'To JSON',
        description: 'The same data as JSON.',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ indent }),
        apply: setIndent,
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: doc },
            result: {
                output: '{\n  "name": "Ada",\n  "tags": [\n    "math",\n    "code"\n  ]\n}',
                value: { name: 'Ada', tags: ['math', 'code'] },
            },
        },
    },
    {
        slug: 'from-json',
        task: 'yaml-from-json',
        summary: 'From JSON',
        description: 'JSON as YAML.',
        input: 'json',
        output: 'yaml',
        options: z.object({ indent: yamlIndent }),
        apply: setIndent,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: { name: 'Ada', tags: ['math', 'code'] } },
            result: { output: 'name: Ada\ntags:\n  - math\n  - code' },
        },
    },
    {
        slug: 'compare',
        task: 'yaml-compare',
        summary: 'Compare',
        description:
            'Every difference between two YAML documents (a and b), as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            ignoreOrder: z
                .boolean()
                .default(true)
                .describe('Ignore key order (maps with the same keys in another order match)'),
            ignoreCase: z.boolean().default(false).describe('Compare text without case'),
        }),
        apply: (o, into) => {
            into.compare = {
                ...into.compare,
                ignoreOrder: o.ignoreOrder as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: 'name: Ada\nage: 36\n', b: 'name: Ada\nage: 37\ncity: London\n' },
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
                diff: '--- a/original.yaml\n+++ b/changed.yaml\n@@ -1,2 +1,3 @@\n name: Ada\n-age: 36\n+age: 37\n+city: London\n',
            },
        },
    },
];
