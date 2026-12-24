import { z } from 'zod';

import { describeChar, type UnicodeEntry } from '@/lib/unicode-data';
import { countOf } from '@/lib/text-tools';
import { defineTool, idleContext, ToolError } from '@/tools/define';

const MOST = 5000;

export type UnicodeReport = { count: number; characters: UnicodeEntry[] };

const options = z.object({});

export const shownChar = (char: string) =>
    /\p{Cc}|\p{Cf}|\p{Z}/u.test(char)
        ? `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`
        : char;

export const unicodeLines = (report: UnicodeReport) =>
    report.characters
        .map(
            (entry) =>
                `${shownChar(entry.char)}  ${entry.name} · ${entry.category}${entry.block === '—' ? '' : ` · ${entry.block}`} · ${entry.htmlHex} · ${entry.js} · UTF-8 ${entry.utf8Bytes}`,
        )
        .join('\n');

export const unicodeInspector = defineTool<typeof options, string, UnicodeReport>({
    id: 'unicode-inspector',
    description:
        'Every character of the text, one by one: its name, category, block, HTML, CSS and JavaScript escapes, and UTF-8 bytes.',
    input: 'text',
    output: 'json',
    options,
    run: (text) => {
        if (!text) throw new ToolError('Nothing to inspect', 'Paste or type some characters.');
        const characters = Array.from(text);
        if (characters.length > MOST)
            throw new ToolError(
                'Too many characters',
                `Inspect at most ${MOST.toLocaleString('en')} characters at a time.`,
            );
        return { count: characters.length, characters: characters.map(describeChar) };
    },
    summary: (report) => {
        const kinds = new Set(report.characters.map((entry) => entry.category));
        return [countOf(report.count, 'character'), countOf(kinds.size, 'category', 'categories')];
    },
    downloads: ['Text', 'JSON'],
    emailText: unicodeLines,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'unicode', slug: 'inspect' },
    examples: [
        {
            input: 'é→',
            options: {},
            result: {
                count: 2,
                characters: [
                    {
                        char: 'é',
                        codepoint: 233,
                        name: 'Latin Small Letter E With Acute',
                        category: 'Letter',
                        block: 'Latin-1 Supplement',
                        htmlDecimal: '&#233;',
                        htmlHex: '&#x00E9;',
                        css: '\\00E9',
                        js: '\\u00E9',
                        utf8Bytes: 'C3 A9',
                    },
                    {
                        char: '→',
                        codepoint: 8594,
                        name: 'Rightwards Arrow',
                        category: 'Symbol',
                        block: 'Arrows',
                        htmlDecimal: '&#8594;',
                        htmlHex: '&#x2192;',
                        css: '\\2192',
                        js: '\\u2192',
                        utf8Bytes: 'E2 86 92',
                    },
                ],
            },
        },
    ],
});

for (const example of unicodeInspector.examples)
    console.assert(
        JSON.stringify(unicodeInspector.run(example.input, {}, idleContext())) ===
            JSON.stringify(example.result),
        'unicode inspector example',
    );
console.assert(
    unicodeLines({ count: 1, characters: [describeChar(' ')] }).startsWith('U+0020'),
    'invisible characters show their code',
);
