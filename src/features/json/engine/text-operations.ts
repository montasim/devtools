import { cleanText, convertCase, type CleanStep, type TextCase } from './text';
import {
    detectLanguage,
    readingDuration,
    readingEase,
    repeatedPhrases,
    repeatedWords,
    textMetrics,
} from './text-analysis';

export const TEXT_SORT_ORDERS = ['alphabetical', 'natural', 'length'] as const;
export type TextSortOrder = (typeof TEXT_SORT_ORDERS)[number];
export interface TextSettings {
    order: TextSortOrder;
    descending: boolean;
    seed: number;
    phraseLength: number;
    readingSpeed: number;
    speakingSpeed: number;
}

export const TEXT_SETTINGS: TextSettings = {
    order: 'natural',
    descending: false,
    seed: 0,
    phraseLength: 2,
    readingSpeed: 200,
    speakingSpeed: 130,
};

type Row = Record<string, string | number>;
export type TextOutput = string | { columns: string[]; rows: Row[]; empty?: string };

interface Operation {
    label: string;
    description: string;
    example: string;
    run: (text: string, settings: TextSettings) => TextOutput;
}

const transform = (
    label: string,
    description: string,
    example: string,
    run: Operation['run'],
): Operation => ({ label, description, example, run });
const caseOperation = (label: string, to: TextCase) =>
    transform(label, 'Convert each line to ' + label, 'hello world', (text) =>
        convertCase(text, to),
    );
const clean = (label: string, description: string, step: CleanStep, example: string) =>
    transform(label, description, example, (text) => cleanText(text, [step]));
const splitLines = (text: string) => text.split(/\r\n?|\n/);
const lines = (text: string, change: (lines: string[]) => string[]) =>
    change(splitLines(text)).join('\n');

function shuffle(items: string[], seed: number) {
    let state = seed | 0 || 0x6d2b79f5;
    for (let index = items.length - 1; index > 0; index--) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        const other = Math.floor(((state >>> 0) / 2 ** 32) * (index + 1));
        [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
}

const extractor = (
    label: string,
    description: string,
    example: string,
    pattern: RegExp,
    tidy: (match: string) => string = (match) => match,
) =>
    transform(label, description, example, (text) => ({
        columns: ['Match'],
        rows: [...text.matchAll(pattern)].map(([match]) => ({ Match: tidy(match) })),
        empty: 'No matches in this text.',
    }));

const metrics = (
    label: string,
    description: string,
    select: (values: ReturnType<typeof textMetrics>, text: string, settings: TextSettings) => Row,
) =>
    transform(label, description, 'Hello world. Hello again!', (text, settings) => ({
        columns: ['Metric', 'Value'],
        rows: Object.entries(select(textMetrics(text), text, settings)).map(([Metric, Value]) => ({
            Metric,
            Value,
        })),
    }));

const average = (part: number, total: number) => (total ? Math.round((10 * part) / total) / 10 : 0);
const reading = (count: number, settings: TextSettings) => ({
    'Reading time': readingDuration(count, settings.readingSpeed),
    'Speaking time': readingDuration(count, settings.speakingSpeed),
});

export const textOperations = {
    'text-analyze': metrics(
        'Text analyzer',
        'Count words, characters, sentences and paragraphs, and detect the language',
        (m, text, s) => ({
            Words: m.words,
            'Unique words': m.uniqueWords,
            Characters: m.characters,
            Sentences: m.sentences,
            Paragraphs: m.paragraphs,
            Lines: m.lines,
            Language: detectLanguage(text),
            ...reading(m.words, s),
        }),
    ),
    'text-word-count': metrics('Word counter', 'Count total and unique words', (m) => ({
        Words: m.words,
        'Unique words': m.uniqueWords,
    })),
    'text-character-count': metrics(
        'Character counter',
        'Count characters with and without spaces, and UTF-8 bytes',
        (m) => ({
            Characters: m.characters,
            'Without whitespace': m.withoutWhitespace,
            'UTF-8 bytes': m.bytes,
        }),
    ),
    'text-reading-time': metrics(
        'Reading time',
        'Estimate reading and speaking time',
        (m, _, s) => ({
            Words: m.words,
            ...reading(m.words, s),
        }),
    ),
    'text-sentence-count': metrics(
        'Sentence counter',
        'Count sentences and estimate readability',
        (m, text) => ({
            Sentences: m.sentences,
            'Words per sentence': average(m.words, m.sentences),
            'Reading ease': readingEase(text, m.sentences),
        }),
    ),
    'text-paragraph-count': metrics(
        'Paragraph counter',
        'Count paragraphs and words per paragraph',
        (m) => ({
            Paragraphs: m.paragraphs,
            'Words per paragraph': average(m.words, m.paragraphs),
        }),
    ),
    'text-line-count': metrics(
        'Line counter',
        'Count lines, blank lines and the longest line',
        (m) => ({
            Lines: m.lines,
            'Blank lines': m.blankLines,
            'Longest line (code points)': m.longestLine,
        }),
    ),
    'text-duplicate-lines': clean(
        'Remove duplicate lines',
        'Keep the first copy of every repeated line',
        'duplicates',
        'one\ntwo\none',
    ),
    'text-sort-lines': transform(
        'Sort lines',
        'Sort alphabetically, naturally or by length',
        'Item 10\nItem 2',
        (text, settings) => {
            const collator = new Intl.Collator('en', { numeric: settings.order === 'natural' });
            return lines(text, (items) =>
                items.sort((a, b) => {
                    const order =
                        settings.order === 'length'
                            ? Array.from(a).length - Array.from(b).length
                            : collator.compare(a, b);
                    return settings.descending ? -order : order;
                }),
            );
        },
    ),
    'text-reverse-lines': transform(
        'Reverse lines',
        'Flip the order of lines',
        'one\ntwo',
        (text) => lines(text, (items) => items.reverse()),
    ),
    'text-empty-lines': clean(
        'Remove empty lines',
        'Delete empty and whitespace-only lines',
        'empty',
        'one\n\nthree',
    ),
    'text-shuffle-lines': transform(
        'Shuffle lines',
        'Randomize the order of lines',
        'one\ntwo\nthree',
        (text, settings) => lines(text, (items) => shuffle(items, settings.seed)),
    ),
    'text-trim-whitespace': clean(
        'Trim whitespace',
        'Remove spaces at the start and end of each line',
        'trim-lines',
        '  hello  \n world\t',
    ),
    'text-extra-spaces': clean(
        'Remove extra spaces',
        'Collapse runs of spaces or tabs into one space',
        'spaces',
        'Hello   world',
    ),
    'text-strip-tags': clean(
        'Strip HTML tags',
        'Keep the text inside HTML markup',
        'tags',
        '<p>Hi <strong>there</strong></p>',
    ),
    'text-straight-quotes': clean(
        'Smart quotes to straight',
        'Replace typographic quotes and apostrophes',
        'quotes',
        '“That’s it.”',
    ),
    'text-extract-urls': extractor(
        'Extract URLs',
        'Find web URLs in text',
        'Go to https://example.com.',
        /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi,
        (match) => {
            let value = match.replace(/[.,;:!?]+$/, '');
            if (
                value.endsWith(')') &&
                (value.match(/\)/g)?.length ?? 0) > (value.match(/\(/g)?.length ?? 0)
            )
                value = value.slice(0, -1);
            return value;
        },
    ),
    'text-extract-emails': extractor(
        'Extract emails',
        'Find email addresses in text',
        'Email team@example.com.',
        /[\w.!#$%&'*+/=?^{}|~\x60-]+@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}/gi,
    ),
    'text-extract-hashtags': extractor(
        'Extract hashtags',
        'Find hashtag tokens in text',
        '#One #Two',
        /(?<![\p{L}\p{N}_])#[\p{L}\p{M}\p{N}_]+/gu,
    ),
    'text-extract-mentions': extractor(
        'Extract mentions',
        'Find mentions in text',
        '@one and @two',
        /(?<![\p{L}\p{N}_.+-])@[\p{L}\p{M}\p{N}_]+/gu,
    ),
    'text-extract-numbers': extractor(
        'Extract numbers',
        'Find integers, decimals and signed numbers',
        'Balance: -12.5, items: 3.',
        /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi,
    ),
    'text-extract-phones': extractor(
        'Extract phone numbers',
        'Find phone numbers with optional country codes',
        'Call +1 (415) 555-2671.',
        /(?<![\w+])(?:\+?\d{1,3}[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]?\d{2,4}[ .-]?\d{3,5}(?!\w)/g,
    ),
    'text-add-line-numbers': transform(
        'Add line numbers',
        'Prefix every line with its number',
        'one\ntwo',
        (text) => lines(text, (items) => items.map((line, index) => index + 1 + '. ' + line)),
    ),
    'text-remove-line-numbers': clean(
        'Remove line numbers',
        'Remove a numeric prefix from each line',
        'numbers',
        '1. one\n2. two',
    ),
    'text-whitespace': transform(
        'Whitespace visualizer',
        'Reveal tabs, spaces, line breaks and invisible characters',
        'one\ttwo\nthree\u00a0four',
        (text) => {
            const marks: Record<string, string> = {
                ' ': '·',
                '\t': '→',
                '\n': '⏎\n',
                '\r': '␍',
                '\u00a0': '⍽',
                '\u200b': '[ZWSP]',
                '\u200c': '[ZWNJ]',
                '\u200d': '[ZWJ]',
                '\ufeff': '[BOM]',
            };
            return text.replace(/[ \t\n\r\u00a0\u200b-\u200d\ufeff]/g, (char) => marks[char]);
        },
    ),
    'text-duplicate-words': transform(
        'Duplicate word finder',
        'Find repeated words and consecutive duplicates',
        'The the first line. The second line.',
        (text) => ({
            columns: ['Word', 'Uses', 'Consecutive'],
            rows: repeatedWords(text),
            empty: 'No words repeat.',
        }),
    ),
    'text-repeated-phrases': transform(
        'Repeated phrase finder',
        'Find phrases used more than once',
        'A new day. A new start.',
        (text, settings) => ({
            columns: ['Phrase', 'Uses'],
            rows: repeatedPhrases(text, settings.phraseLength),
            empty: 'No phrases of this length repeat.',
        }),
    ),
    'text-camel-case': caseOperation('camelCase', 'camel'),
    'text-pascal-case': caseOperation('PascalCase', 'pascal'),
    'text-snake-case': caseOperation('snake_case', 'snake'),
    'text-kebab-case': caseOperation('kebab-case', 'kebab'),
    'text-slug': transform(
        'Slug generator',
        'Turn text into URL-safe slugs',
        'hello world',
        (text) => convertCase(text, 'slug'),
    ),
    'text-constant-case': caseOperation('CONSTANT_CASE', 'constant'),
    'text-dot-case': caseOperation('dot.case', 'dot'),
    'text-path-case': caseOperation('path/case', 'path'),
    'text-lowercase': caseOperation('lowercase', 'lower'),
    'text-uppercase': caseOperation('UPPERCASE', 'upper'),
    'text-title-case': caseOperation('Title Case', 'title'),
    'text-sentence-case': caseOperation('Sentence case', 'sentence'),
} satisfies Record<string, Operation>;

export type TextOperationId = keyof typeof textOperations;
export const textOperationIds = Object.keys(textOperations) as TextOperationId[];
export const isTextOperation = (task: string): task is TextOperationId =>
    Object.hasOwn(textOperations, task);
