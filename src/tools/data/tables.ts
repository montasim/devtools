import { z } from 'zod';

import { chartSvg } from '@/lib/chart-svg';
import {
    chartData,
    cleanGrid,
    completeRows,
    delimiterName,
    dropRows,
    duplicateRows,
    findColumn,
    lineOf,
    listOf,
    mergeColumns,
    missingReport,
    missingSet,
    numberNotes,
    profile,
    sortFilter,
    splitColumn,
    validate,
    type Get,
    type Grid,
} from '@/lib/csv-table';
import { countOf } from '@/lib/text-tools';
import { delimiter, openTable, outputDelimiter, readTable, writeTable } from '@/tools/data/csv';
import { ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

const off = (what: string) => z.boolean().default(false).describe(what);
const name = (what: string) => z.string().default('').describe(what);

const getter =
    (options: Record<string, unknown>): Get =>
    (key) =>
        options[key];

function known(grid: Grid, ...names: string[]) {
    const missing = names.find((column) => column.trim() && findColumn(grid, column) < 0);
    if (missing !== undefined)
        throw new ToolError(
            `There is no column “${missing.trim()}”`,
            `The columns you can choose from are ${grid.columns.slice(0, 20).join(', ')}${grid.columns.length > 20 ? '…' : ''}.`,
        );
}

const thenByOf = (options: { sortBy: string; thenBy: string }) =>
    options.sortBy.trim() ? options.thenBy : '';

const size = (grid: Pick<Grid, 'rows' | 'columns'>) =>
    `${countOf(grid.rows.length, 'row')} · ${countOf(grid.columns.length, 'column')}`;

const cleaning = {
    trim: off('Take spaces off both ends of every value'),
    dropEmpty: off('Leave out rows where every value is empty'),
    rename: name('New names: old=new, separated by commas; or one name for Column'),
    normalize: z
        .enum(['keep', 'lowercase', 'uppercase', 'number', 'boolean', 'date'])
        .default('keep')
        .describe('Write the values of Column, or of every column, in one form'),
    dateOrder: z
        .enum(['auto', 'day-first', 'month-first'])
        .default('auto')
        .describe(
            'How to read dates such as 03/04/2026; auto takes the order from the column and leaves dates it can’t be sure of',
        ),
    cleanSplit: off('Split Column into several columns'),
    deduplicate: off('Keep only the first of rows that are the same'),
    column: name('The column to normalize, split or rename'),
    splitOn: z.string().default(' ').describe('The text to split at'),
    splitPrefix: name('The start of the new column names; the old name when empty'),
    keepOriginal: off('Keep the column that was split'),
};

const sorting = {
    sortBy: name('The column to sort by; empty keeps the order'),
    descending: off('Sort from high to low'),
    thenBy: name('A second column, for rows that are equal in the first'),
    thenDescending: off('Sort the second column from high to low'),
    filterBy: name('The column to filter; empty keeps every row'),
    filter: z
        .enum([
            'contains',
            'does-not-contain',
            'equals',
            'not-equals',
            'starts-with',
            'ends-with',
            'greater-than',
            'at-least',
            'less-than',
            'at-most',
            'between',
            'empty',
            'not-empty',
            'outlier',
            'not-outlier',
        ])
        .default('contains')
        .describe(
            'Which rows to keep; an outlier is a number more than 1.5 times the interquartile range outside the quartiles',
        ),
    filterText: name(
        'What to compare the column with: text, a number, a date like 2026-01-31, or for between two of them, like 10 to 20',
    ),
    caseSensitive: off('Match capital and small letters exactly'),
    limit: z
        .number()
        .int()
        .min(0)
        .max(1_000_000)
        .default(0)
        .describe('Keep only this many rows from the top; 0 keeps all'),
};

const missingMarkers = name('Words that also count as missing, such as N/A, null, -');

const charting = {
    chartType: z
        .enum(['bar', 'line', 'histogram', 'scatter', 'pie'])
        .default('bar')
        .describe('The kind of chart'),
    chartX: name('The column for groups or the X axis; empty picks one'),
    chartY: name('The number column to draw; empty picks one'),
    bins: z.number().int().min(2).max(50).default(10).describe('Bars in a histogram'),
};

function clean(grid: Grid, options: Record<string, unknown>) {
    const column = String(options.column ?? '');
    if (options.normalize !== 'keep' || options.cleanSplit || String(options.rename ?? '').trim())
        known(grid, column);
    if (options.cleanSplit && !column.trim())
        return {
            ...cleanGrid(grid, (key) => (key === 'cleanSplit' ? false : options[key])),
            hint: 'Type a Column to split',
        };
    return { ...cleanGrid(grid, getter(options)), hint: '' };
}

const PROFILE = [
    'column',
    'type',
    'filled',
    'unique',
    'min',
    'max',
    'mean',
    'std dev',
    'outliers',
    'most common',
    'length',
];

const profileGrid = (grid: Grid, markers: string, whole?: Grid) => ({
    columns: PROFILE,
    rows: profile(grid, missingSet(markers), whole),
});

function draw(grid: Grid, options: Record<string, unknown>, markers = '', whole?: Grid) {
    known(grid, String(options.chartX ?? ''), String(options.chartY ?? ''));
    const chart = chartData(grid, getter(options), missingSet(markers), whole);
    if (chart.error || !(chart.bars.length + chart.points.length))
        throw new ToolError(
            'Nothing to draw',
            'The chart needs a column of numbers. Pick one in Chart Y.',
        );
    if (chart.kind === 'pie' && chart.bars.some((bar) => bar.value < 0))
        throw new ToolError(
            'A pie can’t show this',
            'Some totals are below zero. Use a bar chart.',
        );
    if (chart.kind === 'pie' && !chart.bars.some((bar) => bar.value > 0))
        throw new ToolError('A pie can’t show this', 'Every total is zero.');
    return chart;
}

const chartOf = (grid: Grid, options: Record<string, unknown>, markers?: string, whole?: Grid) => {
    const chart = draw(grid, options, markers, whole);
    return chartSvg(chart, chart.across, chart.up);
};

export const csvStudio = textTool({
    id: 'csv-studio',
    description: 'Clean, sort, filter, profile and chart a CSV in one place.',
    options: {
        delimiter,
        outputDelimiter,
        view: z
            .enum(['table', 'profile', 'chart'])
            .default('table')
            .describe('Show the rows, what each column holds, or a chart (SVG)'),
        ...cleaning,
        ...sorting,
        missingMarkers,
        ...charting,
    },
    run: (text, options) => {
        const cleaned = clean(openTable(text, options.delimiter).grid, options).grid;
        known(cleaned, options.sortBy, thenByOf(options), options.filterBy);
        const { grid } = sortFilter(cleaned, getter(options));
        if (options.view === 'chart')
            return chartOf(grid, options, options.missingMarkers, cleaned);
        return writeTable(
            options.view === 'profile' ? profileGrid(grid, options.missingMarkers, cleaned) : grid,
            options.outputDelimiter,
        );
    },
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        const cleaned = clean(grid, options);
        const { grid: kept, hint } = sortFilter(cleaned.grid, getter(options));
        return [
            kept.rows.length === grid.rows.length
                ? size(kept)
                : `${kept.rows.length} of ${countOf(grid.rows.length, 'row')}`,
            note,
            ...(cleaned.hint ? [cleaned.hint] : cleaned.steps),
            ...(hint ? [hint] : []),
            ...(options.view === 'table' ? [] : numberNotes(kept, cleaned.grid)),
        ];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)', 'SVG', 'PNG'],
    api: ['csv', 'studio'],
    examples: [
        [
            'name,total\n Bo ,5\nAda,40\nAda,40\nCy,7',
            { trim: true, deduplicate: true, sortBy: 'total', descending: true },
            'name,total\nAda,40\nCy,7\nBo,5',
        ],
    ],
});

export const csvViewer = textTool({
    id: 'csv-viewer',
    description: 'Open a CSV or TSV as a table you can search.',
    options: { delimiter },
    run: (text, options) => writeTable(openTable(text, options.delimiter).grid, ','),
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        return [size(grid), note];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'view'],
    examples: [['a;b\n1;2', {}, 'a,b\n1,2']],
});

export const csvAnalyzer = textTool({
    id: 'csv-analyzer',
    description:
        'Profile each column of a CSV: its type, how much is filled, unique and most common values, lowest and highest, text lengths, and for numbers the mean, standard deviation and outliers.',
    options: { delimiter, missingMarkers },
    run: (text, options) =>
        writeTable(
            profileGrid(openTable(text, options.delimiter).grid, options.missingMarkers),
            ',',
        ),
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        return [size(grid), note, ...numberNotes(grid)];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'analyze'],
    examples: [
        [
            'id,total\nA,5\nB,\nC,40',
            {},
            'column,type,filled,unique,min,max,mean,std dev,outliers,most common,length\nid,category,100%,3,—,—,—,—,—,—,1\ntotal,number,66.7%,2,5,40,22.5,24.7487,0,—,—',
        ],
    ],
});

export const csvCleaner = textTool({
    id: 'csv-cleaner',
    description:
        'Tidy a CSV: trim spaces, drop empty and repeated rows, rename, normalize and split.',
    options: {
        delimiter,
        outputDelimiter,
        ...cleaning,
        trim: z.boolean().default(true).describe('Take spaces off both ends of every value'),
    },
    run: (text, options) =>
        writeTable(
            clean(openTable(text, options.delimiter).grid, options).grid,
            options.outputDelimiter,
        ),
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        const { steps, hint, grid: done } = clean(grid, options);
        return [size(done), ...steps, ...(hint ? [hint] : [])];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'clean'],
    examples: [
        ['name,at\n Ada , x \n,\nAda,x', { dropEmpty: true, deduplicate: true }, 'name,at\nAda,x'],
        [
            'name\nAda Lovelace',
            { cleanSplit: true, column: 'name', splitPrefix: 'part' },
            'part_1,part_2\nAda,Lovelace',
        ],
    ],
});

export const csvCharts = textTool({
    id: 'csv-charts',
    description: 'Draw a bar, line, histogram, scatter or pie chart from CSV columns, as SVG.',
    options: { delimiter, ...charting },
    run: (text, options) => chartOf(openTable(text, options.delimiter).grid, options),
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        const chart = draw(grid, options);
        return [
            chart.caption,
            countOf(chart.bars.length || chart.points.length, 'point'),
            ...numberNotes(grid),
        ];
    },
    downloads: ['PNG', 'SVG', 'CSV'],
    api: ['csv', 'chart'],
    examples: [
        [
            'team,score\nA,3\nB,5\nA,1',
            {},
            chartSvg(
                {
                    kind: 'bar',
                    bars: [
                        { label: 'A', value: 4 },
                        { label: 'B', value: 5 },
                    ],
                    points: [],
                    caption: 'Bar · score by team, summed',
                    across: 'team',
                    up: 'score',
                },
                'team',
                'score',
            ),
        ],
    ],
});

const comparing = {
    compareColumns: name(
        'The columns that make two rows the same, separated by commas; empty compares every column',
    ),
    keep: z
        .enum(['first', 'last', 'none'])
        .default('first')
        .describe('Which of the repeated rows stays; none drops them all'),
    ignoreCaseSpaces: off('Treat values that differ only in capitals or extra spaces as the same'),
};

function repeats(grid: Grid, options: Record<string, unknown>) {
    known(grid, ...listOf(options.compareColumns));
    return duplicateRows(grid, getter(options));
}

const repeated = (grid: Grid, like: Map<number, number>) => ({
    columns: ['line', 'same as line', ...grid.columns],
    rows: [...like]
        .sort(([one], [other]) => one - other)
        .map(([index, same]) => [
            String(lineOf(grid, index)),
            String(lineOf(grid, same)),
            ...(grid.rows[index] ?? []),
        ]),
});

export const duplicateRowFinder = textTool({
    id: 'duplicate-row-finder',
    description:
        'Find repeated rows of a CSV, by every column or the ones you name, or get the CSV without them.',
    options: {
        delimiter,
        outputDelimiter,
        deduplicate: z
            .boolean()
            .default(true)
            .describe('On: the CSV without repeats. Off: a list of the repeats and their lines'),
        ...comparing,
    },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        const like = repeats(grid, options);
        return writeTable(
            options.deduplicate ? dropRows(grid, like) : repeated(grid, like),
            options.outputDelimiter,
        );
    },
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        const found = repeats(grid, options).size;
        return [
            found ? countOf(found, 'repeated row') : 'No repeated rows',
            countOf(grid.rows.length - found, 'different row'),
        ];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'duplicates'],
    examples: [
        ['a,b\n1,2\n1,2\n3,4', {}, 'a,b\n1,2\n3,4'],
        ['a,b\n1,2\n1,2\n3,4', { deduplicate: false }, 'line,same as line,a,b\n3,2,1,2'],
        [
            'mail,n\nada@x.io,1\nbo@x.io,2\nAda@x.io ,3',
            { compareColumns: 'mail', keep: 'last', ignoreCaseSpaces: true },
            'mail,n\nbo@x.io,2\nAda@x.io ,3',
        ],
    ],
});

export const missingValueAnalyzer = textTool({
    id: 'missing-value-analyzer',
    description: 'Count the missing values in each column of a CSV and name their lines.',
    options: { delimiter, missingMarkers },
    run: (text, options) =>
        writeTable(
            {
                columns: ['column', 'missing', 'share', 'written as', 'lines'],
                rows: missingReport(
                    openTable(text, options.delimiter).grid,
                    missingSet(options.missingMarkers),
                ),
            },
            ',',
        ),
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        const markers = missingSet(options.missingMarkers);
        const gaps = missingReport(grid, markers);
        const total = gaps.reduce((sum, row) => sum + Number(row[1]), 0);
        return [
            total ? countOf(total, 'missing value') : 'Nothing is missing',
            `in ${gaps.filter((row) => row[1] !== '0').length} of ${countOf(grid.columns.length, 'column')}`,
            `${completeRows(grid, markers)} of ${countOf(grid.rows.length, 'row')} complete`,
        ];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'missing'],
    examples: [
        [
            'a,b\n1,\n2,N/A\n3,x',
            { missingMarkers: 'n/a' },
            'column,missing,share,written as,lines\na,0,0%,,\nb,2,66.7%,"blank, N/A",2–3',
        ],
    ],
});

export const csvColumnSplitter = textTool({
    id: 'csv-column-splitter',
    description: 'Split one column of a CSV into several, at a space, a comma or any text.',
    options: {
        delimiter,
        outputDelimiter,
        column: name('The column to split'),
        splitOn: cleaning.splitOn,
        splitPrefix: cleaning.splitPrefix,
        keepOriginal: cleaning.keepOriginal,
    },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        known(grid, options.column);
        return writeTable(splitColumn(grid, getter(options)).grid, options.outputDelimiter);
    },
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        return options.column.trim()
            ? [countOf(grid.rows.length, 'row'), splitColumn(grid, getter(options)).note]
            : [size(grid), 'Type the Column to split'];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'split-column'],
    examples: [['id,name\n1,Ada Lovelace', { column: 'name' }, 'id,name_1,name_2\n1,Ada,Lovelace']],
});

export const csvColumnMerger = textTool({
    id: 'csv-column-merger',
    description: 'Join two or more columns of a CSV into one.',
    options: {
        delimiter,
        outputDelimiter,
        mergeColumns: name('The columns to join, in order, separated by commas'),
        mergeName: z.string().default('Merged').describe('The name of the new column'),
        separator: z.string().default(' ').describe('What goes between the joined values'),
        'keep-source-columns': off('Keep the columns that were joined'),
    },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        known(grid, ...listOf(options.mergeColumns));
        return writeTable(mergeColumns(grid, getter(options)).grid, options.outputDelimiter);
    },
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        return listOf(options.mergeColumns).length
            ? [countOf(grid.rows.length, 'row'), mergeColumns(grid, getter(options)).note]
            : [size(grid), 'Add the columns to merge'];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'merge-columns'],
    examples: [
        [
            'first,last,age\nAda,Lovelace,36',
            { mergeColumns: 'first, last', mergeName: 'name' },
            'age,name\n36,Ada Lovelace',
        ],
    ],
});

export const sortAndFilterData = textTool({
    id: 'sort-and-filter-data',
    description:
        'Sort a CSV by one or two columns and keep only the rows that match: by text, number, date or range, or the outliers.',
    options: { delimiter, outputDelimiter, ...sorting },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        known(grid, options.sortBy, thenByOf(options), options.filterBy);
        return writeTable(sortFilter(grid, getter(options)).grid, options.outputDelimiter);
    },
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        const done = sortFilter(grid, getter(options));
        return [
            `${done.grid.rows.length} of ${countOf(grid.rows.length, 'row')}`,
            ...(done.hint ? [done.hint] : []),
            done.note,
        ];
    },
    downloads: ['CSV', 'TSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'sort-filter'],
    examples: [
        [
            'n,t\na,5\nb,40\nc,',
            { sortBy: 't', descending: true, filterBy: 't', filter: 'not-empty' },
            'n,t\nb,40\na,5',
        ],
        [
            'n,price\na,"1.234,50"\nb,"99,90"\nc,"450,00"',
            { sortBy: 'price', filterBy: 'price', filter: 'between', filterText: '100 to 2000' },
            'n,price\nc,"450,00"\na,"1.234,50"',
        ],
    ],
});

export const csvValidator = textTool({
    id: 'csv-validator',
    description:
        'Check a CSV: rows of the wrong length, open quotes, repeated or empty column names, and values of the wrong type.',
    options: { delimiter },
    run: (text, options) => {
        const problems = validate(readTable(text, options.delimiter).grid);
        return problems.length
            ? writeTable({ columns: ['line', 'column', 'problem'], rows: problems }, ',')
            : 'No problems found';
    },
    summary: (_result, options, input) => {
        const { grid, mark } = readTable(input, options.delimiter);
        const problems = validate(grid).length;
        return [
            problems ? countOf(problems, 'problem') : 'Valid CSV',
            size(grid),
            delimiterName(mark),
        ];
    },
    downloads: ['CSV', 'JSON', 'Excel (.xlsx)'],
    api: ['csv', 'validate'],
    examples: [
        [
            'id,name\n1,Ada\n2\n3,Bo,x',
            {},
            'line,column,problem\n3,whole row,1 value; the header has 2\n4,whole row,3 values; the header has 2',
        ],
        ['a,b\n1,2', {}, 'No problems found'],
    ],
});
