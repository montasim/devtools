import { z } from 'zod';

import ENTITIES from '@/data/html-entities.json' with { type: 'json' };
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import {
    base64Of,
    base64urlOf,
    bytesOf,
    readBase64,
    textTool,
    utf8Text,
} from '@/tools/dev/text-tool';

const direction = z
    .enum(['Encode', 'Decode'])
    .default('Encode')
    .describe('Encode text, or decode it back to text');
const separator = z
    .enum(['Space', 'None', 'Comma', 'Line'])
    .default('Space')
    .describe('What goes between the values');

const JOINS = { Space: ' ', None: '', Comma: ',', Line: '\n' };

const byteCount = (text: string) => countOf(bytesOf(text).length, 'byte');

function numbers(text: string, base: number, name: string, width: number) {
    const parts = text
        .trim()
        .split(/[\s,;]+/)
        .filter(Boolean);
    const only = parts[0] ?? '';
    const groups =
        parts.length === 1 && width && only.length > width
            ? (only.match(new RegExp(`.{1,${width}}`, 'g')) ?? [])
            : parts;
    const digits = '0123456789abcdef'.slice(0, base);
    if (width && groups.some((group) => group.length !== width) && parts.length === 1)
        throw new ToolError(
            'Digits missing',
            `Without separators every byte needs ${width} digits; the last one has ${groups.at(-1)?.length ?? 0}.`,
        );
    return Uint8Array.from(groups, (group, index) => {
        const bad = [...group.toLowerCase()].find((char) => !digits.includes(char));
        const value = parseInt(group, base);
        if (bad || value > 255)
            throw new ToolError(
                `Not ${name}`,
                bad
                    ? `Value ${index + 1}, “${group}”, has a “${bad}”.`
                    : `Value ${index + 1}, “${group}”, is more than one byte (255).`,
            );
        return value;
    });
}

function hexBytes(text: string) {
    const clean = text
        .trim()
        .replace(/0x|\\x/gi, '')
        .replace(/[\s:,;-]+/g, '');
    const bad = clean.match(/[^0-9a-f]/i)?.[0];
    if (bad) throw new ToolError('Not hex', `“${bad}” isn’t a hex digit. Use 0–9 and A–F.`);
    if (!clean || clean.length % 2)
        throw new ToolError(
            'Odd number of digits',
            `Hex needs pairs; the last “${clean.at(-1) ?? ''}” has no partner.`,
        );
    return Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

export const base64Encoder = textTool({
    id: 'base64-encoder',
    description: 'Encode text (as UTF-8) to Base64, or to the URL-safe alphabet without padding.',
    options: {
        urlSafe: z
            .boolean()
            .default(false)
            .describe('Use - and _ instead of + and /, without padding'),
    },
    run: (text, { urlSafe }) => (urlSafe ? base64urlOf(bytesOf(text)) : base64Of(bytesOf(text))),
    summary: (result, options, input) => [
        `${byteCount(input)} → ${countOf(result.length, 'character')}`,
        options.urlSafe ? 'URL-safe, no padding' : 'Standard alphabet',
    ],
    api: ['base64', 'encode'],
    examples: [
        ['foobar', {}, 'Zm9vYmFy'],
        ['~~>?', { urlSafe: true }, 'fn4-Pw'],
    ],
});

export const base64Decoder = textTool({
    id: 'base64-decoder',
    description:
        'Decode Base64 back to text: standard or URL-safe, with or without padding, or a data: URL.',
    run: (text) => utf8Text(readBase64(text)),
    summary: (result, _options, input) => [
        `${countOf(input.trim().length, 'character')} → ${byteCount(result)}`,
        'Reads as UTF-8 text',
    ],
    api: ['base64', 'decode'],
    examples: [['SGVsbG8sIHdvcmxkIQ==', {}, 'Hello, world!']],
});

const NAMED = Object.entries(ENTITIES as Record<string, string>).filter(([name]) =>
    name.endsWith(';'),
);
const NAME_OF = new Map<string, string>([
    ['&', 'amp;'],
    ['<', 'lt;'],
    ['>', 'gt;'],
    ['"', 'quot;'],
    ["'", 'apos;'],
    ['\u00a0', 'nbsp;'],
]);
for (const [name, char] of NAMED) {
    if ([...char].length !== 1 || (char.codePointAt(0) ?? 0) < 0xa0) continue;
    const known = NAME_OF.get(char);
    const better =
        !known ||
        (known !== 'nbsp;' &&
            (name.length < known.length ||
                (name.length === known.length &&
                    name === name.toLowerCase() &&
                    known !== known.toLowerCase())));
    if (better) NAME_OF.set(char, name);
}

export const htmlEncoder = textTool({
    id: 'html-encoder',
    description:
        'Escape text for HTML as named, decimal or hex entities, so it shows as typed and never runs.',
    options: {
        mode: z
            .enum(['Named', 'Decimal', 'Hex'])
            .default('Named')
            .describe('How each character is written'),
    },
    run: (text, { mode }) =>
        [...text]
            .map((char) => {
                const code = char.codePointAt(0) ?? 0;
                if (code < 0xa0 && !'&<>"\''.includes(char)) return char;
                if (mode === 'Hex') return `&#x${code.toString(16).toUpperCase()};`;
                const name = mode === 'Named' ? NAME_OF.get(char) : undefined;
                return name ? `&${name}` : `&#${code};`;
            })
            .join(''),
    summary: (_result, options, input) => [
        countOf(
            [...input].filter(
                (char) => (char.codePointAt(0) ?? 0) >= 0xa0 || '&<>"\''.includes(char),
            ).length,
            'character',
        ) + ' escaped',
        `${options.mode} entities`,
    ],
    downloads: ['Text', 'HTML'],
    api: ['html-entity', 'encode'],
    examples: [
        ['<p>Tom & Jerry ©</p>', {}, '&lt;p&gt;Tom &amp; Jerry &copy;&lt;/p&gt;'],
        ['é<', { mode: 'Hex' }, '&#xE9;&#x3C;'],
    ],
});

const WINDOWS_1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

function decodeEntity(whole: string, body: string) {
    const names = ENTITIES as Record<string, string>;
    if (body.startsWith('#')) {
        const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
        if (code >= 0x80 && code <= 0x9f) return WINDOWS_1252[code - 0x80] ?? '\ufffd';
        return String.fromCodePoint(code);
    }
    if (Object.hasOwn(names, body)) return names[body] ?? whole;
    for (let end = body.length - 1; end > 1; end -= 1) {
        const start = body.slice(0, end);
        if (Object.hasOwn(names, start)) return `${names[start]}${body.slice(end)}`;
    }
    return whole;
}

const ENTITY = /&(#x[0-9a-f]+;?|#\d+;?|[a-z][a-z0-9]*;?)/gi;

export const htmlDecoder = textTool({
    id: 'html-decoder',
    description:
        'Turn named, decimal and hex HTML entities back into the characters they stand for.',
    run: (text) => text.replace(ENTITY, decodeEntity),
    summary: (_result, _options, input) => {
        const found = input.match(ENTITY) ?? [];
        const left = found.filter((entity) => decodeEntity(entity, entity.slice(1)) === entity);
        return [
            `${countOf(found.length - left.length, 'entity', 'entities')} decoded`,
            ...(left.length ? [`${left[0]} isn’t an HTML entity, so it stays`] : []),
        ];
    },
    downloads: ['Text', 'HTML'],
    api: ['html-entity', 'decode'],
    examples: [['&lt;p&gt;Tom &amp; Jerry &#169; &#x27;a&#x27;', {}, "<p>Tom & Jerry © 'a'"]],
});

export const hexEncoder = textTool({
    id: 'hex-encoder',
    description: 'Text to hexadecimal UTF-8 bytes.',
    options: {
        separator,
        uppercase: z.boolean().default(true).describe('Write A–F in capitals'),
    },
    run: (text, options) =>
        [...bytesOf(text)]
            .map((byte) => byte.toString(16).padStart(2, '0'))
            .map((pair) => (options.uppercase ? pair.toUpperCase() : pair))
            .join(JOINS[options.separator]),
    summary: (_result, _options, input) => [byteCount(input), 'UTF-8'],
    api: ['text-bytes', 'hex-encode'],
    examples: [
        ['Aé', {}, '41 C3 A9'],
        ['Aé', { separator: 'None', uppercase: false }, '41c3a9'],
    ],
});

export const hexDecoder = textTool({
    id: 'hex-decoder',
    description: 'Hexadecimal bytes back to UTF-8 text; spaces, commas, colons and 0x are ignored.',
    run: (text) => utf8Text(hexBytes(text)),
    summary: (result) => [byteCount(result), 'UTF-8'],
    api: ['text-bytes', 'hex-decode'],
    examples: [
        ['41 C3 A9', {}, 'Aé'],
        ['0x48,0x69', {}, 'Hi'],
    ],
});

type Coder = {
    id: string;
    description: string;
    base: number;
    pad: number;
    name: string;
    slug: string;
    examples: [
        string,
        { direction?: 'Encode' | 'Decode'; separator?: keyof typeof JOINS },
        string,
    ][];
};

const byteTool = (coder: Coder) =>
    textTool({
        id: coder.id,
        description: coder.description,
        options: { direction, separator },
        run: (text, options) => {
            if (options.direction === 'Decode')
                return utf8Text(numbers(text, coder.base, coder.name, coder.pad));
            if (options.separator === 'None' && !coder.pad)
                throw new ToolError(
                    'Needs a separator',
                    'Decimal values have different lengths, so without a separator they can’t be read back.',
                );
            return [...bytesOf(text)]
                .map((byte) => byte.toString(coder.base).padStart(coder.pad, '0'))
                .join(JOINS[options.separator]);
        },
        summary: (result, options, input) => [
            byteCount(options.direction === 'Decode' ? result : input),
            'UTF-8',
        ],
        api: ['text-bytes', coder.slug],
        examples: coder.examples,
    });

export const textToBinary = byteTool({
    id: 'text-to-binary',
    description: 'Text to 8-bit binary UTF-8 bytes, and binary back to text.',
    base: 2,
    pad: 8,
    name: 'binary',
    slug: 'binary',
    examples: [
        ['Hi', {}, '01001000 01101001'],
        ['0100100001101001', { direction: 'Decode' }, 'Hi'],
    ],
});

export const textToAscii = byteTool({
    id: 'text-to-ascii',
    description:
        'Text to decimal byte values (ASCII codes; other characters as their UTF-8 bytes), and back.',
    base: 10,
    pad: 0,
    name: 'a byte value',
    slug: 'ascii',
    examples: [
        ['Hi', {}, '72 105'],
        ['72, 105', { direction: 'Decode' }, 'Hi'],
    ],
});

export const textToOctal = byteTool({
    id: 'text-to-octal',
    description: 'Text to octal UTF-8 byte values, and octal back to text.',
    base: 8,
    pad: 3,
    name: 'octal',
    slug: 'octal',
    examples: [
        ['Hi', {}, '110 151'],
        ['110 151', { direction: 'Decode' }, 'Hi'],
    ],
});

const hex4 = (code: number) => code.toString(16).toUpperCase().padStart(4, '0');

const SHORT: Record<string, string> = {
    n: '\n',
    r: '\r',
    t: '\t',
    b: '\b',
    f: '\f',
    v: '\v',
    '0': '\0',
};

export const unicodeEscape = textTool({
    id: 'unicode-escape-converter',
    description: 'Text to JavaScript and JSON \\uXXXX escapes, and escapes back to text.',
    options: { direction },
    run: (text, options) =>
        options.direction === 'Decode'
            ? text.replace(
                  /\\(?:u\{([0-9a-f]{1,6})\}|u([0-9a-f]{4})|x([0-9a-f]{2})|(u|x)|([\s\S]))/gi,
                  (_whole, braces, four, two, broken, single: string | undefined) => {
                      if (broken)
                          throw new ToolError(
                              'Broken escape',
                              broken.toLowerCase() === 'u'
                                  ? 'A \\u needs four hex digits, or \\u{…}.'
                                  : 'A \\x needs two hex digits.',
                          );
                      if (single !== undefined) return SHORT[single] ?? single;
                      const code = parseInt(braces ?? four ?? two, 16);
                      if (code > 0x10ffff)
                          throw new ToolError(
                              'Not a character',
                              `\\u{${braces}} is above 10FFFF, the last code point.`,
                          );
                      return braces ? String.fromCodePoint(code) : String.fromCharCode(code);
                  },
              )
            : text.replace(/[^\x20-\x7e\n\r\t]|\\/g, (unit) =>
                  unit === '\\' ? '\\\\' : `\\u${hex4(unit.charCodeAt(0))}`,
              ),
    summary: (result, options, input) => [
        `${countOf(((options.direction === 'Decode' ? input : result).match(/\\[ux]/g) ?? []).length, 'escape')}`,
        options.direction === 'Decode' ? 'Decoded' : 'Emoji as surrogate pairs',
    ],
    api: ['text-bytes', 'unicode-escape'],
    examples: [
        ['é😀', {}, '\\u00E9\\uD83D\\uDE00'],
        ['\\u0041\\u{1F600}', { direction: 'Decode' }, 'A😀'],
    ],
});

export const codePoints = textTool({
    id: 'text-to-code-points',
    description: 'Text to U+ code points, one for every character, and code points back to text.',
    options: { direction },
    run: (text, options) =>
        options.direction === 'Decode'
            ? text
                  .trim()
                  .split(/[\s,;]+/)
                  .map((part) => {
                      const digits = part.match(/^(?:U\+|0x|\\u\{?)?([0-9a-f]{1,6})\}?$/i)?.[1];
                      const code = digits ? parseInt(digits, 16) : NaN;
                      if (!(code <= 0x10ffff) || (code >= 0xd800 && code <= 0xdfff))
                          throw new ToolError(
                              'Not a code point',
                              `“${part}” isn’t one between U+0000 and U+10FFFF, outside the surrogates.`,
                          );
                      return String.fromCodePoint(code);
                  })
                  .join('')
            : [...text].map((char) => `U+${hex4(char.codePointAt(0) ?? 0)}`).join(' '),
    summary: (result, options, input) => [
        countOf([...(options.direction === 'Decode' ? result : input)].length, 'code point'),
    ],
    api: ['text-bytes', 'code-points'],
    examples: [
        ['é😀', {}, 'U+00E9 U+1F600'],
        ['U+0041 1F600', { direction: 'Decode' }, 'A😀'],
    ],
});

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Of(bytes: Uint8Array) {
    let out = '';
    let held = 0;
    let bits = 0;
    for (const byte of bytes) {
        held = (held << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            bits -= 5;
            out += BASE32[(held >> bits) & 31];
        }
        held &= 0xff;
    }
    if (bits) out += BASE32[(held << (5 - bits)) & 31];
    return out.padEnd(Math.ceil(out.length / 8) * 8, '=');
}

export function readBase32(text: string) {
    const clean = text
        .replace(/[\s-]+/g, '')
        .replace(/=+$/, '')
        .toUpperCase();
    const out: number[] = [];
    let held = 0;
    let bits = 0;
    for (const char of clean) {
        const value = BASE32.indexOf(char);
        if (value < 0)
            throw new ToolError('Not Base32', `“${char}” isn’t in the alphabet (A–Z and 2–7).`);
        held = (held << 5) | value;
        bits += 5;
        if (bits >= 8) {
            bits -= 8;
            out.push((held >> bits) & 0xff);
        }
        held &= 0xfff;
    }
    if ([1, 3, 6].includes(clean.length % 8))
        throw new ToolError('Not Base32', 'The length can’t be right: a character is missing.');
    return Uint8Array.from(out);
}

export const base32Tool = textTool({
    id: 'base32',
    description: 'RFC 4648 Base32, as used by authenticator secrets: encode text, or decode it.',
    options: { direction },
    run: (text, options) =>
        options.direction === 'Decode' ? utf8Text(readBase32(text)) : base32Of(bytesOf(text)),
    summary: (result, options, input) =>
        options.direction === 'Decode'
            ? [`${countOf(input.trim().length, 'character')} → ${byteCount(result)}`]
            : [`${byteCount(input)} → ${countOf(result.length, 'character')}`],
    api: ['text-bytes', 'base32'],
    examples: [
        ['foobar', {}, 'MZXW6YTBOI======'],
        ['MZXW6YTB', { direction: 'Decode' }, 'fooba'],
    ],
});

export const rot13 = textTool({
    id: 'rot13',
    description: 'Rotate the letters A–Z by 13 places; doing it twice gives the text back.',
    run: (text) =>
        text.replace(/[a-z]/gi, (char) => {
            const start = char <= 'Z' ? 65 : 97;
            return String.fromCharCode(((char.charCodeAt(0) - start + 13) % 26) + start);
        }),
    summary: (_result, _options, input) => [
        `${countOf((input.match(/[a-z]/gi) ?? []).length, 'letter')} shifted`,
        'Run it again to get the text back',
    ],
    api: ['text-bytes', 'rot13'],
    examples: [['Hello, World 1!', {}, 'Uryyb, Jbeyq 1!']],
});

const MORSE: Record<string, string> = Object.fromEntries(
    (
        'A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- ' +
        'R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... ' +
        "6-.... 7--... 8---.. 9----. ..-.-.- ,--..-- ?..--.. '.----. !-.-.-- /-..-. (-.--. )-.--.- " +
        '&.-... :---... ;-.-.-. =-...- +.-.-. --....- _..--.- ".-..-. $...-..- @.--.-.'
    )
        .split(' ')
        .map((pair) => [pair.slice(0, 1), pair.slice(1)]),
);
const FROM_MORSE = Object.fromEntries(Object.entries(MORSE).map(([char, code]) => [code, char]));

export const morse = textTool({
    id: 'morse-code-translator',
    description:
        'Text to international Morse code and back: letters split by spaces, words by a slash.',
    options: { direction },
    run: (text, options) => {
        if (options.direction === 'Decode')
            return text
                .trim()
                .replace(/[•·∙]/g, '.')
                .replace(/[−–—_]/g, '-')
                .split(/\s*[/|\n]\s*|\s{3,}/)
                .map((word) =>
                    word
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((code) => {
                            const char = FROM_MORSE[code];
                            if (!char)
                                throw new ToolError(
                                    'Not Morse code',
                                    `“${code}” isn’t a letter, digit or mark in international Morse.`,
                                );
                            return char;
                        })
                        .join(''),
                )
                .filter(Boolean)
                .join(' ');
        const out = text
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toUpperCase()
            .split(/\s+/)
            .map((word) =>
                [...word]
                    .map((char) => MORSE[char])
                    .filter(Boolean)
                    .join(' '),
            )
            .filter(Boolean)
            .join(' / ');
        if (!out)
            throw new ToolError(
                'No Morse for this text',
                'Morse code has A–Z, 0–9 and some marks.',
            );
        return out;
    },
    summary: (result, options, input) => {
        const skipped = [
            ...new Set(
                [
                    ...input
                        .normalize('NFD')
                        .replace(/\p{M}|\s/gu, '')
                        .toUpperCase(),
                ].filter((char) => !MORSE[char]),
            ),
        ];
        return options.direction === 'Decode'
            ? [countOf([...result.replace(/\s/g, '')].length, 'character')]
            : [
                  countOf(result.split(' / ').length, 'word'),
                  ...(skipped.length ? [`No Morse for ${skipped.join(' ')}, left out`] : []),
              ];
    },
    api: ['text-bytes', 'morse'],
    examples: [
        ['SOS 73', {}, '... --- ... / --... ...--'],
        ['... --- ...', { direction: 'Decode' }, 'SOS'],
    ],
});

export const regexEscape = textTool({
    id: 'regex-escape',
    description:
        'Escape text so a regular expression matches it exactly, or take the escapes out again.',
    options: {
        mode: z
            .enum(['Escape', 'Unescape'])
            .default('Escape')
            .describe('Escape special characters, or remove the escapes'),
    },
    run: (text, options) =>
        options.mode === 'Escape'
            ? text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
            : text.replace(/\\([^a-z0-9])/gi, '$1'),
    summary: (result, options, input) => {
        const changed = countOf(Math.abs(result.length - input.length), 'character');
        return [options.mode === 'Escape' ? `${changed} escaped` : `${changed} unescaped`];
    },
    api: ['regex', 'escape'],
    examples: [
        ['$9.99 (VAT)', {}, '\\$9\\.99 \\(VAT\\)'],
        ['\\$9\\.99', { mode: 'Unescape' }, '$9.99'],
    ],
});
