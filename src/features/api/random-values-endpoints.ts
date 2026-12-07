import { z } from 'zod';

import { generateKeyPair } from '@/features/security/key-pair';
import { PRIVACY_TASKS, RANDOM_TASKS } from '@/features/security/parity-specs';
import {
    RANDOM_ALPHABET,
    RANDOM_ENCODINGS,
    randomSize,
    randomValue,
    type RandomEncoding,
} from '@/features/security/random-values';
import { KEY_PAIR_TYPES, type SshType } from '@/features/security/ssh';
import type { Endpoint } from './endpoint';

const randomExamples = {
    'random-string': 'a0Vgx1cU89F4dNzK',
    'random-hex': 'c83dd85c03cc129ba490f4d9a522cc16',
    'random-key': 'P4sCxt9RjjJqaE_FiY20LqsyBfAhw9o3eY3fSLnoXBE',
    'random-pin': '048195',
};

export const RANDOM_VALUES_ENDPOINTS: Endpoint[] = RANDOM_TASKS.map((task) => {
    const spec = PRIVACY_TASKS[task];
    return {
        task,
        slug: spec.slug,
        summary: spec.label,
        description: spec.description,
        input: 'none',
        output: 'text',
        secretReply: true,
        options: z.strictObject({
            size: z
                .number()
                .int()
                .min(1)
                .max(1024)
                .default(randomSize(task))
                .describe('Number of characters or bytes'),
            ...(task === 'random-string' && {
                charset: z.string().min(2).max(8192).default(RANDOM_ALPHABET),
            }),
            ...(task === 'random-key' && {
                encoding: z.enum(RANDOM_ENCODINGS).default('base64url'),
            }),
        }),
        run: (options) => {
            const value = randomValue(
                task,
                options.size as number,
                (options.charset as string | undefined) ?? RANDOM_ALPHABET,
                (options.encoding as RandomEncoding | undefined) ?? 'base64url',
            );
            return {
                view: { kind: 'code', text: value, language: 'text' },
                copy: value,
                filename: 'random-value.txt',
                mime: 'text/plain',
            };
        },
        shape: ({ result }) => ({ value: result.copy ?? '' }),
        example: { body: {}, result: { value: randomExamples[task] }, varies: true },
    };
});

export const KEY_PAIR_ENDPOINT: Endpoint = {
    task: 'keys-generate',
    slug: 'key-pair',
    summary: 'Key pair',
    description: 'Generate Ed25519, RSA or ECDSA keys as PEM, JWK and OpenSSH',
    input: 'none',
    output: 'json',
    secretReply: true,
    options: z.strictObject({
        algorithm: z.enum(KEY_PAIR_TYPES.map(({ value }) => value)).default('ed25519'),
    }),
    run: async ({ algorithm }) => {
        const pair = await generateKeyPair(algorithm as SshType);
        const output = JSON.stringify(pair, null, 2);
        return {
            view: { kind: 'code', language: 'json', text: output },
            copy: output,
            filename: 'key-pair.json',
            mime: 'application/json',
            pair,
        };
    },
    shape: ({ result }) =>
        (result as typeof result & { pair: Awaited<ReturnType<typeof generateKeyPair>> }).pair,
    example: {
        body: { options: { algorithm: 'ecdsa-p256' } },
        varies: true,
        result: {
            fingerprint: 'SHA256:…',
            publicPem: '-----BEGIN PUBLIC KEY-----',
            privatePem: '-----BEGIN PRIVATE KEY-----',
            publicJwk: '{}',
            privateJwk: '{}',
            publicSsh: 'ecdsa-sha2-nistp256 …',
            privateSsh: '-----BEGIN OPENSSH PRIVATE KEY-----',
        },
    },
};
