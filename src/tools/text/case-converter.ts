import { z } from 'zod';

import { allCases, CASE_NAMES, changeCase, countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const CASES = [
    'all',
    'upper',
    'lower',
    'title',
    'sentence',
    'camel',
    'pascal',
    'snake',
    'constant',
    'kebab',
    'train',
    'dot',
    'path',
    'slug',
    'inverse',
    'alternating',
] as const;

export const caseConverter = defineTool({
    id: 'case-converter',
    description:
        'Change each line of text to another case: camelCase, snake_case, kebab-case, Train-Case, Title Case, UPPER CASE, aLtErNaTiNg and more, or every case at once. Words are found across spaces, punctuation and camelCase humps.',
    input: 'text',
    output: 'text',
    options: z.object({
        case: z
            .enum(CASES)
            .default('all')
            .describe('The case to change each line to, or all to list every case'),
    }),
    run: (text, options) => {
        if (!text.trim())
            throw new ToolError('Nothing to convert', 'The input is empty. Paste or type text.');
        const lines = text.split(/\r?\n/);
        if (options.case === 'all')
            return allCases(lines)
                .map((found) => `${found.name}\n${found.text}`)
                .join('\n\n');
        return lines.map((line) => changeCase(line, options.case)).join('\n');
    },
    summary: (result, options, input) => [
        options.case === 'all'
            ? `${countOf(input.split(/\r?\n/).length, 'line')} in ${countOf(allCases([]).length, 'case')}`
            : `${countOf(result.split('\n').length, 'line')} changed to ${CASE_NAMES[options.case] ?? options.case}`,
    ],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'text', slug: 'case' },
    examples: [
        {
            input: 'user id\nfirstName\nLAST-LOGIN at',
            options: { case: 'snake' },
            result: 'user_id\nfirst_name\nlast_login_at',
        },
        { input: 'the end of it', options: { case: 'title' }, result: 'The End of It' },
        { input: 'user id', options: { case: 'train' }, result: 'User-Id' },
    ],
});

for (const example of caseConverter.examples) {
    console.assert(
        caseConverter.run(
            example.input,
            caseConverter.options.parse(example.options),
            idleContext(),
        ) === example.result,
        `case converter: ${example.input}`,
    );
}
