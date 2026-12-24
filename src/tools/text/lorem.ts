import { z } from 'zod';

import { lorem } from '@/lib/lorem';
import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const MOST = { paragraphs: 50, sentences: 200, words: 2000, list: 100 } as const;

const options = z.object({
    unit: z
        .enum(['paragraphs', 'sentences', 'words', 'list'])
        .default('paragraphs')
        .describe('What to count: paragraphs, sentences, words or list items'),
    count: z
        .number()
        .int()
        .min(1)
        .max(2000)
        .default(3)
        .describe('How many: up to 50 paragraphs, 200 sentences, 2000 words or 100 list items'),
    format: z
        .enum(['plain', 'html', 'markdown'])
        .default('plain')
        .describe('Plain text, HTML or Markdown'),
    start: z.boolean().default(true).describe('Begin with “Lorem ipsum dolor sit amet”'),
    seed: z
        .number()
        .int()
        .min(0)
        .max(2 ** 31)
        .default(0)
        .describe('Any number: the same seed gives the same text'),
});

export const loremIpsum = defineTool<typeof options, unknown, string>({
    id: 'lorem-ipsum',
    description:
        'Placeholder text: paragraphs, sentences, words or list items, as plain text, HTML or Markdown. The same settings and seed give the same text.',
    input: 'none',
    output: 'text',
    options,
    run: (_, settings) => {
        const most = MOST[settings.unit];
        if (settings.count > most)
            throw new ToolError(
                'Too many',
                `Ask for at most ${most} ${settings.unit === 'list' ? 'list items' : settings.unit}.`,
            );
        return lorem(settings).join('\n');
    },
    summary: (text, settings) => [
        countOf(text.replace(/<[^>]+>/g, ' ').match(/[A-Za-z]+/g)?.length ?? 0, 'word'),
        settings.format === 'plain'
            ? 'plain text'
            : settings.format === 'html'
              ? 'HTML'
              : 'Markdown',
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'lorem', slug: 'generate' },
    examples: [
        {
            input: null,
            options: { unit: 'words', count: 5 },
            result: 'Lorem ipsum dolor sit amet.',
        },
    ],
});

for (const example of loremIpsum.examples)
    console.assert(
        loremIpsum.run(example.input, options.parse(example.options), idleContext()) ===
            example.result,
        'lorem example',
    );
