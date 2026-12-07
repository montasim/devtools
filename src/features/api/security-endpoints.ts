import { z } from 'zod';
import type { SshType } from '@/features/security/ssh';

import { computeAllHashes, computeAllHmacs } from '@legacy/hash/utils/hash-operations';
import {
    ALGORITHM_OPTIONS,
    BCRYPT_ROUNDS,
    DEFAULT_ARGON2_OPTIONS,
    DEFAULT_BCRYPT_OPTIONS,
    type PasswordAlgorithm,
} from '@legacy/password-hash/utils/password-hash-options';
import type { TaskResult } from '@/features/json/tasks/run-task';
import {
    analysePassword,
    CASES,
    certificateStatus,
    checkBcryptLength,
    GENERATED,
    PASSWORD_LENGTHS,
    passwordCategory,
    sampleMatches,
    SEPARATORS,
    verifiableHash,
    WORD_LENGTHS,
} from '@/features/security/checks';

import { type Endpoint, noOptions } from './endpoint';

/**
 * The REST API of the security tools (/api/v1/tools/<tool>/<slug>): Hash, Password, Passphrase, RSA
 * keys and Certificate decoder. Each runs the page's own code; the big parts (word list, common
 * passwords, hash-wasm, the certificate parser) load on the server when a call needs them.
 */

/** A result for the shell: what ?raw=1 sends is `copy`. */
const text = (copy: string, filename: string): TaskResult => ({
    view: { kind: 'code', text: copy, language: 'text', wrap: true },
    copy,
    filename,
    mime: 'text/plain',
});
/** The parts `shape` reads back, carried through the result (the page's `copy` stays the raw text). */
const carrying = <T>(copy: string, filename: string, data: T) =>
    ({ ...text(copy, filename), data }) as TaskResult & { data: T };
const dataOf = <T>(r: { result: TaskResult }) => (r.result as TaskResult & { data: T }).data;

const count = z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(GENERATED)
    .describe('How many to make (1–50)');
const separator = z
    .enum(SEPARATORS.map((s) => s.value) as [string, ...string[]])
    .default('-')
    .describe('Between the words: "-", ".", "_" or " "');
const includeNumber = z
    .boolean()
    .default(false)
    .describe('Add one random digit to the end of one word');
const limit = z
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(100)
    .describe('Most entries to send back (1–1000); total still counts them all');
const offset = z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe('Entries to skip first, for the next page (next gives it; null on the last page)');
/** Where the next page starts, or null on the last one. */
const nextPage = (total: number, from: number, size: number) =>
    from + size < total ? from + size : null;
const labels = (list: readonly (readonly [number, string])[]) =>
    ['all', ...list.map(([, label]) => label)] as [string, ...string[]];

// ---------- Hash ----------

type Digests = Record<string, string>;
const digestLines = (d: Digests) =>
    Object.entries(d)
        .map(([k, v]) => `${k.toUpperCase()}  ${v}`)
        .join('\n');
/** md5, sha-1… as the reply's keys: md5, sha1, sha256, sha512. */
const digestKeys = (d: Digests) =>
    Object.fromEntries(Object.entries(d).map(([k, v]) => [k.replace('-', ''), v]));

export const HASH_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'hash-generate',
        summary: 'Generate',
        description: 'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of the text (as UTF-8), in hex.',
        input: 'text',
        options: noOptions,
        run: async (_o, input) => {
            const d = await computeAllHashes(input);
            return carrying(digestLines(d), 'hashes.txt', d);
        },
        shape: (r) => digestKeys(dataOf<Digests>(r)),
        example: {
            body: { input: 'hello' },
            result: {
                md5: '5d41402abc4b2a76b9719d911017c592',
                sha1: 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d',
                sha256: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
                sha384: '59e1748777448c69de6b800d7a33bbfb9ff1b463e44354c3553bcdb9c666fa90125a3c79f90397bdf5f6a13de828684f',
                sha512: '9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043',
            },
        },
    },
    {
        slug: 'hmac',
        task: 'hash-hmac',
        summary: 'HMAC',
        description:
            'HMAC-SHA1, HMAC-SHA256, HMAC-SHA384 and HMAC-SHA512 of the text with a secret key, in hex.',
        input: 'text',
        inputAbout: 'The message to sign',
        options: z.object({
            key: z.string().describe('The secret key (UTF-8)'),
        }),
        run: async (o, input) => {
            const d = await computeAllHmacs(input, o.key as string);
            return carrying(digestLines(d), 'hmac.txt', d);
        },
        shape: (r) => digestKeys(dataOf<Digests>(r)),
        example: {
            body: { input: 'hello', options: { key: 'secret' } },
            result: {
                sha256: '88aab3ede8d3adf94d26ab90d3bafd4a2083070c3bcce9c014ee04a443847c0b',
                sha1: '5112055c05f944f85755efc5cd8970e194e9f45b',
                sha384: '7e1e620ca0068fd1fce00c1ad3f5c6dbb12874dd2fb9c26502d09d0d804f2c0ba1d921b9458416cba480417571001e18',
                sha512: 'db1595ae88a62fd151ec1cba81b98c39df82daae7b4cb9820f446d5bf02f1dcfca6683d88cab3e273f5963ab8ec469a746b5b19086371239f67d1e5f99a79440',
            },
        },
    },
];

// ---------- Password ----------

const ALGORITHMS = ALGORITHM_OPTIONS.map((a) => a.value) as [
    PasswordAlgorithm,
    ...PasswordAlgorithm[],
];
type Generated = { text: string; strength: string; entropy: number }[];
const generatedList = (key: 'password' | 'passphrase') => (r: { result: TaskResult }) => {
    const list = dataOf<Generated>(r);
    return {
        count: list.length,
        [`${key}s`]: list.map(({ text: value, strength, entropy }) => ({
            [key]: value,
            strength,
            entropy,
        })),
    };
};

/** Common passwords (100,000) and the passphrase word list: loaded on the server for a call. */
const sampleCall = async (
    words: boolean,
    o: Record<string, unknown>,
    query: string,
): Promise<TaskResult> => {
    const data = words
        ? (await import('@legacy/passphrase/utils/wordlist.json')).default
        : (await import('@legacy/password/data/common-passwords.json')).default;
    const { counts, indexes } = sampleMatches(data, words, {
        query: query.trim().toLowerCase(),
        length: o.length as string,
        letter: (o.startsWith as string | undefined) ?? 'all',
    });
    const lengths = words ? WORD_LENGTHS : PASSWORD_LENGTHS;
    const groupOf = (v: string) => lengths.find(([max]) => v.length <= max)![1];
    const from = o.offset as number;
    const entries = indexes.slice(from, from + (o.limit as number)).map((i) =>
        words
            ? { word: data[i], category: groupOf(data[i]), length: data[i].length }
            : {
                  rank: i + 1,
                  password: data[i],
                  category: passwordCategory(data[i]),
                  length: data[i].length,
              },
    );
    return carrying(
        entries.map((e) => ('word' in e ? e.word : e.password)).join('\n'),
        words ? 'words.txt' : 'common-passwords.txt',
        {
            total: indexes.length,
            next: nextPage(indexes.length, from, o.limit as number),
            lengths: counts,
            entries,
        },
    );
};
const sampleShape = (key: 'passwords' | 'words') => (r: { result: TaskResult }) => {
    const { total, next, lengths, entries } = dataOf<{
        total: number;
        next: number | null;
        lengths: object;
        entries: object[];
    }>(r);
    return { total, next, lengths, [key]: entries };
};

export const PASSWORD_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'password-generate',
        summary: 'Generate',
        description:
            'New random passwords (or memorable word passphrases), each with its strength and entropy. Made with a secure random source; nothing is kept.',
        input: 'none',
        secretReply: true,
        options: z.object({
            type: z
                .enum(['password', 'passphrase'])
                .default('password')
                .describe('"password": random characters; "passphrase": memorable words'),
            length: z
                .number()
                .int()
                .min(4)
                .max(128)
                .default(16)
                .describe('Characters in each password (4–128)'),
            uppercase: z.boolean().default(true).describe('Use A–Z'),
            lowercase: z.boolean().default(true).describe('Use a–z'),
            numbers: z.boolean().default(true).describe('Use 0–9'),
            symbols: z.boolean().default(false).describe('Use !@#$%^&*… symbols'),
            noLookAlikes: z
                .boolean()
                .default(false)
                .describe('Leave out characters that look alike: I l 1 O 0 o'),
            words: z
                .number()
                .int()
                .min(3)
                .max(12)
                .default(4)
                .describe('Passphrase: words in each (3–12)'),
            separator: separator.describe('Passphrase: between the words: "-", ".", "_" or " "'),
            includeNumber: includeNumber.describe(
                'Passphrase: add one random digit to the end of one word',
            ),
            count,
        }),
        run: async (o) => {
            const { generateSet } = await import('@/features/security/generate');
            const phraseMode = o.type === 'passphrase';
            const charsets = {
                uppercase: o.uppercase as boolean,
                lowercase: o.lowercase as boolean,
                numbers: o.numbers as boolean,
                symbols: o.symbols as boolean,
            };
            if (!phraseMode && !Object.values(charsets).some(Boolean))
                throw new Error(
                    'Pick at least one character set: uppercase, lowercase, numbers or symbols.',
                );
            const set = generateSet(
                phraseMode,
                {
                    mode: 'password',
                    length: o.length as number,
                    charsets,
                    excludeAmbiguous: o.noLookAlikes as boolean,
                    wordCount: o.words as number,
                    separator: o.separator as string,
                },
                {
                    wordCount: o.words as number,
                    separator: o.separator as string,
                    caseMode: 'lower',
                    includeNumber: o.includeNumber as boolean,
                },
                o.count as number,
            );
            return carrying(set.map((s) => s.text).join('\n'), 'passwords.txt', set);
        },
        shape: generatedList('password'),
        example: {
            body: { options: { length: 20, symbols: true, count: 2 } },
            result: {
                count: 2,
                passwords: [
                    { password: '{TJTVPh7Th^e5,JM}$77', strength: 'Very Strong', entropy: 131 },
                    { password: '9Ve/uX[A%e)(PY0)(p%f', strength: 'Very Strong', entropy: 131 },
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'strength',
        task: 'password-strength',
        summary: 'Strength',
        description:
            'How strong a password is: its rating (score 1–5), length, unique characters, estimated entropy and every check. The password is not kept.',
        input: 'text',
        inputAbout: 'The password to check',
        options: noOptions,
        run: (_o, input) => {
            const a = analysePassword(input);
            return carrying(`${a.strength.label} · ${a.strength.score + 1} of 5`, 'strength.txt', {
                ...a,
                length: input.length,
            });
        },
        shape: (r) => {
            const a = dataOf<ReturnType<typeof analysePassword> & { length: number }>(r);
            return {
                strength: a.strength.label,
                score: a.strength.score + 1,
                length: a.length,
                unique: a.unique,
                entropy: a.entropy,
                passed: a.passed,
                checks: a.checks.map(([check, passed]) => ({ check, passed })),
            };
        },
        example: {
            body: { input: 'correct-Horse-7' },
            result: {
                strength: 'Strong',
                score: 4,
                length: 15,
                unique: 9,
                entropy: 98,
                passed: 9,
                checks: [
                    { check: 'At least 8 characters', passed: true },
                    { check: 'At least 12 characters', passed: true },
                    { check: 'Lowercase letters', passed: true },
                    { check: 'Uppercase letters', passed: true },
                    { check: 'Numbers', passed: true },
                    { check: 'Special characters', passed: true },
                    { check: 'Character variety (60% unique)', passed: true },
                    { check: 'No long repeated sequences', passed: true },
                    { check: 'Avoids common patterns', passed: true },
                ],
            },
        },
    },
    {
        slug: 'leaked',
        task: 'password-strength',
        summary: 'Leaked',
        description:
            'Whether the password is one of the 100,000 most common leaked passwords. The password is checked on the server and not kept.',
        input: 'text',
        inputAbout: 'The password to look up',
        options: noOptions,
        run: async (_o, input) => {
            const { getCommonPasswordsSet } = await import('@legacy/password/utils/password-data');
            const leaked = getCommonPasswordsSet().has(input);
            return carrying(String(leaked), 'leaked.txt', leaked);
        },
        shape: (r) => ({ leaked: dataOf<boolean>(r) }),
        example: { body: { input: 'password123' }, result: { leaked: true } },
    },
    {
        slug: 'hash',
        task: 'password-hash',
        summary: 'Hash',
        description:
            'Hash a password for storing with bcrypt or Argon2 (a new random salt each time), as the encoded string to save.',
        input: 'text',
        inputAbout: 'The password to hash',
        options: z.object({
            algorithm: z
                .enum(ALGORITHMS)
                .default('bcrypt')
                .describe(`${ALGORITHMS.join(', ')}`),
            rounds: z
                .union(BCRYPT_ROUNDS.map((n) => z.literal(n)) as unknown as [z.ZodLiteral<number>])
                .default(DEFAULT_BCRYPT_OPTIONS.rounds)
                .describe('bcrypt: cost factor 4–12'),
            iterations: z
                .number()
                .int()
                .min(1)
                .max(100)
                .default(DEFAULT_ARGON2_OPTIONS.iterations)
                .describe('Argon2: iterations (1–100)'),
            memorySize: z
                .number()
                .int()
                .min(1024)
                .max(262144)
                .default(DEFAULT_ARGON2_OPTIONS.memorySize)
                .describe('Argon2: memory in KiB (1024–262144)'),
        }),
        run: async (o, input) => {
            const { hashPassword } = await import('@legacy/password-hash/utils/password-hash');
            if (o.algorithm === 'bcrypt') checkBcryptLength(input);
            const r = await hashPassword(
                input,
                o.algorithm as PasswordAlgorithm,
                { rounds: o.rounds as number },
                {
                    ...DEFAULT_ARGON2_OPTIONS,
                    iterations: o.iterations as number,
                    memorySize: o.memorySize as number,
                },
            );
            return carrying(r.hash, 'password-hash.txt', r.algorithm);
        },
        shape: (r) => ({ algorithm: dataOf<string>(r), hash: r.result.copy }),
        example: {
            body: { input: 'correct-Horse-7', options: { rounds: 4 } },
            result: {
                algorithm: 'bcrypt',
                hash: '$2a$04$5DcKEBpgAJToifrqonUKnOyzy0H/7m81rAAVfMllThS5Kw.GnF5rS',
            },
            varies: true,
        },
    },
    {
        slug: 'verify',
        task: 'password-verify',
        summary: 'Verify',
        description:
            'Whether a password matches an encoded bcrypt or Argon2 hash (the kind is read from the hash).',
        input: 'text',
        inputAbout: 'The password to check',
        options: z.object({
            hash: z.string().describe('The encoded hash: $2b$… (bcrypt) or $argon2id$… (Argon2)'),
        }),
        run: async (o, input) => {
            const hash = (o.hash as string).trim();
            const algorithm = verifiableHash(hash);
            const { verifyPassword } = await import('@legacy/password-hash/utils/password-hash');
            const { match } = await verifyPassword(input, hash);
            return carrying(match ? 'Match' : 'No match', 'verify.txt', { match, algorithm });
        },
        shape: (r) => dataOf<object>(r),
        example: {
            body: {
                input: 'correct-Horse-7',
                options: { hash: '$2a$04$61NJzdLJpE7YAO05jkXHLe8BfCiyssCV0ejbvH5FbtMILtQB5dFtC' },
            },
            result: { match: true, algorithm: 'bcrypt' },
        },
    },
    {
        slug: 'common',
        task: 'password-samples',
        summary: 'Common passwords',
        description:
            'The 100,000 most common passwords, most used first (rank), with a search and a length filter. Leave input out for all of them.',
        input: 'text',
        inputAbout: 'Text the passwords contain, like "dragon"',
        optionalInput: true,
        options: z.object({
            length: z
                .enum(labels(PASSWORD_LENGTHS))
                .default('all')
                .describe(`Only this length group: ${labels(PASSWORD_LENGTHS).join(', ')}`),
            limit,
            offset,
        }),
        run: (o, input) => sampleCall(false, o, input),
        shape: sampleShape('passwords'),
        example: {
            body: { input: 'dragon', options: { limit: 3 } },
            result: {
                total: 77,
                next: 3,
                lengths: { '6–8 characters': 62, '9+ characters': 15 },
                passwords: [
                    { rank: 10, password: 'dragon', category: 'Lowercase alpha', length: 6 },
                    { rank: 1235, password: 'dragons', category: 'Lowercase alpha', length: 7 },
                    { rank: 1492, password: 'dragon1', category: 'Alphanumeric', length: 7 },
                ],
            },
        },
    },
];

// ---------- Passphrase ----------

export const PASSPHRASE_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'passphrase-generate',
        summary: 'Generate',
        description:
            'New memorable passphrases of random words, each with its strength and entropy. Nothing is kept.',
        input: 'none',
        secretReply: true,
        options: z.object({
            words: z.number().int().min(3).max(12).default(4).describe('Words in each (3–12)'),
            separator,
            case: z
                .enum(CASES.map((c) => c.value) as [string, ...string[]])
                .default('lower')
                .describe('"lower", "upper" or "capitalize"'),
            includeNumber,
            count,
        }),
        run: async (o) => {
            const { generateSet } = await import('@/features/security/generate');
            const { DEFAULT_CONFIG } = await import('@legacy/password/utils/password-operations');
            const set = generateSet(
                true,
                DEFAULT_CONFIG,
                {
                    wordCount: o.words as number,
                    separator: o.separator as string,
                    caseMode: o.case as 'lower' | 'upper' | 'capitalize',
                    includeNumber: o.includeNumber as boolean,
                },
                o.count as number,
            );
            return carrying(set.map((s) => s.text).join('\n'), 'passphrases.txt', set);
        },
        shape: generatedList('passphrase'),
        example: {
            body: { options: { words: 5, case: 'capitalize', count: 2 } },
            result: {
                count: 2,
                passphrases: [
                    {
                        passphrase: 'Lifefem-Ferrars-Tailoring-Antiwar-Applecross',
                        strength: 'Very Strong',
                        entropy: 90,
                    },
                    {
                        passphrase: 'Schismatics-Trucking-Indoaudio-Monobook-Turnouts',
                        strength: 'Very Strong',
                        entropy: 90,
                    },
                ],
            },
            varies: true,
        },
    },
    {
        slug: 'words',
        task: 'passphrase-samples',
        summary: 'Word list',
        description:
            'The words passphrases are made from, with a search, a length filter and a first letter. Leave input out for all of them.',
        input: 'text',
        inputAbout: 'Text the words contain, like "moon"',
        optionalInput: true,
        options: z.object({
            length: z
                .enum(labels(WORD_LENGTHS))
                .default('all')
                .describe(`Only this length group: ${labels(WORD_LENGTHS).join(', ')}`),
            startsWith: z
                .enum(['all', ...'abcdefghijklmnopqrstuvwxyz'] as [string, ...string[]])
                .default('all')
                .describe('Only words starting with this letter (a–z), or "all"'),
            limit,
            offset,
        }),
        run: (o, input) => sampleCall(true, o, input),
        shape: sampleShape('words'),
        example: {
            body: { input: 'moon', options: { startsWith: 'm', limit: 3 } },
            result: {
                total: 72,
                next: 3,
                lengths: {
                    'Medium (4–5)': 6,
                    'Long (8–9)': 35,
                    'Standard (6–7)': 18,
                    'Extended (10–12)': 13,
                },
                words: [
                    { word: 'moon', category: 'Medium (4–5)', length: 4 },
                    { word: 'moonachie', category: 'Long (8–9)', length: 9 },
                    { word: 'moonage', category: 'Standard (6–7)', length: 7 },
                ],
            },
        },
    },
];

// ---------- RSA keys ----------

export const RSA_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'rsa-generate',
        summary: 'Generate',
        description:
            'A new RSA key pair (public SPKI, private PKCS#8) with the public key’s SHA-256 fingerprint. Made for this call and not kept: store the private key safely.',
        input: 'none',
        secretReply: true,
        options: z.object({
            size: z
                .union([z.literal(2048), z.literal(3072), z.literal(4096)])
                .default(2048)
                .describe('Key size in bits: 2048, 3072 or 4096'),
            format: z
                .enum(['pem', 'der-base64'])
                .default('pem')
                .describe('"pem" (-----BEGIN …) or "der-base64" (the DER bytes as Base64)'),
        }),
        run: async (o) => {
            const { generateRsaKeyPair } = await import('@legacy/rsa-key/utils/rsa-operations');
            const keys = await generateRsaKeyPair(o.size as 2048 | 3072 | 4096);
            const pem = o.format === 'pem';
            const pair = {
                keySize: keys.keySize,
                publicKey: pem ? keys.publicKeyPem : keys.publicKeyDerBase64,
                privateKey: pem ? keys.privateKeyPem : keys.privateKeyDerBase64,
                fingerprint: keys.fingerprint,
            };
            return carrying(
                `${pair.publicKey}\n\n${pair.privateKey}`,
                `rsa-key-pair.${pem ? 'pem' : 'txt'}`,
                pair,
            );
        },
        shape: (r) => dataOf<object>(r),
        example: {
            body: { options: { size: 2048 } },
            result: {
                keySize: 2048,
                // Shortened: a real call sends the whole keys
                publicKey:
                    '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA…\n-----END PUBLIC KEY-----',
                privateKey:
                    '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQ…\n-----END PRIVATE KEY-----',
                fingerprint:
                    '0a:4f:81:8a:c2:86:f9:87:6f:c2:eb:47:21:d6:c8:9d:59:a6:07:10:89:fe:9b:4e:ec:47:67:23:e0:42:dd:06',
            },
            varies: true,
        },
    },
];

// The SSH task's endpoint joins the RSA list (same tool)
RSA_ENDPOINTS.push({
    slug: 'ssh',
    task: 'ssh-generate',
    summary: 'SSH',
    description:
        'A new SSH key pair: the OpenSSH public key line, the private key (OpenSSH, or PKCS#8 PEM) and the SHA256 fingerprint ssh-keygen -l shows. Made for this call and not kept; the private key has no passphrase (add one with ssh-keygen -p).',
    input: 'none',
    secretReply: true,
    options: z.object({
        type: z
            .enum(['ed25519', 'rsa-3072', 'rsa-4096'])
            .default('ed25519')
            .describe('ed25519 (recommended), rsa-3072 or rsa-4096'),
        comment: z
            .string()
            .max(200)
            .default('')
            .describe('Ends the public key line, like you@laptop'),
        format: z
            .enum(['openssh', 'pkcs8'])
            .default('openssh')
            .describe(
                'The private key: "openssh" (BEGIN OPENSSH PRIVATE KEY) or "pkcs8" (BEGIN PRIVATE KEY)',
            ),
    }),
    run: async (o) => {
        const ssh = await import('@/features/security/ssh');
        const k = await ssh.generateSshKey(o.type as SshType);
        const comment = o.comment as string;
        const pair = {
            type: k.type,
            publicKey: ssh.publicLine(k, comment),
            privateKey: o.format === 'pkcs8' ? ssh.pkcs8Pem(k) : ssh.openSshPrivate(k, comment),
            fingerprint: k.fingerprint,
        };
        return carrying(`${pair.publicKey}\n\n${pair.privateKey}`, 'ssh-key-pair.txt', pair);
    },
    shape: (r) => dataOf<object>(r),
    example: {
        body: { options: { type: 'ed25519', comment: 'you@laptop' } },
        result: {
            type: 'ed25519',
            publicKey:
                'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFSCnFonV0mKbLdMzQziki1XUUuDfa5rBVBq5zLLIF6k you@laptop',
            // Shortened: a real call sends the whole key
            privateKey:
                '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW…\n-----END OPENSSH PRIVATE KEY-----\n',
            fingerprint: 'SHA256:BBgtxGs0CPNKa9UDrf40E+uRFJss/WYlptlTdbCPzQ4',
        },
        varies: true,
    },
});

// ---------- Certificate decoder ----------

export const CERT_ENDPOINTS: Endpoint[] = [
    {
        slug: 'decode',
        task: 'cert-decode',
        summary: 'Decode',
        description:
            'What a PEM certificate says: subject, issuer, validity (and whether it is valid now), serial, signature, public key, SHA-256 and SHA-1 fingerprints and every extension.',
        input: 'text',
        inputAbout: 'A PEM certificate (-----BEGIN CERTIFICATE-----…)',
        options: noOptions,
        run: async (_o, input) => {
            const { decodeCertificate, isLikelyPem } =
                await import('@legacy/cert-decoder/utils/cert-parser');
            // The page decodes only once a whole certificate is there; so does the API
            if (!isLikelyPem(input))
                throw new Error(
                    'Send one PEM certificate, from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----.',
                );
            const decoded = await decodeCertificate(input).catch((err: Error) => {
                throw new Error(`This certificate can’t be read: ${err.message}`);
            });
            const { rawPem: _, ...cert } = decoded;
            const status = certificateStatus({ ...cert, rawPem: '' });
            return {
                ...carrying(JSON.stringify(cert, null, 2), 'certificate.json', { status, ...cert }),
                mime: 'application/json',
            };
        },
        shape: (r) => dataOf<object>(r),
        example: {
            body: {
                input: '-----BEGIN CERTIFICATE-----\nMIIBzzCCAXagAwIBAgIUAria3W3gc7dprBFPlXXj2JNsdJ0wCgYIKoZIzj0EAwIw\nKDEUMBIGA1UEAwwLZXhhbXBsZS5jb20xEDAOBgNVBAoMB0V4YW1wbGUwIBcNMjYx\nMjAyMTgwNzQ1WhgPMjEyNjExMDgxODA3NDVaMCgxFDASBgNVBAMMC2V4YW1wbGUu\nY29tMRAwDgYDVQQKDAdFeGFtcGxlMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE\nH2oYu0aPFWYdjHzOiMsCFuFmuP/RG7AmEg2VEk8z2YwDN11qOAWankjVMNXoVIhG\n4yYFlAANhbDQFWWQU42t0KN8MHowHQYDVR0OBBYEFPx8337+/mLCS9fe/eQUZCJT\nPyvGMB8GA1UdIwQYMBaAFPx8337+/mLCS9fe/eQUZCJTPyvGMA8GA1UdEwEB/wQF\nMAMBAf8wJwYDVR0RBCAwHoILZXhhbXBsZS5jb22CD3d3dy5leGFtcGxlLmNvbTAK\nBggqhkjOPQQDAgNHADBEAiAnJbGXcsTTN1qY3b2Jf87ntHausFkbaumECQLO0TnO\n1AIgRuEPF1WR78NKdDH7pgVC5QY8Af5jtRfyRupjTa0KXI8=\n-----END CERTIFICATE-----',
            },
            result: {
                status: 'Valid',
                version: 3,
                serialNumber: '02B89ADD6DE073B769AC114F9575E3D8936C749D',
                signatureAlgorithm: 'ECDSA with SHA-256',
                issuer: [
                    { label: 'CN', value: 'example.com', mono: false },
                    { label: 'O', value: 'Example', mono: false },
                ],
                subject: [
                    { label: 'CN', value: 'example.com', mono: false },
                    { label: 'O', value: 'Example', mono: false },
                ],
                notBefore: '2026-12-02 18:07:45 UTC',
                notAfter: '2126-11-08 18:07:45 UTC',
                validityDays: 36500,
                isExpired: false,
                publicKeyAlgorithm: 'ECDSA',
                publicKeySize: 'unknown',
                extensions: [
                    {
                        oid: '2.5.29.14',
                        name: 'Subject Key Identifier',
                        value: 'FC7CDF7EFEFE62C24BD7DEFDE4146422533F2BC6',
                        critical: false,
                    },
                    {
                        oid: '2.5.29.35',
                        name: 'Authority Key Identifier',
                        value: 'FC7CDF7EFEFE62C24BD7DEFDE4146422533F2BC6',
                        critical: false,
                    },
                    {
                        oid: '2.5.29.19',
                        name: 'Basic Constraints',
                        value: 'CA:TRUE',
                        critical: true,
                    },
                    {
                        oid: '2.5.29.17',
                        name: 'Subject Alternative Name',
                        value: 'DNS:example.com, DNS:www.example.com',
                        critical: false,
                    },
                ],
                fingerprintSHA256:
                    '0e:cd:1b:84:65:bf:0e:b4:59:54:93:63:b7:f6:34:c5:37:00:d3:5a:b4:6e:8e:03:26:bf:2d:86:ce:e9:df:18',
                fingerprintSHA1: 'd6:a2:65:29:f5:54:61:b2:84:42:d5:5a:9f:2c:11:85:61:38:45:d4',
            },
        },
    },
];
