export type TextCounts = {
    characters: number;
    words: number;
    lines: number;
    sentences: number;
    bytes: number;
};

const ENDING = /[.!?।॥]+(?=["'”’)\]]*(?:\s|$))|[。！？]+/;

export const sentencesOf = (text: string) =>
    text
        .split(/[.!?।॥]+["'”’)\]]*(?:\s+|$)|[。！？]+|\n[\s\u200b]*\n/)
        .filter((part) => /\p{L}/u.test(part));

export function textCounts(text: string): TextCounts {
    const trimmed = text.trim();
    return {
        characters: [...text].length,
        words: trimmed ? trimmed.split(/\s+/).length : 0,
        lines: text ? text.split(/\r\n|\r|\n/).length : 0,
        sentences: ENDING.test(text) ? sentencesOf(text).length : 0,
        bytes: new TextEncoder().encode(text).length,
    };
}

export function byteLabel(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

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
