import { csvFromRows } from '@/lib/file-formats';
import { countOf } from '@/lib/text-tools';
import type { TextMark } from '@/lib/text-marks';
import type { ExtractedValues } from '@/tools/dev-ref/regex';
import type { MatchOutcome, SplitOutcome } from '@/tools/dev-ref/regex-match';

export type RegexItem = { value: string; detail: string; line?: number };
export type RegexView = {
    items: RegexItem[];
    count: number;
    marks: TextMark[];
    changed?: string;
    list: string;
    rows: string[][];
};

export const REGEX_PAGES: Record<string, { items: string; one: string; json: string }> = {
    'regex-tester': { items: 'Matches', one: 'match', json: 'Matches as JSON' },
    'regex-splitter': { items: 'Pieces', one: 'piece', json: 'Pieces as JSON' },
    'regex-match-extractor': { items: 'Values', one: 'value', json: 'Values as JSON' },
};

const spanOf = ({ index, text }: { index: number; text: string }): TextMark => [
    index,
    index + text.length,
];
const orEmpty = (text: string) => text || '(empty)';

function matchView({ count, groups, matches, replaced }: MatchOutcome): RegexView {
    return {
        count,
        items: matches.map((match) => ({
            value: orEmpty(match.text),
            line: match.line,
            detail: [
                `Line ${match.line}`,
                ...match.groups.map(
                    ({ group, name, value }) => `${name ?? `group ${group}`}: ${value ?? 'none'}`,
                ),
            ].join(' · '),
        })),
        marks: matches.map(spanOf),
        ...(replaced === undefined ? {} : { changed: replaced }),
        list: matches.map(({ text }) => text).join('\n'),
        rows: [
            ['Match', 'Line', 'Position', ...groups.map((name, at) => name ?? `Group ${at + 1}`)],
            ...matches.map(({ text, line, index, groups: parts }) => [
                text,
                String(line),
                String(index),
                ...parts.map(({ value }) => value ?? ''),
            ]),
        ],
    };
}

const splitView = ({ count, pieces, separators }: SplitOutcome): RegexView => ({
    count,
    items: pieces.map((piece, at) => ({
        value: orEmpty(piece),
        detail: `Piece ${at + 1} · ${countOf([...piece].length, 'character')}`,
    })),
    marks: separators.map(spanOf),
    list: pieces.join('\n'),
    rows: [['Piece'], ...pieces.map((piece) => [piece])],
});

const valueView = ({ count, values }: ExtractedValues): RegexView => ({
    count,
    items: values.map(({ value, line }) => ({
        value: orEmpty(value),
        detail: `Line ${line}`,
        line,
    })),
    marks: values.map(({ match, index }) => spanOf({ text: match, index })),
    list: values.map(({ value }) => value).join('\n'),
    rows: [['Value', 'Line'], ...values.map(({ value, line }) => [value, String(line)])],
});

export const regexView = (id: string, result: unknown): RegexView =>
    id === 'regex-splitter'
        ? splitView(result as SplitOutcome)
        : id === 'regex-match-extractor'
          ? valueView(result as ExtractedValues)
          : matchView(result as MatchOutcome);

export const regexCsv = (view: RegexView) => `${csvFromRows(view.rows)}\n`;
