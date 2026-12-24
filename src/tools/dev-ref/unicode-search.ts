import type { RefEntry } from '@/tools/dev-ref/reference';
import type { unicodeNames } from '@/tools/dev-ref/unicode-names';

export const CHARACTER_KINDS = [
    'Letter',
    'Mark',
    'Number',
    'Punctuation',
    'Symbol',
    'Separator',
    'Control',
    'Format',
    'Other',
] as const;
export type CharacterKind = (typeof CHARACTER_KINDS)[number];

const GENERAL: [code: string, kind: CharacterKind, label: string][] = [
    ['Lu', 'Letter', 'uppercase letter'],
    ['Ll', 'Letter', 'lowercase letter'],
    ['Lt', 'Letter', 'titlecase letter'],
    ['Lm', 'Letter', 'modifier letter'],
    ['Lo', 'Letter', 'letter without case'],
    ['Mn', 'Mark', 'nonspacing mark'],
    ['Mc', 'Mark', 'spacing mark'],
    ['Me', 'Mark', 'enclosing mark'],
    ['Nd', 'Number', 'decimal digit'],
    ['Nl', 'Number', 'letter number'],
    ['No', 'Number', 'other number'],
    ['Pc', 'Punctuation', 'connector'],
    ['Pd', 'Punctuation', 'dash'],
    ['Ps', 'Punctuation', 'opening bracket'],
    ['Pe', 'Punctuation', 'closing bracket'],
    ['Pi', 'Punctuation', 'opening quote'],
    ['Pf', 'Punctuation', 'closing quote'],
    ['Po', 'Punctuation', 'other punctuation'],
    ['Sm', 'Symbol', 'maths symbol'],
    ['Sc', 'Symbol', 'currency symbol'],
    ['Sk', 'Symbol', 'modifier symbol'],
    ['So', 'Symbol', 'other symbol'],
    ['Zs', 'Separator', 'space'],
    ['Zl', 'Separator', 'line separator'],
    ['Zp', 'Separator', 'paragraph separator'],
    ['Cc', 'Control', 'control code'],
    ['Cf', 'Format', 'format character'],
    ['Co', 'Other', 'private use'],
    ['Cs', 'Other', 'surrogate'],
    ['Cn', 'Other', 'not assigned'],
];
const TESTS = GENERAL.map(
    ([code, kind, label]) => [new RegExp(`^\\p{${code}}$`, 'u'), code, kind, label] as const,
);
const KIND_TESTS: Partial<Record<CharacterKind, RegExp>> = {
    Letter: /^\p{L}$/u,
    Mark: /^\p{M}$/u,
    Number: /^\p{N}$/u,
    Punctuation: /^\p{P}$/u,
    Symbol: /^\p{S}$/u,
    Separator: /^\p{Z}$/u,
    Control: /^\p{Cc}$/u,
    Format: /^\p{Cf}$/u,
    Other: /^[\p{Co}\p{Cs}\p{Cn}]$/u,
};

export const isKind = (code: number, kind: CharacterKind) =>
    KIND_TESTS[kind]?.test(String.fromCodePoint(code)) ?? false;

const LEADS = 'G GG N D DD R M B BB S SS  J JJ C K T P H'.split(' ');
const VOWELS = 'A AE YA YAE EO E YEO YE O WA WAE OE YO U WEO WE WI YU EU YI I'.split(' ');
const TAILS = ' G GG GS N NJ NH D L LG LM LB LS LT LP LH M B BS S SS NG J C K T P H'.split(' ');
const HANGUL_START = 0xac00;
const HANGUL_COUNT = 11172;

const hex = (code: number, width = 4) => code.toString(16).toUpperCase().padStart(width, '0');

const hangulName = (at: number) =>
    `HANGUL SYLLABLE ${LEADS[Math.floor(at / 588)] ?? ''}${VOWELS[Math.floor((at % 588) / 28)] ?? ''}${TAILS[at % 28] ?? ''}`;

export type NameIndex = {
    version: string;
    codes: number[];
    names: string[];
    at: Map<number, number>;
    blocks: [number, number, string][];
};

function indexOf(data: typeof unicodeNames): NameIndex {
    let code = 0;
    const named = data.names.split('\n').map((line): [number, string] => {
        const space = line.indexOf(' ');
        code += parseInt(line.slice(0, space), 36);
        return [code, line.slice(space + 1)];
    });
    const ranged = (data.ranges as [number, number, string][]).flatMap(([from, to, name]) =>
        Array.from({ length: to - from + 1 }, (_, at): [number, string] => [
            from + at,
            `${name}-${hex(from + at)}`,
        ]),
    );
    const hangul = Array.from({ length: HANGUL_COUNT }, (_, at): [number, string] => [
        HANGUL_START + at,
        hangulName(at),
    ]);
    const all = [...named, ...ranged, ...hangul].sort((a, b) => a[0] - b[0]);
    return {
        version: data.version,
        codes: all.map(([found]) => found),
        names: all.map(([, name]) => name),
        at: new Map(all.map(([found], at) => [found, at])),
        blocks: data.blocks as [number, number, string][],
    };
}

let loaded: Promise<NameIndex> | undefined;

export function nameIndex() {
    loaded ??= import('@/tools/dev-ref/unicode-names')
        .then((data) => indexOf(data.unicodeNames))
        .catch((cause: unknown) => {
            loaded = undefined;
            throw cause;
        });
    return loaded;
}

const FORMS = [
    /^U\+([0-9a-f]{1,6})$/i,
    /^0x([0-9a-f]{1,6})$/i,
    /^&#x([0-9a-f]{1,6});?$/i,
    /^\\u([0-9a-f]{4})$/i,
    /^\\u\{([0-9a-f]{1,6})\}$/i,
    /^\\x([0-9a-f]{2})$/i,
    /^\\([0-9a-f]{1,6})$/i,
    /^(?=.*\d)([0-9a-f]{4,6})$/i,
];

export function codesIn(query: string): number[] | undefined {
    const asked = query.trim();
    if (!asked) return query ? [...query].map((char) => char.codePointAt(0) ?? 0) : undefined;
    if ([...asked].length === 1) return [asked.codePointAt(0) ?? 0];
    const parts = asked.split(/[\s,]+/).map((part) => {
        const pair = /^\\u(d[89ab][0-9a-f]{2})\\u(d[c-f][0-9a-f]{2})$/i.exec(part);
        if (pair)
            return String.fromCharCode(
                parseInt(pair[1] ?? '', 16),
                parseInt(pair[2] ?? '', 16),
            ).codePointAt(0);
        const decimal = /^&#(\d{1,7});?$/.exec(part)?.[1];
        if (decimal) return Number(decimal);
        const found = FORMS.map((form) => form.exec(part)?.[1]).find(Boolean);
        return found ? parseInt(found, 16) : undefined;
    });
    if (parts.every((part) => part !== undefined && part <= 0x10ffff)) return parts as number[];
    return /[^\u0020-\u007e]/.test(asked)
        ? [...asked].filter((char) => char.trim()).map((char) => char.codePointAt(0) ?? 0)
        : undefined;
}

export function findByName(index: NameIndex, query: string) {
    const asked = query.trim().toUpperCase().replace(/\s+/g, ' ');
    const words = asked.split(' ');
    const whole = words.map(
        (word) => new RegExp(`(?:^|[ |-])${word.replace(/[^\w ]/g, '\\$&')}(?:$|[ |-])`),
    );
    const found: { code: number; rank: number; length: number }[] = [];
    index.names.forEach((name, at) => {
        if (!words.every((word) => name.includes(word))) return;
        const rank = name.split('|').includes(asked)
            ? 0
            : whole.every((word) => word.test(name))
              ? 1
              : words.every((word) => ` ${name}`.includes(` ${word}`))
                ? 2
                : 3;
        found.push({ code: index.codes[at] ?? 0, rank, length: rank === 1 ? name.length : 0 });
    });
    return found
        .sort((a, b) => a.rank - b.rank || a.length - b.length || a.code - b.code)
        .map(({ code }) => code);
}

const spelled = (name: string) =>
    /-[0-9A-F]{4,6}$/.test(name) ? name : name.charAt(0) + name.slice(1).toLowerCase();

const utf8 = (char: string) =>
    [...new TextEncoder().encode(char)].map((byte) => hex(byte, 2)).join(' ');

export function characterEntry(index: NameIndex, code: number): RefEntry {
    const char = String.fromCodePoint(code);
    const [, general, kind, label] = TESTS.find(([test]) => test.test(char)) ?? [
        null,
        'Cn',
        'Other' as const,
        'not assigned',
    ];
    const at = index.at.get(code);
    const all = at === undefined ? [] : (index.names[at] ?? '').split('|');
    const point = `U+${hex(code)}`;
    const block = index.blocks.find(([from, to]) => code >= from && code <= to)?.[2];
    const units = Array.from({ length: char.length }, (_, unit) => hex(char.charCodeAt(unit)));
    const surrogate = general === 'Cs';
    const short = code === 10 ? 'LF' : all.slice(1).find((name) => /^[A-Z0-9]{2,6}$/.test(name));
    const glyph =
        kind === 'Mark'
            ? `◌${char}`
            : kind === 'Control' || kind === 'Format' || kind === 'Separator' || kind === 'Other'
              ? (short ?? hex(code))
              : char;
    const name = all[0]
        ? spelled(all[0])
        : general === 'Co'
          ? 'Private use: each font decides what it shows'
          : surrogate
            ? 'Half of a surrogate pair, not a character on its own'
            : general === 'Cn'
              ? 'Not assigned to a character'
              : `Newer than Unicode ${index.version}, so its name isn’t in this list`;
    return {
        value: glyph,
        name: point,
        detail: name,
        category: kind,
        facts: {
            'Code point': point,
            Decimal: String(code),
            Category: `${kind} · ${label} (${general})`,
            Block: block ?? 'None',
            ...(all.length > 1 ? { 'Also called': all.slice(1).map(spelledAlias).join(', ') } : {}),
            'UTF-8': surrogate ? 'Can’t be encoded alone' : utf8(char),
            'UTF-16': units.join(' '),
            HTML: surrogate ? 'Not allowed' : `&#x${hex(code, 1)};`,
            CSS: `\\${hex(code, 1)}`,
            JavaScript: units.map((unit) => `\\u${unit}`).join(''),
        },
        ...(kind === 'Control' || surrogate || general === 'Cn' ? {} : { example: [char] }),
    };
}

const spelledAlias = (name: string) => (/^[A-Z0-9]{2,6}$/.test(name) ? name : spelled(name));

console.assert(
    hangulName(0) === 'HANGUL SYLLABLE GA' &&
        hangulName(HANGUL_COUNT - 1) === 'HANGUL SYLLABLE HIH',
    'Hangul syllables are spelled from their parts',
);
console.assert(
    codesIn('U+20AC')?.[0] === 0x20ac &&
        codesIn('\\uD83D\\uDE00')?.[0] === 0x1f600 &&
        codesIn('&#8364;')?.[0] === 0x20ac &&
        codesIn('é→')?.length === 2 &&
        codesIn('cafe') === undefined &&
        codesIn('right arrow') === undefined,
    'code points are read from every common way to write them',
);
