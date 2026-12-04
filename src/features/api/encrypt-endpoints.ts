import { z } from 'zod';

import { AES_FORMATS, type AesFormat, decryptText, encryptText } from '@/features/security/aes';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const password = z.string().min(1).max(1024).optional().describe('The password (give this or key)');
const key = z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe('A raw AES key instead of a password: 16, 24 or 32 bytes, in hex or base64');

/** Exactly one of password and key. */
function secretOf(o: Record<string, unknown>) {
    if (o.password && o.key) throw new Error('Give password or key, not both.');
    if (!o.password && !o.key) throw new Error('Give a password (or a key).');
    return { secret: (o.password ?? o.key) as string, useKey: !!o.key };
}

/** The REST API of Encrypt / decrypt, with the page's own code. Nothing sent is stored or logged. */
export const ENCRYPT_ENDPOINTS: Endpoint[] = [
    {
        slug: 'encrypt',
        task: 'aes-encrypt',
        summary: 'Encrypt',
        description:
            'Text encrypted with a password (AES-256, key from PBKDF2-SHA256 at 600,000 iterations) or a raw key, as one base64 string. cipher "openssl" writes what openssl enc -aes-256-cbc -pbkdf2 -a reads. Each call gives different text: a new random salt and IV.',
        input: 'text',
        inputAbout: 'The text to encrypt',
        output: 'text',
        options: z.object({
            cipher: z
                .enum(AES_FORMATS as [AesFormat, ...AesFormat[]])
                .default('gcm')
                .describe('gcm (recommended), cbc, ctr, or openssl (AES-256-CBC, password only)'),
            password,
            key,
        }),
        run: async (o, input) => {
            const { secret, useKey } = secretOf(o);
            const format = o.cipher as AesFormat;
            const output = await encryptText(input, secret, { format, useKey });
            return carrying(output, 'encrypted.txt', {
                output,
                cipher: format,
                with: useKey ? 'key' : 'password',
            });
        },
        shape: asData,
        example: {
            body: {
                input: 'Meet at the north gate at 9.',
                options: { password: 'correct horse battery staple' },
            },
            result: {
                output: 'AQAAYpHABPlQzMyKalg20DM3zN3lBvr5pRSI1YvkkwUGqOWQbTQbuHm/LTd1RrSrYyiNtN20P/qRqsrKySOlfIwFaspINNwGPlQh',
                cipher: 'gcm',
                with: 'password',
            },
            varies: true,
        },
    },
    {
        slug: 'decrypt',
        task: 'aes-decrypt',
        summary: 'Decrypt',
        description:
            'Text encrypted by encrypt (or by openssl enc -aes-256-cbc -pbkdf2 -a) read back. The text says itself which cipher was used and whether it takes a password or a key. A wrong password is an error, never garbage.',
        input: 'text',
        inputAbout: 'The encrypted text (base64)',
        output: 'text',
        options: z.object({ password, key }),
        run: async (o, input) => {
            const { secret } = secretOf(o);
            const d = await decryptText(input, secret);
            return carrying(d.text, 'decrypted.txt', {
                output: d.text,
                cipher: d.format,
                with: d.usedKey ? 'key' : 'password',
            });
        },
        shape: asData,
        // The reply is the secret text: Save and Share on the API page leave it out
        secretReply: true,
        example: {
            body: {
                input: 'AQAAYpHABPlQzMyKalg20DM3zN3lBvr5pRSI1YvkkwUGqOWQbTQbuHm/LTd1RrSrYyiNtN20P/qRqsrKySOlfIwFaspINNwGPlQh',
                options: { password: 'correct horse battery staple' },
            },
            result: { output: 'Meet at the north gate at 9.', cipher: 'gcm', with: 'password' },
        },
    },
];
