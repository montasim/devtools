import { ART_STYLES } from '@/lib/text-styles/art-styles';
import { autoDecodeFancy } from '@/lib/text-styles/fancy-decode';
import { categorize } from '@/lib/text-styles/fancy-info';
import { STYLE_DEFS } from '@/lib/text-styles/fancy-styles';
import { ALL_LEVELS, leetEncode, upsideDownEncode } from '@/lib/text-styles/leet';

const plural = (count: number, one: string, many = `${one}s`) =>
    `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export const countOf = plural;

export function textStats(lines: string[]) {
    const text = lines.join('\n');
    const words = text.match(/\S+/g) ?? [];
    const unique = new Set(
        words.map((word) => word.toLowerCase().replace(/[^\p{L}\p{N}@.']/gu, '')),
    );
    const sentences = text
        .split(/[.!?।॥]+(?:\s|$)|[。！？]+/)
        .filter((part) => /\p{L}/u.test(part));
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
            return words.join('-');
        case 'slug':
            return wordsOf(line.replace(/(\p{L})['’](\p{L})/gu, '$1$2')).join('-');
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
            text: style.transform(text, seeded(1)),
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

const plainWord = (word: string) => {
    const quick = folded(word);
    if (!/[^\p{ASCII}]/u.test(quick)) return quick;
    const guess = autoDecodeFancy(word);
    return guess.confidence >= 0.9 ? guess.decoded : quick;
};

export const plainText = (text: string) => text.replace(/\S+/g, plainWord);

export type FoundStyle = { name: string; words: string[]; sure?: number };

const styleOfWord = (word: string): { name: string; sure?: number } | undefined => {
    const plain = plainWord(word);
    if (plain === word) return /[\p{L}\p{N}]/u.test(word) ? { name: 'Plain' } : undefined;
    const guess = autoDecodeFancy(word);
    if (guess.confidence >= 0.9) return { name: guess.styleName, sure: guess.confidence };
    return /[^\p{ASCII}]/u.test(plain) ? { name: 'Unrecognised' } : { name: 'Lookalike letters' };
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
            text: level.isUpsideDown ? upsideDownEncode(text) : leetEncode(text, level),
        }),
    );
}

export function textArt(text: string, group: string) {
    return ART_STYLES.filter((style) => group === 'all' || style.category === group).map(
        (style) => ({
            name: style.name,
            group: style.category,
            lines: style.generate(text).split('\n'),
        }),
    );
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
console.assert(changeCase('What’s new', 'slug') === 'whats-new', 'slug joins apostrophes');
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
    redact(['a@b.io'], { placeholder: true, personal: false, names: [] }).result[0] === '[EMAIL_1]',
    'redact',
);
console.assert(textStats(['One two.', '', 'Three']).paragraphs === 2, 'paragraphs');
console.assert(duration(90) === '1 min 30 s', 'duration');
