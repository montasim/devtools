import { withTone } from '@/lib/emoji-tone';
import type { Get } from '@/lib/csv-table';

type Row = [string, string, string];
type Detail = { facts: [string, string][]; text: string; example?: string[] };

const text = (get: Get, key: string) => {
    const value = get(key);
    return value === undefined || value === null ? '' : String(value).trim();
};

const UNICODE: [string, RegExp][] = [
    ['Letter', /\p{L}/u],
    ['Mark', /\p{M}/u],
    ['Number', /\p{N}/u],
    ['Punctuation', /\p{P}/u],
    ['Symbol', /\p{S}/u],
    ['Separator', /\p{Z}/u],
    ['Control', /\p{Cc}/u],
    ['Format', /\p{Cf}/u],
];

export function unicodeCategory(codePoint: string) {
    const char = String.fromCodePoint(parseInt(codePoint.replace(/^U\+/, ''), 16));
    return UNICODE.find(([, pattern]) => pattern.test(char))?.[0] ?? 'Other';
}

export function asciiCategory(code: number) {
    if (code < 32 || code === 127) return 'control';
    return code < 127 ? 'printable' : 'extended';
}

const COMMON_TYPES = new Set([
    'application/json',
    'application/x-www-form-urlencoded',
    'multipart/form-data',
    'text/html; charset=utf-8',
    'text/plain; charset=utf-8',
    'application/octet-stream',
    'image/webp',
    'audio/mpeg',
    'video/mp4',
    'font/woff2',
]);

const CODE_NAMES: Record<string, string> = {
    ' ': 'Space',
    '.': 'Period',
    ',': 'Comma',
    '-': 'Minus',
    '=': 'Equal',
    '/': 'Slash',
    ';': 'Semicolon',
    "'": 'Quote',
    '[': 'BracketLeft',
    ']': 'BracketRight',
    '\\': 'Backslash',
    '`': 'Backquote',
};
const SHIFTED: Record<string, string> = {
    '!': '1',
    '@': '2',
    '#': '3',
    $: '4',
    '%': '5',
    '^': '6',
    '&': '7',
    '*': '8',
    '(': '9',
    ')': '0',
    _: '-',
    '+': '=',
    '?': '/',
    ':': ';',
    '"': "'",
    '<': ',',
    '>': '.',
    '{': '[',
    '}': ']',
    '|': '\\',
    '~': '`',
};

export function keyFacts(char: string) {
    const base = SHIFTED[char] ?? char.toLowerCase();
    const shift = Boolean(SHIFTED[char]) || (char !== char.toLowerCase() && /\p{L}/u.test(char));
    const code = /^[a-z]$/.test(base)
        ? `Key${base.toUpperCase()}`
        : /^\d$/.test(base)
          ? `Digit${base}`
          : (CODE_NAMES[base] ?? 'Unidentified');
    const keyCode = /^[a-z\d ]$/.test(base) ? base.toUpperCase().charCodeAt(0) : undefined;
    return { key: char === ' ' ? ' ' : char, code, keyCode, shift };
}

function keyboard(capture: string): { rows: Row[]; detail: Detail } | undefined {
    const chars = [...capture].slice(-3);
    const last = chars[chars.length - 1];
    if (!last) return undefined;
    const rows = chars.flatMap((char): Row[] => {
        const facts = keyFacts(char);
        const glyph = char === ' ' ? '␣' : char.toUpperCase();
        const shown = char === ' ' ? 'Space' : char;
        const legacy = facts.keyCode === undefined ? '' : ` · keyCode ${facts.keyCode}`;
        return [
            ...(facts.shift
                ? [['⇧', 'keydown · Shift', 'code ShiftLeft · location left'] as Row]
                : []),
            [glyph, `keydown · ${shown}`, `code ${facts.code}${legacy}`],
            [glyph, `keyup · ${shown}`, `code ${facts.code}`],
            ...(facts.shift ? [['⇧', 'keyup · Shift', 'code ShiftLeft'] as Row] : []),
        ];
    });
    const facts = keyFacts(last);
    return {
        rows,
        detail: {
            text: 'The last key typed into Capture. Shortcuts the browser keeps for itself never arrive.',
            facts: [
                ['key', facts.key === ' ' ? '" " (space)' : facts.key],
                ['code', facts.code],
                ['keyCode', facts.keyCode === undefined ? '—' : `${facts.keyCode} (legacy)`],
                ['Modifiers', facts.shift ? 'Shift' : 'None'],
                ['repeat', 'false'],
            ],
            example: [`event.code === '${facts.code}'${facts.shift ? ' && event.shiftKey' : ''}`],
        },
    };
}

const TONES: Record<string, string> = {
    light: '\u{1F3FB}',
    medium_light: '\u{1F3FC}',
    medium: '\u{1F3FD}',
    medium_dark: '\u{1F3FE}',
    dark: '\u{1F3FF}',
};

const codePoints = (value: string) =>
    [...value]
        .map(
            (char) => `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
        )
        .join(' ');

function emoji(rows: Row[], category: string, tone: string) {
    const mark = TONES[tone] ?? '';
    const shown = rows
        .filter(([, , meaning]) => category === 'all' || meaning.endsWith(`· ${category}`))
        .map(([glyph, name, meaning]): Row => {
            const group = meaning.split(' · ')[1] ?? '';
            const toned = mark && group === 'People & Body' ? withTone(glyph, mark) : glyph;
            return [toned, name, `${codePoints(toned)} · ${group}`];
        });
    return {
        rows: shown,
        filter: [
            category === 'all' ? '' : category,
            mark ? `${tone.replace('_', '-')} skin tone` : '',
        ]
            .filter(Boolean)
            .join(' · '),
    };
}

export function emojiRows(
    list: { emoji: string; name: string; category: string }[],
    get: Get,
): { rows: Row[]; detail?: Detail; filter?: string } {
    const category = text(get, 'category') || 'all';
    const tone = text(get, 'skinTone') || 'default';
    const search = text(get, 'search').trim();
    return {
        rows: list.map(({ emoji: glyph, name, category: group }): Row => [
            glyph,
            name.charAt(0).toUpperCase() + name.slice(1),
            `${codePoints(glyph)} · ${group}`,
        ]),
        filter: [
            search,
            category === 'all' ? '' : category,
            tone === 'default' ? '' : `${tone.replace('_', '-')} skin tone`,
        ]
            .filter(Boolean)
            .join(' · '),
    };
}

export function refRows(
    id: string,
    rows: Row[],
    get: Get,
): { rows: Row[]; detail?: Detail; filter?: string } {
    const category = text(get, 'category') || 'all';
    const pick = (test: (row: Row) => boolean) =>
        category === 'all' ? rows : rows.filter((row) => test(row));
    if (id === 'mime-type-lookup')
        return { rows: pick(([, type]) => type.startsWith(`${category}/`)), filter: category };
    if (id === 'ascii-table')
        return {
            rows: pick(([code]) => asciiCategory(Number(code)) === category),
            filter: category,
        };
    if (id === 'unicode-lookup')
        return { rows: pick(([, code]) => unicodeCategory(code) === category), filter: category };
    if (id === 'content-types') {
        const common = get('commonOnly') === true;
        const shown = pick(([, type]) => type.startsWith(`${category}/`)).filter(
            ([, type]) => !common || COMMON_TYPES.has(type),
        );
        return {
            rows: shown,
            filter: [category === 'all' ? '' : category, common ? 'common only' : '']
                .filter(Boolean)
                .join(' · '),
        };
    }
    if (id === 'emoji') return emoji(rows, category, text(get, 'skinTone') || 'default');
    if (id === 'keyboard-inspector') return keyboard(text(get, 'capture')) ?? { rows };
    return { rows };
}

const none = () => undefined;
console.assert(unicodeCategory('U+2014') === 'Punctuation', 'em dash is punctuation');
console.assert(unicodeCategory('U+0301') === 'Mark', 'combining accent is a mark');
console.assert(unicodeCategory('U+E000') === 'Other', 'private use is other');
console.assert(
    asciiCategory(10) === 'control' && asciiCategory(65) === 'printable',
    'ascii classes',
);
console.assert(keyFacts('A').code === 'KeyA' && keyFacts('A').shift, 'capital needs shift');
console.assert(keyFacts('!').code === 'Digit1', 'shifted digit');
console.assert(
    refRows('mime-type-lookup', [['.png', 'image/png', '']], (key) =>
        key === 'category' ? 'text' : undefined,
    ).rows.length === 0,
    'category filters',
);
console.assert(
    refRows('emoji', [['👍', 'Thumbs up', 'U+1F44D · People & Body']], (key) =>
        key === 'skinTone' ? 'dark' : undefined,
    ).rows[0]?.[2] === 'U+1F44D U+1F3FF · People & Body',
    'skin tone on people emoji',
);
console.assert(
    emojiRows([{ emoji: '👍', name: 'thumbs up', category: 'People & Body' }], none).rows[0]?.join(
        '|',
    ) === '👍|Thumbs up|U+1F44D · People & Body',
    'emoji rows',
);
console.assert(refRows('keyboard-inspector', [], none).rows.length === 0, 'no capture keeps rows');
