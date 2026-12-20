import { z } from 'zod';

import { markdownLinks } from '@/lib/markdown';
import { extract, repeatedWords, type EXTRACTORS } from '@/lib/text-lines';
import { countOf, repeatedPhrases } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { lineTool } from '@/tools/text/line-tool';

const NOTE =
    'Hi team, the launch moved to Friday.\nContact ana@northwind.io or call +44 20 7946 0958.\nDocs: https://northwind.io/docs #launch @sam';

const extractor = (
    id: string,
    kind: keyof typeof EXTRACTORS,
    one: string,
    description: string,
    examples: { input: string; options?: { unique?: boolean }; result: string }[],
) =>
    lineTool({
        id,
        description,
        api: ['text', id === 'extract-phone-numbers' ? 'extract-phones' : id],
        options: z.object({
            unique: z.boolean().default(false).describe(`List each ${one} once, keeping the first`),
        }),
        lines: (lines, options) => extract(lines.join('\n'), kind, options.unique),
        summary: (result, options) =>
            `${countOf(result.length, one)}${options.unique ? ' · each once' : ''}`,
        none: [`No ${one}s found`, `The text has no ${one}s. Paste text that contains some.`],
        examples,
    });

export const extractUrls = extractor(
    'extract-urls',
    'urls',
    'URL',
    'List every web address in the text (http, https or www), one per line, without trailing punctuation.',
    [
        { input: NOTE, result: 'https://northwind.io/docs' },
        {
            input: 'See https://a.io, then https://a.io again.',
            options: { unique: true },
            result: 'https://a.io',
        },
    ],
);

export const extractEmails = extractor(
    'extract-emails',
    'emails',
    'email',
    'List every email address in the text, one per line.',
    [{ input: NOTE, result: 'ana@northwind.io' }],
);

export const extractHashtags = extractor(
    'extract-hashtags',
    'hashtags',
    'hashtag',
    'List every #hashtag in the text, one per line.',
    [{ input: NOTE, result: '#launch' }],
);

export const extractMentions = extractor(
    'extract-mentions',
    'mentions',
    'mention',
    'List every @mention in the text, one per line. Email addresses are not mentions.',
    [{ input: NOTE, result: '@sam' }],
);

export const extractNumbers = extractor(
    'extract-numbers',
    'numbers',
    'number',
    'List every number in the text, whole or decimal, with its sign, one per line.',
    [{ input: 'Order 1204 cost €38.50, a change of -2.5.', result: '1204\n38.50\n-2.5' }],
);

export const extractPhoneNumbers = extractor(
    'extract-phone-numbers',
    'phones',
    'phone number',
    'List every phone number in the text, with or without a country code, one per line.',
    [
        {
            input: 'Call +44 20 7946 0958 or +1 (415) 555-2671 after 5.',
            result: '+44 20 7946 0958\n+1 (415) 555-2671',
        },
    ],
);

export const markdownLinkExtractor = lineTool({
    id: 'markdown-link-extractor',
    api: ['markdown', 'links'],
    description:
        'List every Markdown link and image in the text: its label and where it points, one per line.',
    lines: (lines) => {
        const links = markdownLinks(lines.join('\n'));
        const width = Math.max(0, ...links.map((link) => link.label.length)) + 3;
        return links.map(
            (link) => `${link.label.padEnd(width)}${link.url}${link.image ? '   image' : ''}`,
        );
    },
    summary: (_, __, input) => {
        const links = markdownLinks(input.join('\n'));
        const relative = links.filter((link) => link.relative).length;
        return `${countOf(links.length, 'link')}${relative ? ` · ${relative} relative` : ''}`;
    },
    none: ['No links found', 'The text has no Markdown links like [label](address).'],
    examples: [
        {
            input: 'See [the docs](https://northwind.io/docs) and [pricing](/pricing).',
            result: 'the docs   https://northwind.io/docs\npricing    /pricing',
        },
    ],
});

export const duplicateWordFinder = lineTool({
    id: 'duplicate-word-finder',
    api: ['text', 'duplicate-words'],
    description:
        'Find words used more than once, how often, and where each first appears; words typed twice in a row come first. HTML tags are skipped; common words and short words can be left out.',
    options: z.object({
        ignoreCommon: z
            .boolean()
            .default(false)
            .describe('Leave out common words such as the, and, of'),
        shortest: z
            .number()
            .int()
            .min(1)
            .max(30)
            .default(1)
            .describe('Only list words with at least this many letters'),
    }),
    lines: (lines, options) => {
        const text = lines.join('\n');
        const words = repeatedWords(text, options.ignoreCommon, options.shortest);
        if (!words.length && repeatedWords(text).length)
            throw new ToolError(
                'No repeated words left',
                'Only common or short words repeat. Turn off Leave out common words or lower the shortest length to see them.',
            );
        const width = Math.max(0, ...words.map((entry) => entry.word.length)) + 3;
        return words.map(
            (entry) =>
                `${entry.word.padEnd(width)}×${entry.uses}  at word ${entry.first}${entry.next ? ` · ${countOf(entry.next, 'time')} in a row` : ''}`,
        );
    },
    summary: (result) => countOf(result.length, 'repeated word'),
    none: ['No repeated words', 'Every word in this text is used only once.'],
    examples: [
        {
            input: 'It was the the best of of times.',
            result: 'the   ×2  at word 3 · 1 time in a row\nof    ×2  at word 6 · 1 time in a row',
        },
        {
            input: 'The report and the summary: the report is long.',
            options: { ignoreCommon: true, shortest: 4 },
            result: 'report   ×2  at word 2',
        },
    ],
});

export const repeatedPhraseFinder = lineTool({
    id: 'repeated-phrase-finder',
    api: ['text', 'repeated-phrases'],
    description: 'Find phrases of a chosen number of words that appear more than once.',
    options: z.object({
        phraseLength: z
            .number()
            .int()
            .min(2)
            .max(6)
            .default(2)
            .describe('How many words each phrase has, from 2 to 6'),
    }),
    lines: (lines, options) => {
        const phrases = repeatedPhrases(lines, options.phraseLength);
        const width = Math.max(0, ...phrases.map(([phrase]) => phrase.length)) + 3;
        return phrases.map(([phrase, count]) => `${phrase.padEnd(width)}×${count}`);
    },
    summary: (result, options) =>
        `${countOf(result.length, 'phrase')} of ${options.phraseLength} words repeated`,
    none: ['No repeated phrases', 'No phrase of this length repeats. Try a shorter phrase length.'],
    examples: [
        {
            input: 'Ship it fast. We ship it fast because users want it fast.',
            options: { phraseLength: 3 },
            result: 'ship it fast   ×2',
        },
    ],
});
