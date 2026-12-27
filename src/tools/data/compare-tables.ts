import { z } from 'zod';

import {
    csvLine,
    findColumn,
    lineOf,
    listOf,
    numberReader,
    type Grid,
    type NumberReader,
} from '@/lib/csv-table';
import {
    columnsText,
    keyOf,
    keysFor,
    partners,
    sharedKey,
    tidyCell,
    type Keys,
} from '@/lib/table-keys';
import { countOf } from '@/lib/text-tools';
import { uniqueNames } from '@/lib/workbook';
import { delimiter, openTable } from '@/tools/data/csv';
import { defineTool, idleContext, ToolError } from '@/tools/define';
import { isPair, type ComparePair } from '@/tools/text/compare';

const options = z.object({
    keyColumns: z
        .string()
        .default('')
        .describe(
            'The columns that name a row, separated by commas; id=ref when the names differ. Empty picks a column that names each row once, or compares whole rows',
        ),
    compareColumns: z
        .string()
        .default('')
        .describe('The columns to compare, separated by commas; empty compares every shared one'),
    tolerance: z
        .number()
        .min(0)
        .default(0)
        .describe('Numbers this close count as the same; 5 and 5.00 always do'),
    ignoreCaseSpaces: z
        .boolean()
        .default(false)
        .describe('Treat values that differ only in capitals or extra spaces as the same'),
    show: z
        .enum(['all', 'changed', 'added', 'removed'])
        .default('all')
        .describe('Which differences to list'),
    delimiter,
});

type Options = z.infer<typeof options>;

export type TableComparison = {
    identical: boolean;
    changed: number;
    added: number;
    removed: number;
    same: number;
    lines: string[];
    notes: string[];
    output: string;
};

type Row = { cells: string[]; line: number };
type Pair = { before?: Row; after?: Row };
type Column = { at: number; other: number; readers: NumberReader[] };
type Change = Pair & { kind: 'changed' | 'added' | 'removed'; at: number[] };

const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const SHOWN = 80;

const inLine = (text: string) => {
    const line = text.replace(/\s+/g, ' ').trim();
    return line.length > SHOWN ? `${line.slice(0, SHOWN)}…` : line;
};

function openSide(text: string, side: string, chosen: string) {
    try {
        return openTable(text, chosen).grid;
    } catch (error) {
        if (!(error instanceof ToolError)) throw error;
        throw new ToolError(`The ${side}: ${error.message}`, error.detail);
    }
}

function numberIn(cell: string, reader: NumberReader | undefined) {
    if (/^\s*[-+]?0\d/.test(cell) || cell.replace(/\D/g, '').length >= 16) return undefined;
    const value = reader?.read(cell) ?? (JSON_NUMBER.test(cell.trim()) ? Number(cell) : undefined);
    const money = cell.replace(/[\d\s.,'’()+\-−]/g, '').toUpperCase();
    return value === undefined ? undefined : { value, money };
}

function pairUp(a: Grid, b: Grid, keys: Keys | undefined, compared: Column[], isLoose: boolean) {
    const wholeRow = (cells: string[], side: number) =>
        compared.map(({ at, other, readers }) => {
            const cell = cells[side ? other : at] ?? '';
            const number = numberIn(cell, readers[side]);
            if (number) return `${number.value} ${number.money}`;
            return isLoose ? tidyCell(cell) : cell;
        });
    const queue = (grid: Grid, side: number) => {
        const rows = new Map<string, Row[]>();
        grid.rows.forEach((cells, place) => {
            const named = keys && keyOf(cells, keys.at[side] ?? [], isLoose);
            const key = named ?? `row ${JSON.stringify(wholeRow(cells, side))}`;
            const row = { cells, line: lineOf(grid, place) };
            const list = rows.get(key);
            if (list) list.push(row);
            else rows.set(key, [row]);
        });
        return rows;
    };
    const left = queue(a, 0);
    const right = queue(b, 1);
    const pairs: Pair[] = [];
    let repeated = 0;
    for (const [key, before] of left) {
        const after = right.get(key) ?? [];
        if (keys && !key.startsWith('row ') && (before.length > 1 || after.length > 1)) repeated++;
        before.forEach((row, at) => pairs.push({ before: row, after: after[at] }));
        after.slice(before.length).forEach((row) => pairs.push({ after: row }));
    }
    for (const [key, after] of right) {
        if (left.has(key)) continue;
        if (keys && !key.startsWith('row ') && after.length > 1) repeated++;
        after.forEach((row) => pairs.push({ after: row }));
    }
    const gone = pairs.filter(({ before }) => before);
    const fresh = pairs.filter(({ before }) => !before);
    return {
        repeated,
        pairs: [
            ...gone.sort((one, two) => (one.before?.line ?? 0) - (two.before?.line ?? 0)),
            ...fresh.sort((one, two) => (one.after?.line ?? 0) - (two.after?.line ?? 0)),
        ],
    };
}

function sameValue(from: string, to: string, readers: NumberReader[], o: Options) {
    const [left, right] = [numberIn(from, readers[0]), numberIn(to, readers[1])];
    if (!left || !right)
        return from === to || (o.ignoreCaseSpaces && tidyCell(from) === tidyCell(to));
    if (left.money && right.money && left.money !== right.money) return false;
    const slack = o.tolerance ? 1e-12 * Math.max(Math.abs(left.value), Math.abs(right.value)) : 0;
    return Math.abs(left.value - right.value) <= o.tolerance + slack;
}

function comparedColumns(a: Grid, b: Grid, keys: Keys | undefined, o: Options) {
    const wanted = listOf(o.compareColumns);
    const missing = wanted.find((name) => findColumn(a, name) < 0 || findColumn(b, name) < 0);
    if (missing !== undefined)
        throw new ToolError(
            `The column “${missing}” isn’t in both tables`,
            `The original has ${columnsText(a)}. The changed table has ${columnsText(b)}.`,
        );
    const pairs = wanted.length
        ? wanted.map((name) => ({ at: findColumn(a, name), other: findColumn(b, name) }))
        : partners(a.columns, b.columns).map((other, at) => ({ at, other }));
    return pairs
        .filter(({ at, other }) => other >= 0 && !keys?.at[0]?.includes(at))
        .map(({ at, other }) => ({
            at,
            other,
            readers: [
                numberReader(a.rows.map((row) => row[at] ?? '')),
                numberReader(b.rows.map((row) => row[other] ?? '')),
            ],
        }));
}

function aroundChange(from: string, to: string) {
    const [old, next] = [[...from], [...to]];
    const at = old.findIndex((letter, place) => letter !== next[place]);
    const start = Math.max(0, (at < 0 ? old.length : at) - 20);
    return [old, next].map((letters) => {
        const end = letters.length > start + SHOWN ? '…' : '';
        return `${start ? '…' : ''}${letters.slice(start, start + SHOWN).join('')}${end}`;
    });
}

function swapLine(lead: string, before: string, after: string) {
    const from = inLine(before);
    const to = inLine(after);
    if (from === to) {
        const [old, next] = aroundChange(before, after);
        return `~ ${lead}: ${JSON.stringify(old)} → ${JSON.stringify(next)}`;
    }
    const isPlain = from && to && !/[:→]/.test(lead + from + to);
    return isPlain
        ? `~ ${lead}: ${from} → ${to}`
        : `~ ${lead}: ${JSON.stringify(from)} → ${JSON.stringify(to)}`;
}

function rowLine(grid: Grid, cells: string[]) {
    return grid.columns
        .flatMap((name, at) => (cells[at]?.trim() ? [`${name} ${inLine(cells[at])}`] : []))
        .slice(0, 12)
        .join(' · ');
}

function compareTables(input: ComparePair, o: Options): TableComparison {
    const a = openSide(input.a, 'original', o.delimiter);
    const b = openSide(input.b, 'changed table', o.delimiter);
    const shared = sharedKey([a, b], [a, b], o.ignoreCaseSpaces);
    const keys = listOf(o.keyColumns).length
        ? keysFor([a, b], o.keyColumns, o.ignoreCaseSpaces)
        : shared?.isUnique
          ? shared
          : undefined;
    if (!keys && !shared)
        throw new ToolError(
            'The tables share no column',
            `The original has ${columnsText(a)}. The changed table has ${columnsText(b)}. Write which columns belong together in Key columns, like id=ref.`,
        );
    const compared = comparedColumns(a, b, keys, o);
    const { pairs, repeated } = pairUp(a, b, keys, compared, o.ignoreCaseSpaces);
    const changes = pairs.flatMap((pair): Change[] => {
        const { before, after } = pair;
        if (!before || !after) return [{ ...pair, kind: before ? 'removed' : 'added', at: [] }];
        const at = compared.flatMap((column, index) =>
            sameValue(
                before.cells[column.at] ?? '',
                after.cells[column.other] ?? '',
                column.readers,
                o,
            )
                ? []
                : [index],
        );
        return at.length ? [{ ...pair, kind: 'changed', at }] : [];
    });
    const count = (kind: Change['kind']) => changes.filter((change) => change.kind === kind).length;
    const listed = changes.filter((change) => o.show === 'all' || change.kind === o.show);
    const nameOf = ({ before }: Change) =>
        keys
            ? keys.at[0]
                  ?.map((column) => `${a.columns[column]} ${inLine(before?.cells[column] ?? '')}`)
                  .join(' · ')
            : `line ${before?.line}`;
    const lines = listed.flatMap((change) => {
        const { before, after, kind } = change;
        if (kind === 'added') return [`+ ${rowLine(b, after?.cells ?? [])}`];
        if (kind === 'removed') return [`− ${rowLine(a, before?.cells ?? [])}`];
        return change.at.map((index) => {
            const { at = 0, other = 0 } = compared[index] ?? {};
            return swapLine(
                `${nameOf(change)} · ${a.columns[at]}`,
                before?.cells[at] ?? '',
                after?.cells[other] ?? '',
            );
        });
    });
    const places = partners(b.columns, a.columns);
    const paired = b.columns.map((_, at) => {
        const part = keys?.at[1]?.indexOf(at) ?? -1;
        return part >= 0 ? (keys?.at[0]?.[part] ?? -1) : (places[at] ?? -1);
    });
    const fresh = paired.flatMap((place, at) => (place < 0 ? [at] : []));
    const gone = a.columns.filter((_, at) => !paired.includes(at));
    const isSameShape = !fresh.length && !gone.length;
    const head = uniqueNames([
        'change',
        'line',
        ...a.columns,
        ...fresh.map((at) => b.columns[at] ?? ''),
    ]);
    const rowOf = (label: string, row: Row, isNew: boolean) => [
        label,
        String(row.line),
        ...a.columns.map((_, at) => row.cells[isNew ? paired.indexOf(at) : at] ?? ''),
        ...fresh.map((at) => (isNew ? (row.cells[at] ?? '') : '')),
    ];
    const rows = listed.flatMap(({ before, after, kind }) => [
        ...(before ? [rowOf(kind === 'changed' ? 'before' : kind, before, false)] : []),
        ...(after ? [rowOf(kind === 'changed' ? 'after' : kind, after, true)] : []),
    ]);
    const matched = pairs.filter(({ before, after }) => before && after).length;
    return {
        identical: !changes.length && isSameShape,
        changed: count('changed'),
        added: count('added'),
        removed: count('removed'),
        same: matched - count('changed'),
        lines,
        notes: [
            keys
                ? `Rows matched by “${keys.name}”`
                : 'Whole rows compared: no column names each row',
            ...(!keys && o.tolerance ? ['Number tolerance needs a key column'] : []),
            ...(repeated ? [`${countOf(repeated, 'key')} repeated, paired in order`] : []),
            ...(gone.length ? [`Only in the original: “${gone.join('”, “')}”`] : []),
            ...(fresh.length
                ? [`Only in the changed table: “${fresh.map((at) => b.columns[at]).join('”, “')}”`]
                : []),
        ],
        output: [head, ...rows].map((row) => csvLine(row, ',')).join('\n'),
    };
}

export const compareTablesTool = {
    ...defineTool<typeof options, ComparePair, TableComparison>({
        id: 'compare-tables',
        description:
            'Compare two CSV tables row by row by a key column, whatever their order: changed cells with the old and new value, and added and removed rows. Numbers can differ by a tolerance.',
        input: 'json',
        output: 'json',
        options,
        run: (input, o) => {
            if (!isPair(input))
                throw new ToolError(
                    'Two tables needed',
                    'Send "input" as an object with "a" (the original CSV) and "b" (the changed CSV).',
                );
            if (!input.a.trim() || !input.b.trim())
                throw new ToolError('Two tables needed', 'Paste or open both tables.');
            return compareTables(input, o);
        },
        summary: ({ identical, changed, added, removed, same, notes }) => [
            ...(identical
                ? ['No differences']
                : [
                      `${changed.toLocaleString('en')} changed · ${added.toLocaleString('en')} added · ${removed.toLocaleString('en')} removed`,
                      `${countOf(same, 'row')} the same`,
                  ]),
            ...notes,
        ],
        downloads: ['CSV', 'Excel (.xlsx)', 'Text (.txt)'],
        emailText: ({ identical, lines, notes }) =>
            [...(identical ? ['No differences'] : lines), '', ...notes].join('\n'),
        effects: 'none',
        runsIn: 'page',
        api: { group: 'csv', slug: 'compare' },
        examples: [
            {
                input: {
                    a: 'id,name,total\n1,Ada,5\n2,Bo,7\n3,Cy,9',
                    b: 'id,name,total\n3,Cy,9.00\n1,Ada,6\n4,Di,1',
                },
                options: {},
                result: {
                    identical: false,
                    changed: 1,
                    added: 1,
                    removed: 1,
                    same: 1,
                    lines: [
                        '~ id 1 · total: 5 → 6',
                        '− id 2 · name Bo · total 7',
                        '+ id 4 · name Di · total 1',
                    ],
                    notes: ['Rows matched by “id”'],
                    output: 'change,line,id,name,total\nbefore,2,1,Ada,5\nafter,3,1,Ada,6\nremoved,3,2,Bo,7\nadded,4,4,Di,1',
                },
            },
            {
                input: { a: 'ref,price\nx,10.00', b: 'price,ref\n10.04,x' },
                options: { keyColumns: 'ref', tolerance: 0.05 },
                result: {
                    identical: true,
                    changed: 0,
                    added: 0,
                    removed: 0,
                    same: 1,
                    lines: [],
                    notes: ['Rows matched by “ref”'],
                    output: 'change,line,ref,price',
                },
            },
        ],
    }),
    workerFrom: 50_000,
};

const found = (a: string, b: string, given: Partial<Options> = {}) =>
    compareTablesTool.run({ a, b }, options.parse(given), idleContext()) as TableComparison;

console.assert(
    found('x,y\na,1\na,1\nb,2', 'x,y\nb,2\na,1').removed === 1 &&
        found('id,zip\n1,007', 'id,zip\n1,7').changed === 1 &&
        found('id,p\n1,"1,000"', 'id,p\n1,1000').identical &&
        found('id,p\n1,10.3', 'id,p\n1,10.2', { tolerance: 0.1 }).identical &&
        found('id,at\n1,', 'id,at\n1,10:30').lines[0] === '~ id 1 · at: "" → "10:30"',
    'repeated rows, codes, written numbers and empty values compare as a person would',
);
