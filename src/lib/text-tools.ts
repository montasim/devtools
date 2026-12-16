const plural = (count: number, one: string, many = `${one}s`) =>
    `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export const countOf = plural;

export function textStats(lines: string[]) {
    const text = lines.join('\n');
    const words = text.match(/\S+/g) ?? [];
    const unique = new Set(
        words.map((word) => word.toLowerCase().replace(/[^\p{L}\p{N}@.']/gu, '')),
    );
    const sentences = text.split(/[.!?]+(?:\s|$)/).filter((part) => /\p{L}/u.test(part));
    const paragraphs = text.split(/\n\s*\n/).filter((part) => part.trim());
    return {
        words: words.length,
        unique: unique.size,
        characters: [...text].length,
        noSpaces: [...text.replace(/\s/g, '')].length,
        lines: lines.length,
        filled: lines.filter((line) => line.trim()).length,
        sentences: sentences.length,
        paragraphs: paragraphs.length,
    };
}

export function duration(seconds: number) {
    if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = Math.round(seconds % 60);
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

export const timeFor = (words: number, perMinute: number) =>
    duration((words / Math.max(1, perMinute)) * 60);

const NATURAL = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const ALPHA = new Intl.Collator('en', { sensitivity: 'base' });

export function sortLines(lines: string[], order: string, descending: boolean) {
    const sorted = [...lines].sort((a, b) =>
        order === 'length'
            ? a.length - b.length || NATURAL.compare(a, b)
            : order === 'alphabetical'
              ? ALPHA.compare(a, b)
              : NATURAL.compare(a, b),
    );
    return descending ? sorted.reverse() : sorted;
}

const SMALL = new Set([
    'a',
    'an',
    'and',
    'as',
    'at',
    'but',
    'by',
    'for',
    'in',
    'of',
    'on',
    'or',
    'the',
    'to',
]);

const wordsOf = (line: string) =>
    line
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map((word) => word.toLowerCase());
const upperFirst = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const CASE_NAMES: Record<string, string> = {
    upper: 'UPPER CASE',
    lower: 'lower case',
    title: 'Title Case',
    sentence: 'Sentence case',
    camel: 'camelCase',
    pascal: 'PascalCase',
    snake: 'snake_case',
    constant: 'CONSTANT_CASE',
    kebab: 'kebab-case',
    dot: 'dot.case',
    path: 'path/case',
    slug: 'slug',
    inverse: 'iNVERSE cASE',
};

export function changeCase(line: string, kind: string) {
    const words = wordsOf(line);
    switch (kind) {
        case 'upper':
            return line.toUpperCase();
        case 'lower':
            return line.toLowerCase();
        case 'title':
            return line
                .toLowerCase()
                .replace(/\p{L}[\p{L}']*/gu, (word, at: number) =>
                    at > 0 && SMALL.has(word) ? word : upperFirst(word),
                );
        case 'sentence':
            return line
                .toLowerCase()
                .replace(
                    /(^\s*|[.!?]\s+)(\p{L})/gu,
                    (_, lead: string, letter: string) => lead + letter.toUpperCase(),
                );
        case 'camel':
            return words.map((word, at) => (at ? upperFirst(word) : word)).join('');
        case 'pascal':
            return words.map(upperFirst).join('');
        case 'snake':
            return words.join('_');
        case 'constant':
            return words.join('_').toUpperCase();
        case 'kebab':
        case 'slug':
            return words.join('-');
        case 'dot':
            return words.join('.');
        case 'path':
            return words.join('/');
        case 'inverse':
            return [...line]
                .map((char) =>
                    char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase(),
                )
                .join('');
        default:
            return line;
    }
}

export function repeatedPhrases(lines: string[], size: number) {
    const counts = new Map<string, number>();
    for (const sentence of lines.join(' ').split(/[.!?;]+/)) {
        const words = sentence.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
        for (let at = 0; at + size <= words.length; at++) {
            const phrase = words.slice(at, at + size).join(' ');
            counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
        }
    }
    return [...counts].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]);
}

export function shuffleLines(lines: string[], seed: number) {
    let state = Math.floor(seed) >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
    const shuffled = [...lines];
    for (let at = shuffled.length - 1; at > 0; at--) {
        const other = Math.floor(next() * (at + 1));
        [shuffled[at], shuffled[other]] = [shuffled[other] as string, shuffled[at] as string];
    }
    return shuffled;
}

const offset =
    (upper: number, lower: number, digits?: number, odd: Record<string, string> = {}) =>
    (text: string) =>
        [...text]
            .map((char) => {
                if (odd[char]) return odd[char];
                const code = char.charCodeAt(0);
                if (code >= 65 && code <= 90) return String.fromCodePoint(upper + code - 65);
                if (code >= 97 && code <= 122) return String.fromCodePoint(lower + code - 97);
                if (digits !== undefined && code >= 48 && code <= 57)
                    return String.fromCodePoint(digits + code - 48);
                return char;
            })
            .join('');

const mapped = (from: string, to: string[]) => (text: string) =>
    [...text].map((char) => to[from.indexOf(char)] ?? char).join('');
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const smallCaps = [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'];
const turned = [...'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'];
const combine = (mark: string) => (text: string) =>
    [...text].map((char) => (char === ' ' ? char : char + mark)).join('');

const STYLES: { name: string; group: string; make: (text: string) => string }[] = [
    { name: 'Bold', group: 'Mathematical', make: offset(0x1d400, 0x1d41a, 0x1d7ce) },
    {
        name: 'Italic',
        group: 'Mathematical',
        make: offset(0x1d434, 0x1d44e, undefined, { h: 'ℎ' }),
    },
    { name: 'Bold italic', group: 'Mathematical', make: offset(0x1d468, 0x1d482) },
    { name: 'Sans-serif bold', group: 'Mathematical', make: offset(0x1d5d4, 0x1d5ee, 0x1d7ec) },
    { name: 'Monospace', group: 'Mathematical', make: offset(0x1d670, 0x1d68a, 0x1d7f6) },
    {
        name: 'Double-struck',
        group: 'Mathematical',
        make: offset(0x1d538, 0x1d552, 0x1d7d8, {
            C: 'ℂ',
            H: 'ℍ',
            N: 'ℕ',
            P: 'ℙ',
            Q: 'ℚ',
            R: 'ℝ',
            Z: 'ℤ',
        }),
    },
    {
        name: 'Fraktur',
        group: 'Mathematical',
        make: offset(0x1d504, 0x1d51e, undefined, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }),
    },
    {
        name: 'Circled',
        group: 'Enclosed',
        make: offset(0x24b6, 0x24d0, undefined, {
            '0': '⓪',
            ...Object.fromEntries(
                [...'123456789'].map((digit, at) => [digit, String.fromCodePoint(0x2460 + at)]),
            ),
        }),
    },
    {
        name: 'Squared',
        group: 'Enclosed',
        make: (text) => offset(0x1f130, 0x1f130)(text.toUpperCase()),
    },
    {
        name: 'Wide',
        group: 'Width / Case',
        make: (text) =>
            [...text]
                .map((char) =>
                    char === ' '
                        ? '　'
                        : /[!-~]/.test(char)
                          ? String.fromCharCode(char.charCodeAt(0) + 0xfee0)
                          : char,
                )
                .join(''),
    },
    {
        name: 'Small caps',
        group: 'Width / Case',
        make: (text) => mapped(LETTERS, smallCaps)(text.toLowerCase()),
    },
    {
        name: 'Script',
        group: 'Script',
        make: offset(0x1d49c, 0x1d4b6, undefined, {
            B: 'ℬ',
            E: 'ℰ',
            F: 'ℱ',
            H: 'ℋ',
            I: 'ℐ',
            L: 'ℒ',
            M: 'ℳ',
            R: 'ℛ',
            e: 'ℯ',
            g: 'ℊ',
            o: 'ℴ',
        }),
    },
    { name: 'Bold script', group: 'Script', make: offset(0x1d4d0, 0x1d4ea) },
    { name: 'Strikethrough', group: 'Combining', make: combine('̶') },
    { name: 'Underline', group: 'Combining', make: combine('̲') },
    {
        name: 'Bold strikethrough',
        group: 'Combined',
        make: (text) => combine('̶')(offset(0x1d400, 0x1d41a, 0x1d7ce)(text)),
    },
    {
        name: 'Circled underline',
        group: 'Combined',
        make: (text) => combine('̲')(offset(0x24b6, 0x24d0)(text)),
    },
    {
        name: 'Upside down',
        group: 'Transform',
        make: (text) => [...mapped(LETTERS, turned)(text.toLowerCase())].reverse().join(''),
    },
    { name: 'Mirrored', group: 'Transform', make: (text) => [...text].reverse().join('') },
];

export function fancyStyles(text: string, group: string) {
    return STYLES.filter((style) => group === 'all' || style.group === group).map((style) => ({
        name: style.name,
        text: style.make(text),
    }));
}

export function plainText(text: string) {
    return [
        ...text
            .normalize('NFKC')
            .replace(/[̵̶̷̸̲]/g, '')
            .replace(/\((\p{L})\)/gu, '$1'),
    ]
        .map((char) => {
            const small = smallCaps.indexOf(char);
            return small >= 0 ? LETTERS[small] : char;
        })
        .join('');
}

const LEET: { name: string; group: string; map: Record<string, string> }[] = [
    { name: 'Basic', group: 'Standard', map: { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' } },
    {
        name: 'Advanced',
        group: 'Standard',
        map: { a: '4', b: '8', e: '3', g: '9', i: '1', l: '1', o: '0', s: '5', t: '7', z: '2' },
    },
    {
        name: 'Blocky',
        group: 'ASCII Art',
        map: {
            a: '/-\\',
            c: '(',
            d: '|)',
            e: '3',
            h: '|-|',
            k: '|<',
            l: '|_',
            m: '/\\/\\',
            n: '|\\|',
            o: '()',
            r: '|2',
            t: '7',
            u: '|_|',
            v: '\\/',
            w: '\\/\\/',
            x: '><',
        },
    },
    {
        name: 'Greek',
        group: 'Themed',
        map: {
            a: 'α',
            b: 'β',
            e: 'ε',
            i: 'ι',
            k: 'κ',
            n: 'η',
            o: 'θ',
            p: 'ρ',
            r: 'г',
            t: 'τ',
            u: 'υ',
            v: 'ν',
            w: 'ω',
            x: 'χ',
            y: 'γ',
        },
    },
];

export function leetLevels(text: string, group: string) {
    return LEET.filter((level) => group === 'all' || level.group === group).map((level) => {
        let swapped = 0;
        const out = [...text]
            .map((char) => {
                const next = level.map[char.toLowerCase()];
                if (next === undefined) return char;
                swapped++;
                return next;
            })
            .join('');
        return { name: level.name, text: out, swapped };
    });
}

const FONT: Record<string, string> = {
    A: '010101111101101',
    B: '110101110101110',
    C: '011100100100011',
    D: '110101101101110',
    E: '111100110100111',
    F: '111100110100100',
    G: '011100101101011',
    H: '101101111101101',
    I: '111010010010111',
    J: '001001001101010',
    K: '101101110101101',
    L: '100100100100111',
    M: '101111111101101',
    N: '110101101101101',
    O: '010101101101010',
    P: '110101110100100',
    Q: '010101101110011',
    R: '110101110101101',
    S: '011100010001110',
    T: '111010010010010',
    U: '101101101101111',
    V: '101101101101010',
    W: '101101111111101',
    X: '101101010101101',
    Y: '101101010010010',
    Z: '111001010100111',
    '0': '111101101101111',
    '1': '010110010010111',
    '2': '110001010100111',
    '3': '110001010001110',
    '4': '101101111001001',
    '5': '111100110001110',
    '6': '011100111101111',
    '7': '111001010010010',
    '8': '111101111101111',
    '9': '111101111001110',
    ' ': '000000000000000',
    '!': '010010010000010',
    '?': '110001010000010',
    '.': '000000000000010',
};

function bitmap(text: string) {
    const glyphs = [...text.toUpperCase()].map((char) => FONT[char] ?? (FONT['?'] as string));
    return Array.from({ length: 5 }, (_, row) =>
        glyphs.flatMap((glyph) =>
            [...glyph.slice(row * 3, row * 3 + 3)].map((bit) => bit === '1').concat(false),
        ),
    );
}

function braille(rows: boolean[][]) {
    const width = rows[0]?.length ?? 0;
    const lines: string[] = [];
    for (let top = 0; top < rows.length; top += 4) {
        let line = '';
        for (let left = 0; left < width; left += 2) {
            const on = (x: number, y: number) => Boolean(rows[top + y]?.[left + x]);
            const dots = [
                [0, 0, 0x1],
                [0, 1, 0x2],
                [0, 2, 0x4],
                [1, 0, 0x8],
                [1, 1, 0x10],
                [1, 2, 0x20],
                [0, 3, 0x40],
                [1, 3, 0x80],
            ] as const;
            line += String.fromCodePoint(
                0x2800 + dots.reduce((sum, [x, y, bit]) => (on(x, y) ? sum + bit : sum), 0),
            );
        }
        lines.push(line);
    }
    return lines;
}

const ART: { name: string; make: (text: string) => string[] }[] = [
    {
        name: 'ASCII Banner',
        make: (text) =>
            bitmap(text).map((row) =>
                row
                    .map((on) => (on ? '#' : ' '))
                    .join('')
                    .trimEnd(),
            ),
    },
    {
        name: 'Text Box',
        make: (text) => [
            `┌${'─'.repeat([...text].length + 2)}┐`,
            `│ ${text} │`,
            `└${'─'.repeat([...text].length + 2)}┘`,
        ],
    },
    {
        name: 'Unicode Block',
        make: (text) =>
            bitmap(text).map((row) =>
                row
                    .map((on) => (on ? '█' : ' '))
                    .join('')
                    .trimEnd(),
            ),
    },
    { name: 'Braille Art', make: (text) => braille(bitmap(text)) },
];

export function textArt(text: string, group: string) {
    return ART.filter((style) => group === 'all' || style.name === group).map((style) => ({
        name: style.name,
        lines: style.make(text),
    }));
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function redact(
    lines: string[],
    { placeholder, personal, names }: { placeholder: boolean; personal: boolean; names: string[] },
) {
    const found = new Map<string, number>();
    const rules: [string, RegExp][] = [
        ...names
            .filter(Boolean)
            .map((name): [string, RegExp] => ['NAME', new RegExp(`\\b${escape(name)}\\b`, 'g')]),
        ['EMAIL', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
        ['CARD', /\b\d(?:[ -]?\d){12,18}\b/g],
        ['PHONE', /\+\d[\d ()-]{6,}\d|\b\d{3}[ -]\d{3,4}[ -]\d{4}\b/g],
        ...(personal
            ? ([
                  ['DATE', /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g],
                  ['NAME', /\b\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+\b/gu],
              ] as [string, RegExp][])
            : []),
    ];
    const result = lines.map((line) =>
        rules.reduce(
            (text, [kind, pattern]) =>
                text.replace(pattern, (match) => {
                    const count = (found.get(kind) ?? 0) + 1;
                    found.set(kind, count);
                    return placeholder ? `[${kind}_${count}]` : '█'.repeat([...match].length);
                }),
            line,
        ),
    );
    return { result, found };
}

export function tokenEstimate(lines: string[]) {
    const pieces = lines.join('\n').match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]/gu) ?? [];
    return pieces.reduce((sum, piece) => sum + Math.max(1, Math.ceil(piece.length / 4)), 0);
}

console.assert(changeCase('user profile ID', 'camel') === 'userProfileId', 'camel case');
console.assert(changeCase('the end of it', 'title') === 'The End of It', 'title keeps small words');
console.assert(changeCase('Crème Brûlée!', 'slug') === 'creme-brulee', 'slug drops accents');
console.assert(sortLines(['item 10', 'item 2'], 'natural', false)[0] === 'item 2', 'natural sort');
console.assert(
    sortLines(['item 10', 'item 2'], 'alphabetical', false)[0] === 'item 10',
    'alphabetical sort',
);
console.assert(
    shuffleLines(['a', 'b', 'c'], 7).join() === shuffleLines(['a', 'b', 'c'], 7).join(),
    'seeded',
);
console.assert(
    repeatedPhrases(['ship it fast. we ship it fast'], 3)[0]?.[0] === 'ship it fast',
    'phrases',
);
console.assert(
    plainText(fancyStyles('Hi 2', 'Mathematical')[0]?.text ?? '') === 'Hi 2',
    'bold decodes',
);
console.assert(plainText('ʜɪ') === 'hi', 'small caps decode');
console.assert(textArt('I', 'ASCII Banner')[0]?.lines[0] === '###', 'banner row');
console.assert(
    redact(['a@b.io'], { placeholder: true, personal: false, names: [] }).result[0] === '[EMAIL_1]',
    'redact',
);
console.assert(textStats(['One two.', '', 'Three']).paragraphs === 2, 'paragraphs');
console.assert(duration(90) === '1 min 30 s', 'duration');
