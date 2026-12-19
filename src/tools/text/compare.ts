import { z } from 'zod';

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
    const result = ignoring.json
        ? compareTexts(
              asJson(input.a, 'original'),
              asJson(input.b, 'changed text'),
              ignoring,
              names,
          )
        : compareTexts(input.a, input.b, ignoring, names);
    if (!result)
        throw new ToolError(
            'Too long to compare',
            'The two texts have too many lines together. Compare smaller parts.',
        );
    return result;
}

const summary = (result: TextComparison) => {
    const count = (kind: string) => result.changes.filter((change) => change.kind === kind).length;
    return result.identical
        ? ['No differences']
        : [
              countOf(result.count, 'change'),
              `${count('changed')} changed · ${count('removed')} removed · ${count('added')} added`,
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
    run: (input, ignoring) => compare(input, ignoring, ['original.txt', 'changed.txt']),
    api: { group: 'text', slug: 'diff' },
    examples: [
        {
            input: { a: 'milk\neggs\nbread', b: 'milk\nbread\nbutter' },
            options: {},
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'removed', path: 'Line 2', from: 'eggs' },
                    { kind: 'added', path: 'Line 3 (new)', to: 'butter' },
                ],
                diff: '--- a/original.txt\n+++ b/changed.txt\n@@ -1,3 +1,3 @@\n milk\n-eggs\n bread\n+butter\n',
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
    run: (input, ignoring) => compare(input, ignoring, ['original.md', 'changed.md']),
    api: { group: 'markdown', slug: 'compare' },
    examples: [
        {
            input: { a: '# Notes\n\n- one\n- two', b: '# Notes\n\n- one\n- three' },
            options: {},
            result: {
                identical: false,
                count: 1,
                changes: [{ kind: 'changed', path: 'Line 4', from: '- two', to: '- three' }],
                diff: '--- a/original.md\n+++ b/changed.md\n@@ -1,4 +1,4 @@\n # Notes\n \n - one\n-- two\n+- three\n',
            },
        },
    ],
});

for (const tool of [textDiff, markdownDiff])
    for (const example of tool.examples)
        console.assert(
            JSON.stringify(
                tool.run(example.input, textOptions.parse(example.options), idleContext()),
            ) === JSON.stringify(example.result),
            `${tool.id} example`,
        );
