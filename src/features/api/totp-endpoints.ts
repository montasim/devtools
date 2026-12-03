import { z } from 'zod';

import {
    base32Decode,
    newSecret,
    otpauthUri,
    TOTP_ALGS,
    totpCodes,
    type TotpAlg,
} from '@/features/security/totp';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const ALGS = TOTP_ALGS.map((a) => a.value) as [TotpAlg, ...TotpAlg[]];
const settings = {
    digits: z
        .union([z.literal(6), z.literal(8)])
        .default(6)
        .describe('Code length: 6 or 8'),
    period: z
        .union([z.literal(30), z.literal(60)])
        .default(30)
        .describe('Seconds each code lasts: 30 or 60'),
    algorithm: z
        .enum(ALGS)
        .default('SHA1')
        .describe(`HMAC hash: ${ALGS.join(', ')}`),
};

/** The REST API of TOTP / 2FA: codes from a secret, and new secrets. */
export const TOTP_ENDPOINTS: Endpoint[] = [
    {
        slug: 'code',
        task: 'totp-code',
        summary: 'Code',
        description:
            'The TOTP code (RFC 6238) for a base32 secret at a time, with the codes before and after and the seconds left.',
        input: 'text',
        inputAbout: 'The base32 secret',
        output: 'text',
        options: z.object({
            ...settings,
            time: z
                .number()
                .int()
                .min(0)
                .optional()
                .describe('Unix time in seconds (now when left out)'),
        }),
        run: async (o, input) => {
            const key = base32Decode(input);
            if (key.length < 10)
                throw new Error('Too short: a secret has at least 16 base32 letters (80 bits).');
            const time = (o.time as number | undefined) ?? Math.floor(Date.now() / 1000);
            const c = await totpCodes(input, time, {
                digits: o.digits as number,
                period: o.period as number,
                algorithm: o.algorithm as TotpAlg,
            });
            return carrying(c.code, 'code.txt', c);
        },
        shape: asData,
        example: {
            body: {
                input: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
                options: { time: 59, digits: 8 },
            },
            result: {
                code: '94287082',
                previous: '84755224',
                next: '37359152',
                remaining: 1,
                counter: 1,
            },
        },
    },
    {
        slug: 'setup',
        task: 'totp-setup',
        summary: 'Setup',
        description:
            'A new random base32 secret (160 bits) and its otpauth:// address, which a QR code carries to an authenticator app.',
        input: 'none',
        output: 'text',
        secretReply: true,
        options: z.object({
            issuer: z.string().max(100).default('').describe('Who the code is for, like Acme'),
            account: z
                .string()
                .min(1)
                .max(200)
                .default('user')
                .describe('The account, like ada@example.com'),
            ...settings,
        }),
        run: (o) => {
            const secret = newSecret();
            const uri = otpauthUri({
                secret,
                issuer: (o.issuer as string).trim(),
                account: (o.account as string).trim() || 'user',
                digits: o.digits as number,
                period: o.period as number,
                algorithm: o.algorithm as TotpAlg,
            });
            return carrying(uri, 'otpauth.txt', { secret, uri });
        },
        shape: asData,
        example: {
            varies: true,
            body: { options: { issuer: 'Acme', account: 'ada@example.com' } },
            result: {
                secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
                uri: 'otpauth://totp/Acme%3Aada%40example.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Acme',
            },
        },
    },
];
