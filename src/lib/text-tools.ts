import { characterCount, sentencesOf, wordsOf as textWords } from '@/lib/text-counts';
import { ART_STYLES } from '@/lib/text-styles/art-styles';
import { autoDecodeFancy, plainEnough } from '@/lib/text-styles/fancy-decode';
import { categorize } from '@/lib/text-styles/fancy-info';
import { STYLE_DEFS } from '@/lib/text-styles/fancy-styles';
import { ALL_LEVELS, leetEncode, upsideDownEncode } from '@/lib/text-styles/leet';

const plural = (count: number, one: string, many = `${one}s`) =>
    `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export const countOf = plural;

export function textStats(lines: string[]) {
    const text = lines.join('\n');
    const words = textWords(text);
    const unique = new Set(
        words.map((word) => {
            const bare = word
                .toLowerCase()
                .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
                .replace(/[^\p{L}\p{N}@.'’-]/gu, '');
            return bare || word;
        }),
    );
    const sentences = sentencesOf(text);
    const paragraphs = text.split(/\n\s*\n/).filter((part) => part.trim());
    return {
        words: words.length,
        unique: unique.size,
        characters: characterCount(text),
        noSpaces: characterCount(text.replace(/\s/g, '')),
        lines: lines.length,
        filled: lines.filter((line) => line.trim()).length,
        sentences: sentences.length,
        paragraphs: paragraphs.length,
    };
}

export function duration(seconds: number) {
    const total = Math.round(seconds);
    if (total < 60) return `${Math.max(1, total)} s`;
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

export const timeFor = (words: number, perMinute: number) =>
    duration((words / Math.max(1, perMinute)) * 60);

const NATURAL = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const ALPHA = new Intl.Collator('en', { sensitivity: 'base' });

const LINE_NUMBER =
    /(?:(?<![\w.)])[-−]\p{Sc}?)?(?:(?:\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)|\d+)(?:\.\d+)?(?:e[-+]?\d+(?!\w))?|(?<![\w.])\.\d+)/iu;
const numberIn = (line: string) => {
    const found = LINE_NUMBER.exec(line)?.[0];
    const value = Number(found?.replace('−', '-').replace(/[,\p{Sc}]/gu, ''));
    return Number.isFinite(value) ? value : undefined;
};

function byNumber(lines: string[], descending: boolean) {
    return lines
        .map((line) => ({ line, value: numberIn(line) }))
        .sort((a, b) =>
            a.value === undefined || b.value === undefined
                ? Number(a.value === undefined) - Number(b.value === undefined)
                : descending
                  ? b.value - a.value
                  : a.value - b.value,
        )
        .map(({ line }) => line);
}

const WAYS: Record<string, [string, string]> = {
    length: ['shortest first', 'longest first'],
    numeric: ['low to high', 'high to low'],
};

export const orderText = (order: string, descending: boolean) =>
    `${order} order, ${(WAYS[order] ?? ['A to Z', 'Z to A'])[descending ? 1 : 0]}`;

export function sortLines(lines: string[], order: string, descending: boolean) {
    if (order === 'numeric') return byNumber(lines, descending);
    const sorted = [...lines].sort((a, b) =>
        order === 'length'
            ? characterCount(a) - characterCount(b) || NATURAL.compare(a, b)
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
    'from',
    'in',
    'into',
    'nor',
    'of',
    'on',
    'onto',
    'or',
    'per',
    'the',
    'to',
    'via',
    'vs',
    'with',
]);

const TITLE_WORD = /\S*(?::\/\/|@|www\.)\S*|[\p{L}\p{N}][\p{L}\p{N}'’]*/gu;
const ADDRESS = /:\/\/|@|www\./;

function titleCase(line: string) {
    const last = [...line.matchAll(TITLE_WORD)].pop()?.index;
    const shouting = !/\p{Ll}/u.test(line);
    return line.replace(TITLE_WORD, (word: string, at: number) => {
        if (ADDRESS.test(word)) return word;
        if (!shouting && /\p{Lu}/u.test(word.slice(1))) return word;
        const lower = word.toLowerCase();
        const opens = at === 0 || /[:?!]\s*$/.test(line.slice(0, at));
        return !opens && at !== last && SMALL.has(lower) ? lower : upperFirst(lower);
    });
}

const ABBREVIATION = /(?:^|[\s(])(?:(?:\p{L}\.)+\p{L}?|etc|vs|cf|approx|incl|ca)\.$/iu;

function sentenceCase(line: string) {
    const shouting = !/\p{Ll}/u.test(line);
    return line
        .replace(TITLE_WORD, (word: string) =>
            ADDRESS.test(word) ||
            /^I(?:['’]\p{L}+)?$/u.test(word) ||
            (!shouting && /\p{Lu}/u.test(word.slice(1)))
                ? word
                : word.toLowerCase(),
        )
        .replace(
            /(^\s*|[.!?]\s+)(\p{L})/gu,
            (match: string, lead: string, letter: string, at: number, whole: string) =>
                at > 0 && ABBREVIATION.test(whole.slice(0, at + 1))
                    ? match
                    : lead + letter.toUpperCase(),
        );
}

const SPELLED: Record<string, string> = {
    ß: 'ss',
    ẞ: 'SS',
    æ: 'ae',
    Æ: 'Ae',
    œ: 'oe',
    Œ: 'Oe',
    ø: 'o',
    Ø: 'O',
    ł: 'l',
    Ł: 'L',
    đ: 'd',
    Đ: 'D',
    ð: 'd',
    Ð: 'D',
    þ: 'th',
    Þ: 'Th',
    ı: 'i',
};
const latin = (text: string) =>
    text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[ßẞæÆœŒøØłŁđĐðÐþÞı]/g, (char) => SPELLED[char] ?? char);
const wordsOf = (line: string) =>
    latin(line)
        .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
        .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
        .replace(/(\p{L})['’](\p{L})/gu, '$1$2')
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map((word) => word.toLowerCase());
export type SlugOptions = {
    separator: string;
    maxLength: number;
    lowercase: boolean;
    stopWords: boolean;
};

const SLUG: SlugOptions = { separator: '-', maxLength: 0, lowercase: true, stopWords: false };

export function slugify(line: string, options: SlugOptions = SLUG) {
    const words = line
        .replace(/(\p{L})['’](\p{L})/gu, '$1$2')
        .split(/[^\p{L}\p{N}]+/u)
        .map(latin)
        .filter((word) => word && !(options.stopWords && SMALL.has(word.toLowerCase())))
        .map((word) => (options.lowercase ? word.toLowerCase() : word));
    const slug = words.join(options.separator);
    if (!options.maxLength || slug.length <= options.maxLength) return slug;
    const cut = slug.slice(0, options.maxLength + 1);
    const at = cut.lastIndexOf(options.separator);
    return at > 0 ? cut.slice(0, at) : slug.slice(0, options.maxLength);
}

console.assert(
    slugify('Über Straße, Ærø and Łódź') === 'uber-strasse-aero-and-lodz',
    'slugs spell out letters that have no accent to drop',
);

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
    train: 'Train-Case',
    dot: 'dot.case',
    path: 'path/case',
    slug: 'slug',
    inverse: 'iNVERSE cASE',
    alternating: 'aLtErNaTiNg',
};

export const EVERY_CASE = Object.keys(CASE_NAMES);

export function allCases(lines: string[]) {
    const words = lines.map(wordsOf);
    return EVERY_CASE.map((kind) => ({
        kind,
        name: CASE_NAMES[kind] ?? kind,
        text: lines.map((line, at) => changeCase(line, kind, words[at])).join('\n'),
    }));
}

export function changeCase(line: string, kind: string, words = wordsOf(line)) {
    switch (kind) {
        case 'upper':
            return line.toUpperCase();
        case 'lower':
            return line.toLowerCase();
        case 'title':
            return titleCase(line);
        case 'sentence':
            return sentenceCase(line);
        case 'camel':
            return words.map((word, at) => (at ? upperFirst(word) : word)).join('');
        case 'pascal':
            return words.map(upperFirst).join('');
        case 'snake':
            return words.join('_');
        case 'constant':
            return words.join('_').toUpperCase();
        case 'kebab':
            return words.join('-');
        case 'train':
            return words.map(upperFirst).join('-');
        case 'slug':
            return slugify(line);
        case 'dot':
            return words.join('.');
        case 'path':
            return words.join('/');
        case 'alternating': {
            let letter = 0;
            return [...line]
                .map((char) =>
                    /\p{L}/u.test(char)
                        ? letter++ % 2
                            ? char.toUpperCase()
                            : char.toLowerCase()
                        : char,
                )
                .join('');
        }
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

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const smallCaps = [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'];

const seeded = (start: number) => {
    let seed = start;
    return () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 2 ** 32;
    };
};

export function fancyStyles(text: string, group: string) {
    return STYLE_DEFS.filter((style) => group === 'all' || categorize(style.id) === group).map(
        (style) => ({
            name: style.name,
            group: categorize(style.id),
            text: text
                .split('\n')
                .map((line) => style.transform(line, seeded(1)))
                .join('\n'),
        }),
    );
}

const folded = (word: string) =>
    [
        ...word
            .normalize('NFKC')
            .replace(/[\u0335-\u0338\u0332]/g, '')
            .replace(/\((\p{L})\)/gu, '$1'),
    ]
        .map((char) => {
            const small = smallCaps.indexOf(char);
            return small >= 0 ? LETTERS[small] : char;
        })
        .join('');

const FANCY_BLOCKS =
    /[\u{1D400}-\u{1D7FF}\u{1F100}-\u{1F1FF}\u2100-\u214F\u2460-\u24FF\uFF00-\uFFEF\u1D00-\u1D7F\u0250-\u02AF\u2700-\u27BF\u2800-\u28FF\u1680-\u16FF\u2C00-\u2C5F\u2C80-\u2CFF]/u;

const undecorated = (text: string) => {
    const split = [...text.normalize('NFD')];
    const isMark = (char: string) => /\p{M}/u.test(char);
    const carried = new Map<string, number>();
    let bases = 0;
    let onBase = new Set<string>();
    for (const char of split) {
        if (isMark(char)) {
            if (!onBase.has(char)) carried.set(char, (carried.get(char) ?? 0) + 1);
            onBase.add(char);
            continue;
        }
        onBase = new Set();
        if (/\S/u.test(char)) bases += 1;
    }
    if (bases < 2 || !carried.size) return text;
    const decoration = new Set(
        [...carried].filter(([, count]) => count >= bases * 0.7).map(([mark]) => mark),
    );
    const left = split.filter((char) => !decoration.has(char));
    const dense = bases >= 4 && left.filter(isMark).length >= bases;
    return decoration.size || dense
        ? left
              .filter((char) => !dense || !isMark(char))
              .join('')
              .normalize('NFC')
        : text;
};

const plainWord = (word: string) => {
    const bare = undecorated(word);
    const quick = folded(bare);
    if (plainEnough(quick)) return quick;
    if (!FANCY_BLOCKS.test(bare) && !/[A-Za-z]/.test(bare)) return word;
    const guess = autoDecodeFancy(bare);
    return guess.confidence >= 0.9 ? guess.decoded : quick;
};

const FLIP_STYLE = STYLE_DEFS.find((style) => style.id === 'upside-down');
const UNFLIP = new Map(
    [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ?!.,;()[]{}<>&_\'"']
        .map((char) => [FLIP_STYLE?.transform(char) ?? char, char] as const)
        .filter(([flipped, char]) => flipped !== char)
        .reverse(),
);
const FLIPPED_ONLY = new Set([...UNFLIP.keys()].filter((char) => /[^\p{ASCII}]/u.test(char)));

const upsideDownLine = (line: string) => {
    const letters = line.match(/\S/gu) ?? [];
    const flipped = letters.filter((char) => FLIPPED_ONLY.has(char)).length;
    return flipped >= 2 && flipped * 8 >= letters.length;
};

const unflip = (line: string) =>
    [...line]
        .reverse()
        .map((char) => UNFLIP.get(char) ?? char)
        .join('');

export const plainText = (text: string) => {
    const seen = new Map<string, string>();
    const word = (part: string) => {
        const known = seen.get(part);
        if (known !== undefined) return known;
        const plain = plainWord(part);
        seen.set(part, plain);
        return plain;
    };
    return text
        .split('\n')
        .map((line) =>
            upsideDownLine(line) ? unflip(line) : undecorated(line).replace(/\S+/g, word),
        )
        .join('\n');
};

export type FoundStyle = { name: string; words: string[]; sure?: number };

const styleOfWord = (word: string): { name: string; sure?: number } | undefined => {
    const plain = plainWord(word);
    if (plain === word) return /[\p{L}\p{N}]/u.test(word) ? { name: 'Plain' } : undefined;
    const guess = autoDecodeFancy(word);
    if (guess.confidence >= 0.9) return { name: guess.styleName, sure: guess.confidence };
    return /[^\p{ASCII}]/u.test(plain) ? { name: 'Unrecognized' } : { name: 'Lookalike letters' };
};

export function foundStyles(text: string): FoundStyle[] {
    const found = new Map<string, { words: string[]; sure: number[] }>();
    for (const word of text.match(/\S+/g) ?? []) {
        const style = styleOfWord(word);
        if (!style) continue;
        const entry = found.get(style.name) ?? { words: [], sure: [] };
        entry.words.push(word);
        if (style.sure !== undefined) entry.sure.push(style.sure);
        found.set(style.name, entry);
    }
    return [...found]
        .map(([name, { words, sure }]) => ({
            name,
            words,
            sure: sure.length
                ? sure.reduce((sum, value) => sum + value, 0) / sure.length
                : undefined,
        }))
        .sort((a, b) => b.words.length - a.words.length);
}

export function leetLevels(text: string, group: string) {
    return ALL_LEVELS.filter((level) => group === 'all' || level.category === group).map(
        (level) => ({
            name: level.name,
            group: level.category,
            text: text
                .split('\n')
                .map((line) =>
                    level.isUpsideDown ? upsideDownEncode(line) : leetEncode(line, level),
                )
                .join('\n'),
        }),
    );
}

export function textArt(text: string, group: string) {
    return ART_STYLES.filter((style) => group === 'all' || style.category === group).map(
        (style) => ({
            name: style.name,
            group: style.category,
            lines: text
                .split('\n')
                .flatMap((line, at) => [...(at ? [''] : []), ...style.generate(line).split('\n')]),
        }),
    );
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const NOT_A_NAME =
    'Dear|Hi|Hello|Hey|Mr|Mrs|Ms|Miss|Dr|Prof|Sir|Madam|The|This|That|Thanks|Thank|Regards|Best|From|To|And|Or|But|In|On|At|For|With|Yours|Kind|Sincerely|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday';
const WORD = "(?:\\p{Lu}[’']|Ma?c)?\\p{Lu}\\p{Ll}+(?:[-’']\\p{Lu}\\p{Ll}+)?";

export const REDACT_KINDS = {
    urls: ['URL', /\b(?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)]/gi],
    emails: ['EMAIL', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
    ibans: ['IBAN', /\b[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?\b/gi],
    cards: ['CARD', /(?<![\p{L}\d])\d(?:[ -]?\d){12,18}(?![\p{L}\d])/gu],
    ssns: ['SSN', /\b\d{3}([- ])\d{2}\1\d{4}\b/g],
    ips: [
        'IP',
        /(?<![\w.]|\b(?:v|ver|version)\.? ?)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|(?<![\w:])(?:[\da-f]{1,4}:){7}[\da-f]{1,4}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}(?::[\da-f]{1,4}){0,6})?::(?:[\da-f]{1,4}(?::[\da-f]{1,4}){0,6})?(?![\w:])/gi,
    ],
    phones: [
        'PHONE',
        /\+\d[\d ().-]{6,}\d|\(\d{3}\) ?\d{3}[ .-]\d{4}\b|\b\d{3}[ .-]\d{3,4}[ .-]\d{4}\b|\b0\d{4} ?\d{6}\b/g,
    ],
    dates: [
        'DATE',
        /(?<![\d.])(?:\d{4}([-/.])\d{1,2}\1\d{1,2}|\d{1,2}([-/.])\d{1,2}\2(?:\d{4}|\d{2}))(?!\.?\d)/g,
    ],
    fullNames: [
        'NAME',
        new RegExp(
            `(?<![\\p{L}\\p{N}])(?!(?:${NOT_A_NAME})\\b)${WORD}(?: (?!(?:${NOT_A_NAME})\\b)${WORD}){1,3}(?![\\p{L}\\p{N}])`,
            'gu',
        ),
    ],
} as const satisfies Record<string, readonly [string, RegExp]>;

export type RedactKind = keyof typeof REDACT_KINDS;
export type RedactStyle = 'mask' | 'placeholder' | 'last-4';

const luhn = (digits: string) => {
    let sum = 0;
    [...digits].reverse().forEach((digit, at) => {
        const value = Number(digit) * (at % 2 ? 2 : 1);
        sum += value > 9 ? value - 9 : value;
    });
    return sum % 10 === 0;
};

const ibanValid = (match: string) => {
    const plain = match.replace(/ /g, '').toUpperCase();
    const moved = plain.slice(4) + plain.slice(0, 4);
    let rest = 0;
    for (const char of moved) rest = (rest * (char <= '9' ? 10 : 100) + parseInt(char, 36)) % 97;
    return rest === 1;
};

const dayExists = (year: number, month: number, day: number) =>
    month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();

const dateValid = (match: string) => {
    const parts = match.split(/[-/.]/).map(Number);
    if (match.search(/[-/.]/) === 4) return dayExists(parts[0], parts[1], parts[2]);
    const year = parts[2] < 100 ? 2000 + parts[2] : parts[2];
    return dayExists(year, parts[1], parts[0]) || dayExists(year, parts[0], parts[1]);
};

const REAL: Partial<Record<RedactKind, (match: string) => boolean>> = {
    cards: (match) => luhn(match.replace(/\D/g, '')),
    ibans: ibanValid,
    dates: dateValid,
    ssns: (match) => !/^(?:000|666|9)|^\d{3}\D00|0000$/.test(match),
    ips: (match) => /[\da-f]/i.test(match.replace(/:/g, '')),
};

const KEEPS_DIGITS = new Set(['CARD', 'IBAN', 'PHONE', 'SSN']);

const keepLast = (kind: string, match: string) => {
    const plain = match.replace(/[^\p{L}\p{N}]/gu, '');
    return KEEPS_DIGITS.has(kind) && plain.length >= 8 ? `•••• ${plain.slice(-4)}` : '••••';
};

type Span = { start: number; end: number; kind: string; hide: boolean };

export function redact(
    lines: string[],
    { style, kinds, names }: { style: RedactStyle; kinds: RedactKind[]; names: string[] },
) {
    const found = new Map<string, number>();
    const numbers = new Map<string, number>();
    const given = new Map<string, number>();
    const rules = [
        ...(Object.keys(REDACT_KINDS) as RedactKind[])
            .filter((kind) => kinds.includes(kind) || kind === 'ibans')
            .map((kind) => ({
                kind: REDACT_KINDS[kind][0] as string,
                pattern: REDACT_KINDS[kind][1] as RegExp,
                real: REAL[kind],
                hide: kinds.includes(kind),
            })),
        ...names.filter(Boolean).map((name) => ({
            kind: 'NAME',
            pattern: new RegExp(`(?<![\\p{L}\\p{N}_])${escape(name)}(?![\\p{L}\\p{N}_])`, 'giu'),
            real: undefined,
            hide: true,
        })),
    ];
    const label = (kind: string, match: string) => {
        const key = `${kind}\u0000${match.toLowerCase().replace(/\s+/g, ' ')}`;
        let number = given.get(key);
        if (!number) {
            number = (numbers.get(kind) ?? 0) + 1;
            numbers.set(kind, number);
            given.set(key, number);
        }
        return `[${kind}_${number}]`;
    };
    const result = lines.map((line) => {
        const spans: Span[] = [];
        for (const { kind, pattern, real, hide } of rules)
            for (const match of line.matchAll(pattern))
                if (!real || real(match[0]))
                    spans.push({
                        start: match.index,
                        end: match.index + match[0].length,
                        kind,
                        hide,
                    });
        spans.sort((a, b) => a.start - b.start || b.end - a.end);
        let out = '';
        let at = 0;
        for (const span of spans) {
            if (span.start < at) continue;
            const match = line.slice(span.start, span.end);
            out += line.slice(at, span.start);
            at = span.end;
            if (!span.hide) {
                out += match;
                continue;
            }
            found.set(span.kind, (found.get(span.kind) ?? 0) + 1);
            out +=
                style === 'placeholder'
                    ? label(span.kind, match)
                    : style === 'last-4'
                      ? keepLast(span.kind, match)
                      : '█'.repeat([...match].length);
        }
        return out + line.slice(at);
    });
    return { result, found };
}

const redacted = (
    text: string,
    kinds: RedactKind[],
    names: string[] = [],
    style: RedactStyle = 'placeholder',
) => redact([text], { style, kinds, names }).result[0];

console.assert(
    redacted('a@b.io, then a@b.io', ['emails']) === '[EMAIL_1], then [EMAIL_1]' &&
        redacted('Dear Ada Lovelace and Jean-Luc Picard, Mary Ann Smith', ['fullNames']) ===
            'Dear [NAME_1] and [NAME_2], [NAME_3]' &&
        redacted('ana@northwind.io and Ana', ['emails'], ['ana']) === '[EMAIL_1] and [NAME_1]' &&
        redacted('Bob and Al', [], ['Bob', 'Al'], 'last-4') === '•••• and ••••' &&
        redacted('2001:db8::8a2e:370:7334 ::1 fe80::1 at 12:30', ['ips']) ===
            '[IP_1] [IP_2] [IP_3] at 12:30' &&
        redacted('(212) 555-0187, 555.123.4567, 07700 900123, +880 1712-345678', [
            'phones',
            'cards',
        ]) === '[PHONE_1], [PHONE_2], [PHONE_3], [PHONE_4]' &&
        redacted('DE89 3704 0044 0532 0130 00 and 4242 4242 4242 4242', ['cards']) ===
            'DE89 3704 0044 0532 0130 00 and [CARD_1]',
    'redaction: one label per value, whole names, IPv6, phone formats, IBANs left whole',
);

console.assert(
    redacted("Please ask Seán O'Brien", ['fullNames']) === 'Please ask [NAME_1]' &&
        redacted('14.03.2025, 03/14/2025, 13/13/2025, 2025-02-30', ['dates']) ===
            '[DATE_1], [DATE_2], 13/13/2025, 2025-02-30' &&
        redacted('de89 3704 0044 0532 0130 00, DE00 3704 0044 0532 0130 00', ['ibans']) ===
            '[IBAN_1], DE00 3704 0044 0532 0130 00' &&
        redacted('123 45 6789, 000-12-3456', ['ssns']) === '[SSN_1], 000-12-3456' &&
        redacted('version 1.2.3.4 at 10.0.0.7', ['ips']) === 'version 1.2.3.4 at [IP_1]',
    'redaction: apostrophe names, real dates only, IBAN checksum, spaced SSNs, versions are not IPs',
);

export function tokenEstimate(lines: string[]) {
    const pieces = lines.join('\n').match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]/gu) ?? [];
    return pieces.reduce((sum, piece) => sum + Math.max(1, Math.ceil(piece.length / 4)), 0);
}

const PREVIEW_LINES = 40;
const PREVIEW_CHARS = 4000;

export const STYLE_OUTPUT_LIMIT = 40_000_000;

export const styleCount = (kind: 'fancy' | 'leet' | 'art', group: string) =>
    (kind === 'fancy'
        ? STYLE_DEFS.map((style) => categorize(style.id))
        : (kind === 'leet' ? ALL_LEVELS : ART_STYLES).map((style) => style.category)
    ).filter((family) => group === 'all' || family === group).length;

export function clipForPreview(text: string) {
    const lines = text.split('\n');
    let kept = lines.slice(0, PREVIEW_LINES);
    while (kept.length > 1 && kept.join('\n').length > PREVIEW_CHARS) kept = kept.slice(0, -1);
    const clipped = kept.join('\n').slice(0, PREVIEW_CHARS);
    const hidden = lines.length - kept.length;
    const rest =
        clipped.length === text.length
            ? ''
            : hidden > 0
              ? `Showing the first ${countOf(kept.length, 'line')} · Copy takes all ${lines.length.toLocaleString('en')}`
              : 'Showing the start · Copy takes all of it';
    return { text: clipped, rest };
}

console.assert(
    plainText('ʇxǝʇ uʍop ǝpısdn\n321 plɹoM ollǝH') === 'upside down text\nHello World 123' &&
        plainText('H̰ḛl̰l̰o̰ αβγ Crème') === 'Hello αβγ Crème',
    'upside-down lines and decorated letters decode; real accents and scripts stay',
);
console.assert(
    changeCase("XMLHttpRequest don't", 'snake') === 'xml_http_request_dont' &&
        changeCase('this is NASA on iPhone version2 10x', 'title') ===
            'This Is NASA on iPhone Version2 10x' &&
        changeCase('THE END OF IT', 'title') === 'The End of It' &&
        slugify('iPhone 15 Pro') === 'iphone-15-pro',
    'words split at acronym humps, keep apostrophes and brand names',
);
console.assert(changeCase('user profile ID', 'camel') === 'userProfileId', 'camel case');
console.assert(changeCase('the end of it', 'title') === 'The End of It', 'title keeps small words');
console.assert(
    changeCase('a line with quotes and links to https://example.com/Docs', 'title') ===
        'A Line with Quotes and Links to https://example.com/Docs',
    'title keeps short words lower and leaves addresses alone',
);
console.assert(
    changeCase('what it is for', 'title') === 'What It Is For',
    'title ends on a capital',
);
console.assert(changeCase('user profile ID', 'train') === 'User-Profile-Id', 'train case');
console.assert(changeCase('Hello, world', 'alternating') === 'hElLo, WoRlD', 'alternating case');
console.assert(
    allCases(['a b']).length === EVERY_CASE.length && EVERY_CASE.includes('slug'),
    'every case, slug included',
);
console.assert(changeCase('Crème Brûlée!', 'slug') === 'creme-brulee', 'slug drops accents');
console.assert(changeCase('What’s new', 'slug') === 'whats-new', 'slug joins apostrophes');
console.assert(
    slugify('The Art of War in 2027', {
        separator: '_',
        maxLength: 10,
        lowercase: false,
        stopWords: true,
    }) === 'Art_War',
    'slug options: separator, small words, case and a cut at a word',
);
console.assert(sortLines(['item 10', 'item 2'], 'natural', false)[0] === 'item 2', 'natural sort');
console.assert(
    sortLines(['-3', '2', 'none', '-10', '1.5', '1.25', 'A-7'], 'numeric', false).join() ===
        '-10,-3,1.25,1.5,2,A-7,none',
    'numeric sort',
);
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
console.assert(
    plainText('C̶a̶f̶é̶ ̶c̶r̶è̶m̶e̶') === 'Café crème' &&
        plainText('🅒afé crème, Ⓡéⓢⓤⓜé 東京') === 'Café crème, Résumé 東京' &&
        plainText('Tôi yêu Việt Nam, Hồ') === 'Tôi yêu Việt Nam, Hồ' &&
        plainText('cAfé CrèMe') === 'cAfé CrèMe',
    'fancy to plain: decoration marks go, real accents and plain accented words stay',
);
console.assert(
    foundStyles(`Hi ${fancyStyles('Bold', 'Mathematical')[0]?.text ?? ''} 🙂`).length === 2 &&
        foundStyles('Hi there')[0]?.words.length === 2,
    'each word is counted under the style it is written in; emoji are left out',
);
console.assert(
    textArt('Hi', 'Text Box')[0]?.lines.join('\n') === '┌────┐\n│ Hi │\n└────┘',
    'box style',
);
console.assert(plainText('𝐇𝐞𝐥𝐥𝐨 𝓦𝓸𝓻𝓵𝓭 Ⓢⓘⓖⓝ') === 'Hello World Sign', 'mixed styles decode');
console.assert(fancyStyles('a', 'Enclosed').length === 9, 'all nine enclosed styles');
console.assert(
    redact(['a@b.io'], { style: 'placeholder', kinds: ['emails'], names: [] }).result[0] ===
        '[EMAIL_1]',
    'redact',
);
console.assert(
    redact(['Card 4242 4242 4242 4242, IBAN DE89 3704 0044 0532 0130 00, IP 10.0.0.7'], {
        style: 'last-4',
        kinds: ['cards', 'ibans', 'ips'],
        names: [],
    }).result[0] === 'Card •••• 4242, IBAN •••• 3000, IP ••••',
    'redact',
);
console.assert(textStats(['One two.', '', 'Three']).paragraphs === 2, 'paragraphs');
console.assert(duration(90) === '1 min 30 s', 'duration');
console.assert(
    clipForPreview('a\nb').rest === '' &&
        clipForPreview(Array.from({ length: 100 }, () => 'x').join('\n')).rest ===
            'Showing the first 40 lines · Copy takes all 100' &&
        clipForPreview('y'.repeat(5000)).text.length === 4000,
    'large inputs preview their start',
);

console.assert(
    changeCase('e.g. this works. NASA and iPhone, i think I can.', 'sentence') ===
        'E.g. this works. NASA and iPhone, i think I can.' &&
        changeCase("NASA's new iPhone app", 'snake') === 'nasas_new_i_phone_app' &&
        changeCase('the plan: the end', 'title') === 'The Plan: The End',
    'sentence case, apostrophes after humps, title after colon',
);
