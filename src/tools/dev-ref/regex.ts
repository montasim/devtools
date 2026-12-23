import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { guardedRegex } from '@/tools/dev-ref/regex-guard';
import {
    literalSource,
    type MatchOutcome,
    type RegexMatch,
    type SplitOutcome,
} from '@/tools/dev-ref/regex-match';

const FLAGS = 'gimsuvy';
const LISTED = 200;

const patternOption = (fallback: string, help: string) =>
    z.string().max(5000).default(fallback).describe(help);

const flagsOption = z
    .string()
    .max(20)
    .default('g')
    .describe(
        'Flags together, such as gi: g every match, i ignore case, m ^ and $ at each line, s . matches line breaks, u or v Unicode, y only from the start',
    );

const groupHelp = 'Regular expression, without the slashes around it';

function checkedFlags(flags: string) {
    const asked = [...new Set(flags.replace(/[\s,]/g, ''))];
    const unknown = asked.filter((flag) => !FLAGS.includes(flag));
    if (unknown.length)
        throw new ToolError(
            `There is no flag “${unknown.join('')}”`,
            `Use any of ${[...FLAGS].join(', ')}.`,
        );
    if (asked.includes('u') && asked.includes('v'))
        throw new ToolError('u and v don’t go together', 'Keep one of the two flags.');
    return asked.join('');
}

function checkedPattern(pattern: string) {
    if (!pattern) throw new ToolError('No pattern yet', 'Type a pattern to run on the text.');
    return pattern;
}

const more = (count: number, shown: number) =>
    count > shown ? [`…and ${(count - shown).toLocaleString('en')} more`] : [];

const groupsOf = (match: RegexMatch) =>
    match.groups
        .map(({ group, name, value }) => `${name ?? group}=${value ?? '(none)'}`)
        .join(', ');

const testerOptions = z.object({
    pattern: patternOption('', groupHelp),
    flags: flagsOption,
    literal: z
        .boolean()
        .default(false)
        .describe('Search for the pattern as plain text, so . and * have no special meaning'),
    deleteMatches: z.boolean().default(false).describe('Also return the text without the matches'),
    replace: z
        .string()
        .max(5000)
        .default('')
        .describe(
            'Also return the text with each match replaced by this; $1, $<name> and $& put parts of the match back',
        ),
});

export const regexTester = defineTool<typeof testerOptions, string, MatchOutcome>({
    id: 'regex-tester',
    description:
        'Run a JavaScript regular expression on text: every match with its position, line and capture groups, and optionally the text with the matches replaced or deleted. Stops a pattern that takes over 2 seconds.',
    input: 'text',
    output: 'json',
    options: testerOptions,
    run: async (text, { pattern, flags, literal, deleteMatches, replace }, { signal }) => {
        const source = checkedPattern(pattern);
        const replacement = deleteMatches
            ? ''
            : replace
              ? literal
                  ? replace.replaceAll('$', '$$$$')
                  : replace
              : undefined;
        return (await guardedRegex(
            {
                kind: 'match',
                text,
                source: literal ? literalSource(source) : source,
                flags: checkedFlags(flags),
                ...(replacement === undefined ? {} : { replacement }),
            },
            signal,
        )) as MatchOutcome;
    },
    summary: ({ count, groups, limited }) => [
        countOf(count, 'match', 'matches'),
        ...(groups.length ? [countOf(groups.length, 'group')] : []),
        ...(limited ? ['not all listed'] : []),
    ],
    downloads: ['CSV', 'JSON'],
    emailText: ({ count, matches, replaced }) =>
        [
            countOf(count, 'match', 'matches'),
            ...matches
                .slice(0, LISTED)
                .map(
                    (match) =>
                        `Line ${match.line}: ${match.text || '(empty)'}${match.groups.length ? ` · ${groupsOf(match)}` : ''}`,
                ),
            ...more(count, Math.min(LISTED, matches.length)),
            ...(replaced === undefined ? [] : ['', replaced]),
        ].join('\n'),
    effects: 'none',
    runsIn: 'model',
    api: { group: 'regex', slug: 'test' },
    examples: [
        {
            input: 'Ada 1815\nAlan 1912',
            options: { pattern: '(?<name>[A-Z]\\w+) (\\d+)', replace: '$2 $<name>' },
            result: {
                count: 2,
                limited: false,
                groups: ['name', null],
                matches: [
                    {
                        text: 'Ada 1815',
                        index: 0,
                        line: 1,
                        groups: [
                            { group: 1, name: 'name', value: 'Ada' },
                            { group: 2, value: '1815' },
                        ],
                    },
                    {
                        text: 'Alan 1912',
                        index: 9,
                        line: 2,
                        groups: [
                            { group: 1, name: 'name', value: 'Alan' },
                            { group: 2, value: '1912' },
                        ],
                    },
                ],
                replaced: '1815 Ada\n1912 Alan',
            },
        },
    ],
});

const splitterOptions = z.object({
    pattern: patternOption(',', `${groupHelp}; the text is cut wherever it matches`),
    flags: flagsOption,
});

export const regexSplitter = defineTool<typeof splitterOptions, string, SplitOutcome>({
    id: 'regex-splitter',
    description:
        'Cut text into pieces wherever a JavaScript regular expression matches. Capture groups in the pattern are kept as pieces of their own.',
    input: 'text',
    output: 'json',
    options: splitterOptions,
    run: async (text, { pattern, flags }, { signal }) =>
        (await guardedRegex(
            { kind: 'split', text, source: checkedPattern(pattern), flags: checkedFlags(flags) },
            signal,
        )) as SplitOutcome,
    summary: ({ count, separators }) => [
        countOf(count, 'piece'),
        countOf(separators.length, 'separator'),
    ],
    downloads: ['Text', 'JSON'],
    emailText: ({ pieces }) => pieces.join('\n'),
    effects: 'none',
    runsIn: 'model',
    api: { group: 'regex', slug: 'split' },
    examples: [
        {
            input: 'tea, milk;sugar',
            options: { pattern: '[,;]\\s*' },
            result: {
                count: 3,
                limited: false,
                pieces: ['tea', 'milk', 'sugar'],
                separators: [
                    { text: ', ', index: 3 },
                    { text: ';', index: 9 },
                ],
            },
        },
    ],
});

export type ExtractedValues = {
    count: number;
    unique: number;
    limited: boolean;
    values: { value: string; match: string; line: number; index: number }[];
};

const extractorOptions = z.object({
    pattern: patternOption('\\d+', groupHelp),
    flags: flagsOption,
    group: z
        .string()
        .max(100)
        .default('0')
        .describe('What to take from each match: 0 the whole match, 1 the first group, or a name'),
});

function groupAt(group: string, names: (string | null)[]) {
    const asked = group.trim() || '0';
    const at = /^\d+$/.test(asked) ? Number(asked) : names.indexOf(asked) + 1;
    if (asked === '0' || (at > 0 && at <= names.length)) return at;
    throw new ToolError(
        `The pattern has no group ${asked}`,
        names.length
            ? `It has ${names.map((name, index) => (name ? `${index + 1} (${name})` : index + 1)).join(', ')}. Use 0 for the whole match.`
            : 'Put round brackets around the part you want, or use 0 for the whole match.',
    );
}

function valuesOf(outcome: MatchOutcome, group: string): ExtractedValues {
    const at = groupAt(group, outcome.groups);
    const name = outcome.groups[at - 1];
    const values = outcome.matches.flatMap(({ text, line, index, groups }) => {
        const value = at
            ? (groups.find(
                  (one) => (name ? one.name === name : one.group === at) && one.value !== null,
              )?.value ?? null)
            : text;
        return value === null ? [] : [{ value, match: text, line, index }];
    });
    return {
        count: values.length,
        unique: new Set(values.map(({ value }) => value)).size,
        limited: outcome.limited,
        values,
    };
}

export const regexMatchExtractor = defineTool<typeof extractorOptions, string, ExtractedValues>({
    id: 'regex-match-extractor',
    description:
        'Pull out every part of a text that matches a JavaScript regular expression, or one capture group of each match, as a list.',
    input: 'text',
    output: 'json',
    options: extractorOptions,
    run: async (text, { pattern, flags, group }, { signal }) =>
        valuesOf(
            (await guardedRegex(
                {
                    kind: 'match',
                    text,
                    source: checkedPattern(pattern),
                    flags: checkedFlags(flags),
                },
                signal,
            )) as MatchOutcome,
            group,
        ),
    summary: ({ count, unique, limited }) => [
        countOf(count, 'value'),
        `${unique.toLocaleString('en')} unique`,
        ...(limited ? ['the first 10,000 matches'] : []),
    ],
    downloads: ['Text', 'CSV', 'JSON'],
    emailText: ({ values }) => values.map(({ value }) => value).join('\n') || 'No matches.',
    effects: 'none',
    runsIn: 'model',
    api: { group: 'regex', slug: 'extract' },
    examples: [
        {
            input: 'ada@example.org\nalan@example.com',
            options: { pattern: '@(?<host>\\S+)', group: 'host' },
            result: {
                count: 2,
                unique: 2,
                limited: false,
                values: [
                    { value: 'example.org', match: '@example.org', line: 1, index: 3 },
                    { value: 'example.com', match: '@example.com', line: 2, index: 20 },
                ],
            },
        },
    ],
});
