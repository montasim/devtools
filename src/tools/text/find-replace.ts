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
    const flags = [...new Set(settings.flags)].join('');
    let finder: RegExp;
    try {
        finder = new RegExp(
            settings.literal ? escapePattern(settings.pattern) : settings.pattern,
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
        'Find a pattern in the text (a regular expression, or plain text with literal) and replace every match, or delete them.',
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
    ],
});

for (const example of findAndReplaceTool.examples)
    console.assert(
        findAndReplaceTool.run(example.input, options.parse(example.options), idleContext()) ===
            example.result,
        `find and replace: ${example.input}`,
    );
