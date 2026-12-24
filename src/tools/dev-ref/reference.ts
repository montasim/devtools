import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, type ToolExample } from '@/tools/define';

export type RefEntry = {
    value: string;
    name: string;
    detail: string;
    category: string;
    about?: string;
    facts: Record<string, string>;
    example?: string[];
};

export type RefList = { count: number; total: number; entries: RefEntry[] };

export type RefNoun = { one: string; many: string };

export const queryOption = (help: string) => z.string().max(200).default('').describe(help);

const textOf = (entry: RefEntry) =>
    [entry.value, entry.name, entry.detail, entry.about, ...Object.values(entry.facts)]
        .filter(Boolean)
        .join('\n')
        .toLowerCase();

function rankOf(entry: RefEntry, query: string) {
    const value = entry.value.toLowerCase();
    const name = entry.name.toLowerCase();
    if (value === query || name === query) return 0;
    if (value.startsWith(query) || name.startsWith(query)) return 1;
    if (value.includes(query) || name.includes(query)) return 2;
    return entry.detail.toLowerCase().includes(query) ? 3 : 4;
}

export function matchEntries(entries: RefEntry[], query: string) {
    const asked = query.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!asked) return entries;
    const words = asked.split(' ');
    return entries
        .filter((entry) => {
            const text = textOf(entry);
            return words.every((word) => text.includes(word));
        })
        .map((entry, at) => ({ entry, at, rank: rankOf(entry, asked) }))
        .sort((a, b) => a.rank - b.rank || a.at - b.at)
        .map(({ entry }) => entry);
}

export const listOf = (entries: RefEntry[], total: number): RefList => ({
    count: entries.length,
    total,
    entries,
});

const MOST_LINES = 200;

const lineOf = (entry: RefEntry) => `${entry.value}  ${entry.name} · ${entry.detail}`;

const everything = (entry: RefEntry) =>
    [
        lineOf(entry),
        ...(entry.about && entry.about !== entry.detail ? [entry.about] : []),
        ...Object.entries(entry.facts).map(([label, value]) => `${label}: ${value}`),
        ...(entry.example ?? []),
    ].join('\n');

export const refLines = (list: RefList, noun: RefNoun) => {
    const [first] = list.entries;
    if (!first) return `No ${noun.many} match.`;
    if (list.entries.length === 1) return everything(first);
    const shown = list.entries.slice(0, MOST_LINES);
    const left = list.count - shown.length;
    return [
        ...shown.map(lineOf),
        ...(left > 0 ? [`…and ${left.toLocaleString('en')} more`] : []),
    ].join('\n');
};

export const refSummary = (list: RefList, noun: RefNoun) => [
    countOf(list.count, noun.one, noun.many),
    ...(list.count === list.total ? [] : [`of ${list.total.toLocaleString('en')}`]),
];

export function referenceTool<Category extends string>(setup: {
    id: string;
    description: string;
    noun: RefNoun;
    help: string;
    categories: readonly [Category, ...Category[]];
    entries: RefEntry[];
    find?: (entries: RefEntry[], query: string) => RefEntry[];
    inCategory?: (entry: RefEntry, category: string) => boolean;
    api: { group: string; slug: string };
    examples: ToolExample<null, { query: string; category: Category | 'all' }, RefList>[];
}) {
    const { entries, find = matchEntries, noun } = setup;
    const inCategory = setup.inCategory ?? ((entry, category) => entry.category === category);
    const choices: [Category | 'all', ...(Category | 'all')[]] = ['all', ...setup.categories];
    const options = z.object({
        query: queryOption(setup.help),
        category: z
            .enum(choices)
            .default('all' as never)
            .describe(`Only this category: ${choices.join(', ')}`),
    });
    return defineTool<typeof options, null, RefList>({
        id: setup.id,
        description: setup.description,
        input: 'none',
        output: 'json',
        options,
        run: (_, settings) => {
            const pool =
                settings.category === 'all'
                    ? entries
                    : entries.filter((entry) => inCategory(entry, String(settings.category)));
            return listOf(find(pool, settings.query), entries.length);
        },
        summary: (list) => refSummary(list, noun),
        downloads: ['CSV', 'JSON'],
        emailText: (list) => refLines(list, noun),
        effects: 'none',
        runsIn: 'page',
        api: setup.api,
        examples: setup.examples as never,
    });
}

const probe: RefEntry[] = [
    { value: '404', name: 'Not Found', detail: 'Nothing there', category: '4xx', facts: {} },
    { value: '406', name: 'Not Acceptable', detail: 'Not found type', category: '4xx', facts: {} },
];
console.assert(
    matchEntries(probe, ' not  FOUND ')
        .map((entry) => entry.value)
        .join() === '404,406' && matchEntries(probe, 'teapot').length === 0,
    'every word must match, and names rank first',
);
