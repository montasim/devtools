import { z } from 'zod';

import EXAMPLES from '@/data/calc-examples.json' with { type: 'json' };
import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import { calcResult, missingFields, type CalcResult } from '@/lib/calc-results';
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

function read(id: string, fields: SettingField[], values: Values): CalcResult {
    const missing = missingFields(fields, values);
    if (missing.length)
        throw new ToolError('Some values are missing', `Enter ${missing.join(', ')}.`);
    const result = calcResult(id, values);
    if (!result || result.value === '—')
        throw new ToolError('Check the values', result?.detail ?? 'One of them can’t be read.');
    return result;
}

const lines = ({ value, detail, rows }: CalcResult) => [
    value,
    ...(detail ? [detail] : []),
    ...(rows ?? []).map(([name, text]) => `${name}: ${text}`),
];

const about = (id: string) => (DESCRIPTIONS as Record<string, string>)[id] ?? id;

export const calcTools = Object.entries(EXAMPLES).map(([id, { api, options }]) => {
    const fields = (settingsFor(id, 'util-calc')?.f ?? []).filter((field) => !field.view);
    const known = Object.fromEntries(
        fields
            .filter((field) =>
                ['number', 'switch', 'text', 'multiline', 'list', 'choice'].includes(field.k),
            )
            .map((field) => [field.key, optionOf(field)]),
    );
    const schema = z.object(known);
    return defineTool<z.ZodObject, unknown, CalcResult>({
        id,
        description: `${about(id)}.`,
        input: 'none',
        output: 'json',
        options: schema,
        run: (_input, values) =>
            JSON.parse(JSON.stringify(read(id, fields, values as Values))) as CalcResult,
        summary: (result) => [result.value, ...(result.detail ? [result.detail] : [])],
        downloads: ['Text'],
        emailText: (result) => lines(result).join('\n'),
        effects: 'none',
        runsIn: 'page',
        varies: id === 'unix-timestamp',
        api: { group: api[0] ?? '', slug: api[1] ?? '' },
        examples: [
            {
                input: null,
                options,
                get result() {
                    return JSON.parse(
                        JSON.stringify(read(id, fields, { ...schema.parse(options) } as Values)),
                    ) as CalcResult;
                },
            },
        ],
    });
});
