import { z } from 'zod';

import { jsonDiffReport } from '@/lib/json-diff';
import { JsonProblem } from '@/lib/json-tree';
import { canonicalJson, compareTexts, type TextComparison } from '@/lib/text-diff';
import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

export type ComparePair = { a: string; b: string };

const options = z.object({
    ignoreSpace: z
        .boolean()
        .default(false)
        .describe('Treat runs of spaces and tabs as one, and skip blank lines'),
    ignoreCase: z.boolean().default(false).describe('Treat upper and lower case as the same'),
});

const textOptions = options.extend({
    json: z
        .boolean()
        .default(false)
        .describe(
            'Read both texts as JSON and compare the data, whatever the key order or spacing',
        ),
});

const asJson = (text: string, side: string) => {
    const canonical = canonicalJson(text);
    if (canonical === undefined)
        throw new ToolError(
            `The ${side} isn’t valid JSON`,
            'Fix the JSON, or turn off Compare as JSON to compare the lines as they are.',
        );
    return canonical;
};

export const isPair = (input: unknown): input is ComparePair =>
    typeof input === 'object' &&
    input !== null &&
    typeof (input as ComparePair).a === 'string' &&
    typeof (input as ComparePair).b === 'string';

function compare(
    input: unknown,
    ignoring: z.infer<typeof options> & { json?: boolean },
    names: [string, string],
) {
    if (!isPair(input))
        throw new ToolError(
            'Two texts needed',
            'Send "input" as an object with "a" (the original) and "b" (the changed text).',
        );
    if (!input.a.trim() && !input.b.trim())
        throw new ToolError('Nothing to compare', 'Paste the original and the changed text.');
    return ignoring.json
        ? compareTexts(
              asJson(input.a, 'original'),
              asJson(input.b, 'changed text'),
              ignoring,
              names,
          )
        : compareTexts(input.a, input.b, ignoring, names);
}

const summary = (result: TextComparison) => {
    const count = (kind: string) => result.changes.filter((change) => change.kind === kind).length;
    return result.identical
        ? ['No differences']
        : [
              countOf(result.count, 'change'),
              `${count('changed').toLocaleString('en')} changed · ${count('removed').toLocaleString('en')} removed · ${count('added').toLocaleString('en')} added`,
          ];
};

const shared = {
    input: 'json' as const,
    output: 'json' as const,
    summary,
    downloads: ['Patch (.diff)', 'HTML report'],
    emailText: (result: TextComparison) => result.diff || 'The two texts are the same.',
    effects: 'none' as const,
    runsIn: 'page' as const,
};

export const textDiff = defineTool<typeof textOptions, ComparePair, TextComparison>({
    ...shared,
    options: textOptions,
    id: 'text-diff',
    description:
        'Compare two texts line by line (a is the original, b the changed text): every changed, removed and added line, and a unified diff. With json, both are read as JSON and compared by their data.',
    run: (input, ignoring) => compare(input, ignoring, ['text.txt', 'text.txt']),
    api: { group: 'text', slug: 'diff' },
    examples: [
        {
            input: { a: 'milk\neggs\nbread\n', b: 'milk\nbread\nbutter\n' },
            options: {},
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'removed', path: 'Line 2', from: 'eggs' },
                    { kind: 'added', path: 'Line 3 (new)', to: 'butter' },
                ],
                diff: '--- a/text.txt\n+++ b/text.txt\n@@ -1,3 +1,3 @@\n milk\n-eggs\n bread\n+butter\n',
            },
        },
        {
            input: { a: '{"name":"Ada","age":36}', b: '{ "age": 36, "name": "Ada" }' },
            options: { json: true },
            result: { identical: true, count: 0, changes: [], diff: '' },
        },
    ],
});

export const markdownDiff = defineTool<typeof options, ComparePair, TextComparison>({
    ...shared,
    options,
    id: 'markdown-diff',
    description:
        'Compare two Markdown texts line by line (a is the original, b the changed one): every changed, removed and added line, and a unified diff.',
    run: (input, ignoring) => compare(input, ignoring, ['document.md', 'document.md']),
    api: { group: 'markdown', slug: 'compare' },
    examples: [
        {
            input: { a: '# Notes\n\n- one\n- two\n', b: '# Notes\n\n- one\n- three\n' },
            options: {},
            result: {
                identical: false,
                count: 1,
                changes: [{ kind: 'changed', path: 'Line 4', from: '- two', to: '- three' }],
                diff: '--- a/document.md\n+++ b/document.md\n@@ -1,4 +1,4 @@\n # Notes\n \n - one\n-- two\n+- three\n',
            },
        },
    ],
});

const jsonOptions = z.object({
    ignoreOrder: z
        .boolean()
        .default(true)
        .describe('Lists with the same items in another order are equal'),
    ignoreCase: z
        .boolean()
        .default(false)
        .describe('Treat upper and lower case in values as the same'),
});

export type JsonComparison = ReturnType<typeof jsonDiffReport>;

const checked = (text: string, side: string) => {
    if (!text.trim())
        throw new ToolError(`The ${side} is empty`, 'Paste JSON on both sides to compare them.');
    try {
        jsonDiffReport(text, text, { order: false, fold: false });
    } catch (error) {
        throw new ToolError(
            `The ${side} isn’t valid JSON`,
            error instanceof JsonProblem ? error.message : 'Check it with the JSON validator.',
        );
    }
};

export const jsonDiff = defineTool<typeof jsonOptions, ComparePair, JsonComparison>({
    ...shared,
    options: jsonOptions,
    id: 'json-diff',
    description:
        'Compare two JSON documents by their data (a is the original, b the changed one): every added, removed and changed value with its path, and a JSON Patch (RFC 6902) that turns a into b.',
    run: (input, ignoring) => {
        if (!isPair(input))
            throw new ToolError(
                'Two documents needed',
                'Send "input" as an object with "a" (the original) and "b" (the changed one), each as JSON text.',
            );
        checked(input.a, 'original');
        checked(input.b, 'changed JSON');
        return jsonDiffReport(input.a, input.b, {
            order: ignoring.ignoreOrder,
            fold: ignoring.ignoreCase,
        });
    },
    summary: (result) => summary(result as TextComparison),
    downloads: ['JSON Patch', 'HTML report'],
    emailText: (result) => result.diff || 'The two documents hold the same data.',
    api: { group: 'json', slug: 'compare' },
    examples: [
        {
            input: {
                a: '{"total":120,"items":["pen","cup"]}',
                b: '{"total":135,"items":["cup","pen"],"coupon":"WINTER"}',
            },
            options: {},
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$.total', from: 120, to: 135 },
                    { kind: 'added', path: '$.coupon', to: 'WINTER' },
                ],
                diff: '~ $.total: 120 → 135\n+ $.coupon: "WINTER"',
                patch: '[\n  {"op":"replace","path":"/total","value":135},\n  {"op":"add","path":"/coupon","value":"WINTER"}\n]',
            },
        },
    ],
});

console.assert(
    JSON.stringify(
        jsonDiff.run(
            jsonDiff.examples[0]?.input as ComparePair,
            jsonOptions.parse({}),
            idleContext(),
        ),
    ) === JSON.stringify(jsonDiff.examples[0]?.result),
    'json-diff example',
);

for (const tool of [textDiff, markdownDiff])
    for (const example of tool.examples)
        console.assert(
            JSON.stringify(
                tool.run(example.input, textOptions.parse(example.options), idleContext()),
            ) === JSON.stringify(example.result),
            `${tool.id} example`,
        );
