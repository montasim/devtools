import { z } from 'zod';

import { areaSchema, imageOptions } from '@/tools/images/options';

export const PDF_MARKS = [
    'Text',
    'Image',
    'Signature',
    'Highlight',
    'Underline',
    'Rectangle',
    'Comment',
    'Pen',
    'Watermark',
    'Redact',
    'Edit text',
] as const;

export type PdfMarkKind = (typeof PDF_MARKS)[number];

const wasSchema = areaSchema.extend({
    text: z.string(),
    size: z.number(),
    color: z.string(),
    font: z.string(),
});

export type TextWas = z.infer<typeof wasSchema>;

export const markSchema = areaSchema.extend({
    page: z.number().int().min(0),
    kind: z.enum(PDF_MARKS),
    color: z.string(),
    text: z.string().max(5000).optional(),
    asset: z.number().int().min(0).optional(),
    path: z.array(z.tuple([z.number(), z.number()])).optional(),
    by: z.enum(['find', 'face']).optional(),
    was: wasSchema.optional(),
    label: z.string().max(200).optional(),
    size: z.number().positive().optional(),
});

export type PdfMark = z.infer<typeof markSchema>;

const EXTRAS: Record<string, z.ZodType> = {
    marks: z.array(markSchema).max(2000).default([]),
    fields: z.record(z.string(), z.string()).default({}),
    crops: z.record(z.string(), areaSchema).default({}),
    turns: z.record(z.string(), z.number()).default({}),
    flatten: z.boolean().default(false),
};

const ORDER: Record<string, z.ZodType> = {
    order: z
        .array(
            z.object({
                file: z.number().int().min(0),
                page: z.number().int().min(0),
                turn: z.number().optional(),
            }),
        )
        .optional(),
};

const details = (keys: string[]) =>
    Object.fromEntries(keys.map((key) => [key, z.string().default('')]));

const BY_TOOL: Record<string, Record<string, z.ZodType>> = {
    'pdf-editor': EXTRAS,
    'pdf-studio': EXTRAS,
    'pdf-annotator': EXTRAS,
    'sign-pdf': EXTRAS,
    'redact-pdf': EXTRAS,
    'edit-pdf-text': EXTRAS,
    'merge-pdf': ORDER,
    'reorder-pdf-pages': ORDER,
    'pdf-screenshot': {
        page: z.number().default(1),
        regions: z.array(areaSchema).max(1).default([]),
    },
    'pdf-metadata-viewer': details([
        'title',
        'author',
        'subject',
        'keywords',
        'creator',
        'producer',
    ]),
};

export const pdfOptions = (id: string) => imageOptions(id).extend(BY_TOOL[id] ?? {});
