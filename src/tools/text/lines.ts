import { z } from 'zod';

import {
    CLEAN_STEP_IDS,
    CLEAN_STEPS,
    cleanLines,
    showWhitespace,
    removeInvisible,
    singleSpaces,
    straightQuotes,
    stripTagLines,
    TAG,
    uniqueLines,
    whitespaceCounts,
} from '@/lib/text-lines';
import { countOf, orderText, shuffleLines, sortLines } from '@/lib/text-tools';
import { lineTool } from '@/tools/text/line-tool';

const changed = (input: string[], result: string[]) =>
    input.filter((line, index) => line !== result[index]).length;

export const textCleaner = lineTool({
    id: 'text-cleaner',
    api: ['text', 'clean'],
    description:
        'Tidy text with the steps you choose, always run in this order: strip HTML tags, straight quotes, drop line numbers, remove web addresses, remove email addresses, single spaces, trim each line, drop empty lines, drop duplicates (exact, then any case), sort A → Z, sort Z → A, sort by length, reverse order.',
    options: z.object({
        steps: z
            .array(z.enum(CLEAN_STEP_IDS))
            .default(['trim-lines', 'spaces', 'empty'])
            .describe(`The steps to apply: ${CLEAN_STEP_IDS.join(', ')}`),
    }),
    lines: (lines, options) => cleanLines(lines, options.steps),
    none: ['Nothing left', 'The steps you chose removed every line.'],
    summary: (result, options, input) =>
        `${countOf(input.length, 'line')} → ${result.length.toLocaleString('en')} · ${options.steps.length > 2 ? countOf(options.steps.length, 'step') : options.steps.map((step) => CLEAN_STEPS[step].replace(/^\p{Lu}(?=\p{Ll})/u, (first) => first.toLowerCase())).join(', ') || 'no steps'}`,
    examples: [
        {
            input: '  1. banana  \n\n2. apple\n3.   banana',
            options: { steps: ['trim-lines', 'spaces', 'empty', 'numbers', 'duplicates', 'sort'] },
            result: 'apple\nbanana',
        },
        { input: 'pear  \n\n  fig', result: 'pear\nfig' },
    ],
});

export const removeDuplicateLines = lineTool({
    id: 'remove-duplicate-lines',
    api: ['text', 'duplicate-lines'],
    description:
        'Keep the first copy of every line and remove the repeats, keeping the order. Ignore case treats lines that differ only in capitals as repeats.',
    options: z.object({
        ignoreCase: z
            .boolean()
            .default(false)
            .describe('Treat lines that differ only in capitals as the same'),
    }),
    lines: (lines, options) => uniqueLines(lines, options.ignoreCase),
    summary: (result, _, input) => `${countOf(input.length - result.length, 'duplicate')} removed`,
    examples: [
        { input: 'red\ngreen\nred\nblue\ngreen', result: 'red\ngreen\nblue' },
        { input: 'Red\nred\nRED\nblue', options: { ignoreCase: true }, result: 'Red\nblue' },
    ],
});

export const sortLinesTool = lineTool({
    id: 'sort-lines',
    description:
        'Sort lines alphabetically, naturally (2 before 10), by their numbers or by length, up or down.',
    options: z.object({
        order: z
            .enum(['alphabetical', 'natural', 'numeric', 'length'])
            .default('natural')
            .describe(
                'How lines compare: alphabetical, natural (item 2 before item 10), numeric (the first number in each line, with decimals and minus signs) or length',
            ),
        descending: z.boolean().default(false).describe('Sort Z to A, highest or longest first'),
    }),
    lines: (lines, options) => sortLines(lines, options.order, options.descending),
    summary: (result, options) =>
        `${countOf(result.length, 'line')} · ${orderText(options.order, options.descending)}`,
    examples: [
        {
            input: 'pear\nitem 10\nApple\nfig\nitem 2\nbanana',
            result: 'Apple\nbanana\nfig\nitem 2\nitem 10\npear',
        },
        {
            input: 'ccc\na\nbb',
            options: { order: 'length', descending: true },
            result: 'ccc\nbb\na',
        },
        {
            input: '-3\n1.5\n-10\n1.25\n2',
            options: { order: 'numeric' },
            result: '-10\n-3\n1.25\n1.5\n2',
        },
    ],
});

export const reverseLines = lineTool({
    id: 'reverse-lines',
    description: 'Flip the order of the lines: the last line comes first.',
    lines: (lines) => [...lines].reverse(),
    summary: (result) => `${countOf(result.length, 'line')} reversed`,
    examples: [{ input: 'first\nsecond\nthird', result: 'third\nsecond\nfirst' }],
});

export const removeEmptyLines = lineTool({
    id: 'remove-empty-lines',
    api: ['text', 'empty-lines'],
    description: 'Delete empty lines and lines with only spaces or tabs.',
    lines: (lines) => lines.filter((line) => line.trim()),
    summary: (result, _, input) => `${countOf(input.length - result.length, 'empty line')} removed`,
    examples: [{ input: 'Intro\n\n\nBody\n   \nOutro', result: 'Intro\nBody\nOutro' }],
});

export const shuffleLinesTool = lineTool({
    id: 'shuffle-lines',
    description:
        'Put the lines in a random order. The same seed always gives the same order, so a shuffle can be repeated.',
    options: z.object({
        seed: z
            .number()
            .int()
            .min(0)
            .max(4294967295)
            .default(0)
            .describe('Any whole number; the same seed gives the same order'),
    }),
    lines: (lines, options) => shuffleLines(lines, options.seed),
    summary: (result, options) => `${countOf(result.length, 'line')} · seed ${options.seed}`,
    examples: [
        { input: 'one\ntwo\nthree\nfour', options: { seed: 7 }, result: 'three\ntwo\nfour\none' },
    ],
});

export const trimWhitespace = lineTool({
    id: 'trim-whitespace',
    description: 'Remove spaces and tabs at the start and end of every line.',
    lines: (lines) => lines.map((line) => line.trim()),
    summary: (result, _, input) => `${countOf(changed(input, result), 'line')} trimmed`,
    examples: [
        {
            input: '   padded left\npadded right   \n  both  ',
            result: 'padded left\npadded right\nboth',
        },
    ],
});

export const removeExtraSpaces = lineTool({
    id: 'remove-extra-spaces',
    api: ['text', 'extra-spaces'],
    description: 'Collapse runs of spaces and tabs into one space; line breaks stay.',
    lines: (lines) => lines.map(singleSpaces),
    summary: (result, _, input) =>
        `${countOf(input.join('\n').length - result.join('\n').length, 'extra space')} removed`,
    examples: [{ input: 'too    many   spaces\nhere  too', result: 'too many spaces\nhere too' }],
});

const NUMBERED = /^\s*(?:\d+[.):|](?=\s)(?<!\d{4}:)[ \t]?|\[\d+\][ \t]?|\(\d+\)[ \t]?|\d+\t)(?=.)/;
const SPACED = /^\s*(\d+) /;

const countedWithSpaces = (lines: string[]) => {
    const numbers = lines.filter((line) => line.trim()).map((line) => SPACED.exec(line)?.[1]);
    return (
        numbers.length >= 2 &&
        numbers.every(
            (number, at) =>
                number !== undefined && (!at || Number(number) === Number(numbers[at - 1]) + 1),
        )
    );
};

console.assert(
    countedWithSpaces(['1 alpha', '2 beta', '', '3 gamma']) &&
        !countedWithSpaces(['3 apples']) &&
        !countedWithSpaces(['1 a', '3 b']) &&
        !countedWithSpaces(['1 a', 'b']),
    'line numbers with a space come off only when every line is numbered in order',
);

export const lineNumbers = lineTool({
    id: 'line-numbers',
    api: ['text', 'add-line-numbers'],
    description:
        'Put a number in front of every line, starting where you choose and followed by the separator you type, or take numbers like “1.”, “2)”, “[3]” off the start of lines.',
    options: z.object({
        mode: z.enum(['add', 'remove']).default('add').describe('Add numbers or remove them'),
        start: z.number().int().min(0).max(1e9).default(1).describe('The first number'),
        separator: z.string().max(10).default('. ').describe('What goes after each number'),
        align: z.boolean().default(false).describe('Pad the numbers so the text lines up'),
        skipEmpty: z
            .boolean()
            .default(false)
            .describe('Leave empty lines without a number and do not count them'),
    }),
    lines: (lines, options) => {
        if (options.mode === 'remove') {
            const numbering = countedWithSpaces(lines) ? SPACED : NUMBERED;
            return lines.map((line) => line.replace(numbering, ''));
        }
        const counted = options.skipEmpty
            ? lines.filter((line) => line.trim()).length
            : lines.length;
        const width = String(options.start + Math.max(0, counted - 1)).length;
        let next = options.start;
        return lines.map((line) => {
            if (options.skipEmpty && !line.trim()) return line;
            const number = String(next++);
            return `${options.align ? number.padStart(width) : number}${options.separator}${line}`;
        });
    },
    summary: (result, options, input) =>
        options.mode === 'remove'
            ? `${countOf(changed(input, result), 'number')} removed`
            : `${countOf(options.skipEmpty ? input.filter((line) => line.trim()).length : input.length, 'line')} numbered`,
    examples: [
        { input: 'alpha\nbeta\ngamma', result: '1. alpha\n2. beta\n3. gamma' },
        {
            input: 'a\n\nb\nc',
            options: { start: 9, separator: ') ', align: true, skipEmpty: true },
            result: ' 9) a\n\n10) b\n11) c',
        },
        {
            input: '1. alpha\n2) beta\n[3] gamma\n3.5 apples',
            options: { mode: 'remove' },
            result: 'alpha\nbeta\ngamma\n3.5 apples',
        },
    ],
});

export const stripHtmlTags = lineTool({
    id: 'strip-html-tags',
    api: ['text', 'strip-tags'],
    description: 'Remove HTML tags and keep the text inside them.',
    lines: stripTagLines,
    none: [
        'No text left',
        'The input only has tags, such as images or empty elements, with no text in them.',
    ],
    summary: (_, __, input) =>
        `${countOf(input.join('\n').match(TAG)?.length ?? 0, 'tag')} removed`,
    examples: [
        {
            input: '<p>Hello <b>world</b>!</p>\n<a href="/x">Link</a>',
            result: 'Hello world!\nLink',
        },
    ],
});

export const smartQuotesToStraight = lineTool({
    id: 'smart-quotes-to-straight',
    api: ['text', 'straight-quotes'],
    description: 'Turn curly quotes and apostrophes into straight ones, and … into three dots.',
    lines: (lines) => lines.map(straightQuotes),
    summary: (_, __, input) =>
        `${countOf(input.join('\n').match(/[“”„‘’‚…]/g)?.length ?? 0, 'quote')} straightened`,
    examples: [
        {
            input: '“Smart” quotes and ‘apostrophes’ — it’s done…',
            result: "\"Smart\" quotes and 'apostrophes' — it's done...",
        },
    ],
});

export const whitespaceVisualizer = lineTool({
    id: 'whitespace-visualizer',
    api: ['text', 'whitespace'],
    description:
        'Show hidden characters: · for a space, → for a tab, ⍽ for a no-break space, ¶ at each line break, and names for zero-width characters. Or remove the invisible ones and get clean text back.',
    options: z.object({
        clean: z
            .boolean()
            .default(false)
            .describe(
                'Return the text with zero-width characters removed and no-break spaces made plain',
            ),
    }),
    keepReturns: true,
    none: ['Nothing left', 'The text held only invisible characters, and they are removed.'],
    lines: (lines, options) =>
        options.clean
            ? lines.map(removeInvisible)
            : lines.map(
                  (line, index) =>
                      `${showWhitespace(line)}${index < lines.length - 1 || line.endsWith('\r') ? '¶' : ''}`,
              ),
    summary: (_, options, input) => {
        const found = whitespaceCounts(input);
        if (options.clean)
            return `${countOf(found.invisible + found.noBreak, 'character')} cleaned`;
        return [
            countOf(found.tabs, 'tab'),
            countOf(found.noBreak, 'no-break space'),
            countOf(found.trailing, 'trailing space'),
            ...(found.invisible ? [countOf(found.invisible, 'zero-width character')] : []),
        ].join(' · ');
    },
    examples: [
        {
            input: 'name:\tAda  \n  city: Dhaka\nzip:\u00a01207',
            result: 'name:→Ada··¶\n··city:·Dhaka¶\nzip:⍽1207',
        },
    ],
});
