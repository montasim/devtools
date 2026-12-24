import { z } from 'zod';

import { csvLine } from '@/lib/csv-table';
import { writeJson, type JsonNode } from '@/lib/json-tree';
import type { PathFile } from '@/lib/file-paths';
import { cellText, openParquet, type ParquetInfo } from '@/lib/parquet-read';
import { encodeColumn, writeParquet, type ParquetCell } from '@/lib/parquet-write';
import { countOf } from '@/lib/text-tools';
import { delimiter, openTable, rowsOf } from '@/tools/data/csv';
import { defineTool } from '@/tools/define';
import { needFile } from '@/tools/files/report';
import { base64Of, fail, textTool } from '@/tools/dev/text-tool';

export const PARQUET_PAGE = 500;
export const PARQUET_LIMIT = 1024 ** 3;
export const PARQUET_EXPORT = 'parquet-viewer:export';

const cellOf = (node: JsonNode | undefined): ParquetCell => {
    if (!node || (node.kind === 'literal' && node.value === null)) return null;
    if (node.kind === 'string') return { text: node.value, from: 'string' };
    if (node.kind === 'number') return { text: node.raw, from: 'number' };
    if (node.kind === 'literal') return { text: String(node.value), from: 'boolean' };
    return { text: writeJson(node, 0), from: 'nested' };
};

function jsonColumns(text: string) {
    const { list } = rowsOf(text);
    const odd = list.findIndex((item) => item.kind !== 'object');
    if (odd >= 0)
        fail('Not a list of rows', `Item ${odd + 1} isn’t an object, so it has no columns.`);
    const rows = list.map((item) => new Map(item.kind === 'object' ? item.entries : []));
    const names = [...new Set(rows.flatMap((row) => [...row.keys()]))];
    if (!names.length) fail('No columns', 'The objects in the list are empty.');
    return {
        names,
        size: rows.length,
        note: 'JSON',
        cells: names.map((name) => rows.map((row) => cellOf(row.get(name)))),
    };
}

function csvColumns(text: string, chosen: string) {
    if (!text.trim())
        fail('No rows', 'Paste CSV with a line of column names, or a JSON list of objects.');
    const { grid, note } = openTable(text, chosen);
    return {
        names: grid.columns,
        size: grid.rows.length,
        note,
        cells: grid.columns.map((_, at) =>
            grid.rows.map((row): ParquetCell => (row[at] ? { text: row[at], from: 'csv' } : null)),
        ),
    };
}

const columnsOf = (text: string, chosen: string) =>
    /^\s*[[{]/.test(text) ? jsonColumns(text) : csvColumns(text, chosen);

const parquetText = textTool({
    id: 'csv-to-parquet',
    description:
        'Turn CSV or a JSON list of objects into a Parquet file with typed columns: whole numbers, decimals, true/false, dates, times and text.',
    options: {
        delimiter,
        types: z
            .enum(['detect', 'as-text'])
            .default('detect')
            .describe(
                'detect gives each column the type all its values fit; as-text keeps them all as text',
            ),
        result: z
            .enum(['columns', 'base64'])
            .default('columns')
            .describe(
                'columns lists the type of each column as CSV; base64 gives the Parquet file as Base64',
            ),
    },
    run: async (text, options) => {
        const { names, cells } = columnsOf(text, options.delimiter);
        const encoded = cells.map((column, at) =>
            encodeColumn(names[at] ?? '', column, options.types),
        );
        if (options.result === 'base64') return base64Of(await writeParquet(names, encoded));
        return [
            ['column', 'type', 'filled', 'missing'],
            ...encoded.map(({ type }, at) => {
                const missing = cells[at]?.filter((cell) => cell === null).length ?? 0;
                return [
                    names[at] ?? '',
                    type,
                    String((cells[at]?.length ?? 0) - missing),
                    String(missing),
                ];
            }),
        ]
            .map((row) => csvLine(row, ','))
            .join('\n');
    },
    summary: (_result, options, input) => {
        const { names, size, note } = columnsOf(input, options.delimiter);
        return [countOf(size, 'row'), countOf(names.length, 'column'), note];
    },
    downloads: ['Parquet'],
    api: ['csv', 'to-parquet'],
    examples: [
        [
            'id,zip,price,paid,day\n1,00123,1.20,true,2026-01-15\n2,45678,,false,2026-02-02',
            {},
            'column,type,filled,missing\nid,int64,2,0\nzip,string,2,0\nprice,double,1,1\npaid,boolean,2,0\nday,date,2,0',
        ],
    ],
});

export const csvToParquet = { ...parquetText, workerFrom: 20_000 };

export type ParquetPage = {
    name: string;
    size: number;
    info: ParquetInfo;
    start: number;
    rows: string[][];
};

export const parquetSource = (file: Blob) => ({
    byteLength: file.size,
    slice: (start: number, end?: number) => file.slice(start, end).arrayBuffer(),
});

export const parquetFile = (input: PathFile[]) => needFile(input, PARQUET_LIMIT).file;

const viewerOptions = z.object({
    row: z.number().min(1).default(1).describe('The first row to show'),
});

export const parquetViewer = defineTool<typeof viewerOptions, PathFile[], ParquetPage>({
    id: 'parquet-viewer',
    description:
        'Open a Parquet file on this device: its columns, types, compression and rows, with every row as CSV or JSON.',
    input: 'files',
    output: 'files',
    options: viewerOptions,
    run: async (input, options) => {
        const file = parquetFile(input);
        const opened = await openParquet(parquetSource(file));
        const start = Math.min(Math.floor(options.row) - 1, Math.max(0, opened.info.rows - 1));
        const rows = await opened.rows(start, start + PARQUET_PAGE);
        return {
            name: file.name,
            size: file.size,
            info: opened.info,
            start,
            rows: rows.map((row) => row.map(cellText)),
        };
    },
    summary: ({ info }) => [countOf(info.rows, 'row'), countOf(info.columns.length, 'column')],
    downloads: ['CSV', 'JSON'],
    emailText: ({ name, info }) =>
        [
            `${name} · ${countOf(info.rows, 'row')}`,
            '',
            ...info.columns.map((column) => `${column.name}: ${column.type}`),
        ].join('\n'),
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});
