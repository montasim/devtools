import { z } from 'zod';

import {
    AES_FORMAT_NAMES,
    decryptText,
    encryptText,
    inspectCipher,
    type AesFormat,
} from '@/lib/aes';
import { defineTool, ToolError } from '@/tools/define';

const lower = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : value);

const password = z.string().max(1024).optional().describe('The password. Never stored or logged');
const key = z
    .string()
    .max(200)
    .optional()
    .describe(
        'A raw AES key instead of a password: 32, 48 or 64 hex characters, or the same in base64',
    );

const secretOf = (settings: { password?: string; key?: string }) => {
    if (settings.password && settings.key)
        throw new ToolError('Password or key', 'Give a password or a key, not both.');
    return { secret: settings.key ?? settings.password ?? '', useKey: Boolean(settings.key) };
};

const failed = (error: unknown, title: string): never => {
    throw new ToolError(title, error instanceof Error ? error.message : 'Check the input.');
};

const encryptOptions = z.object({
    cipher: z
        .preprocess(lower, z.enum(['gcm', 'cbc', 'ctr', 'openssl']))
        .default('gcm')
        .describe('gcm (recommended), cbc, ctr, or openssl (AES-256-CBC, password only)'),
    password,
    confirm: z
        .string()
        .max(1024)
        .optional()
        .describe('The password typed again; when given it must match. Never stored or logged'),
    key,
});

const SAMPLE =
    'AQAAYpHABPlQzMyKalg20DM3zN3lBvr5pRSI1YvkkwUGqOWQbTQbuHm/LTd1RrSrYyiNtN20P/qRqsrKySOlfIwFaspINNwGPlQh';

export const encryptTextTool = defineTool<typeof encryptOptions, string, string>({
    id: 'encrypt-text',
    description:
        'Encrypt text with a password (AES-256, key from PBKDF2-SHA256 at 600,000 rounds) or a raw key, as one base64 string. cipher openssl writes what openssl enc -aes-256-cbc -pbkdf2 -a reads. Each run gives different text: a new random salt and IV.',
    input: 'text',
    output: 'text',
    options: encryptOptions,
    run: async (text, settings) => {
        if (!text) throw new ToolError('Nothing to encrypt', 'Paste or type the text to encrypt.');
        const { secret, useKey } = secretOf(settings);
        if (!secret)
            throw new ToolError(
                'Password needed',
                'Type a password in Password to encrypt the text.',
            );
        if (!useKey && settings.confirm && settings.confirm !== settings.password)
            throw new ToolError(
                'Passwords don’t match',
                'Type the same password in Password and Confirm password.',
            );
        return encryptText(text, secret, { format: settings.cipher, useKey }).catch(
            (error: unknown) => failed(error, 'Can’t encrypt'),
        );
    },
    summary: (_, settings) => [
        `${AES_FORMAT_NAMES[settings.cipher as AesFormat]} · ${settings.key ? 'raw key' : 'password'}`,
        'New salt and IV each time',
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    shareText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'encrypt', slug: 'encrypt' },
    examples: [
        {
            input: 'Meet at the north gate at 9.',
            options: { password: 'correct horse battery staple' },
            result: SAMPLE,
        },
    ],
});

const decryptOptions = z.object({ password, key });

export const decryptTextTool = defineTool<typeof decryptOptions, string, string>({
    id: 'decrypt-text',
    description:
        'Decrypt text made by encrypt (or by openssl enc -aes-256-cbc -pbkdf2 -a). The text itself says which cipher was used. A wrong password is an error, never garbage.',
    input: 'text',
    output: 'text',
    options: decryptOptions,
    run: async (text, settings) => {
        if (!text.trim()) throw new ToolError('Nothing to decrypt', 'Paste the encrypted text.');
        const { secret } = secretOf(settings);
        try {
            inspectCipher(text);
        } catch (error) {
            failed(error, 'Not encrypted text');
        }
        if (!secret)
            throw new ToolError(
                'Password needed',
                'Type the password in Password to read the text.',
            );
        return decryptText(text, secret).then(
            (decrypted) => decrypted.text,
            (error: unknown) => failed(error, 'Can’t decrypt'),
        );
    },
    summary: (_, __, text) => {
        const { format, usedKey } = inspectCipher(text);
        return [`${AES_FORMAT_NAMES[format]} · ${usedKey ? 'raw key' : 'password'}`];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    openInput: true,
    effects: 'secret',
    runsIn: 'page',
    api: { group: 'encrypt', slug: 'decrypt' },
    examples: [
        {
            input: SAMPLE,
            options: { password: 'correct horse battery staple' },
            result: 'Meet at the north gate at 9.',
        },
    ],
});
