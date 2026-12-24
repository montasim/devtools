import { z } from 'zod';

import { createHasher, HASH_NAMES, hexOf, type HashName } from '@/lib/hashes';
import { countOf } from '@/lib/text-tools';
import { defineTool } from '@/tools/define';
import { base64Of, bytesOf } from '@/tools/dev/text-tool';

const digest = (name: HashName, ...parts: Uint8Array[]) => {
    const hasher = createHasher(name);
    parts.forEach((part) => hasher.update(part));
    return hasher.digest();
};

export function hmac(name: HashName, key: Uint8Array, message: Uint8Array) {
    const block = name === 'SHA-384' || name === 'SHA-512' ? 128 : 64;
    const short = key.length > block ? digest(name, key) : key;
    const pad = (mask: number) =>
        Uint8Array.from({ length: block }, (_, i) => (short[i] ?? 0) ^ mask);
    return digest(name, pad(0x5c), digest(name, pad(0x36), message));
}

const options = z.object({
    format: z.enum(['Hex', 'Base64']).default('Hex').describe('How the hashes are written'),
    uppercase: z.boolean().default(false).describe('Write hex in capitals'),
    secret: z
        .string()
        .default('')
        .describe('A secret key: when given, each value is an HMAC made with it'),
    expected: z.string().default('').describe('A hash to compare with, to check they match'),
});

const same = (a: string, b: string) =>
    /^[0-9a-f]+$/i.test(b) ? a.toLowerCase() === b.toLowerCase() : a === b;

export const hashGenerator = defineTool<typeof options, string, string>({
    id: 'hash-generator',
    description:
        'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of text (as UTF-8), as hex or Base64, or HMACs with a secret key.',
    input: 'text',
    output: 'text',
    options,
    run: (text, { format, uppercase, secret, expected }) => {
        const message = bytesOf(text);
        const rows = HASH_NAMES.map((name) => {
            const bytes = secret ? hmac(name, bytesOf(secret), message) : digest(name, message);
            const hex = uppercase ? hexOf(bytes).toUpperCase() : hexOf(bytes);
            return { name, hex, base64: base64Of(bytes) };
        });
        const wanted = expected.trim();
        const match = rows.find((row) => same(row.hex, wanted) || same(row.base64, wanted));
        return [
            ...rows.map(
                (row) => `${row.name.padEnd(7)}  ${format === 'Hex' ? row.hex : row.base64}`,
            ),
            ...(wanted
                ? [
                      '',
                      match
                          ? `Match: it is the ${match.name} of this text`
                          : 'No match: the expected hash is none of these',
                  ]
                : []),
        ].join('\n');
    },
    summary: (result, { secret, expected }, input) => [
        secret ? '5 HMACs' : '5 hashes',
        `${countOf(bytesOf(input).length, 'byte')} read as UTF-8`,
        ...(expected.trim() ? [/^Match/m.test(result) ? 'Match' : 'No match'] : []),
    ],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'hash', slug: 'generate' },
    examples: [
        {
            input: 'abc',
            options: {},
            result: [
                'MD5      900150983cd24fb0d6963f7d28e17f72',
                'SHA-1    a9993e364706816aba3e25717850c26c9cd0d89d',
                'SHA-256  ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
                'SHA-384  cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
                'SHA-512  ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
            ].join('\n'),
        },
    ],
});

console.assert(
    hexOf(hmac('SHA-256', bytesOf('Jefe'), bytesOf('what do ya want for nothing?'))) ===
        '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    'RFC 4231 test case 2',
);
