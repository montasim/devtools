import { z } from 'zod';

import {
    base64Of,
    hexOf,
    randomBelow,
    randomBytes,
    randomPick,
    randomPicks,
} from '@/lib/secure-random';
import { createHasher } from '@/lib/hashes';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!#$%&*+-=?@^_~';
const LOOK_ALIKES = /[Il1O0o]/g;

export const strengthOf = (bits: number) =>
    bits < 40 ? 'Weak' : bits < 64 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong';

const bitsText = (bits: number) => `${Math.floor(bits)} bits`;

const lines = (text: string) => text.split('\n');

const passwordOptions = z.object({
    length: z.number().int().min(4).max(128).default(16).describe('Characters in each password'),
    uppercase: z.boolean().default(true).describe('Use capital letters A–Z'),
    lowercase: z.boolean().default(true).describe('Use small letters a–z'),
    numbers: z.boolean().default(true).describe('Use digits 0–9'),
    symbols: z.boolean().default(true).describe(`Use the symbols ${SYMBOLS}`),
    noLookAlikes: z
        .boolean()
        .default(false)
        .describe('Leave out characters that look alike: I, l, 1, O, 0 and o'),
    count: z.number().int().min(1).max(50).default(1).describe('How many passwords to make'),
});

type PasswordSettings = z.infer<typeof passwordOptions>;

const kindsOf = (settings: PasswordSettings) =>
    [
        settings.uppercase && UPPER,
        settings.lowercase && LOWER,
        settings.numbers && DIGITS,
        settings.symbols && SYMBOLS,
    ]
        .filter((kind): kind is string => Boolean(kind))
        .map((kind) => (settings.noLookAlikes ? kind.replace(LOOK_ALIKES, '') : kind));

const log2Big = (value: bigint) => {
    const digits = value.toString(2).length;
    const top = Number(value >> BigInt(Math.max(0, digits - 53)));
    return Math.log2(top) + Math.max(0, digits - 53);
};

export function passwordBits(sizes: number[], length: number) {
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (length < sizes.length) return length * Math.log2(total);
    let valid = 0n;
    for (let mask = 0; mask < 1 << sizes.length; mask++) {
        const left = sizes.reduce((sum, size, at) => (mask & (1 << at) ? sum - size : sum), total);
        const sign = sizes.filter((_, at) => mask & (1 << at)).length % 2 ? -1n : 1n;
        valid += sign * BigInt(left) ** BigInt(length);
    }
    return log2Big(valid);
}

function onePassword(kinds: string[], length: number) {
    const alphabet = [...kinds.join('')];
    for (;;) {
        const password = randomPicks(alphabet, length);
        if (
            length < kinds.length ||
            kinds.every((kind) => [...password].some((c) => kind.includes(c)))
        )
            return password;
    }
}

export const passwordGenerator = defineTool<typeof passwordOptions, unknown, string>({
    id: 'password-generator',
    description:
        'New random passwords from the kinds of characters you pick, with at least one of each kind when the length allows. Made on this device from a secure random source; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: passwordOptions,
    run: (_, settings) => {
        const kinds = kindsOf(settings);
        if (!kinds.length)
            throw new ToolError(
                'No characters to use',
                'Turn on at least one of Uppercase, Lowercase, Numbers or Symbols.',
            );
        return Array.from({ length: settings.count }, () =>
            onePassword(kinds, settings.length),
        ).join('\n');
    },
    summary: (text, settings) => {
        const bits = passwordBits(
            kindsOf(settings).map((kind) => kind.length),
            settings.length,
        );
        return [
            countOf(lines(text).length, 'password'),
            countOf(settings.length, 'character'),
            `${bitsText(bits)} · ${strengthOf(bits)}`,
        ];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'password', slug: 'generate' },
    examples: [{ input: null, options: { length: 20, count: 2 }, result: 'x' }],
});

const passphraseOptions = z.object({
    words: z.number().int().min(3).max(12).default(4).describe('Words in each passphrase'),
    separator: z
        .enum(['-', '.', '_', ' '])
        .default('-')
        .describe('What goes between the words: - . _ or a space'),
    case: z
        .enum(['lower', 'upper', 'capitalize'])
        .default('lower')
        .describe('lower, UPPER or Capitalize each word'),
    includeNumber: z
        .boolean()
        .default(false)
        .describe('Add one digit to the end of one word, for sites that ask for a number'),
    count: z.number().int().min(1).max(50).default(5).describe('How many passphrases to make'),
});

const loadWords = async () => (await import('@/data/passphrase-words.json')).default as string[];

const cased = (word: string, style: string) =>
    style === 'upper'
        ? word.toUpperCase()
        : style === 'capitalize'
          ? word.charAt(0).toUpperCase() + word.slice(1)
          : word;

export const PASSPHRASE_WORDS = 7_772;

export const passphraseBits = (words: number, number: boolean) =>
    words * Math.log2(PASSPHRASE_WORDS) + (number ? Math.log2(10) + Math.log2(words) : 0);

export const passphraseGenerator = defineTool<typeof passphraseOptions, unknown, string>({
    id: 'passphrase-generator',
    description: `New passphrases of random words picked from ${PASSPHRASE_WORDS.toLocaleString('en')}, with the separator and case you choose. Made on this device; never saved, and shared only if you turn on Include secrets.`,
    input: 'none',
    output: 'text',
    options: passphraseOptions,
    run: async (_, settings) => {
        const list = await loadWords();
        console.assert(list.length === PASSPHRASE_WORDS, 'the passphrase word count is current');
        return Array.from({ length: settings.count }, () => {
            const words = Array.from({ length: settings.words }, () =>
                cased(randomPick(list), settings.case),
            );
            if (settings.includeNumber) words[randomBelow(words.length)] += String(randomBelow(10));
            return words.join(settings.separator);
        }).join('\n');
    },
    summary: (text, settings) => {
        const bits = passphraseBits(settings.words, settings.includeNumber);
        return [
            countOf(lines(text).length, 'passphrase'),
            countOf(settings.words, 'word'),
            `${bitsText(bits)} · ${strengthOf(bits)}`,
        ];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'passphrase', slug: 'generate' },
    examples: [{ input: null, options: { words: 5, case: 'capitalize', count: 2 }, result: 'x' }],
});

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

export const charactersOf = (charset: string) => [
    ...new Set([...graphemes.segment(charset)].map(({ segment }) => segment)),
];

const times = (count: number) => (count > 1 ? `${count} × ` : '');
const manyOf = (count: number, make: () => string) =>
    Array.from({ length: count }, make).join('\n');

const randomStringOptions = z.object({
    size: z.number().int().min(1).max(1024).default(16).describe('Characters in the string'),
    charset: z
        .string()
        .max(2000)
        .default(UPPER + LOWER + DIGITS)
        .describe('The characters to pick from; repeats count once'),
    count: z.number().int().min(1).max(100).default(1).describe('How many strings to make'),
});

export const randomStringGenerator = defineTool<typeof randomStringOptions, unknown, string>({
    id: 'random-string-generator',
    description:
        'A random string of the length you choose, each character picked evenly from the characters you type (letters, symbols or emoji). Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: randomStringOptions,
    run: (_, settings) => {
        const characters = charactersOf(settings.charset);
        if (!characters.length)
            throw new ToolError(
                'No characters to use',
                'Type the characters to pick from in Charset.',
            );
        return manyOf(settings.count, () => randomPicks(characters, settings.size));
    },
    summary: (_, settings) => {
        const choices = charactersOf(settings.charset).length;
        const bits = settings.size * Math.log2(Math.max(1, choices));
        return [
            `${times(settings.count)}${countOf(settings.size, 'character')} from ${choices.toLocaleString('en')}`,
            `${bitsText(bits)} · ${strengthOf(bits)}`,
        ];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'random-values', slug: 'string' },
    examples: [{ input: null, options: { size: 12, charset: 'abc123' }, result: 'x' }],
});

const secretKeyOptions = z.object({
    size: z
        .number()
        .int()
        .min(16)
        .max(256)
        .default(32)
        .describe('Bytes of randomness: 32 is 256 bits'),
    encoding: z
        .enum(['hex', 'base64', 'base64url'])
        .default('base64url')
        .describe('How the bytes are written: hex, Base64 or URL-safe Base64'),
    count: z.number().int().min(1).max(100).default(1).describe('How many keys to make'),
});

export const secretKeyGenerator = defineTool<typeof secretKeyOptions, unknown, string>({
    id: 'secret-key-generator',
    description:
        'A random secret key for signing tokens, sessions or API secrets, as hex, Base64 or URL-safe Base64. Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: secretKeyOptions,
    run: (_, settings) => {
        return manyOf(settings.count, () => {
            const bytes = randomBytes(settings.size);
            return settings.encoding === 'hex'
                ? hexOf(bytes)
                : base64Of(bytes, settings.encoding === 'base64url');
        });
    },
    summary: (_, settings) => [
        `${times(settings.count)}${countOf(settings.size, 'byte')} · ${settings.encoding === 'hex' ? 'hex' : settings.encoding === 'base64' ? 'Base64' : 'URL-safe Base64'}`,
        `${bitsText(settings.size * 8)} · ${strengthOf(settings.size * 8)}`,
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'random-values', slug: 'key' },
    examples: [{ input: null, options: { size: 32, encoding: 'hex' }, result: 'x' }],
});

const hexOptions = z.object({
    size: z
        .number()
        .int()
        .min(1)
        .max(1024)
        .default(16)
        .describe('Random bytes: each is two hex digits'),
    count: z.number().int().min(1).max(100).default(1).describe('How many values to make'),
});

export const randomHexGenerator = defineTool<typeof hexOptions, unknown, string>({
    id: 'random-hex-generator',
    description:
        'Random bytes written as lowercase hexadecimal, two digits per byte. Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: hexOptions,
    run: (_, settings) => manyOf(settings.count, () => hexOf(randomBytes(settings.size))),
    summary: (_, settings) => [
        `${times(settings.count)}${countOf(settings.size, 'byte')} · ${countOf(settings.size * 2, 'hex digit')}`,
        `${bitsText(settings.size * 8)} · ${strengthOf(settings.size * 8)}`,
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'random-values', slug: 'hex' },
    examples: [{ input: null, options: { size: 8 }, result: 'x' }],
});

const base64Options = z.object({
    size: z
        .number()
        .int()
        .min(1)
        .max(1024)
        .default(32)
        .describe('Random bytes: three bytes become four characters'),
    urlSafe: z
        .boolean()
        .default(false)
        .describe('Use - and _ instead of + and /, for links and file names'),
    padding: z.boolean().default(true).describe('Keep the = signs at the end'),
    count: z.number().int().min(1).max(100).default(1).describe('How many values to make'),
});

export const randomBase64Generator = defineTool<typeof base64Options, unknown, string>({
    id: 'random-base64-generator',
    description:
        'Random bytes written as Base64 or URL-safe Base64, with or without padding, for keys and tokens. Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: base64Options,
    run: (_, settings) =>
        manyOf(settings.count, () => {
            const text = base64Of(randomBytes(settings.size), settings.urlSafe).replace(/=+$/, '');
            return settings.padding ? text.padEnd(Math.ceil(text.length / 4) * 4, '=') : text;
        }),
    summary: (result, settings) => [
        `${times(settings.count)}${countOf(settings.size, 'byte')} · ${countOf(result.split('\n')[0]?.length ?? 0, 'character')}`,
        `${bitsText(settings.size * 8)} · ${strengthOf(settings.size * 8)}`,
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'random-values', slug: 'base64' },
    examples: [{ input: null, options: { size: 24 }, result: 'x' }],
});

const pinOptions = z.object({
    size: z.number().int().min(4).max(64).default(6).describe('Digits in the PIN'),
    count: z.number().int().min(1).max(100).default(1).describe('How many PINs to make'),
});

export const pinGenerator = defineTool<typeof pinOptions, unknown, string>({
    id: 'pin-generator',
    description:
        'A random numeric PIN; leading zeros are kept. Made on this device; never saved, and shared only if you turn on Include secrets.',
    input: 'none',
    output: 'text',
    options: pinOptions,
    run: (_, settings) => manyOf(settings.count, () => randomPicks([...DIGITS], settings.size)),
    summary: (_, settings) => {
        const bits = settings.size * Math.log2(10);
        return [
            `${times(settings.count)}${settings.size}-digit PIN${settings.count > 1 ? 's' : ''}`,
            `${bitsText(bits)} · ${strengthOf(bits)}`,
        ];
    },
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'random-values', slug: 'pin' },
    examples: [{ input: null, options: { size: 6 }, result: 'x' }],
});

const uuidOptions = z.object({
    version: z
        .enum(['v4', 'v7', 'v1', 'v2', 'v3', 'v5', 'v6', 'v8', 'nil', 'max'])
        .default('v4')
        .describe('UUID version: v1–v8, Nil or Max'),
    namespace: z
        .string()
        .default('6ba7b810-9dad-11d1-80b4-00c04fd430c8')
        .describe('Namespace UUID for v3 and v5'),
    name: z.string().default('devtools').describe('Name to hash for v3 and v5'),
    count: z.number().int().min(1).max(1000).default(5).describe('How many UUIDs to make'),
});

const GREGORIAN_OFFSET = 122_192_928_000_000_000n;

function formatUuid(bytes: Uint8Array) {
    const hex = hexOf(bytes);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function stamp(bytes: Uint8Array, version: number) {
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | (version << 4);
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    return bytes;
}

type UuidVersion = z.infer<typeof uuidOptions>['version'];

const NIL_UUID = '00000000-0000-0000-0000-000000000000';
const MAX_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
const DEFAULT_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

function bytesOfUuid(value: string) {
    const hex = value.replace(/-/g, '');
    if (!/^[0-9a-f]{32}$/i.test(hex)) return undefined;
    return Uint8Array.from(hex.match(/../g) ?? [], (part) => Number.parseInt(part, 16));
}

function hashedUuid(version: 3 | 5, namespace: string, name: string, at: number) {
    const source = bytesOfUuid(namespace) ?? bytesOfUuid(DEFAULT_NAMESPACE) ?? new Uint8Array(16);
    const hasher = createHasher(version === 3 ? 'MD5' : 'SHA-1');
    hasher.update(source);
    hasher.update(new TextEncoder().encode(`${name}${at ? `:${at + 1}` : ''}`));
    return formatUuid(stamp(hasher.digest().slice(0, 16), version));
}

function randomNode() {
    const node = randomBytes(6);
    node[0] = (node[0] ?? 0) | 0x01;
    return node;
}

function timeUuid(version: 1 | 2, now: number, at: number, node: Uint8Array, clock: number) {
    const ticks = BigInt(now) * 10_000n + GREGORIAN_OFFSET + BigInt(at);
    const low = ticks & 0xffffffffn;
    const mid = (ticks >> 32n) & 0xffffn;
    const high = (ticks >> 48n) & 0x0fffn;
    const bytes = new Uint8Array(16);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, Number(low));
    view.setUint16(4, Number(mid));
    view.setUint16(6, Number(high));
    bytes[8] = clock >> 8;
    bytes[9] = clock & 0xff;
    bytes.set(node, 10);
    return formatUuid(stamp(bytes, version));
}

function timeOrderedUuid(now: number, at: number, node: Uint8Array, clock: number) {
    const ticks = BigInt(now) * 10_000n + GREGORIAN_OFFSET + BigInt(at);
    const bytes = new Uint8Array(16);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, Number((ticks >> 28n) & 0xffffffffn));
    view.setUint16(4, Number((ticks >> 12n) & 0xffffn));
    view.setUint16(6, Number(ticks & 0xfffn));
    bytes[8] = clock >> 8;
    bytes[9] = clock & 0xff;
    bytes.set(node, 10);
    return formatUuid(stamp(bytes, 6));
}

export function uuidsAt(
    version: UuidVersion,
    count: number,
    now: number,
    namespace = DEFAULT_NAMESPACE,
    name = 'devtools',
) {
    if (version === 'nil') return Array.from({ length: count }, () => NIL_UUID);
    if (version === 'max') return Array.from({ length: count }, () => MAX_UUID);
    if (version === 'v4')
        return Array.from({ length: count }, () => formatUuid(stamp(randomBytes(16), 4)));
    if (version === 'v7') {
        const start = randomBelow(2048);
        return Array.from({ length: count }, (_, at) => {
            const bytes = randomBytes(16);
            const sequence = start + at;
            const ms = BigInt(now) + BigInt(Math.floor(sequence / 4096));
            for (let byte = 0; byte < 6; byte++)
                bytes[byte] = Number((ms >> BigInt(8 * (5 - byte))) & 0xffn);
            const counter = sequence % 4096;
            bytes[6] = counter >> 8;
            bytes[7] = counter & 0xff;
            return formatUuid(stamp(bytes, 7));
        });
    }
    if (version === 'v1' || version === 'v2') {
        const node = randomNode();
        const clock = randomBelow(0x4000);
        return Array.from({ length: count }, (_, at) =>
            timeUuid(Number(version.slice(1)) as 1 | 2, now, at, node, clock),
        );
    }
    if (version === 'v3' || version === 'v5')
        return Array.from({ length: count }, (_, at) =>
            hashedUuid(Number(version.slice(1)) as 3 | 5, namespace, name, at),
        );
    if (version === 'v6') {
        const node = randomNode();
        const clock = randomBelow(0x4000);
        return Array.from({ length: count }, (_, at) => timeOrderedUuid(now, at, node, clock));
    }
    return Array.from({ length: count }, () => formatUuid(stamp(randomBytes(16), 8)));
}

export function uuidTime(uuid: string) {
    const hex = uuid.replace(/-/g, '');
    if (hex[12] === '7') return new Date(Number(BigInt(`0x${hex.slice(0, 12)}`)));
    if (hex[12] === '6') {
        const ticks = BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`);
        return new Date(Number((ticks - GREGORIAN_OFFSET) / 10_000n));
    }
    if (hex[12] === '1' || hex[12] === '2') {
        const ticks = BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`);
        return new Date(Number((ticks - GREGORIAN_OFFSET) / 10_000n));
    }
    return undefined;
}

export const uuidGenerator = defineTool<typeof uuidOptions, unknown, string>({
    id: 'uuid-generator',
    description:
        'New UUIDs from RFC 4122 and RFC 9562: versions 1 through 8, Nil and Max. One per line.',
    input: 'none',
    output: 'text',
    options: uuidOptions,
    run: (_, settings) =>
        uuidsAt(
            settings.version,
            settings.count,
            Date.now(),
            settings.namespace,
            settings.name,
        ).join('\n'),
    summary: (text, settings) => [
        countOf(lines(text).length, 'UUID'),
        {
            v1: 'version 1 (time and node)',
            v2: 'version 2 (DCE security)',
            v3: 'version 3 (MD5 name-based)',
            v4: 'version 4 (random)',
            v5: 'version 5 (SHA-1 name-based)',
            v6: 'version 6 (time-ordered)',
            v7: 'version 7 (time-ordered)',
            v8: 'version 8 (custom)',
            nil: 'Nil UUID (all zeros)',
            max: 'Max UUID (all ones)',
        }[settings.version],
    ],
    downloads: ['Text'],
    emailText: (text) => text,
    effects: 'none',
    runsIn: 'page',
    varies: true,
    api: { group: 'ids', slug: 'uuid' },
    examples: [{ input: null, options: { version: 'v7', count: 2 }, result: 'x' }],
});

const UUID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

console.assert(
    (['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'] as const).every((version) =>
        uuidsAt(version, 50, 1_766_000_000_000).every(
            (id) => UUID_FORMAT.test(id) && id[14] === version[1],
        ),
    ),
    'UUIDs carry their version and the RFC variant',
);
console.assert(
    uuidTime(uuidsAt('v7', 1, 1_766_000_000_123)[0] ?? '')?.getTime() === 1_766_000_000_123 &&
        uuidTime(uuidsAt('v1', 1, 1_766_000_000_123)[0] ?? '')?.getTime() === 1_766_000_000_123 &&
        uuidTime(uuidsAt('v6', 1, 1_766_000_000_123)[0] ?? '')?.getTime() === 1_766_000_000_123,
    'v6, v7 and v1 hold the time they were made',
);
console.assert(
    (() => {
        const ids = uuidsAt('v7', 5000, 1_766_000_000_000);
        return ids.every((id, at) => !at || id > (ids[at - 1] ?? ''));
    })(),
    'a batch of v7 UUIDs sorts in the order made',
);
console.assert(
    uuidsAt('nil', 1, 0)[0] === NIL_UUID &&
        uuidsAt('max', 1, 0)[0] === MAX_UUID &&
        uuidsAt('v3', 1, 0, DEFAULT_NAMESPACE, 'devtools')[0] ===
            uuidsAt('v3', 1, 0, DEFAULT_NAMESPACE, 'devtools')[0],
    'nil, max and name-based UUIDs stay stable',
);
console.assert(
    Math.abs(passwordBits([2, 1], 3) - Math.log2(18)) < 1e-9 &&
        Math.abs(passwordBits([26, 26, 10, 14], 16) - 99.744) < 0.001 &&
        passwordBits([26], 8) === 8 * Math.log2(26) &&
        Math.abs(passwordBits([26, 10], 2) - Math.log2(2 * 26 * 10)) < 1e-9,
    'password bits count only passwords with every kind',
);
console.assert(
    charactersOf('aab👋🏽👋🏽é').length === 4 &&
        strengthOf(39) === 'Weak' &&
        strengthOf(80) === 'Very strong',
    'characters are whole graphemes and strength words follow the bits',
);
