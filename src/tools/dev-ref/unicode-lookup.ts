import { z } from 'zod';

import { defineTool } from '@/tools/define';
import { queryOption, refLines, refSummary, type RefList } from '@/tools/dev-ref/reference';
import {
    CHARACTER_KINDS,
    characterEntry,
    codesIn,
    findByName,
    isKind,
    nameIndex,
    type CharacterKind,
} from '@/tools/dev-ref/unicode-search';

const SHOWN = 500;
const NOUN = { one: 'character', many: 'characters' };

const options = z.object({
    query: queryOption(
        'Words from the name (rightwards arrow), the characters themselves (é→) or a code point (U+20AC, 0x20AC, \\u20AC, &#8364;). Empty lists every character in order',
    ),
    category: z
        .enum(['all', ...CHARACTER_KINDS])
        .default('all')
        .describe(`Only this category: all, ${CHARACTER_KINDS.join(', ')}`),
});

export const unicodeLookup = defineTool<typeof options, null, RefList>({
    id: 'unicode-lookup',
    description:
        'Find any Unicode character by name, code point or the character itself: its official name, category, block, UTF-8, UTF-16, HTML, CSS and JavaScript escapes. The first 500 matches are listed; count has them all.',
    input: 'none',
    output: 'json',
    options,
    run: async (_, { query, category }) => {
        const index = await nameIndex();
        const written = codesIn(query);
        const found = written ?? (query.trim() ? findByName(index, query) : index.codes);
        const kept =
            category === 'all'
                ? found
                : found.filter((code) => isKind(code, category as CharacterKind));
        return {
            count: kept.length,
            total: index.codes.length,
            entries: kept.slice(0, SHOWN).map((code) => characterEntry(index, code)),
        };
    },
    summary: (list) => refSummary(list, NOUN),
    downloads: ['CSV', 'JSON'],
    emailText: (list) => refLines(list, NOUN),
    effects: 'none',
    runsIn: 'model',
    api: { group: 'unicode', slug: 'lookup' },
    examples: [
        {
            input: null,
            options: { query: 'U+20AC' },
            result: {
                count: 1,
                total: 155063,
                entries: [
                    {
                        value: '€',
                        name: 'U+20AC',
                        detail: 'Euro sign',
                        category: 'Symbol',
                        facts: {
                            'Code point': 'U+20AC',
                            Decimal: '8364',
                            Category: 'Symbol · currency symbol (Sc)',
                            Block: 'Currency Symbols',
                            'UTF-8': 'E2 82 AC',
                            'UTF-16': '20AC',
                            HTML: '&#x20AC;',
                            CSS: '\\20AC',
                            JavaScript: '\\u20AC',
                        },
                        example: ['€'],
                    },
                ],
            },
        },
    ],
});
