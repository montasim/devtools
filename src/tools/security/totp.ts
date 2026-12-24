import { z } from 'zod';

import { base32Bytes, totp } from '@/lib/totp';
import { SECRET_MASK } from '@/lib/secret-mask';
import { defineTool, ToolError } from '@/tools/define';

const HASHES = ['SHA1', 'SHA256', 'SHA512'] as const;

const options = z.object({
    secret: z
        .string()
        .max(4000)
        .default('')
        .describe(
            'The Base32 secret an authenticator app is set up with, or its whole otpauth:// address',
        ),
    digits: z
        .union([z.enum(['6', '8']), z.literal(6), z.literal(8)])
        .default('6')
        .describe('Digits in each code: 6 or 8'),
    period: z.number().int().min(15).max(120).default(30).describe('Seconds each code lasts'),
    algorithm: z.enum(HASHES).default('SHA1').describe('The HMAC hash: SHA1 unless the site says'),
    time: z
        .number()
        .int()
        .min(0)
        .max(253_402_300_799)
        .optional()
        .describe('A Unix time in seconds; leave it out for now'),
});

export type TotpResult = {
    code: string;
    previous: string;
    next: string;
    remaining: number;
    period: number;
    digits: number;
    algorithm: string;
    counter: number;
    account?: string;
};

type Setup = {
    secret: string;
    digits: number;
    period: number;
    algorithm: string;
    account?: string;
};

function readSetup(settings: z.infer<typeof options>): Setup {
    const given = settings.secret.trim();
    const base: Setup = {
        secret: given,
        digits: Number(settings.digits),
        period: settings.period,
        algorithm: settings.algorithm,
    };
    if (!/^otpauth:/i.test(given)) return base;
    let address: URL;
    try {
        address = new URL(given);
    } catch {
        throw new ToolError('Not an otpauth address', 'Paste the whole otpauth://totp/… address.');
    }
    if (address.host.toLowerCase() === 'hotp')
        throw new ToolError(
            'This is a counter (HOTP) code',
            'This tool makes time-based (TOTP) codes; the address is for counter-based HOTP.',
        );
    const read = (name: string) => address.searchParams.get(name) ?? undefined;
    const digits = Number(read('digits') ?? base.digits);
    const period = Number(read('period') ?? base.period);
    const algorithm = (read('algorithm') ?? base.algorithm).toUpperCase();
    if (![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 1 || period > 3600)
        throw new ToolError(
            'Unusual setup',
            'The address asks for digits or a period this tool can’t use.',
        );
    if (!(HASHES as readonly string[]).includes(algorithm))
        throw new ToolError(
            'Unknown algorithm',
            `The address asks for ${algorithm}; use SHA1, SHA256 or SHA512.`,
        );
    let label = address.pathname.replace(/^\/+/, '');
    try {
        label = decodeURIComponent(label);
    } catch {
        throw new ToolError(
            'Not an otpauth address',
            'The account name in the address isn’t written correctly.',
        );
    }
    return {
        secret: read('secret') ?? '',
        digits,
        period,
        algorithm,
        ...(label ? { account: label } : {}),
    };
}

export const totpGenerator = defineTool<typeof options, unknown, TotpResult>({
    id: 'totp-generator',
    description:
        'The current two-factor code (TOTP, RFC 6238) for a Base32 secret or an otpauth:// address, with the codes before and after and the seconds left. Worked out on this device; the secret is never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'json',
    options,
    run: async (_, settings) => {
        const setup = readSetup(settings);
        if (!setup.secret)
            throw new ToolError(
                'Secret needed',
                'Paste the Base32 secret (letters A–Z and digits 2–7) or the otpauth:// address in Secret.',
            );
        const key = base32Bytes(setup.secret);
        if (!key?.length)
            throw new ToolError(
                'Not a Base32 secret',
                'Base32 uses the letters A–Z and the digits 2–7; spaces and dashes are ignored.',
            );
        const now = (settings.time ?? Date.now() / 1000) * 1000;
        const counter = Math.floor(now / 1000 / setup.period);
        const at = (step: number) =>
            totp(
                key,
                (counter + step) * setup.period * 1000,
                setup.digits,
                setup.period,
                setup.algorithm,
            );
        const [previous, code, next] = await Promise.all([at(-1), at(0), at(1)]);
        return {
            code,
            previous,
            next,
            remaining: setup.period - (Math.floor(now / 1000) % setup.period),
            period: setup.period,
            digits: setup.digits,
            algorithm: setup.algorithm,
            counter,
            ...(setup.account ? { account: setup.account } : {}),
        };
    },
    summary: (result) => [
        `${result.digits} digits · ${result.algorithm} · every ${result.period} s`,
        `${result.remaining} s left`,
    ],
    downloads: [],
    emailText: () => '',
    shareText: (result, withSecrets) =>
        `Code ${withSecrets ? result.code : SECRET_MASK} · a new one every ${result.period} s`,
    effects: 'secret',
    runsIn: 'page',
    api: { group: 'totp', slug: 'code' },
    examples: [
        {
            input: null,
            options: { secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', time: 59, digits: 8 },
            result: {
                code: '94287082',
                previous: '84755224',
                next: '37359152',
                remaining: 1,
                period: 30,
                digits: 8,
                algorithm: 'SHA1',
                counter: 1,
            },
        },
    ],
});
