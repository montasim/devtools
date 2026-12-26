import { z } from 'zod';

import EXAMPLES from '@/data/calc-examples.json' with { type: 'json' };
import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import { calcResult, missingFields, type CalcResult } from '@/lib/calc-results';
import { lifeCountdown, loadLifeTables } from '@/lib/life-countdown';
import { settingsFor, type SettingField } from '@/lib/tool-settings';
import { defineTool, ToolError } from '@/tools/define';

type Values = Record<string, string | number | boolean | undefined>;

const initial = <Field extends z.ZodType>(field: Field, value: unknown) =>
    value === undefined
        ? field.optional()
        : field.default(value as z.output<Field> & z.core.util.NoUndefined<z.output<Field>>);

function optionOf(field: SettingField) {
    const about = field.d ?? field.l;
    if (field.k === 'number') {
        let number = z.number();
        if (field.min !== undefined) number = number.min(field.min);
        if (typeof field.max === 'number') number = number.max(field.max);
        return initial(number, field.i).describe(about);
    }
    if (field.k === 'switch')
        return z
            .boolean()
            .default(field.i === true)
            .describe(about);
    if (field.c) return initial(z.enum(field.c as [string, ...string[]]), field.i).describe(about);
    return initial(z.string().max(100_000), field.i).describe(about);
}

function checked(fields: SettingField[], values: Values, result: () => CalcResult | undefined) {
    const missing = missingFields(fields, values);
    if (missing.length)
        throw new ToolError('Some values are missing', `Enter ${missing.join(', ')}.`);
    const found = result();
    if (!found || found.value === '—')
        throw new ToolError('Check the values', found?.detail ?? 'One of them can’t be read.');
    return JSON.parse(JSON.stringify({ ...found, chart: undefined })) as CalcResult;
}

const read = (id: string, fields: SettingField[], values: Values) =>
    checked(fields, values, () => calcResult(id, values));

const lines = ({ value, detail, rows }: CalcResult) => [
    value,
    ...(detail ? [detail] : []),
    ...(rows ?? []).map(([name, text]) => `${name}: ${text}`),
];

const about = (id: string) => (DESCRIPTIONS as Record<string, string>)[id] ?? id;

function shapeOf(id: string) {
    const fields = (settingsFor(id, 'util-calc')?.f ?? []).filter((field) => !field.view);
    const known = Object.fromEntries(
        fields
            .filter((field) =>
                ['number', 'switch', 'text', 'multiline', 'list', 'choice'].includes(field.k),
            )
            .map((field) => [field.key, optionOf(field)]),
    );
    return { fields, schema: z.object(known) };
}

const LIFE = 'life-countdown';
const life = shapeOf(LIFE);

const base = (id: string) => ({
    id,
    description: `${about(id)}.`,
    input: 'none' as const,
    output: 'json' as const,
    summary: (result: CalcResult) => [result.value, ...(result.detail ? [result.detail] : [])],
    downloads: ['Text'],
    emailText: (result: CalcResult) => lines(result).join('\n'),
    effects: 'none' as const,
    runsIn: 'page' as const,
});

const lifeTool = defineTool<z.ZodObject, unknown, CalcResult>({
    ...base(LIFE),
    options: life.schema,
    run: async (_input, options) => {
        const tables = await loadLifeTables();
        const values = options as Values;
        return checked(life.fields, values, () => lifeCountdown(values, tables).result);
    },
    api: { group: 'daily-tools', slug: LIFE },
    examples: [
        {
            input: null,
            options: { birth: '1990-01-01', asOf: '2026-01-01' },
            result: {
                value: '15,515 days left',
                detail: 'Based on the UN average for people this age in the world. It is not a prediction for one person.',
                rows: [
                    ['Estimated date', 'Sun, 24 Jun 2068'],
                    ['Life expectancy', '78.5 years'],
                    ['Days lived', '13,149'],
                    ['Life so far', '45.9%'],
                    ['Source', 'UN World Population Prospects 2024 (CC BY 3.0 IGO), year 2026'],
                ],
            },
        },
    ],
});

const exampleTools = Object.entries(EXAMPLES).map(([id, { api, options }]) => {
    const { fields, schema } = shapeOf(id);
    return defineTool<z.ZodObject, unknown, CalcResult>({
        ...base(id),
        options: schema,
        run: (_input, values) => read(id, fields, values as Values),
        varies: id === 'unix-timestamp',
        api: { group: api[0] ?? '', slug: api[1] ?? '' },
        examples: [
            {
                input: null,
                options,
                get result() {
                    return read(id, fields, { ...schema.parse(options) } as Values);
                },
            },
        ],
    });
});

export const calcTools = [...exampleTools, lifeTool];
