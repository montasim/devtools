import { z } from 'zod';

import type { TaskOptions } from '@/features/json/tasks/options';

import { bytes, compareParts, type Endpoint, indent, noOptions, percentSmaller } from './endpoint';

/** The XML tool's REST API (/api/v1/tools/xml/<slug>): one endpoint per task on the XML page. */

const about = 'XML text';
const setIndent = (o: Record<string, unknown>, into: TaskOptions) => {
    into.indent = o.indent as TaskOptions['indent'];
};
const compare = compareParts('xml', true);
const doc = '<person><name>Ada</name><tags><tag>math</tag><tag>code</tag></tags></person>';

export const XML_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'xml-format',
        summary: 'Format',
        description: 'Indent XML with 2 or 4 spaces or tabs, one element per line.',
        input: 'text',
        inputAbout: about,
        output: 'xml',
        options: z.object({ indent }),
        apply: setIndent,
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
        },
        example: {
            body: { input: doc, options: { indent: 2 } },
            result: {
                output: '<person>\n  <name>Ada</name>\n  <tags>\n    <tag>math</tag>\n    <tag>code</tag>\n  </tags>\n</person>',
                lines: 7,
                bytes: 96,
            },
        },
    },
    {
        slug: 'minify',
        task: 'xml-minify',
        summary: 'Minify',
        description: 'Remove the spaces between tags; text and comments are kept.',
        input: 'text',
        inputAbout: about,
        output: 'xml',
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
            body: { input: '<person>\n  <name>Ada</name>\n  <age>36</age>\n</person>' },
            result: {
                output: '<person><name>Ada</name><age>36</age></person>',
                bytesBefore: 53,
                bytesAfter: 46,
                savedPercent: 13,
            },
        },
    },
    {
        slug: 'validate',
        task: 'xml-validate',
        summary: 'Validate',
        description:
            'Check that the XML is well-formed with one root element. Broken XML is still a 200: valid is false and error says where.',
        input: 'text',
        inputAbout: about,
        answersInvalid: true,
        options: noOptions,
        shape: ({ result }) =>
            result.view.kind === 'xml-validate'
                ? { valid: true, stats: result.view.stats }
                : { valid: true },
        example: {
            body: { input: doc },
            result: {
                valid: true,
                stats: {
                    root: 'person',
                    elements: 5,
                    attributes: 0,
                    depth: 3,
                    comments: 0,
                    hasDeclaration: false,
                },
            },
        },
    },
    {
        slug: 'tree',
        task: 'xml-tree',
        summary: 'Tree view',
        description:
            'The parsed document as JSON, for walking it in your own code: attributes under "@attributes", text under "#text".',
        input: 'text',
        inputAbout: about,
        options: noOptions,
        shape: ({ value }) => ({ value }),
        example: {
            body: { input: '<person id="7"><name>Ada</name></person>' },
            result: { value: { person: { '@attributes': { id: '7' }, name: 'Ada' } } },
        },
    },
    {
        slug: 'to-json',
        task: 'xml-to-json',
        summary: 'To JSON',
        description:
            'The same data as JSON: attributes under "@attributes", text under "#text", repeated elements as a list.',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ indent }),
        apply: setIndent,
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: doc },
            result: {
                output: '{\n  "person": {\n    "name": "Ada",\n    "tags": {\n      "tag": [\n        "math",\n        "code"\n      ]\n    }\n  }\n}',
                value: { person: { name: 'Ada', tags: { tag: ['math', 'code'] } } },
            },
        },
    },
    {
        slug: 'compare',
        task: 'xml-compare',
        summary: 'Compare',
        description:
            'Every difference between two XML documents (a and b), as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            ignoreOrder: z
                .boolean()
                .default(true)
                .describe('Ignore the order of elements and attributes'),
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
            body: {
                a: '<person><name>Ada</name><age>36</age></person>',
                b: '<person><name>Ada</name><age>37</age><city>London</city></person>',
            },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$.person.age', from: '36', to: '37' },
                    { kind: 'added', path: '$.person.city', to: 'London' },
                ],
                patch: [
                    { op: 'replace', path: '/person/age', value: '37' },
                    { op: 'add', path: '/person/city', value: 'London' },
                ],
                diff: '--- a/original.xml\n+++ b/changed.xml\n@@ -1,4 +1,5 @@\n <person>\n   <name>Ada</name>\n-  <age>36</age>\n+  <age>37</age>\n+  <city>London</city>\n </person>\n',
            },
        },
    },
];
