import { z } from 'zod';
import { utilityExamples } from '@/features/everyday/api-examples';
import {
    runBarcode,
    runUtility,
    utilityCsv,
    utilityFields,
    utilityText,
} from '@/features/everyday/engine';
import {
    EVERYDAY_SPECS,
    everydayId,
    isBarcode,
    isLiveClock,
    isRandomUtility,
    type EverydaySlug,
    type EverydaySpec,
    type UtilityValues,
} from '@/features/everyday/specs';
import type { Endpoint } from './endpoint';
import { carrying, dataOf } from './generators-endpoints';

const tableTools = new Set<EverydaySlug>([
    'revenue',
    'compound',
    'sip',
    'loan',
    'emi',
    'mortgage',
    'running-pace',
    'random-color',
]);
const exampleValues: Partial<Record<EverydaySlug, string>> = {
    'random-number': 'Numbers: 7, 18, 99, 2, 4',
    'random-color': 'Colors: 5',
    'random-name': 'Names: Blake Nguyen',
    'random-picker': 'Winners: Orange',
    dice: 'Rolls: 3, 4\nTotal: 7',
    barcode: 'DEVTOOLS-12345',
    'ean-13': '4006381333931',
    'upc-a': '036000291452',
};
type Calculation = { output: string; csv: string };

function optionsFor(slug: EverydaySlug) {
    return z.strictObject(
        Object.fromEntries(
            utilityFields(slug).map((field) => {
                if (
                    (slug === 'measure' && (field.key === 'from' || field.key === 'to')) ||
                    (slug === 'barcode' && field.key === 'value')
                ) {
                    return [field.key, z.string().max(80).optional().describe(field.label)];
                }
                const schema =
                    field.kind === 'number'
                        ? (field.step === 1 ? z.number().int() : z.number())
                              .min(field.min)
                              .max(field.max)
                              .default(field.initial)
                        : field.kind === 'choice'
                          ? z.enum(field.choices).default(field.initial)
                          : z.string().max(field.max).default(field.initial);
                return [field.key, schema.describe(field.label)];
            }),
        ),
    );
}

export function everydayEndpoints(tool: EverydaySpec[0]): Endpoint[] {
    return EVERYDAY_SPECS.flatMap<Endpoint>(([owner, slug, summary, description]) => {
        if (tool !== owner || isLiveClock(slug)) return [];
        const base = {
            slug,
            task: everydayId(slug),
            summary,
            description,
            input: 'none',
            output: 'text',
            options: optionsFor(slug),
        } as const;
        if (isBarcode(slug))
            return [
                {
                    ...base,
                    run: async (options) => {
                        const { format, value, svg } = await runBarcode(
                            slug,
                            options as UtilityValues,
                        );
                        return carrying(svg, slug + '.svg', { format, value }, 'image/svg+xml');
                    },
                    shape: (ran) => dataOf<{ format: string; value: string }>(ran),
                    example: {
                        body: {},
                        result: {
                            format:
                                slug === 'ean-13'
                                    ? 'EAN-13'
                                    : slug === 'upc-a'
                                      ? 'UPC-A'
                                      : 'Code 128',
                            value: exampleValues[slug],
                        },
                    },
                } satisfies Endpoint,
            ];
        return [
            {
                ...base,
                ...(tableTools.has(slug) && {
                    raws: {
                        csv: { mime: 'text/csv', build: (ran) => dataOf<Calculation>(ran).csv },
                    },
                }),
                run: (options) => {
                    const calculated = runUtility(slug, options as UtilityValues);
                    const output = utilityText(calculated);
                    return carrying(output, slug + '.txt', {
                        output,
                        csv: utilityCsv(calculated),
                        result: calculated,
                    });
                },
                shape: (ran) => ({ output: dataOf<Calculation>(ran).output }),
                example: {
                    body: {},
                    result: { output: exampleValues[slug] ?? utilityExamples[slug] },
                    varies: isRandomUtility(slug),
                },
            } satisfies Endpoint,
        ];
    });
}
