import { z } from 'zod';

import { randomBytes } from '@/lib/secure-random';
import { defineTool, ToolError } from '@/tools/define';
import { base64Of, bytesOf, readBase64 } from '@/tools/dev/text-tool';

const TASKS = ['bcrypt', 'Argon2id', 'scrypt', 'htpasswd line', 'Check a hash'] as const;
const BCRYPT_BYTES = 72;
const MOST_BCRYPT = 15;
const MOST_MEMORY = 256 * 1024;
const MOST_WORK = 4 * MOST_MEMORY;
const MOST_SCRYPT_WORK = 2 * MOST_MEMORY;
const FRAMEWORK_MARK = /^(?:\{(?:bcrypt|argon2(?:@\w+)?)\}|bcrypt\$(?=\$2)|argon2(?=\$argon2))/;
const SCRYPT_BLOCK = 8;
const MOST_SCRYPT_BLOCK = 32;
const MOST_SCRYPT_LANES = 16;
const MOST_ARGON_LANES = 64;

export const MATCH = 'Match: this password made this hash';
export const NO_MATCH = 'No match: this password didn’t make this hash';

const options = z.object({
    task: z
        .enum(TASKS)
        .default('bcrypt')
        .describe('The kind of hash to make, or Check a hash to test a password against one'),
    password: z.string().max(1000).default('').describe('The password'),
    hash: z.string().max(2000).default('').describe('For Check a hash: the stored hash'),
    user: z.string().max(255).default('').describe('For htpasswd line: the user name'),
    cost: z
        .number()
        .int()
        .min(4)
        .max(14)
        .default(12)
        .describe('For bcrypt and htpasswd: each step doubles the work'),
    memory: z
        .number()
        .int()
        .min(8)
        .max(128)
        .default(19)
        .describe('For Argon2id: the memory one hash needs, in MiB'),
    passes: z
        .number()
        .int()
        .min(1)
        .max(10)
        .default(2)
        .describe('For Argon2id: how many times the memory is gone over'),
    power: z
        .number()
        .int()
        .min(14)
        .max(17)
        .default(17)
        .describe('For scrypt: N is 2 to this power; 17 needs 128 MiB'),
});

const plainBase64 = (bytes: Uint8Array) => base64Of(bytes).replace(/=+$/, '');

const tooMuch = () =>
    new ToolError(
        'This hash needs too much work',
        'Its settings ask for more time or memory than this tool allows.',
    );

async function scryptOf(
    password: string,
    salt: Uint8Array,
    power: number,
    block: number,
    lanes: number,
    length: number,
) {
    const { scrypt } = await import('hash-wasm');
    return scrypt({
        password,
        salt,
        costFactor: 2 ** power,
        blockSize: block,
        parallelism: lanes,
        hashLength: length,
        outputType: 'binary',
    });
}

const oldKind = (kind: string) =>
    new ToolError(
        `${kind} can’t be checked here`,
        'Old libraries made these with different rules, so the answer could be wrong.',
    );

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
    a.length === b.length && a.every((byte, at) => byte === b[at]);

const KNOWN_OTHERS: [RegExp, string][] = [
    [/^\$apr1\$/, 'Apache MD5 ($apr1$)'],
    [/^\$1\$/, 'MD5-crypt ($1$)'],
    [/^\$5\$/, 'SHA-256-crypt ($5$)'],
    [/^\$6\$/, 'SHA-512-crypt ($6$)'],
    [/^\$y\$/, 'yescrypt ($y$)'],
    [/^\{SHA\}/, 'SHA-1 ({SHA})'],
    [/^bcrypt_sha256\$/, 'bcrypt_sha256'],
    [/^pbkdf2|^\$pbkdf2/i, 'PBKDF2'],
];

async function matches(password: string, typed: string) {
    const stored = typed
        .trim()
        .replace(/^[^:$]*:(?=\$|\{)/, '')
        .replace(FRAMEWORK_MARK, '');
    const [, kind = '', bcryptCost] =
        /^\$2([abxy]?)\$(\d\d)\$[./A-Za-z0-9]{53}$/.exec(stored) ?? [];
    if (bcryptCost) {
        if (Number(bcryptCost) > MOST_BCRYPT) throw tooMuch();
        if (!kind) throw oldKind('The first bcrypt ($2$)');
        if (kind === 'x' && bytesOf(password).length !== password.length)
            throw oldKind('A $2x$ hash with letters outside English');
        const { bcryptVerify } = await import('hash-wasm');
        return bcryptVerify({
            password: bytesOf(password).slice(0, BCRYPT_BYTES),
            hash: stored.replace(/^\$2[abxy]?\$/, '$2b$'),
        });
    }
    const argon = /^\$argon2(?:id|i|d)\$(?:v=(\d+)\$)?m=(\d+),t=(\d+),p=(\d+)\$[^$]+\$[^$]+$/.exec(
        stored,
    );
    if (argon) {
        const [memory = 0, passes = 0, lanes = 0] = argon.slice(2).map(Number);
        if (memory > MOST_MEMORY || memory * passes > MOST_WORK || lanes > MOST_ARGON_LANES)
            throw tooMuch();
        if (argon[1] !== '19') throw oldKind('Argon2 version 1.0');
        const { argon2Verify } = await import('hash-wasm');
        return argon2Verify({ password, hash: stored });
    }
    const scrypt = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(stored);
    if (scrypt) {
        const [power = 0, block = 0, lanes = 0] = scrypt.slice(1, 4).map(Number);
        const memory = 2 ** power * block * 0.125;
        if (
            power < 1 ||
            !block ||
            !lanes ||
            block > MOST_SCRYPT_BLOCK ||
            lanes > MOST_SCRYPT_LANES ||
            memory > MOST_MEMORY ||
            memory * lanes > MOST_SCRYPT_WORK
        )
            throw tooMuch();
        const wanted = readBase64((scrypt[5] ?? '').replaceAll('.', '+'));
        const salt = readBase64((scrypt[4] ?? '').replaceAll('.', '+'));
        return sameBytes(
            await scryptOf(password, salt, power, block, lanes, wanted.length),
            wanted,
        );
    }
    const other = KNOWN_OTHERS.find(([shape]) => shape.test(stored))?.[1];
    throw new ToolError(
        other ? `${other} can’t be checked here` : 'Not a password hash this tool knows',
        'It reads bcrypt ($2b$…), Argon2 ($argon2id$…) and scrypt ($scrypt$…) hashes. Copy the whole hash.',
    );
}

async function bcryptOf(password: string, cost: number, mark: string) {
    const bytes = bytesOf(password);
    if (bytes.length > BCRYPT_BYTES)
        throw new ToolError(
            'Too long for bcrypt',
            `bcrypt reads only the first 72 bytes and this password has ${bytes.length}. Use Argon2id, or a shorter password.`,
            { label: 'Use Argon2id', values: { task: 'Argon2id' } },
        );
    const { bcrypt } = await import('hash-wasm');
    const made = await bcrypt({ password: bytes, salt: randomBytes(16), costFactor: cost });
    return made.replace(/^\$2[abxy]?\$/, `$${mark}$`);
}

async function hashOf({
    task,
    password,
    user,
    cost,
    memory,
    passes,
    power,
}: z.infer<typeof options>) {
    if (task === 'htpasswd line') {
        const name = user.trim();
        if (!name || /[:\s]/.test(name))
            throw new ToolError(
                name ? 'Not a user name for htpasswd' : 'User name needed',
                name
                    ? 'It can’t have a colon or a space in it.'
                    : 'Type the user name the line is for.',
            );
        return `${name}:${await bcryptOf(password, cost, '2y')}`;
    }
    if (task === 'Argon2id') {
        const { argon2id } = await import('hash-wasm');
        return argon2id({
            password,
            salt: randomBytes(16),
            parallelism: 1,
            iterations: passes,
            memorySize: memory * 1024,
            hashLength: 32,
            outputType: 'encoded',
        });
    }
    if (task === 'scrypt') {
        const salt = randomBytes(16);
        const made = await scryptOf(password, salt, power, SCRYPT_BLOCK, 1, 32);
        return `$scrypt$ln=${power},r=${SCRYPT_BLOCK},p=1$${plainBase64(salt)}$${plainBase64(made)}`;
    }
    return bcryptOf(password, cost, '2b');
}

export const passwordHash = defineTool<typeof options, unknown, string>({
    id: 'password-hash-generator',
    description:
        'Hash a password with bcrypt, Argon2id or scrypt and a fresh random salt, write an htpasswd line, or check a password against a stored hash.',
    input: 'none',
    output: 'text',
    options,
    run: async (_, settings) => {
        if (!settings.password)
            throw new ToolError('Password needed', 'Type the password in Password.');
        if (settings.task !== 'Check a hash') return hashOf(settings);
        if (!settings.hash.trim())
            throw new ToolError('Hash needed', 'Paste the stored hash in Hash to check.');
        return (await matches(settings.password, settings.hash)) ? MATCH : NO_MATCH;
    },
    summary: (_result, { task, cost, memory, passes, power }) => [
        task === 'Check a hash'
            ? 'Password checked'
            : task === 'Argon2id'
              ? `Argon2id · ${memory} MiB · ${passes} ${passes === 1 ? 'pass' : 'passes'}`
              : task === 'scrypt'
                ? `scrypt · N = 2^${power}, r = 8, p = 1`
                : `bcrypt · cost ${cost}`,
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'worker',
    varies: true,
    api: { group: 'password', slug: 'hash' },
    examples: [
        {
            input: null,
            options: {
                task: 'Check a hash',
                password: 'U*U',
                hash: '$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW',
            },
            result: MATCH,
        },
    ],
});
