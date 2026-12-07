import { z } from 'zod';

import {
    CLEAN_STEPS,
    type CleanStep,
    CODE_LANGUAGES,
    type CodeLanguage,
    SQL_DIALECTS,
    type SqlDialect,
    TEXT_CASES,
    type TextCase,
} from '@/features/json/engine';
import { AI_CLEAN_STEPS, type AiCleanStep } from '@/features/json/engine/ai-text';
import { TASK_IDS } from '@/features/json/tasks/registry';
import { textSettingsSchema } from '@/features/api/text-operations-endpoints';

import { SHARE_FORMATS } from './format';

/** Input contracts for the share server functions (shared by client and server). */
export const EXPIRY = {
    '1h': 3_600_000,
    '1d': 86_400_000,
    '7d': 7 * 86_400_000,
    '30d': 30 * 86_400_000,
    never: null,
} as const;
export type Expiry = keyof typeof EXPIRY;

const MAX_CONTENT = 1_000_000; // 1 MB of text per side
export const codeSchema = z.string().regex(/^[a-z2-9]{8}$/, 'Invalid link code');

/** Task options travel with the link so the viewer sees the same result (indent, filters…). */
export const shareOptionsSchema = z
    .object({
        indent: z.union([z.literal(2), z.literal(4), z.literal('tab')]),
        sortKeys: z.boolean(),
        rootName: z.string().max(60),
        tsStyle: z.enum(['interface', 'type']),
        tsReadonly: z.boolean(),
        pythonStyle: z.enum(['dataclass', 'pydantic']),
        codeLanguage: z.enum(
            CODE_LANGUAGES.map((l) => l.value) as [CodeLanguage, ...CodeLanguage[]],
        ),
        schemaMode: z.enum(['generate', 'check']),
        schemaText: z.string().max(100_000),
        compare: z.object({
            view: z.enum(['list', 'side']),
            ignoreOrder: z.boolean(),
            ignoreCase: z.boolean(),
            ignoreSpace: z.boolean().optional(),
        }),
        csvDelimiter: z.enum(['auto', ',', ';', '\t', '|']),
        csvOutput: z.enum([',', ';', '\t', '|']),
        sqlDialect: z.enum(SQL_DIALECTS.map((d) => d.value) as [SqlDialect, ...SqlDialect[]]),
        keywordCase: z.enum(['upper', 'lower', 'preserve']),
        b64UrlSafe: z.boolean(),
        b64Output: z.enum(['base64', 'dataurl']),
        urlMode: z.enum(['component', 'uri']),
        entityMode: z.enum(['named', 'decimal', 'hexadecimal']),
        group: z.string().max(60),
        // Share: how the recipient sees the text (JSON pretty, Markdown rendered…)
        shareFormat: z.enum(SHARE_FORMATS),
        skinTone: z.string().max(20),
        textCase: z.enum(TEXT_CASES.map((c) => c.value) as [TextCase, ...TextCase[]]),
        jsonPath: z.string().max(2000),
        textClean: z.array(z.enum(CLEAN_STEPS.map((c) => c.value) as [CleanStep, ...CleanStep[]])),
        textSettings: textSettingsSchema,
        aiClean: z.array(
            z.enum(AI_CLEAN_STEPS.map((c) => c.value) as [AiCleanStep, ...AiCleanStep[]]),
        ),
    })
    .partial();
export type ShareOptions = z.infer<typeof shareOptionsSchema>;

export const createShareInput = z.object({
    task: z.enum(TASK_IDS),
    title: z.string().trim().max(80).optional(),
    content: z.string().min(1).max(MAX_CONTENT),
    contentB: z.string().max(MAX_CONTENT).optional(),
    options: shareOptionsSchema.default({}),
    expiry: z.enum(['1h', '1d', '7d', '30d', 'never']),
    password: z.string().min(1).max(200).optional(),
});

export const unlockInput = z.object({ code: codeSchema, password: z.string().min(1).max(200) });
export const ownerInput = z.object({ code: codeSchema, ownerToken: z.string().min(16).max(100) });
export const statsInput = z.object({ codes: z.array(codeSchema).max(200) });
export const emailInput = ownerInput.extend({
    to: z.string().trim().email('Enter a valid email address').max(254),
    note: z.string().trim().max(500).optional(),
});

/** Emailing the content itself (no link): kept small, it goes into the body of the email. */
export const MAX_EMAIL_CONTENT = 100_000;
export const emailContentInput = z.object({
    to: z.string().trim().email('Enter a valid email address').max(254),
    note: z.string().trim().max(500).optional(),
    title: z.string().trim().max(80).optional(),
    task: z.enum(TASK_IDS),
    content: z
        .string()
        .min(1)
        .max(MAX_EMAIL_CONTENT, 'This is too long to email — download it or share a link instead'),
});

/** The designed email, rendered to copy into your own mailbox (nothing is sent). */
export const designedEmailInput = z.discriminatedUnion('kind', [
    ownerInput.extend({
        kind: z.literal('link'),
        note: z.string().trim().max(500).optional(),
    }),
    emailContentInput.omit({ to: true }).extend({ kind: z.literal('content') }),
]);
