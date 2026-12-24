export type TextCounts = {
    characters: number;
    words: number;
    lines: number;
    sentences: number;
    bytes: number;
};

const ENDING = /[.!?।॥]+(?=["'”’)\]]*(?:\s|$))|[。！？]+/;

const BREAK =
    /[.!?।॥]+["'”’)\]]*(?:\s+|$)|[。！？]+|\n[\s\u200b]*\n|\n(?=[ \t]*(?:\d{1,3}[.)]|[-*•])[ \t])/gu;
const TITLES = new Set([
    'mr',
    'mrs',
    'ms',
    'dr',
    'prof',
    'sr',
    'jr',
    'st',
    'mt',
    'rev',
    'gen',
    'capt',
]);
const SHORT = new Set(
    'etc vs approx fig no vol dept est inc ltd co corp jan feb mar apr jun jul aug sep sept oct nov dec'.split(
        ' ',
    ),
);

function continues(before: string, mark: string, after: string) {
    const next = after.trimStart().charAt(0);
    if (/[!?]["'”’)\]]+$/.test(mark.trim()) && /\p{Ll}/u.test(next)) return true;
    if (mark.trim() !== '.' || !after) return false;
    if (/(?:^|\n)[ \t]*\d{1,3}$/.test(before)) return true;
    const word = before.match(/[\p{L}.]+$/u)?.[0] ?? '';
    const lower = word.toLowerCase();
    if (TITLES.has(lower) || /^\p{Lu}$/u.test(word)) return true;
    if (SHORT.has(lower) || /\p{L}\.\p{L}/u.test(word)) return !/\p{Lu}/u.test(next);
    return false;
}

export function sentencesOf(text: string) {
    const parts: string[] = [];
    let from = 0;
    let open = 0;
    for (const found of text.matchAll(BREAK)) {
        const at = found.index;
        const end = at + found[0].length;
        if (continues(text.slice(open, at), found[0], text.slice(end))) continue;
        parts.push(text.slice(from, end));
        from = end;
        open = end;
    }
    parts.push(text.slice(from));
    return parts.filter((part) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(part));
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

export const wordsOf = (text: string) =>
    (text.normalize('NFC').match(/\S+/g) ?? []).filter((word) => /[\p{L}\p{N}]/u.test(word));

export const characterCount = (text: string) =>
    /[^\t-\u02FF]/.test(text) ? [...graphemes.segment(text)].length : text.length;

export function textCounts(text: string): TextCounts {
    const trimmed = text.trim();
    return {
        characters: characterCount(text),
        words: wordsOf(trimmed).length,
        lines: text ? text.split(/\r\n|\r|\n/).length : 0,
        sentences: ENDING.test(text) ? sentencesOf(text).length : 0,
        bytes: new TextEncoder().encode(text).length,
    };
}

export function byteLabel(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

console.assert(byteLabel(5 * 1024 ** 3) === '5.00 GB', 'gigabytes read as GB');

const count = (value: number, one: string, many: string) =>
    `${value.toLocaleString('en-US')} ${value === 1 ? one : many}`;

export function countsLabel(text: string) {
    if (!text) return '';
    const counts = textCounts(text);
    return [
        count(counts.characters, 'character', 'characters'),
        count(counts.words, 'word', 'words'),
        count(counts.lines, 'line', 'lines'),
        counts.sentences ? count(counts.sentences, 'sentence', 'sentences') : '',
        byteLabel(counts.bytes),
    ]
        .filter(Boolean)
        .join(' · ');
}

const sample = textCounts('Hello world. How are you?\nFine!');
console.assert(
    sample.characters === 31 && sample.words === 6 && sample.lines === 2 && sample.sentences === 3,
    'counts characters, words, lines and sentences',
);
console.assert(textCounts('héllo').bytes === 6, 'bytes are UTF-8 size');
console.assert(
    sentencesOf('Mr. and Mrs. Jones met Prof. Lee at 3 p.m. on Jan. 5. It was fine.').length ===
        2 && sentencesOf('I woke at 9 a.m. Then I ran. J. Smith came.').length === 3,
    'titles, initials, months and dotted abbreviations do not end a sentence',
);
console.assert(
    characterCount('I ❤️ NY 👋🏽 🇬🇧 e\u0301') === 12 && characterCount('abc') === 3,
    'characters are counted as people see them',
);
console.assert(textCounts('3.14 is pi').sentences === 0, 'a decimal point does not end a sentence');
console.assert(textCounts('apple\npear').sentences === 0, 'a plain list has no sentences');
console.assert(
    textCounts('Hi there. Second one\n\nLast line').sentences === 3,
    'a sentence without a full stop still counts, ending at a blank line',
);
console.assert(
    textCounts('').lines === 0 && textCounts('   ').words === 0,
    'blank text counts none',
);
console.assert(
    byteLabel(512) === '512 B' &&
        byteLabel(1229) === '1.2 KB' &&
        byteLabel(3 * 1024 * 1024) === '3.0 MB',
    'byte labels',
);
console.assert(countsLabel('') === '', 'empty text has no label');
console.assert(
    countsLabel('one') === '3 characters · 1 word · 1 line · 3 B',
    'singular label without sentences',
);
console.assert(
    countsLabel('a'.repeat(1204)).startsWith('1,204 characters'),
    'thousands are grouped',
);
