import { z } from 'zod';

import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };

type Field = {
    key: string;
    l: string;
    k: string;
    i?: string | number | boolean;
    c?: string[];
    min?: number;
    max?: number | string;
};

const ALL = SETTINGS as unknown as Record<string, { f: Field[]; tl?: { f: Field[] }[] }>;

const share = z.number().min(0).max(1);

export const areaSchema = z.object({ x: share, y: share, width: share, height: share });
export const strokeSchema = z.object({
    size: z.number().min(0).max(1),
    points: z.array(z.tuple([z.number(), z.number()])),
});

export const picksSchema = z.object({
    objects: z.array(z.number().int().min(0)).optional(),
    words: z.array(z.number().int().min(0)).optional(),
});

export type Area = z.infer<typeof areaSchema>;
export type Stroke = z.infer<typeof strokeSchema>;

const toSwitch = (value: unknown) =>
    typeof value === 'string' ? /^(on|true|yes)$/i.test(value) : value;

const toNumber = (value: unknown) =>
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value;

function schemaFor(field: Field) {
    if (field.k === 'number') {
        const number = z
            .number()
            .min(field.min ?? -Infinity)
            .max(Number(field.max ?? Infinity));
        return z.preprocess(toNumber, number).default(Number(field.i ?? 0));
    }
    if (field.k === 'switch')
        return z.preprocess(toSwitch, z.boolean()).default(toSwitch(field.i) === true);
    if (field.k === 'choice') return z.enum(field.c ?? ['']).default(String(field.i));
    if (field.key === 'regions') return z.array(areaSchema).max(200).default([]);
    if (field.key === 'picks') return picksSchema.default({});
    if (field.key === 'strokes') return z.array(strokeSchema).max(500).default([]);
    return z.string().default(String(field.i ?? ''));
}

export const FACES_JOB = 'faces:read';
export const imageJob = (engine: string) => `image:${engine}`;

export function imageOptions(id: string) {
    const settings = ALL[id];
    const fields = [...(settings?.f ?? []), ...(settings?.tl ?? []).flatMap((tool) => tool.f)];
    return z.object(
        Object.fromEntries(
            fields
                .filter((field) => field.key !== 'pick')
                .map((field) => [field.key, schemaFor(field).describe(field.l)]),
        ),
    );
}

export type Options = {
    n: (key: string) => number;
    s: (key: string) => string;
    b: (key: string) => boolean;
    areas: Area[];
    strokes: Stroke[];
    values: Record<string, unknown>;
};

export const reading = (values: Record<string, unknown>): Options => ({
    n: (key) => Number(values[key] ?? 0),
    s: (key) => {
        const value = values[key];
        return typeof value === 'string' ? value : '';
    },
    b: (key) => values[key] === true,
    areas: z.array(areaSchema).catch([]).parse(values.regions),
    strokes: z.array(strokeSchema).catch([]).parse(values.strokes),
    values,
});

const sample = imageOptions('image-cropper').parse({ ratio: '1:1' });
console.assert(
    sample.ratio === '1:1' && sample.anchorX === 50 && JSON.stringify(sample.regions) === '[]',
    'image settings and their defaults come from the settings file',
);
