type Value = string | number | boolean | undefined;
type Values = Record<string, Value>;

export type Generated = { lines: string[]; label: string; detail: string; meter?: number };

const s = (v: Value) => String(v ?? '');
const clamp = (v: Value, min: number, max: number, fallback: number) => {
    const x = Math.round(Number(v));
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
};

function stream(seed: number) {
    let state = (seed * 2654435761 + 0x9e3779b9) >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) % 256;
    };
}

export function fromPool(pool: Uint8Array) {
    let index = 0;
    return () => pool[index++] ?? crypto.getRandomValues(new Uint8Array(1))[0] ?? 0;
}

export function below(next: () => number, size: number) {
    const limit = 2 ** 32 - (2 ** 32 % size);
    for (;;) {
        const x = next() * 16777216 + next() * 65536 + next() * 256 + next();
        if (x < limit) return x % size;
    }
}

export { stream };

const bytesOf = (next: () => number, count: number) => Array.from({ length: count }, () => next());
const hex = (bytes: number[]) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64(bytes: number[], url = false) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const [a = 0, b = 0, c = 0] = bytes.slice(i, i + 3);
        const n = (a << 16) | (b << 8) | c;
        const chars = [18, 12, 6, 0].map((shift) => BASE64[(n >> shift) & 63]);
        const keep = Math.min(4, bytes.length - i + 1);
        out += chars.slice(0, keep).join('') + (url ? '' : '='.repeat(4 - keep));
    }
    return url ? out.replace(/\+/g, '-').replace(/\//g, '_') : out;
}

const pick = (next: () => number, alphabet: string, size: number) =>
    Array.from({ length: size }, () => alphabet[below(next, alphabet.length)]).join('');

const strength = (bits: number) => Math.min(100, Math.round((bits / 128) * 100));
const bitsOf = (alphabet: number, size: number) => Math.round(Math.log2(alphabet) * size);

const NANO: Record<string, string> = {
    default: '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    nolookalikes: '6789BCDFGHJKLMNPQRTWbcdfghjkmnpqrtwz',
    hex: '0123456789abcdef',
};

function uuid(version: string, next: () => number, index: number) {
    const bytes = bytesOf(next, 16);
    if (version === 'v7') {
        const ms = 1_797_379_200_000 + index;
        for (let i = 0; i < 6; i++) bytes[i] = Math.floor(ms / 2 ** (8 * (5 - i))) % 256;
    }
    if (version === 'v1') {
        const ticks = (1_797_379_200_000 + index) * 10_000 + 0x01b21dd213814000;
        const low = ticks % 2 ** 32;
        const mid = Math.floor(ticks / 2 ** 32) % 2 ** 16;
        const high = Math.floor(ticks / 2 ** 48) % 2 ** 12;
        [24, 16, 8, 0].forEach((shift, i) => (bytes[i] = Math.floor(low / 2 ** shift) % 256));
        bytes[4] = mid >> 8;
        bytes[5] = mid & 255;
        bytes[6] = high >> 8;
        bytes[7] = high & 255;
    }
    const digit = { v1: 1, v7: 7 }[version] ?? 4;
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | (digit << 4);
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const h = hex(bytes);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const UUID_KIND: Record<string, string> = {
    v4: 'version 4 (random)',
    v7: 'version 7 (time-ordered)',
    v1: 'version 1 (time and node)',
};

export function generate(
    id: string,
    v: Values,
    round: number,
    pool?: Uint8Array,
): Generated | undefined {
    const next = pool ? fromPool(pool) : stream(round + 1);
    if (id === 'uuid-generator') {
        const version = s(v.version) || 'v4';
        const count = clamp(v.count, 1, 100, 5);
        return {
            lines: Array.from({ length: count }, (_, i) => uuid(version, next, i)),
            label: `UUID ${version}`,
            detail: `${count} ${count === 1 ? 'value' : 'values'} · ${UUID_KIND[version] ?? version}`,
        };
    }
    if (id === 'nano-id-generator') {
        const size = clamp(v.size, 2, 64, 21);
        const count = clamp(v.count, 1, 100, 5);
        const name = s(v.alphabet) || 'default';
        const alphabet = NANO[name] ?? NANO.default ?? '';
        return {
            lines: Array.from({ length: count }, () => pick(next, alphabet, size)),
            label: 'Nano ID',
            detail: `${count} values · ${size} characters · ~${bitsOf(alphabet.length, size)} bits each`,
        };
    }
    if (id === 'random-string-generator') {
        const size = clamp(v.size, 1, 256, 16);
        const charset = [...new Set(s(v.charset))].join('');
        if (!charset)
            return { lines: ['—'], label: 'Random string', detail: 'Add characters to pick from' };
        const bits = bitsOf(charset.length, size);
        return {
            lines: [pick(next, charset, size)],
            label: 'Random string',
            detail: `${size} characters from ${charset.length} · ${bits} bits`,
            meter: strength(bits),
        };
    }
    if (id === 'secret-key-generator') {
        const size = clamp(v.size, 8, 128, 32);
        const encoding = s(v.encoding) || 'base64url';
        const bytes = bytesOf(next, size);
        return {
            lines: [encoding === 'hex' ? hex(bytes) : base64(bytes, encoding === 'base64url')],
            label: 'Secret key',
            detail: `${size} bytes · ${encoding} · ${size * 8} bits`,
            meter: strength(size * 8),
        };
    }
    if (id === 'random-color-generator') {
        const count = clamp(v.count, 1, 100, 5);
        return {
            lines: Array.from({ length: count }, () => `#${hex(bytesOf(next, 3)).toUpperCase()}`),
            label: `${count} ${count === 1 ? 'color' : 'colors'}`,
            detail: 'HEX · any hue',
        };
    }
    if (id === 'random-name-generator') {
        const count = clamp(v.count, 1, 100, 5);
        const user = s(v.format) === 'Username';
        const one = () => {
            const first = FIRST[below(next, FIRST.length)] ?? 'Maya';
            const last = LAST[below(next, LAST.length)] ?? 'Okafor';
            return user
                ? `${first.toLowerCase()}.${last.toLowerCase()}${next() % 100}`
                : `${first} ${last}`;
        };
        return {
            lines: Array.from({ length: count }, one),
            label: `${count} ${user ? 'usernames' : 'full names'}`,
            detail: 'Made-up names for test data',
        };
    }
    if (id === 'random-picker') {
        const entries = s(v.entries)
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean);
        if (!entries.length)
            return {
                lines: ['—'],
                label: 'Add entries, one per line',
                detail: 'Nothing to pick from',
            };
        const shuffled = [...entries];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = below(next, i + 1);
            [shuffled[i], shuffled[j]] = [shuffled[j] ?? '', shuffled[i] ?? ''];
        }
        if (s(v.mode) === 'Shuffle')
            return {
                lines: shuffled,
                label: `${entries.length} entries shuffled`,
                detail: 'Every order is equally likely',
            };
        const count = clamp(v.count, 1, entries.length, 1);
        return {
            lines: shuffled.slice(0, count),
            label: `${count} ${count === 1 ? 'winner' : 'winners'} from ${entries.length} entries`,
            detail: 'Each entry can win once',
        };
    }
    if (id === 'dice-roller') {
        const count = clamp(v.count, 1, 1000, 2);
        const draw = (size: number) => below(next, size);
        if (s(v.mode) === 'Coins') {
            const flips = Array.from({ length: count }, () => (draw(2) ? 'Heads' : 'Tails'));
            const heads = flips.filter((x) => x === 'Heads').length;
            return {
                lines: [flips.slice(0, 40).join(' · ') + (count > 40 ? ' …' : '')],
                label: `${count} coin ${count === 1 ? 'flip' : 'flips'}`,
                detail: `${heads} heads · ${count - heads} tails`,
            };
        }
        const sides = clamp(v.sides, 1, 1_000_000, 6);
        const rolls = Array.from({ length: count }, () => draw(sides) + 1);
        const total = rolls.reduce((sum, x) => sum + x, 0);
        return {
            lines: [
                count === 1
                    ? String(total)
                    : `${rolls.slice(0, 40).join(' + ')}${count > 40 ? ' + …' : ''} = ${total}`,
            ],
            label: `${count} × d${sides}`,
            detail: `Total ${total} · average ${(total / count).toFixed(2)}`,
        };
    }
    if (id === 'password-generator') {
        const size = clamp(v.length, 4, 128, 16);
        const look = v.noLookAlikes === true ? /[Il1O0o]/g : /(?!)/g;
        const alphabet = [
            v.uppercase !== false ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '',
            v.lowercase !== false ? 'abcdefghijklmnopqrstuvwxyz' : '',
            v.numbers !== false ? '0123456789' : '',
            v.symbols !== false ? '!#$%&*+-=?@^_~' : '',
        ]
            .join('')
            .replace(look, '');
        if (!alphabet)
            return {
                lines: ['—'],
                label: 'Turn on at least one kind of character',
                detail: 'Nothing to pick from',
            };
        const bits = bitsOf(alphabet.length, size);
        return {
            lines: [pick(next, alphabet, size)],
            label: `Password · ${size} characters`,
            detail: `${alphabet.length} possible characters · ${bits} bits`,
            meter: strength(bits),
        };
    }
    if (id === 'passphrase-generator') {
        const count = clamp(v.count, 1, 50, 5);
        const size = clamp(v.words, 3, 12, 4);
        const style = s(v.case) || 'lower';
        const word = () => {
            const w = WORDS[below(next, WORDS.length)] ?? 'maple';
            return style === 'upper'
                ? w.toUpperCase()
                : style === 'capitalize'
                  ? w.charAt(0).toUpperCase() + w.slice(1)
                  : w;
        };
        const one = () => {
            const words = Array.from({ length: size }, word);
            if (v.includeNumber === true) words.push(String(below(next, 100)));
            return words.join(s(v.separator ?? '-'));
        };
        const bits = bitsOf(WORDS.length, size) + (v.includeNumber === true ? bitsOf(100, 1) : 0);
        return {
            lines: Array.from({ length: count }, one),
            label: `${count} ${count === 1 ? 'passphrase' : 'passphrases'} · ${size} words`,
            detail: `${WORDS.length} words to pick from · ${bits} bits each`,
            meter: strength(bits),
        };
    }
    if (id === 'random-hex-generator') {
        const size = clamp(v.size, 1, 1024, 16);
        return {
            lines: [hex(bytesOf(next, size))],
            label: `${size} random ${size === 1 ? 'byte' : 'bytes'} · ${size * 2} hex digits`,
            detail: `${size * 8} bits`,
            meter: strength(size * 8),
        };
    }
    if (id === 'pin-generator') {
        const size = clamp(v.size, 1, 1024, 6);
        const bits = bitsOf(10, size);
        return {
            lines: [Array.from({ length: size }, () => String(below(next, 10))).join('')],
            label: `${size}-digit PIN`,
            detail: `${bits} bits · ${(10 ** Math.min(size, 15)).toLocaleString('en-GB')}${size > 15 ? '+' : ''} possible PINs`,
            meter: strength(bits),
        };
    }
    return undefined;
}

const WORDS = [
    'maple',
    'orbit',
    'quiet',
    'lantern',
    'fjord',
    'copper',
    'violet',
    'harbor',
    'mint',
    'glide',
    'ember',
    'falcon',
    'pebble',
    'tundra',
    'velvet',
    'canyon',
    'acorn',
    'basil',
    'cedar',
    'delta',
    'eagle',
    'fable',
    'garnet',
    'hazel',
    'igloo',
    'jasper',
    'kettle',
    'lagoon',
    'meadow',
    'nectar',
    'oasis',
    'pepper',
    'quartz',
    'raven',
    'saddle',
    'thistle',
    'umber',
    'vortex',
    'willow',
    'yonder',
    'zephyr',
    'anchor',
    'bramble',
    'cobalt',
    'dune',
    'ferry',
    'granite',
    'harvest',
    'island',
    'juniper',
    'kayak',
    'lily',
    'marble',
    'nutmeg',
    'otter',
    'prairie',
    'ripple',
    'summit',
    'timber',
    'upland',
    'valley',
    'walnut',
    'yarrow',
    'zinnia',
];

const FIRST = [
    'Maya',
    'Lukas',
    'Sofia',
    'Daniel',
    'Aiko',
    'Priya',
    'Jonas',
    'Elena',
    'Tom',
    'Nadia',
    'Omar',
    'Lina',
    'Kofi',
    'Mei',
    'Rafael',
    'Ingrid',
];
const LAST = [
    'Okafor',
    'Brenner',
    'Marchetti',
    'Whitaker',
    'Tanaka',
    'Raman',
    'Lindqvist',
    'Vasquez',
    'Hargreaves',
    'Haddad',
    'Novak',
    'Mensah',
    'Chen',
    'Duarte',
    'Berg',
    'Rahman',
];

const values = (v: Values) => v;
console.assert(base64([77, 97, 110, 77]) === 'TWFuTQ==', 'base64 pads');
console.assert(
    generate('uuid-generator', values({ version: 'v7', count: 2 }), 0)?.lines[0]?.[14] === '7',
    'v7 version digit',
);
console.assert(
    generate('secret-key-generator', values({ size: 16, encoding: 'hex' }), 0)?.lines[0]?.length ===
        32,
    '16 bytes is 32 hex digits',
);
console.assert(
    generate(
        'nano-id-generator',
        values({ size: 10, count: 3, alphabet: 'numbers' }),
        0,
    )?.lines.every((line) => /^\d{10}$/.test(line)) === true,
    'nanoid alphabet and size',
);
console.assert(
    generate('random-picker', values({ entries: 'a\nb\nc', mode: 'Shuffle' }), 0)
        ?.lines.slice()
        .sort()
        .join() === 'a,b,c',
    'shuffle keeps every entry',
);
console.assert(
    generate('dice-roller', values({ mode: 'Dice', sides: 1, count: 3 }), 0)?.lines[0] ===
        '1 + 1 + 1 = 3',
    'three one-sided dice total 3',
);
console.assert(
    /^#[0-9A-F]{6}$/.test(
        generate('random-color-generator', values({ count: 1 }), 0)?.lines[0] ?? '',
    ),
    'colors are hex',
);
console.assert(
    /^[A-Z]{12}$/.test(
        generate(
            'password-generator',
            values({ length: 12, lowercase: false, numbers: false, symbols: false }),
            0,
        )?.lines[0] ?? '',
    ),
    'password length and character kinds',
);
console.assert(
    !/[Il1O0o]/.test(
        generate('password-generator', values({ length: 128, noLookAlikes: true }), 0)?.lines[0] ??
            'I',
    ),
    'no look-alikes',
);
console.assert(
    generate(
        'passphrase-generator',
        values({ count: 3, words: 5, separator: '.' }),
        0,
    )?.lines.every((line) => line.split('.').length === 5) === true,
    'passphrase count, words and separator',
);
console.assert(
    generate('random-hex-generator', values({ size: 8 }), 0)?.lines[0]?.length === 16 &&
        /^\d{9}$/.test(generate('pin-generator', values({ size: 9 }), 0)?.lines[0] ?? ''),
    'hex bytes and PIN digits',
);

console.assert(
    Array.from({ length: 2000 }, () =>
        below(fromPool(crypto.getRandomValues(new Uint8Array(64))), 10),
    ).every((x) => x >= 0 && x < 10) &&
        below(fromPool(new Uint8Array([255, 255, 255, 255, 0, 0, 0, 7])), 10) === 7,
    'below rejects the biased top range and stays in bounds',
);
