import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const options = z.object({
    pattern: z
        .string()
        .max(2000)
        .default('')
        .describe('What to find: a regular expression, or plain text with literal'),
    literal: z
        .boolean()
        .default(false)
        .describe('Find the pattern as plain text, not a regular expression'),
    deleteMatches: z
        .boolean()
        .default(false)
        .describe('Remove what matches instead of replacing it'),
    flags: z
        .string()
        .regex(/^[gimsuy]*$/, 'Use only the flags g, i, m, s, u and y')
        .default('g')
        .describe(
            'Regular expression flags: g every match, i ignore case, m lines, s dot matches newlines, u Unicode, y sticky',
        ),
    matchCase: z
        .boolean()
        .default(true)
        .describe('Match capitals exactly; off finds any case, like the i flag'),
    wholeWords: z
        .boolean()
        .default(false)
        .describe('Only match whole words, not parts of longer words'),
    replace: z
        .string()
        .max(2000)
        .default('')
        .describe(
            'The replacement; $1, $2 or $<name> put back a captured group, $& the whole match',
        ),
});

export type FindReplaceResult = { text: string; count: number };

const escapePattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findAndReplace(text: string, settings: z.infer<typeof options>): FindReplaceResult {
    if (!settings.pattern) throw new ToolError('Nothing to find', 'Type what to find in Pattern.');
    const flags = [...new Set(settings.flags + (settings.matchCase ? '' : 'i'))].join('');
    const source = settings.literal ? escapePattern(settings.pattern) : settings.pattern;
    const word = flags.includes('u')
        ? '[\\p{L}\\p{M}\\p{N}_]'
        : '[\\wÀ-ÖØ-öø-\\u02FF\\u0370-\\u052F\\u0590-\\u06FF\\u0900-\\u0EFF\\u1E00-\\u1FFF\\u3040-\\u30FF\\u3400-\\u9FFF\\uAC00-\\uD7AF]';
    let finder: RegExp;
    try {
        new RegExp(source, flags);
        finder = new RegExp(
            settings.wholeWords ? `(?<!${word})(?:${source})(?!${word})` : source,
            flags,
        );
    } catch (error) {
        throw new ToolError(
            'Pattern can’t run',
            error instanceof Error ? error.message : 'Check brackets and escapes.',
        );
    }
    const replacement = settings.deleteMatches
        ? ''
        : settings.literal
          ? settings.replace.replace(/\$/g, '$$$$')
          : settings.replace;
    const every = new RegExp(finder.source, flags.includes('g') ? flags : `${flags}g`);
    const found = [...text.matchAll(every)].length;
    const count = flags.includes('g') ? found : Math.min(found, 1);
    const changed = text.replace(finder, replacement);
    return { text: changed, count };
}

export const findAndReplaceTool = defineTool<typeof options, string, string>({
    id: 'find-and-replace',
    description:
        'Find a pattern in the text (a regular expression, or plain text with literal) and replace every match, or delete them. Match case and Whole words narrow what counts as a match.',
    input: 'text',
    output: 'text',
    options,
    run: (text, settings) => {
        if (!text.trim())
            throw new ToolError('Nothing to change', 'The input is empty. Paste or type text.');
        return findAndReplace(text, settings).text;
    },
    summary: (_, settings, text) => {
        const { count } = findAndReplace(text, settings);
        return [
            count
                ? `${countOf(count, 'match', 'matches')} ${settings.deleteMatches ? 'deleted' : 'replaced'}`
                : 'No matches',
        ];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'regex', slug: 'replace' },
    examples: [
        {
            input: 'Call 555-1234 or 555-9876.',
            options: { pattern: '(\\d{3})-(\\d{4})', replace: '($1) $2' },
            result: 'Call (555) 1234 or (555) 9876.',
        },
        {
            input: 'a.b.c',
            options: { pattern: '.', literal: true, replace: '$' },
            result: 'a$b$c',
        },
        {
            input: 'Cat, cat and concatenate.',
            options: {
                pattern: 'cat',
                literal: true,
                wholeWords: true,
                matchCase: false,
                replace: 'dog',
            },
            result: 'dog, dog and concatenate.',
        },
    ],
});

for (const example of findAndReplaceTool.examples)
    console.assert(
        findAndReplaceTool.run(example.input, options.parse(example.options), idleContext()) ===
            example.result,
        `find and replace: ${example.input}`,
    );

console.assert(
    findAndReplace('café cafés caf', {
        ...options.parse({}),
        pattern: 'caf',
        replace: 'K',
        wholeWords: true,
    }).text === 'café cafés K',
    'whole words count accented letters as part of a word',
);
