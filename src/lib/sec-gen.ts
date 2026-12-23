type Value = string | number | boolean | undefined;
type Values = Record<string, Value>;

export type Generated = { lines: string[]; label: string; detail: string; meter?: number };

const s = (v: Value) => String(v ?? '');
const clamp = (v: Value, min: number, max: number, fallback: number) => {
    const x = Math.round(Number(v));
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
};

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

const bytesOf = (next: () => number, count: number) => Array.from({ length: count }, () => next());
const hex = (bytes: number[]) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
const pick = (next: () => number, alphabet: string, size: number) =>
    Array.from({ length: size }, () => alphabet[below(next, alphabet.length)]).join('');

const bitsOf = (alphabet: number, size: number) => Math.round(Math.log2(alphabet) * size);

const NANO: Record<string, string> = {
    default: '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    nolookalikes: '6789BCDFGHJKLMNPQRTWbcdfghjkmnpqrtwz',
    hex: '0123456789abcdef',
};

export function generate(id: string, v: Values, pool: Uint8Array): Generated | undefined {
    const next = fromPool(pool);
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
                lines: [],
                label: 'Your pick will appear here',
                detail: 'Add the entries, one per line',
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
    return undefined;
}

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

const pool = () => crypto.getRandomValues(new Uint8Array(4096));
console.assert(
    generate('nano-id-generator', { size: 10, count: 3, alphabet: 'numbers' }, pool())?.lines.every(
        (line) => /^\d{10}$/.test(line),
    ) === true,
    'nanoid alphabet and size',
);
console.assert(
    generate('random-picker', { entries: 'a\nb\nc', mode: 'Shuffle' }, pool())
        ?.lines.slice()
        .sort()
        .join() === 'a,b,c',
    'shuffle keeps every entry',
);
console.assert(
    generate('dice-roller', { mode: 'Dice', sides: 1, count: 3 }, pool())?.lines[0] ===
        '1 + 1 + 1 = 3',
    'three one-sided dice total 3',
);
console.assert(
    /^#[0-9A-F]{6}$/.test(generate('random-color-generator', { count: 1 }, pool())?.lines[0] ?? ''),
    'colors are hex',
);

console.assert(
    Array.from({ length: 2000 }, () =>
        below(fromPool(crypto.getRandomValues(new Uint8Array(64))), 10),
    ).every((x) => x >= 0 && x < 10) &&
        below(fromPool(new Uint8Array([255, 255, 255, 255, 0, 0, 0, 7])), 10) === 7,
    'below rejects the biased top range and stays in bounds',
);
