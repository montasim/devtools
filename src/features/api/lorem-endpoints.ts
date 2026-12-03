import { z } from 'zod';

import {
    lorem,
    LOREM_FORMATS,
    LOREM_MAX,
    LOREM_UNITS,
    loremStats,
    newSeed,
    type LoremFormat,
    type LoremUnit,
} from '@/features/utilities/lorem';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const UNITS = LOREM_UNITS.map((u) => u.value) as [LoremUnit, ...LoremUnit[]];
const FORMATS = LOREM_FORMATS.map((f) => f.value) as [LoremFormat, ...LoremFormat[]];

/** The REST API of Lorem ipsum: the page's generator, repeatable with a seed. */
export const LOREM_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'lorem-generate',
        summary: 'Generate',
        description:
            'Placeholder text: paragraphs, sentences, words or list items, as plain text, HTML or Markdown. The same seed gives the same text.',
        input: 'none',
        output: (o) =>
            o.format === 'html' ? 'html' : o.format === 'markdown' ? 'markdown' : 'text',
        options: z.object({
            unit: z
                .enum(UNITS)
                .default('paragraphs')
                .describe(`What to count: ${UNITS.join(', ')}`),
            count: z
                .number()
                .int()
                .min(1)
                .max(LOREM_MAX.words)
                .default(3)
                .describe(
                    `How many (up to ${LOREM_MAX.paragraphs} paragraphs, ${LOREM_MAX.sentences} sentences, ${LOREM_MAX.words} words, ${LOREM_MAX.list} list items)`,
                ),
            format: z
                .enum(FORMATS)
                .default('plain')
                .describe(`Output: ${FORMATS.join(', ')}`),
            start: z.boolean().default(true).describe('Begin with “Lorem ipsum dolor sit amet”'),
            seed: z
                .number()
                .int()
                .min(0)
                .max(2 ** 31)
                .optional()
                .describe('Any number: the same seed gives the same text (random when left out)'),
        }),
        run: (o) => {
            const unit = o.unit as LoremUnit;
            if ((o.count as number) > LOREM_MAX[unit])
                throw new Error(
                    `At most ${LOREM_MAX[unit]} ${unit === 'list' ? 'list items' : unit}`,
                );
            const text = lorem({
                unit,
                count: o.count as number,
                format: o.format as LoremFormat,
                start: o.start as boolean,
                seed: (o.seed as number | undefined) ?? newSeed(),
            });
            const ext = o.format === 'html' ? 'html' : o.format === 'markdown' ? 'md' : 'txt';
            return carrying(text, `lorem.${ext}`, { output: text, ...loremStats(text) });
        },
        shape: asData,
        example: {
            body: { options: { unit: 'sentences', count: 2, seed: 42 } },
            result: {
                output: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, proident dolores quae ad. Quis mollit illo doloremque lorem qui consequuntur consectetur.',
                words: 20,
                characters: 146,
            },
        },
    },
];
