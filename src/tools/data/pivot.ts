import { z } from 'zod';

import {
    findColumn,
    listOf,
    numberReader,
    orderOf,
    readDate,
    WORDS,
    type Grid,
} from '@/lib/csv-table';
import { columnsText, tidyCell } from '@/lib/table-keys';
import { countOf } from '@/lib/text-tools';
import { uniqueNames } from '@/lib/workbook';
import { delimiter, openTable, outputDelimiter, writeTable } from '@/tools/data/csv';
import { idleContext, ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

const MOST_ACROSS = 300;
const BLANK = '(blank)';

const options = {
    delimiter,
    outputDelimiter,
    mode: z
        .enum(['group', 'pivot', 'count-values', 'unpivot'])
        .default('group')
        .describe(
            'group makes one row for each value; pivot also spreads a column across the top; count-values lists how often each value appears; unpivot turns columns back into rows',
        ),
    rows: z
        .string()
        .default('')
        .describe(
            'The columns to group by, separated by commas; for unpivot, the columns that stay',
        ),
    across: z
        .string()
        .default('')
        .describe('For pivot: the column whose values become the new columns'),
    values: z
        .string()
        .default('')
        .describe('The columns to calculate, separated by commas; empty counts the rows'),
    calculate: z
        .enum(['sum', 'count', 'average', 'median', 'min', 'max', 'different'])
        .default('sum')
        .describe('What to work out from the values; different counts the different values'),
    dates: z
        .enum(['as-is', 'day', 'month', 'quarter', 'year'])
        .default('as-is')
        .describe('Put dates in the grouped columns together by day, month, quarter or year'),
    dateOrder: z
        .enum(['auto', 'day-first', 'month-first'])
        .default('auto')
        .describe('How to read dates like 03/04/2026; auto looks at the other dates in the column'),
    order: z
        .enum(['name', 'largest', 'first-seen'])
        .default('name')
        .describe('The order of the rows: by name, by the largest result, or as they first appear'),
    totals: z.boolean().default(false).describe('Add a row, and for pivot a column, with totals'),
    ignoreCaseSpaces: z
        .boolean()
        .default(false)
        .describe('Put values that differ only in capitals or extra spaces together'),
};

const schema = z.object(options);
type Options = z.infer<typeof schema>;
type Made = { grid: Grid; notes: string[]; hint?: string };

const CALCULATED: Record<Options['calculate'], string> = {
    sum: 'sum',
    count: 'count',
    average: 'average',
    median: 'median',
    min: 'min',
    max: 'max',
    different: 'different',
};

const tidy = (value: number) => String(Number(value.toPrecision(15)));

function columnsIn(grid: Grid, setting: string) {
    return listOf(setting).map((name) => {
        const at = findColumn(grid, name);
        if (at < 0)
            throw new ToolError(
                `There is no column “${name}”`,
                `The columns you can choose from are ${columnsText(grid)}.`,
            );
        return at;
    });
}

function period(iso: string, dates: Options['dates']) {
    const [year = '', month = '', day = ''] = iso.slice(0, 10).split('-');
    if (dates === 'year') return year;
    if (dates === 'quarter') return `${year}-Q${Math.ceil(Number(month) / 3)}`;
    return dates === 'month' ? `${year}-${month}` : `${year}-${month}-${day}`;
}

const SHORT_DATE = /^\d{1,2}([/.-])\d{1,2}\1(?:\d{4}|\d{2})(?!\d)/;

function unclearDates(grid: Grid, columns: number[], o: Options) {
    if (o.dates === 'as-is' || o.dateOrder !== 'auto') return [];
    const unclear = columns.reduce((sum, at) => {
        const cells = grid.rows.map((row) => (row[at] ?? '').trim());
        const order = orderOf(cells);
        return sum + cells.filter((cell) => SHORT_DATE.test(cell) && !readDate(cell, order)).length;
    }, 0);
    return unclear ? [`${countOf(unclear, 'date')} unclear: set Date order`] : [];
}

function labelsOf(grid: Grid, at: number, o: Options) {
    const order =
        o.dateOrder === 'auto' ? orderOf(grid.rows.map((row) => row[at] ?? '')) : o.dateOrder;
    const spelled = new Map<string, string>();
    return grid.rows.map((row) => {
        const cell = (row[at] ?? '').trim();
        if (!cell) return BLANK;
        const iso = o.dates === 'as-is' ? undefined : readDate(cell, order);
        if (iso) return period(iso, o.dates);
        if (!o.ignoreCaseSpaces) return cell;
        const key = tidyCell(cell);
        if (!spelled.has(key)) spelled.set(key, cell);
        return spelled.get(key) ?? cell;
    });
}

type Work = (rows: number[]) => string;

const CURRENCY = /\p{Sc}/u;

function calculator(grid: Grid, at: number, o: Options) {
    const { calculate } = o;
    const cells = grid.rows.map((row) => (row[at] ?? '').trim());
    const { read } = numberReader(cells);
    const numbers = cells.map((cell) => (cell ? read(cell) : undefined));
    const filled = cells.filter(Boolean).length;
    const known = numbers.filter((value) => value !== undefined).length;
    const isText = (calculate === 'min' || calculate === 'max') && known * 2 < filled;
    const order = orderOf(cells);
    const sortable = isText ? cells.map((cell) => readDate(cell, order) ?? cell) : [];
    const work: Work = (rows) => {
        const used = rows.filter((row) => cells[row]);
        if (calculate === 'count') return String(used.length);
        if (calculate === 'different')
            return String(
                new Set(
                    used.map((row) =>
                        o.ignoreCaseSpaces ? tidyCell(cells[row] ?? '') : cells[row],
                    ),
                ).size,
            );
        if (isText) {
            const sorted = used.toSorted((a, b) =>
                WORDS.compare(sortable[a] ?? '', sortable[b] ?? ''),
            );
            return cells[(calculate === 'min' ? sorted[0] : sorted.at(-1)) ?? -1] ?? '';
        }
        const list = used.flatMap((row) => numbers[row] ?? []);
        if (!list.length) return '';
        if (calculate === 'min') return tidy(list.reduce((a, b) => Math.min(a, b)));
        if (calculate === 'max') return tidy(list.reduce((a, b) => Math.max(a, b)));
        if (calculate === 'median') {
            const sorted = list.toSorted((a, b) => a - b);
            const middle = (sorted.length - 1) / 2;
            return tidy(((sorted[Math.floor(middle)] ?? 0) + (sorted[Math.ceil(middle)] ?? 0)) / 2);
        }
        const sum = list.reduce((total, value) => total + value, 0);
        return tidy(calculate === 'average' ? sum / list.length : sum);
    };
    const isCounted = calculate === 'count' || calculate === 'different' || isText;
    const signs = new Set(cells.flatMap((cell) => CURRENCY.exec(cell)?.[0] ?? []));
    return { work, skipped: isCounted ? 0 : filled - known, isMixed: !isCounted && signs.size > 1 };
}

function grouped(labels: string[][], size: number) {
    const groups = new Map<string, { names: string[]; rows: number[] }>();
    for (let row = 0; row < size; row++) {
        const names = labels.map((column) => column[row] ?? '');
        const key = JSON.stringify(names);
        const group = groups.get(key);
        if (group) group.rows.push(row);
        else groups.set(key, { names, rows: [row] });
    }
    return [...groups.values()];
}

const { read: readNumber } = numberReader([]);

const compareWords = (one: string, other: string) => {
    const [left, right] = [readNumber(one), readNumber(other)];
    if ((left === undefined) !== (right === undefined)) return left === undefined ? 1 : -1;
    return left !== undefined && right !== undefined && left !== right
        ? left - right
        : WORDS.compare(one, other);
};

const byName = (a: string[], b: string[]) => {
    for (const [at, name] of a.entries()) {
        const other = b[at] ?? '';
        const order = Number(name === BLANK) - Number(other === BLANK) || compareWords(name, other);
        if (order) return order;
    }
    return 0;
};

const largestFirst = (one: string, other: string) =>
    Number(!one) - Number(!other) || compareWords(other, one);

function summarize(grid: Grid, o: Options): Made {
    const rowsAt = columnsIn(grid, o.rows);
    const acrossAt = o.mode === 'pivot' ? columnsIn(grid, o.across) : [];
    const valuesAt = columnsIn(grid, o.values);
    if (acrossAt.length > 1)
        throw new ToolError('One column can go across', 'Put the others in Rows.');
    if (!rowsAt.length) return { grid, notes: [], hint: 'Type the columns to group by in Rows' };
    if (o.mode === 'pivot' && !acrossAt.length)
        return { grid, notes: [], hint: 'Type the column to spread in Across' };
    const labels = rowsAt.map((at) => labelsOf(grid, at, o));
    const spread = acrossAt.map((at) => labelsOf(grid, at, o))[0];
    const every = grid.rows.map((_, row) => row);
    const measures = valuesAt.length
        ? valuesAt.map((at) => ({
              name: `${grid.columns[at]} (${CALCULATED[o.calculate]})`,
              short: grid.columns[at] ?? '',
              ...calculator(grid, at, o),
          }))
        : [
              {
                  name: 'rows',
                  short: 'rows',
                  work: ((rows) => String(rows.length)) as Work,
                  skipped: 0,
                  isMixed: false,
              },
          ];
    const tops = spread ? [...new Set(spread)].sort((a, b) => byName([a], [b])) : [];
    if (tops.length > MOST_ACROSS)
        throw new ToolError(
            `${tops.length.toLocaleString('en')} columns are too many`,
            `“${grid.columns[acrossAt[0] ?? 0]}” has that many different values. Put it in Rows instead, or group its dates by month.`,
        );
    const cellsFor = (rows: number[]) => {
        if (!spread) return measures.map(({ work }) => work(rows));
        const parts = new Map<string, number[]>();
        for (const row of rows) {
            const top = spread[row] ?? '';
            const part = parts.get(top);
            if (part) part.push(row);
            else parts.set(top, [row]);
        }
        const cells = tops.flatMap((top) =>
            measures.map(({ work }) => (parts.has(top) ? work(parts.get(top) ?? []) : '')),
        );
        return o.totals ? [...cells, ...measures.map(({ work }) => work(rows))] : cells;
    };
    const groups = grouped(labels, grid.rows.length);
    const size = new Map(groups.map((group) => [group, measures[0]?.work(group.rows) ?? '']));
    if (o.order !== 'first-seen')
        groups.sort(
            (a, b) =>
                (o.order === 'largest' ? largestFirst(size.get(a) ?? '', size.get(b) ?? '') : 0) ||
                byName(a.names, b.names),
        );
    const headed = (top: string) =>
        measures.map(({ short }) => (measures.length > 1 ? `${top} · ${short}` : top));
    const names = rowsAt.map((at) => grid.columns[at] ?? '');
    const skipped = measures.reduce((sum, one) => sum + one.skipped, 0);
    return {
        grid: {
            columns: uniqueNames([
                ...names,
                ...(spread
                    ? [...tops.flatMap(headed), ...(o.totals ? headed('Total') : [])]
                    : measures.map(({ name }) => name)),
            ]),
            rows: [
                ...groups.map((group) => [...group.names, ...cellsFor(group.rows)]),
                ...(o.totals
                    ? [['Total', ...names.slice(1).map(() => ''), ...cellsFor(every)]]
                    : []),
            ],
        },
        notes: [
            countOf(groups.length, 'group'),
            ...(spread ? [measures.map(({ name }) => name).join(', ')] : []),
            ...unclearDates(grid, [...rowsAt, ...acrossAt], o),
            ...(skipped ? [`${countOf(skipped, 'value')} not read as numbers`] : []),
            ...(measures.some(({ isMixed }) => isMixed)
                ? ['Different currencies are treated as one']
                : []),
        ],
    };
}

function countValues(grid: Grid, o: Options): Made {
    const rowsAt = columnsIn(grid, o.rows);
    if (!rowsAt.length) return { grid, notes: [], hint: 'Type the columns to count in Rows' };
    const groups = grouped(
        rowsAt.map((at) => labelsOf(grid, at, o)),
        grid.rows.length,
    );
    if (o.order !== 'first-seen')
        groups.sort(
            (a, b) =>
                (o.order === 'largest' ? b.rows.length - a.rows.length : 0) ||
                byName(a.names, b.names),
        );
    const share = (part: number) =>
        `${Number(((part / Math.max(1, grid.rows.length)) * 100).toFixed(1))}%`;
    return {
        grid: {
            columns: uniqueNames([...rowsAt.map((at) => grid.columns[at] ?? ''), 'count', 'share']),
            rows: [
                ...groups.map(({ names, rows }) => [
                    ...names,
                    String(rows.length),
                    share(rows.length),
                ]),
                ...(o.totals
                    ? [
                          [
                              'Total',
                              ...rowsAt.slice(1).map(() => ''),
                              String(grid.rows.length),
                              '100%',
                          ],
                      ]
                    : []),
            ],
        },
        notes: [countOf(groups.length, 'different value'), ...unclearDates(grid, rowsAt, o)],
    };
}

function unpivot(grid: Grid, o: Options): Made {
    const kept = columnsIn(grid, o.rows);
    const chosen = columnsIn(grid, o.values);
    if (!kept.length) return { grid, notes: [], hint: 'Type the columns that stay in Rows' };
    const turned = chosen.length
        ? chosen
        : grid.columns.flatMap((_, at) => (kept.includes(at) ? [] : [at]));
    if (!turned.length)
        throw new ToolError(
            'Nothing to turn into rows',
            'Every column stays. Take one out of Rows.',
        );
    const left = grid.columns.filter((_, at) => !kept.includes(at) && !turned.includes(at));
    let empty = 0;
    const rows = grid.rows.flatMap((row) =>
        turned.flatMap((at) => {
            const value = row[at] ?? '';
            if (value.trim())
                return [
                    [...kept.map((column) => row[column] ?? ''), grid.columns[at] ?? '', value],
                ];
            empty++;
            return [];
        }),
    );
    return {
        grid: {
            columns: uniqueNames([...kept.map((at) => grid.columns[at] ?? ''), 'column', 'value']),
            rows,
        },
        notes: [
            `${countOf(turned.length, 'column')} turned into rows`,
            ...(empty ? [`${countOf(empty, 'empty cell')} left out`] : []),
            ...(left.length ? [`Left out: “${left.slice(0, 5).join('”, “')}”`] : []),
        ],
    };
}

function pivot(text: string, o: Options): Made {
    const { grid } = openTable(text, o.delimiter);
    if (o.mode === 'count-values') return countValues(grid, o);
    return o.mode === 'unpivot' ? unpivot(grid, o) : summarize(grid, o);
}

export const pivotTable = {
    ...textTool({
        id: 'pivot-table',
        description:
            'Summarize a CSV: sum, count, average, median, lowest or highest by one or more columns, spread a column across the top like a pivot table, count values, or turn columns back into rows.',
        options,
        run: (text, o) => writeTable(pivot(text, o).grid, o.outputDelimiter),
        summary: (_result, o, input) => {
            const { grid, notes, hint } = pivot(input, o);
            return [
                countOf(grid.rows.length, 'row'),
                countOf(grid.columns.length, 'column'),
                ...(hint ? [hint] : notes),
            ];
        },
        downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
        api: ['csv', 'pivot'],
        examples: [
            [
                'team,month,total\nA,Jan,5\nB,Jan,7\nA,Feb,1.5\nA,Jan,2',
                { rows: 'team', values: 'total' },
                'team,total (sum)\nA,8.5\nB,7',
            ],
            [
                'team,month,total\nA,2026-01-03,5\nB,2026-01-09,7\nA,2026-02-01,1.5',
                {
                    mode: 'pivot',
                    rows: 'team',
                    across: 'month',
                    values: 'total',
                    dates: 'month',
                    totals: true,
                },
                'team,2026-01,2026-02,Total\nA,5,1.5,6.5\nB,7,,7\nTotal,12,1.5,13.5',
            ],
            [
                'city,2025,2026\nOslo,4,5\nRome,6,',
                { mode: 'unpivot', rows: 'city' },
                'city,column,value\nOslo,2025,4\nOslo,2026,5\nRome,2025,6',
            ],
        ],
    }),
    workerFrom: 50_000,
};

const made = (text: string, given: Partial<Options>) =>
    pivotTable.run(text, schema.parse(given), idleContext()) as string;

console.assert(
    made('k,v\na,0.1\na,0.2\nb,x', { rows: 'k', values: 'v' }) === 'k,v (sum)\na,0.3\nb,' &&
        made('k,v\na,1\na,3\na,10', { rows: 'k', values: 'v', calculate: 'median' }) ===
            'k,v (median)\na,3' &&
        made('k,d\na,2026-02-01\na,2025-12-31', { rows: 'k', values: 'd', calculate: 'min' }) ===
            'k,d (min)\na,2025-12-31' &&
        made('k\nb\na\nb\n""', { mode: 'count-values', rows: 'k', order: 'largest' }).startsWith(
            'k,count,share\nb,2,',
        ),
    'sums don’t gather rounding errors, and dates have a first and a last',
);
