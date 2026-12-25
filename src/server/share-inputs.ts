import { z } from 'zod';

export const EXPIRY = {
    '1 hour': 3_600_000,
    '1 day': 86_400_000,
    '7 days': 7 * 86_400_000,
    '30 days': 30 * 86_400_000,
    Never: null,
} as const;

export type Expiry = keyof typeof EXPIRY;

export const EXPIRIES = Object.keys(EXPIRY) as Expiry[];

export const codeSchema = z.string().regex(/^[a-z2-9]{8}$/, 'Invalid link code');

export const createShareInput = z.object({
    tool: z.string().regex(/^[a-z0-9-]{1,80}$/),
    title: z.string().trim().max(80).optional(),
    content: z.string().min(1).max(1_000_000),
    options: z.record(z.string(), z.unknown()).default({}),
    expiry: z.enum(EXPIRIES as [Expiry, ...Expiry[]]),
    password: z.string().min(4).max(200).optional(),
    secrets: z
        .object({
            shown: z.boolean(),
            items: z
                .array(z.object({ label: z.string().max(80), value: z.string().max(100_000) }))
                .max(20),
            result: z.string().max(1_000_000).optional(),
        })
        .optional(),
});

export const unlockInput = z.object({ code: codeSchema, password: z.string().min(1).max(200) });

export const ownerInput = z.object({ code: codeSchema, ownerToken: z.string().min(16).max(100) });

export const shortenInput = z.object({
    url: z.string().min(1).max(4000),
    expiry: z.enum(EXPIRIES as [Expiry, ...Expiry[]]),
});

export const statsInput = z.array(ownerInput).max(100);

export const shareHref = (origin: string, code: string) => `${origin}/s/${code}`;
