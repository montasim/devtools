import { z } from 'zod';

import { CASE_NAMES, changeCase, countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const CASES = [
    'upper',
    'lower',
    'title',
    'sentence',
    'camel',
    'pascal',
    'snake',
    'constant',
    'kebab',
    'dot',
    'path',
    'slug',
    'inverse',
] as const;

export const caseConverter = defineTool({
    id: 'case-converter',
    description:
        'Change each line of text to another case: camelCase, snake_case, kebab-case, Title Case, UPPER CASE and more. Words are found across spaces, punctuation and camelCase humps.',
    input: 'text',
    output: 'text',
    options: z.object({
        case: z.enum(CASES).default('title').describe('The case to change each line to'),
    }),
    run: (text, options) => {
        if (!text.trim())
            throw new ToolError('Nothing to convert', 'The input is empty. Paste or type text.');
        return text
            .split('\n')
            .map((line) => changeCase(line, options.case))
            .join('\n');
    },
    summary: (result, options) => [
        `${countOf(result.split('\n').length, 'line')} changed to ${CASE_NAMES[options.case] ?? options.case}`,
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
