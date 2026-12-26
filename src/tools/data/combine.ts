import { z } from 'zod';

import { findColumn, lineOf, listOf, type Grid } from '@/lib/csv-table';
import { nameFinder } from '@/lib/similar-names';
import { columnsText, keyOf, keysFor, partners, rowsByKey, tidyCell } from '@/lib/table-keys';
import { countOf } from '@/lib/text-tools';
import { uniqueNames } from '@/lib/workbook';
import { delimiter, openTable, outputDelimiter, writeTable } from '@/tools/data/csv';
import { defineTool, idleContext, ToolError } from '@/tools/define';

export const TABLE_KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'] as const;
export type TableKey = (typeof TABLE_KEYS)[number];
export type TableTexts = Partial<Record<TableKey, string>>;

const MOST_RESULT_ROWS = 1_000_000;

export type CombinedTable = { output: string; rows: number; columns: number; notes: string[] };

const options = z.object({
    mode: z
        .enum(['stack', 'join', 'fill-empty', 'update', 'similar-names', 'find-rows'])
        .default('stack')
        .describe(
            'stack puts the rows under each other; join brings in the columns of the matching rows; fill-empty completes empty cells of table 1; update changes table 1 with the values of the others; similar-names joins names spelled differently; find-rows lists the rows that hold a text',
        ),
    keyColumns: z
        .string()
        .default('')
        .describe(
            'The columns that say which rows belong together, separated by commas; email=mail when the names differ. Empty picks a column the tables share',
        ),
    keep: z
        .enum(['all-of-table-1', 'matches-only', 'every-table', 'no-match'])
        .default('all-of-table-1')
        .describe(
            'For join and similar-names: all-of-table-1 also keeps its rows without a match, matches-only drops them, every-table keeps the unmatched rows of all tables, no-match lists only the rows of table 1 without a match',
        ),
    repeats: z
        .enum(['every-match', 'first-match'])
        .default('every-match')
        .describe(
            'For join, when a key repeats in table 2: every-match gives a row for each, first-match takes only the first, like VLOOKUP',
        ),
    bring: z
        .string()
        .default('')
        .describe('For join and similar-names: the columns to bring in; empty brings them all'),
    similarity: z
        .number()
        .int()
        .min(50)
        .max(100)
        .default(80)
        .describe('For similar-names: how alike two names must be, in percent'),
    addNew: z
        .boolean()
        .default(true)
        .describe('For update: also add the rows table 1 doesn’t have'),
    findText: z.string().default('').describe('For find-rows: the text to look for in every table'),
    ignoreCaseSpaces: z
        .boolean()
        .default(true)
        .describe('Treat keys that differ only in capitals or extra spaces as the same'),
    addSource: z
        .boolean()
        .default(false)
        .describe('For stack: add a column with the table each row came from'),
    tableNames: z
        .string()
        .default('')
        .describe('The names of the tables, separated by commas, for the source column'),
    delimiter,
    outputDelimiter,
});

const MOST_SIMILAR_ROWS = 20_000;

type Options = z.infer<typeof options>;
type Table = Grid & { name: string; tab: number };
type Made = { grid: Grid; notes: string[] };

export const isTableSet = (input: unknown): input is TableTexts =>
    typeof input === 'object' &&
    input !== null &&
    Object.entries(input).every(
        ([key, text]) => TABLE_KEYS.some((known) => known === key) && typeof text === 'string',
    );

function openTables(input: unknown, o: Options): Table[] {
    const given = Array.isArray(input)
        ? Object.fromEntries(input.map((text, at) => [TABLE_KEYS[at] ?? 'more', text]))
        : input;
    if (Array.isArray(input) && input.length > TABLE_KEYS.length)
        throw new ToolError(
            'At most twelve tables',
            'Combine the first twelve, then add the others to the result.',
        );
    if (!isTableSet(given))
        throw new ToolError(
            'Two or more tables needed',
            'Send "input" as an object with "a" (table 1), "b" (table 2) and so on to "l", each a CSV text.',
        );
    const names = listOf(o.tableNames);
    const tables = TABLE_KEYS.flatMap((key, at) => {
        const text = given[key];
        const name = names[at] ?? `Table ${at + 1}`;
        if (!text?.trim()) return [];
        try {
            return [{ ...openTable(text, o.delimiter).grid, name, tab: at + 1 }];
        } catch (error) {
            if (!(error instanceof ToolError)) throw error;
            throw new ToolError(`Table ${at + 1}: ${error.message}`, error.detail);
        }
    });
    if (tables.length < 2)
        throw new ToolError('Two or more tables needed', 'Paste or open a second table.');
    return tables;
}

const freeName = (wanted: string, columns: string[]) => uniqueNames([...columns, wanted]).at(-1);

function union(tables: Table[]) {
    const columns: string[] = [];
    const places = tables.map((table) =>
        partners(table.columns, columns).map((place, from) =>
            place >= 0 ? place : columns.push(table.columns[from] ?? '') - 1,
        ),
    );
    return {
        columns,
        partial: columns.filter((_, at) => places.some((own) => !own.includes(at))).length,
        row: (table: number, cells: string[]) => {
            const row = columns.map(() => '');
            places[table]?.forEach((place, from) => {
                row[place] = cells[from] ?? '';
            });
            return row;
        },
    };
}

function stack(tables: Table[], o: Options): Made {
    const { columns, partial, row } = union(tables);
    const source = freeName('source', columns) ?? 'source';
    const rows = tables.flatMap((table, at) =>
        table.rows.map((cells) => (o.addSource ? [table.name, ...row(at, cells)] : row(at, cells))),
    );
    return {
        grid: { columns: o.addSource ? [source, ...columns] : columns, rows },
        notes: [
            `${tables.length} tables`,
            ...(partial ? [`${countOf(partial, 'column')} not in every table`] : []),
        ],
    };
}

function broughtColumns(first: Table, second: Table, keys: number[], o: Options) {
    const wanted = listOf(o.bring);
    const at = wanted.flatMap((name) => {
        const column = findColumn(second, name);
        return column >= 0 ? [column] : [];
    });
    const chosen = wanted.length
        ? at
        : second.columns.flatMap((_, column) => (keys.includes(column) ? [] : [column]));
    return {
        at: chosen,
        names: uniqueNames([
            ...first.columns,
            ...chosen.map((column) => second.columns[column] ?? ''),
        ]).slice(first.columns.length),
    };
}

function checkBring(tables: Table[], o: Options) {
    const missing = listOf(o.bring).find((name) =>
        tables.slice(1).every((table) => findColumn(table, name) < 0),
    );
    if (missing !== undefined)
        throw new ToolError(
            `There is no column “${missing}” to bring in`,
            `The columns you can bring are ${columnsText(tables[1])}.`,
        );
}

const tooMany = () =>
    new ToolError(
        'The result would be over 1,000,000 rows',
        'The key repeats in both tables, so every pair makes a row. Pick more Key columns, or set When a key repeats to First match.',
    );

function join(tables: Table[], o: Options): Made {
    const keys = keysFor(tables, o.keyColumns, o.ignoreCaseSpaces);
    checkBring(tables, o);
    const [first, ...others] = tables;
    if (!first) return { grid: { columns: [], rows: [] }, notes: [] };
    let columns = first.columns;
    let rows = first.rows.map((cells) => ({ cells, matched: true, own: true }));
    let repeated = 0;
    for (const [index, second] of others.entries()) {
        const at = keys.at[index + 1] ?? [];
        const firstAt = keys.at[0] ?? [];
        const matches = rowsByKey(second.rows, at, o.ignoreCaseSpaces);
        const brought = broughtColumns({ ...first, columns }, second, at, o);
        const used = new Set<number>();
        const next: typeof rows = [];
        for (const row of rows) {
            const key = keyOf(row.cells, firstAt, o.ignoreCaseSpaces);
            const found = (key === undefined ? undefined : matches.get(key)) ?? [];
            for (const place of found) used.add(place);
            if (found.length > 1) repeated++;
            if (o.keep === 'no-match') {
                if (!found.length) next.push({ ...row, matched: false });
                continue;
            }
            const chosen = o.repeats === 'first-match' ? found.slice(0, 1) : found;
            if (next.length + chosen.length > MOST_RESULT_ROWS) throw tooMany();
            for (const place of chosen)
                next.push({
                    ...row,
                    cells: [
                        ...row.cells,
                        ...brought.at.map((column) => second.rows[place]?.[column] ?? ''),
                    ],
                });
            if (!found.length && o.keep !== 'matches-only')
                next.push({
                    ...row,
                    matched: false,
                    cells: [...row.cells, ...brought.at.map(() => '')],
                });
        }
        if (o.keep === 'every-table')
            second.rows.forEach((cells, place) => {
                if (used.has(place)) return;
                const row = columns.map(() => '');
                firstAt.forEach((column, part) => {
                    row[column] = cells[at[part] ?? -1] ?? '';
                });
                next.push({
                    own: false,
                    matched: false,
                    cells: [...row, ...brought.at.map((column) => cells[column] ?? '')],
                });
            });
        rows = next;
        if (o.keep !== 'no-match') columns = [...columns, ...brought.names];
    }
    const alone = rows.filter((row) => row.own && !row.matched).length;
    const added = rows.filter((row) => !row.own).length;
    return {
        grid: { columns, rows: rows.map(({ cells }) => cells) },
        notes: [
            `Matched by “${keys.name}”`,
            ...(o.keep === 'matches-only' || (!alone && o.keep !== 'no-match')
                ? []
                : [`${countOf(alone, 'row')} without a match`]),
            ...(added ? [`${countOf(added, 'row')} only in the other tables`] : []),
            ...(repeated && o.keep !== 'no-match'
                ? [`${countOf(repeated, 'row')} with several matches`]
                : []),
        ],
    };
}

function amend(tables: Table[], o: Options): Made {
    const isFill = o.mode === 'fill-empty';
    const keys = keysFor(tables, o.keyColumns, o.ignoreCaseSpaces);
    const [first, ...others] = tables;
    if (!first) return { grid: { columns: [], rows: [] }, notes: [] };
    const firstAt = keys.at[0] ?? [];
    const rows = first.rows.map((row) => [...row]);
    const index = rowsByKey(rows, firstAt, o.ignoreCaseSpaces);
    const left = new Set<string>();
    const touched = new Set<string>();
    let added = 0;
    let unused = 0;
    for (const [number, second] of others.entries()) {
        const at = keys.at[number + 1] ?? [];
        const own = partners(second.columns, first.columns);
        const pairs = second.columns.flatMap((name, from) => {
            if (at.includes(from)) return [];
            const to = own[from] ?? -1;
            if (to < 0) left.add(name);
            return to < 0 || firstAt.includes(to) ? [] : [{ from, to }];
        });
        for (const cells of second.rows) {
            const key = keyOf(cells, at, o.ignoreCaseSpaces);
            const places = (key === undefined ? undefined : index.get(key)) ?? [];
            for (const place of places) {
                const row = rows[place];
                if (!row) continue;
                for (const { from, to } of pairs) {
                    const value = cells[from] ?? '';
                    const isOpen = isFill ? !row[to]?.trim() : row[to] !== value;
                    if (!value.trim() || !isOpen) continue;
                    row[to] = value;
                    touched.add(`${place}:${to}`);
                }
            }
            if (places.length) continue;
            if (isFill || !o.addNew) {
                unused++;
                continue;
            }
            const row = first.columns.map(() => '');
            firstAt.forEach((column, part) => {
                row[column] = cells[at[part] ?? -1] ?? '';
            });
            for (const { from, to } of pairs) row[to] = cells[from] ?? '';
            if (key !== undefined) index.set(key, [rows.length]);
            rows.push(row);
            added++;
        }
    }
    return {
        grid: { columns: first.columns, rows },
        notes: [
            `Matched by “${keys.name}”`,
            `${countOf(touched.size, 'cell')} ${isFill ? 'filled' : 'changed'}`,
            ...(added ? [`${countOf(added, 'row')} added`] : []),
            ...(unused ? [`${countOf(unused, 'row')} without a place in table 1`] : []),
            ...(left.size ? [`Not in table 1: “${[...left].slice(0, 5).join('”, “')}”`] : []),
        ],
    };
}

function similar(tables: Table[], o: Options): Made {
    const [first, second] = tables;
    if (!first || !second) return { grid: { columns: [], rows: [] }, notes: [] };
    if (tables.length > 2)
        throw new ToolError(
            'Similar names work on two tables',
            'Close the other tables, or join them first.',
        );
    if (Math.max(first.rows.length, second.rows.length) > MOST_SIMILAR_ROWS)
        throw new ToolError(
            'Similar names work on up to 20,000 rows a table',
            'Join by a column that is the same in both first, then compare the names that are left.',
        );
    const keys = keysFor(tables, o.keyColumns, o.ignoreCaseSpaces);
    checkBring(tables, o);
    const [firstAt = [], at = []] = keys.at;
    const nameIn = (row: string[], places: number[]) =>
        places
            .map((column) => row[column] ?? '')
            .join(' ')
            .trim();
    const find = nameFinder(second.rows.map((row) => nameIn(row, at)));
    const head = uniqueNames([...first.columns, 'match', 'similarity']);
    const brought = broughtColumns({ ...first, columns: head }, second, at, o);
    const used = new Set<number>();
    const rows: string[][] = [];
    let alone = 0;
    for (const row of first.rows) {
        const best = find(nameIn(row, firstAt));
        const isMatch = best !== undefined && Math.round(best.score * 100) >= o.similarity;
        const other = isMatch ? second.rows[best.at] : undefined;
        if (isMatch) used.add(best.at);
        else alone++;
        if (o.keep === 'no-match') {
            if (!isMatch) rows.push(row);
            continue;
        }
        if (!isMatch && o.keep === 'matches-only') continue;
        rows.push([
            ...row,
            other ? nameIn(other, at) : '',
            isMatch ? `${Math.round(best.score * 100)}%` : '',
            ...brought.at.map((column) => other?.[column] ?? ''),
        ]);
    }
    if (o.keep === 'every-table')
        second.rows.forEach((cells, place) => {
            if (used.has(place)) return;
            rows.push([
                ...first.columns.map(() => ''),
                nameIn(cells, at),
                '',
                ...brought.at.map((column) => cells[column] ?? ''),
            ]);
        });
    return {
        grid: {
            columns: o.keep === 'no-match' ? first.columns : [...head, ...brought.names],
            rows,
        },
        notes: [
            `Matched by “${keys.name}”`,
            `${countOf(first.rows.length - alone, 'row')} matched`,
            ...(alone ? [`${countOf(alone, 'row')} without a match`] : []),
        ],
    };
}

function findRows(tables: Table[], o: Options): Made {
    const { columns, row } = union(tables);
    const wanted = o.ignoreCaseSpaces ? tidyCell(o.findText) : o.findText;
    if (!wanted.trim())
        throw new ToolError(
            'What should be found?',
            'Type a word, a name or a number in Text to find.',
        );
    const hits = new Set<number>();
    const rows = tables.flatMap((table, at) => {
        return table.rows.flatMap((cells, place) => {
            const isHit = cells.some((cell) =>
                (o.ignoreCaseSpaces ? tidyCell(cell) : cell).includes(wanted),
            );
            if (!isHit) return [];
            hits.add(at);
            return [[table.name, String(lineOf(table, place)), ...row(at, cells)]];
        });
    });
    const head = uniqueNames(['source', 'line', ...columns]);
    return {
        grid: { columns: head, rows },
        notes: [`in ${hits.size} of ${countOf(tables.length, 'table')}`],
    };
}

export function combine(input: unknown, o: Options): Made {
    const tables = openTables(input, o);
    if (o.mode === 'join') return join(tables, o);
    if (o.mode === 'similar-names') return similar(tables, o);
    if (o.mode === 'find-rows') return findRows(tables, o);
    return o.mode === 'stack' ? stack(tables, o) : amend(tables, o);
}

export const combineTables = {
    ...defineTool<typeof options, TableTexts, CombinedTable>({
        id: 'combine-tables',
        description:
            'Bring two to twelve CSV tables together: stack their rows, join columns by a key like VLOOKUP, fill empty cells, update values, match names spelled differently, or find rows in all of them.',
        input: 'json',
        output: 'json',
        options,
        run: (input, o) => {
            const { grid, notes } = combine(input, o);
            return {
                output: writeTable(grid, o.outputDelimiter),
                rows: grid.rows.length,
                columns: grid.columns.length,
                notes,
            };
        },
        summary: ({ rows, columns, notes }) => [
            countOf(rows, 'row'),
            countOf(columns, 'column'),
            ...notes,
        ],
        downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
        emailText: ({ output }) => output,
        effects: 'none',
        runsIn: 'page',
        api: { group: 'csv', slug: 'combine' },
        examples: [
            {
                input: { a: 'id,city\n1,Oslo\n2,Rome', b: 'id,name\n1,Ada\n3,Cy' },
                options: { mode: 'join' },
                result: {
                    output: 'id,city,name\n1,Oslo,Ada\n2,Rome,',
                    rows: 2,
                    columns: 3,
                    notes: ['Matched by “id”', '1 row without a match'],
                },
            },
            {
                input: { a: 'day,total\nMon,5', b: 'Total,day,note\n7,Tue,late' },
                options: { addSource: true, tableNames: 'jan.csv, feb.csv' },
                result: {
                    output: 'source,day,total,note\njan.csv,Mon,5,\nfeb.csv,Tue,7,late',
                    rows: 2,
                    columns: 4,
                    notes: ['2 tables', '1 column not in every table'],
                },
            },
            {
                input: { a: 'name\nJon Smith\nZed', b: 'name,phone\n"Smith, John",555' },
                options: { mode: 'similar-names', keep: 'matches-only' },
                result: {
                    output: 'name,match,similarity,phone\nJon Smith,"Smith, John",90%,555',
                    rows: 1,
                    columns: 4,
                    notes: ['Matched by “name”', '1 row matched', '1 row without a match'],
                },
            },
        ],
    }),
    workerFrom: 50_000,
};

const made = (input: TableTexts, given: Partial<Options>) =>
    (combineTables.run(input, options.parse(given), idleContext()) as CombinedTable).output;

console.assert(
    made(
        { a: 'id,x\n1,a\n1,b\n2,c', b: 'id,x\n1,p\n1,q' },
        { mode: 'join', keep: 'matches-only' },
    ) === 'id,x,x_2\n1,a,p\n1,a,q\n1,b,p\n1,b,q' &&
        made({ a: 'id\n1\n2', b: 'id,y\n2,z\n3,w' }, { mode: 'join', keep: 'every-table' }) ===
            'id,y\n1,\n2,z\n3,w' &&
        made({ a: 'id\n1\n2', b: 'id\n2' }, { mode: 'join', keep: 'no-match' }) === 'id\n1',
    'a join gives every pair, both sides or only what is missing',
);
console.assert(
    made({ a: 'id,x,y\n1,,k\n2,b,', b: 'id,x,y\n1,a,z\n3,c,d' }, { mode: 'fill-empty' }) ===
        'id,x,y\n1,a,k\n2,b,' &&
        made({ a: 'id,x\n1,a\n2,b', b: 'x,id\nz,1\n,2\nn,3' }, { mode: 'update' }) ===
            'id,x\n1,z\n2,b\n3,n',
    'fill leaves what is there, update never empties a cell',
);
