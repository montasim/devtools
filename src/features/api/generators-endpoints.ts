import { z } from 'zod';

import {
    configToExpression,
    CRON_FIELDS,
    describeExpression,
    getDefaultFieldConfig,
    getNextRuns,
    isValidCronExpression,
    parseExpression,
    PRESETS,
    type CronFieldConfig,
} from '@legacy/cron/utils/cron-operations';
import { NANO_ALPHABET_PRESETS, NANO_SIZE_OPTIONS } from '@legacy/id/utils/id-operations';
import type { TaskId } from '@/features/json/tasks/registry';
import type { TaskResult } from '@/features/json/tasks/run-task';
import { SHORT_EXPIRES, safeDestination, SHARE_CODE } from '@/features/share/destination';
import { detectFormat, SHARE_FORMATS } from '@/features/share/format';
import { EXPIRY, type Expiry } from '@/features/share/schemas';
import {
    BRANCH_TYPES,
    branchCommands,
    branchName,
    slugify,
    type BranchType,
} from '@/features/utilities/branch';
import {
    checkId,
    idTime,
    makeIds,
    VERSIONS,
    type IdKind,
    type Version,
} from '@/features/utilities/ids-engine';
import { LEVELS, qrErrorMessage } from '@/features/utilities/qr';

import { type Endpoint, type Ran } from './endpoint';

/**
 * The REST API of the generators (/api/v1/tools/<tool>/<slug>): UUID & IDs, QR code, Git branch
 * name, Cron builder, URL shortener and Share. Each runs the page's own code; the short links and
 * shared texts go through the same server functions as the pages (same checks and limits).
 */

/** A result for the shell, carrying what `shape` reads back (`copy` is what ?raw=1 sends). */
export const carrying = <T>(copy: string, filename: string, data: T, mime = 'text/plain') =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime,
        data,
    }) as TaskResult & { data: T };
export const dataOf = <T>(r: Ran) => (r.result as TaskResult & { data: T }).data;
export const asData = (r: Ran) => dataOf<object>(r);

const count = z.number().int().min(1).max(50).default(5).describe('How many to make (1–50)');

// ---------- UUID & IDs ----------

const SIZES = NANO_SIZE_OPTIONS.map((n) => z.literal(n)) as unknown as [z.ZodLiteral<number>];
const nanoSize = z
    .union(SIZES)
    .default(21)
    .describe(`Length: ${NANO_SIZE_OPTIONS.join(', ')}`);
const ALPHABETS = NANO_ALPHABET_PRESETS.map((p) => p.value) as [string, ...string[]];
const nanoAlphabet = z
    .enum(ALPHABETS)
    .default(ALPHABETS[0])
    .describe(
        `Characters to use: ${NANO_ALPHABET_PRESETS.map((p) => `"${p.value}" (${p.label})`).join(', ')}`,
    );
const alphabetOf = (value: unknown) =>
    (NANO_ALPHABET_PRESETS.find((p) => p.value === value) ?? NANO_ALPHABET_PRESETS[0]).alphabet;

const idsRun =
    (kind: IdKind) =>
    (o: Record<string, unknown>): TaskResult => {
        const version = (o.version as Version | undefined) ?? 'v4';
        const ids = makeIds(kind, {
            count: o.count as number,
            version,
            size: (o.size as number | undefined) ?? 21,
            alphabet: alphabetOf(o.alphabet),
        });
        const list = ids.map((id) => {
            const time = idTime(kind, version, id);
            return time ? { id, time } : { id };
        });
        return carrying(ids.join('\n'), `${kind}s.txt`, list);
    };
const idsShape = (r: Ran) => {
    const ids = dataOf<object[]>(r);
    return { count: ids.length, ids };
};

export const IDS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'uuid',
        task: 'id-uuid',
        summary: 'UUID',
        description:
            'New UUIDs: v4 (random), v7 (time-ordered, with the time it holds) or v1 (time + node).',
        input: 'none',
        options: z.object({
            version: z
                .enum(VERSIONS.map((v) => v.value) as [Version, ...Version[]])
                .default('v4')
                .describe('"v4" random, "v7" time-ordered, "v1" time + node'),
            count,
        }),
        run: idsRun('uuid'),
        shape: idsShape,
        example: {
            body: { options: { version: 'v7', count: 2 } },
            result: {
                count: 2,
                ids: [
                    {
                        id: '01a237fb-a02f-74b7-a059-306d1136ba42',
                        time: '2026-12-02T18:19:27.151Z',
                    },
                    {
                        id: '01a237fb-a030-7316-8a9c-1b5e3a466fb9',
                        time: '2026-12-02T18:19:27.152Z',
                    },
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'ulid',
        task: 'id-ulid',
        summary: 'ULID',
        description:
            'New ULIDs: 26 characters, sortable by when they were made, with the time each holds.',
        input: 'none',
        options: z.object({ count }),
        run: idsRun('ulid'),
        shape: idsShape,
        example: {
            body: { options: { count: 2 } },
            result: {
                count: 2,
                ids: [
                    { id: '01M8VZQ81HCWGFB427SSYBY6RM', time: '2026-12-02T18:19:27.153Z' },
                    { id: '01M8VZQ81HQBCJBQM8CRT61WG2', time: '2026-12-02T18:19:27.153Z' },
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'nanoid',
        task: 'id-nanoid',
        summary: 'Nano ID',
        description: 'New Nano IDs of the length and alphabet you choose.',
        input: 'none',
        options: z.object({ size: nanoSize, alphabet: nanoAlphabet, count }),
        run: idsRun('nanoid'),
        shape: idsShape,
        example: {
            body: { options: { size: 10, count: 2 } },
            result: { count: 2, ids: [{ id: '7L7PaNgAw3' }, { id: 'DKOsqBrcSB' }] },
            varies: true,
        },
    },
    {
        slug: 'check',
        task: 'id-uuid',
        summary: 'Check',
        description:
            'Whether an ID is valid: a UUID (and its version), a ULID (and its time) or a Nano ID for the length and alphabet given.',
        input: 'text',
        inputAbout: 'The ID to check',
        options: z.object({
            kind: z
                .enum(['uuid', 'ulid', 'nanoid'])
                .default('uuid')
                .describe('What it should be: "uuid", "ulid" or "nanoid"'),
            size: nanoSize.describe('Nano ID: the length it should have'),
            alphabet: nanoAlphabet.describe('Nano ID: the characters it may use'),
        }),
        run: (o, input) => {
            const r = checkId(o.kind as IdKind, input, {
                size: o.size as number,
                alphabet: alphabetOf(o.alphabet),
            });
            return carrying(r.text, 'check.txt', r);
        },
        shape: (r) => {
            const { ok, text, ...more } = dataOf<{ ok: boolean; text: string }>(r);
            return { valid: ok, message: text, ...more };
        },
        example: {
            body: { input: '01890a5d-ac96-774b-bcce-b302099a8057' },
            result: { valid: true, message: 'Valid UUID v7', version: 7 },
        },
    },
];

// ---------- QR code ----------

const COLOR = /^#[0-9a-f]{6}$/i;
const LEVEL_VALUES = LEVELS.map((l) => l.value) as [string, ...string[]];

export const QR_ENDPOINTS: Endpoint[] = [
    {
        slug: 'create',
        task: 'qr-create',
        summary: 'Create',
        description:
            'A QR code for a link or any text, as SVG or PNG, with the error correction, margin and colors you choose. ?raw=1 sends the image itself.',
        input: 'text',
        inputAbout: 'What the code holds: a link, text, tel:+44…, mailto:…',
        options: z.object({
            format: z.enum(['svg', 'png']).default('svg').describe('"svg" or "png"'),
            level: z
                .enum(LEVEL_VALUES)
                .default('M')
                .describe(
                    `Error correction: ${LEVELS.map((l) => `"${l.value}" (${l.label})`).join(', ')}`,
                ),
            margin: z
                .number()
                .int()
                .min(0)
                .max(10)
                .default(2)
                .describe('Quiet zone around the code, in modules (0–10)'),
            dark: z.string().regex(COLOR).default('#000000').describe('Dark color, #rrggbb'),
            light: z.string().regex(COLOR).default('#ffffff').describe('Light color, #rrggbb'),
            size: z
                .number()
                .int()
                .min(64)
                .max(2048)
                .default(320)
                .describe('PNG: width and height in pixels (64–2048)'),
        }),
        run: async (o, input) => {
            const QRCode = (await import('qrcode')).default;
            const options = {
                errorCorrectionLevel: o.level as 'L' | 'M' | 'Q' | 'H',
                margin: o.margin as number,
                color: { dark: o.dark as string, light: o.light as string },
            };
            try {
                if (o.format === 'png') {
                    const dataUrl = await QRCode.toDataURL(input, {
                        ...options,
                        width: o.size as number,
                    });
                    return {
                        ...carrying(dataUrl, 'qr-code.png', {
                            format: 'png',
                            size: o.size,
                            dataUrl,
                        }),
                        mime: 'image/png',
                    };
                }
                const svg = await QRCode.toString(input, { ...options, type: 'svg' });
                return carrying(svg, 'qr-code.svg', { format: 'svg', svg }, 'image/svg+xml');
            } catch (e) {
                throw new Error(qrErrorMessage(e as Error));
            }
        },
        shape: asData,
        raw: (r) => {
            const d = dataOf<{ format: string; svg?: string; dataUrl?: string }>(r);
            if (d.svg) return { body: d.svg, mime: 'image/svg+xml' };
            const base64 = (d.dataUrl ?? '').split(',')[1] ?? '';
            return {
                body: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
                mime: 'image/png',
            };
        },
        example: {
            body: { input: 'https://example.com', options: { margin: 1 } },
            result: {
                format: 'svg',
                svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 27 27" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h27v27H0z"/><path stroke="#000000" d="M1 1.5h7m4 0h3m2 0h1m1 0h7M1 2.5h1m5 0h1m3 0h1m2 0h4m1 0h1m5 0h1M1 3.5h1m1 0h3m1 0h1m1 0h2m1 0h1m2 0h1m3 0h1m1 0h3m1 0h1M1 4.5h1m1 0h3m1 0h1m1 0h1m4 0h3m2 0h1m1 0h3m1 0h1M1 5.5h1m1 0h3m1 0h1m1 0h3m2 0h1m2 0h1m1 0h1m1 0h3m1 0h1M1 6.5h1m5 0h1m1 0h1m2 0h1m2 0h2m2 0h1m5 0h1M1 7.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M9 8.5h1m5 0h1m1 0h1M1 9.5h1m1 0h5m5 0h1m5 0h5M2 10.5h1m2 0h2m2 0h1m1 0h2m1 0h1m3 0h1m1 0h1m3 0h1M1 11.5h5m1 0h1m1 0h2m3 0h4m2 0h1m1 0h1m1 0h2M1 12.5h2m1 0h3m2 0h1m1 0h2m1 0h1m1 0h2m1 0h2m4 0h1M2 13.5h3m2 0h1m4 0h2m1 0h2m1 0h2m1 0h1m1 0h3M1 14.5h5m3 0h1m1 0h1m5 0h1m2 0h1m1 0h1m1 0h1M1 15.5h1m5 0h2m2 0h3m2 0h1m2 0h4m1 0h2M1 16.5h1m2 0h1m3 0h1m3 0h1m2 0h7m3 0h1M1 17.5h1m1 0h1m2 0h2m1 0h4m4 0h5m1 0h1M9 18.5h2m2 0h5m3 0h2M1 19.5h7m6 0h2m1 0h1m1 0h1m1 0h1m1 0h3M1 20.5h1m5 0h1m1 0h2m2 0h2m2 0h1m3 0h2m1 0h1M1 21.5h1m1 0h3m1 0h1m1 0h3m1 0h1m1 0h7m1 0h1m1 0h1M1 22.5h1m1 0h3m1 0h1m1 0h1m6 0h1m1 0h2m1 0h5M1 23.5h1m1 0h3m1 0h1m1 0h5m2 0h1m5 0h2m1 0h1M1 24.5h1m5 0h1m4 0h1m2 0h1m1 0h2m1 0h3m2 0h1M1 25.5h7m1 0h2m1 0h1m5 0h8"/></svg>\n',
            },
        },
    },
];

// ---------- Git branch name ----------

const TYPES = BRANCH_TYPES.map((t) => t.value) as [BranchType, ...BranchType[]];

export const GIT_BRANCH_ENDPOINTS: Endpoint[] = [
    {
        slug: 'name',
        task: 'git-branch-name',
        summary: 'Name',
        description:
            'A branch name from a ticket title (with an optional type and ticket ID), and the git commands that create and publish it.',
        input: 'text',
        inputAbout: 'The ticket title',
        output: 'text',
        options: z.object({
            type: z
                .enum(TYPES)
                .default('feature')
                .describe(`Branch type: ${TYPES.join(', ')} ("none" for no type)`),
            ticket: z.string().max(100).default('').describe('Ticket ID, like PROJ-142 (optional)'),
        }),
        run: (o, input) => {
            if (!slugify(input))
                throw new Error('The title has no letters or numbers to name a branch by.');
            const name = branchName(o.type as BranchType, o.ticket as string, input);
            return carrying(name, 'branch.txt', { output: name, commands: branchCommands(name) });
        },
        shape: asData,
        example: {
            body: { input: 'Add dark mode to settings', options: { ticket: 'PROJ-142' } },
            result: {
                output: 'feature/PROJ-142/add-dark-mode-to-settings',
                commands: {
                    switch: 'git switch -c feature/PROJ-142/add-dark-mode-to-settings',
                    checkout: 'git checkout -b feature/PROJ-142/add-dark-mode-to-settings',
                    push: 'git push -u origin feature/PROJ-142/add-dark-mode-to-settings',
                },
            },
        },
    },
];

// ---------- Cron builder ----------

/** An expression the page accepts, with what it means and when it runs next (server time, UTC). */
function cronResult(expression: string, runs: number): TaskResult {
    const expr = expression.trim().replace(/\s+/g, ' ');
    const check = isValidCronExpression(expr);
    if (!check.valid) throw new Error(check.error ?? 'Not a valid cron expression');
    const description = describeExpression(parseExpression(expr));
    const parts = expr.split(' ');
    return carrying(`${expr}\n${description}`, 'cron.txt', {
        expression: expr,
        description,
        fields: Object.fromEntries(CRON_FIELDS.map((f, i) => [f.key, parts[i]])),
        nextRuns: getNextRuns(expr, runs).map((d) => d.toISOString()),
    });
}
const runs = z
    .number()
    .int()
    .min(0)
    .max(20)
    .default(6)
    .describe('How many next runs to list (0–20), in UTC');
const field = z
    .object({
        mode: z
            .enum(['every', 'specific', 'range', 'step', 'custom'])
            .default('every')
            .describe(
                '"every", "specific" (values), "range" (from–to), "step" (start/every), "custom"',
            ),
        values: z.array(z.number().int()).default([]).describe('specific: the values'),
        from: z.number().int().optional().describe('range: first value'),
        to: z.number().int().optional().describe('range: last value'),
        start: z.number().int().optional().describe('step: where to start'),
        every: z.number().int().min(1).default(1).describe('step: every how many'),
        custom: z
            .string()
            .max(100)
            .default('*')
            .describe('custom: the part as written, like 1-5,10'),
    })
    .default({ mode: 'every', values: [], every: 1, custom: '*' });

export const CRON_ENDPOINTS: Endpoint[] = [
    {
        slug: 'explain',
        task: 'cron-build',
        summary: 'Explain',
        description:
            'What a 5-field cron expression means, its parts, and its next runs (UTC). An invalid expression is a 422 that says which field is wrong.',
        input: 'text',
        inputAbout: 'A cron expression, like */15 9-17 * * 1-5',
        options: z.object({ runs }),
        run: (o, input) => cronResult(input, o.runs as number),
        shape: asData,
        example: {
            body: { input: '*/15 9-17 * * 1-5' },
            result: {
                expression: '*/15 9-17 * * 1-5',
                description:
                    'Every 15 minutes starting at 0, hours 9 through 17, on day of weeks 1 through 5',
                fields: {
                    minute: '*/15',
                    hour: '9-17',
                    dayOfMonth: '*',
                    month: '*',
                    dayOfWeek: '1-5',
                },
                nextRuns: [
                    '2026-12-03T03:00:00.000Z',
                    '2026-12-03T03:15:00.000Z',
                    '2026-12-03T03:30:00.000Z',
                    '2026-12-03T03:45:00.000Z',
                    '2026-12-03T04:00:00.000Z',
                    '2026-12-03T04:15:00.000Z',
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'build',
        task: 'cron-build',
        summary: 'Build',
        description:
            'Build an expression field by field, as the page’s editors do: each field every, specific values, a range, a step or custom.',
        input: 'none',
        options: z.object({
            ...Object.fromEntries(
                CRON_FIELDS.map((f) => [f.key, field.describe(`${f.label} (${f.min}–${f.max})`)]),
            ),
            runs,
        }),
        run: (o) => {
            const config = Object.fromEntries(
                CRON_FIELDS.map((f) => {
                    const v = o[f.key] as z.infer<typeof field>;
                    const base = getDefaultFieldConfig(f);
                    const c: CronFieldConfig = {
                        ...base,
                        mode: v.mode,
                        values: v.values,
                        rangeStart: v.from ?? base.rangeStart,
                        rangeEnd: v.to ?? base.rangeEnd,
                        stepFrom: v.start ?? base.stepFrom,
                        stepValue: v.every,
                        customValue: v.custom,
                    };
                    return [f.key, c];
                }),
            );
            return cronResult(configToExpression(config), o.runs as number);
        },
        shape: asData,
        example: {
            body: {
                options: {
                    minute: { mode: 'specific', values: [0] },
                    hour: { mode: 'step', start: 0, every: 6 },
                    dayOfWeek: { mode: 'range', from: 1, to: 5 },
                },
            },
            result: {
                expression: '0 0/6 * * 1-5',
                description: 'Minute 0, every 6 hours starting at 0, on day of weeks 1 through 5',
                fields: { minute: '0', hour: '0/6', dayOfMonth: '*', month: '*', dayOfWeek: '1-5' },
                nextRuns: [
                    '2026-12-03T00:00:00.000Z',
                    '2026-12-03T06:00:00.000Z',
                    '2026-12-03T12:00:00.000Z',
                    '2026-12-03T18:00:00.000Z',
                    '2026-12-04T00:00:00.000Z',
                    '2026-12-04T06:00:00.000Z',
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'presets',
        task: 'cron-build',
        summary: 'Presets',
        description: 'The ready-made schedules the page offers, with their expressions.',
        input: 'none',
        options: z.object({}).strict(),
        run: () =>
            carrying(
                PRESETS.map((p) => `${p.expression}\t${p.label}`).join('\n'),
                'cron-presets.txt',
                PRESETS,
            ),
        shape: (r) => {
            const presets = dataOf<object[]>(r);
            return { count: presets.length, presets };
        },
        example: {
            body: {},
            result: {
                count: 18,
                presets: [
                    { label: 'Every minute', expression: '* * * * *', description: 'Every minute' },
                    {
                        label: 'Every 5 minutes',
                        expression: '*/5 * * * *',
                        description: 'Every 5 minutes',
                    },
                    {
                        label: 'Every 10 minutes',
                        expression: '*/10 * * * *',
                        description: 'Every 10 minutes',
                    },
                    {
                        label: 'Every 15 minutes',
                        expression: '*/15 * * * *',
                        description: 'Every 15 minutes',
                    },
                    {
                        label: 'Every 30 minutes',
                        expression: '*/30 * * * *',
                        description: 'Every 30 minutes',
                    },
                    { label: 'Every hour', expression: '0 * * * *', description: 'Every hour' },
                    {
                        label: 'Every 2 hours',
                        expression: '0 */2 * * *',
                        description: 'Every 2 hours',
                    },
                    {
                        label: 'Every 6 hours',
                        expression: '0 */6 * * *',
                        description: 'Every 6 hours',
                    },
                    {
                        label: 'Every 12 hours',
                        expression: '0 */12 * * *',
                        description: 'Every 12 hours',
                    },
                    {
                        label: 'Daily at midnight',
                        expression: '0 0 * * *',
                        description: 'At 12:00 AM',
                    },
                    {
                        label: 'Daily at noon',
                        expression: '0 12 * * *',
                        description: 'At 12:00 PM',
                    },
                    {
                        label: 'Twice daily',
                        expression: '0 0,12 * * *',
                        description: 'At 12:00 AM and 12:00 PM',
                    },
                    {
                        label: 'Weekdays at 9 AM',
                        expression: '0 9 * * 1-5',
                        description: 'At 9:00 AM, Monday through Friday',
                    },
                    {
                        label: 'Weekends at noon',
                        expression: '0 12 * * 0,6',
                        description: 'At 12:00 PM, only on Saturday and Sunday',
                    },
                    {
                        label: 'Weekly on Monday',
                        expression: '0 0 * * 1',
                        description: 'At 12:00 AM, only on Monday',
                    },
                    {
                        label: 'Monthly on 1st',
                        expression: '0 0 1 * *',
                        description: 'At 12:00 AM, on day 1 of the month',
                    },
                    {
                        label: 'Yearly on Jan 1st',
                        expression: '0 0 1 1 *',
                        description: 'At 12:00 AM, on January 1',
                    },
                    {
                        label: 'Every quarter',
                        expression: '0 0 1 1,4,7,10 *',
                        description: 'At 12:00 AM, on day 1 in January, April, July, and October',
                    },
                ],
            },
        },
    },
];

// ---------- Short links and shared texts ----------

const codes = z
    .array(z.string().regex(SHARE_CODE, 'A code is 8 characters of a–z and 2–9'))
    .min(1)
    .max(200)
    .describe('The links’ codes (the part after the last /)');
const owner = {
    code: z
        .string()
        .regex(SHARE_CODE, 'A code is 8 characters of a–z and 2–9')
        .describe('The link’s code'),
    ownerToken: z
        .string()
        .min(16)
        .max(100)
        .describe('The ownerToken you got when the link was made'),
};
const linkUrl = (code: string, url: string) => ({ code, url });

/** Views and status of links, and stopping one: the same for short links and shared texts. */
function linkEndpoints(task: TaskId, noun: string): Endpoint[] {
    return [
        {
            slug: 'stats',
            task,
            summary: 'Stats',
            description: `How often ${noun}s were opened, and whether each is live, expired or revoked.`,
            input: 'none',
            options: z.object({ codes }),
            run: async (o) => {
                const { getLinkStats } = await import('@/features/share/share.functions');
                const rows = await getLinkStats({ data: { codes: o.codes as string[] } });
                return carrying(
                    JSON.stringify(rows, null, 2),
                    'stats.json',
                    rows,
                    'application/json',
                );
            },
            shape: (r) => ({ links: dataOf<object[]>(r) }),
            example: {
                body: { options: { codes: ['k7m2q9xa'] } },
                result: {
                    links: [
                        {
                            code: 'k7m2q9xa',
                            views: 12,
                            state: 'live',
                            expiresAt: '2027-01-02T10:00:00.000Z',
                        },
                    ],
                },
                live: true,
            },
        },
        {
            slug: 'revoke',
            task,
            summary: 'Revoke',
            description: `Stop a ${noun} from opening. Only with the ownerToken from when it was made.`,
            input: 'none',
            options: z.object(owner),
            run: async (o) => {
                const { revokeShare } = await import('@/features/share/share.functions');
                const r = await revokeShare({
                    data: { code: o.code as string, ownerToken: o.ownerToken as string },
                }).catch(() => {
                    throw new Error(
                        'No link with that code was made with this ownerToken, so it can’t be revoked.',
                    );
                });
                return carrying('revoked', 'revoke.txt', r);
            },
            shape: asData,
            example: {
                body: {
                    options: { code: 'k7m2q9xa', ownerToken: 'the-owner-token-you-were-given' },
                },
                result: { revoked: true },
                live: true,
            },
        },
    ];
}

const created = (r: {
    code: string;
    url: string;
    ownerToken: string;
    expiresAt: string | null;
}) => ({ ...linkUrl(r.code, r.url), expiresAt: r.expiresAt, ownerToken: r.ownerToken });

export const SHORTENER_ENDPOINTS: Endpoint[] = [
    {
        slug: 'shorten',
        task: 'url-shorten',
        summary: 'Shorten',
        description:
            'A short link to a web address (http or https only), working for a day, a week, a month or always. Keep the ownerToken: it is the only way to revoke the link.',
        input: 'text',
        inputAbout: 'The web address to shorten',
        secretReply: true,
        options: z.object({
            expiry: z
                .enum(SHORT_EXPIRES.map((e) => e.value) as [Expiry, ...Expiry[]])
                .default('30d')
                .describe(
                    `How long it works: ${SHORT_EXPIRES.map((e) => `"${e.value}"`).join(', ')}`,
                ),
        }),
        run: async (o, input) => {
            const checked = safeDestination(input);
            if ('error' in checked) throw new Error(checked.error);
            const { createShare } = await import('@/features/share/share.functions');
            const r = await createShare({
                data: {
                    task: 'url-shorten',
                    title: checked.url.slice(0, 80),
                    content: checked.url,
                    options: {},
                    expiry: o.expiry as Expiry,
                },
            });
            return carrying(r.url, 'short-link.txt', { ...created(r), destination: checked.url });
        },
        shape: asData,
        example: {
            body: { input: 'https://example.com/a/very/long/page', options: { expiry: '7d' } },
            result: {
                code: 'k7m2q9xa',
                url: 'https://devtools.example/k7m2q9xa',
                expiresAt: '2027-01-02T10:00:00.000Z',
                ownerToken: 'v2tY…',
                destination: 'https://example.com/a/very/long/page',
            },
            varies: true,
            live: true,
        },
    },
    ...linkEndpoints('url-shorten', 'short link'),
];

const FORMATS = ['auto', ...SHARE_FORMATS] as [string, ...string[]];

export const SHARE_ENDPOINTS: Endpoint[] = [
    {
        slug: 'create',
        task: 'text-share',
        summary: 'Create',
        description:
            'Share text as a read-only link, shown in its format (JSON, Markdown, code…), with an expiry and an optional password. Keep the ownerToken: it is the only way to revoke the link.',
        input: 'text',
        inputAbout: 'The text to share',
        secretReply: true,
        options: z.object({
            title: z.string().trim().max(80).default('').describe('The link’s title (optional)'),
            format: z
                .enum(FORMATS)
                .default('auto')
                .describe(`How it is shown: ${FORMATS.join(', ')} ("auto" finds it from the text)`),
            expiry: z
                .enum(Object.keys(EXPIRY) as [Expiry, ...Expiry[]])
                .default('1d')
                .describe(
                    `How long it works: ${Object.keys(EXPIRY)
                        .map((e) => `"${e}"`)
                        .join(', ')}`,
                ),
            password: z
                .string()
                .min(1)
                .max(200)
                .optional()
                .describe('A password the reader must type to open it (optional)'),
        }),
        run: async (o, input) => {
            const format = (
                o.format === 'auto' ? detectFormat(input) : o.format
            ) as (typeof SHARE_FORMATS)[number];
            const { createShare } = await import('@/features/share/share.functions');
            const r = await createShare({
                data: {
                    task: 'text-share',
                    title: (o.title as string) || undefined,
                    content: input,
                    options: { shareFormat: format },
                    expiry: o.expiry as Expiry,
                    password: o.password as string | undefined,
                },
            });
            return carrying(r.url, 'shared-link.txt', {
                ...created(r),
                format,
                protected: !!o.password,
            });
        },
        shape: asData,
        example: {
            body: {
                input: '{ "release": "2.4", "ready": true }',
                options: { title: 'Release checklist', expiry: '7d' },
            },
            result: {
                code: 'p3w8r2nd',
                url: 'https://devtools.example/p3w8r2nd',
                expiresAt: '2027-01-02T10:00:00.000Z',
                ownerToken: 'v2tY…',
                format: 'json',
                protected: false,
            },
            varies: true,
            live: true,
        },
    },
    ...linkEndpoints('text-share', 'shared text'),
];
