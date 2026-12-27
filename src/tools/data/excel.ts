import { z } from 'zod';

import { zip } from '@/lib/file-formats';
import type { PathFile } from '@/lib/file-paths';
import { countOf } from '@/lib/text-tools';
import {
    EXCEL_TYPE,
    readWorkbook,
    sheetTable,
    writeWorkbook,
    type OpenSheet,
    type Sheet,
} from '@/lib/workbook';
import { WORKBOOK_LIMIT } from '@/lib/workbook-types';
import { csvJson, csvToSqlInsert, openTable, writeTable } from '@/tools/data/csv';
import {
    EXCEL_FORMATS,
    SHEET_PAGE,
    type ExcelFormat,
    type SheetText,
} from '@/tools/data/excel-jobs';
import { defineTool, idleContext, optionsOf, ToolError } from '@/tools/define';
import { needFile } from '@/tools/files/report';

export type SheetPage = {
    name: string;
    size: number;
    sheets: { name: string; hidden: boolean; rows: number }[];
    sheet: number;
    columns: string[];
    start: number;
    total: number;
    rows: { line: number; cells: string[] }[];
    uncalculated: number;
};

const options = z.object({
    sheet: z.number().int().min(1).default(1).describe('The number of the sheet to show'),
    headerRow: z
        .number()
        .int()
        .min(1)
        .max(1_048_576)
        .default(1)
        .describe('The row that holds the column names; rows above it are left out'),
    show: z
        .enum(['values', 'as-formatted'])
        .default('values')
        .describe(
            'values gives full numbers and dates like 2026-01-31; as-formatted gives what Excel shows, such as $1,200 or 31-Jan',
        ),
    row: z.number().int().min(1).default(1).describe('The first row to show'),
});

type Options = z.infer<typeof options>;

let last: { key: string; sheets: Promise<Sheet[]> } | undefined;

function sheetsOf(file: File, show: Options['show']) {
    const key = [file.name, file.size, file.lastModified, show].join('|');
    if (last?.key !== key)
        last = {
            key,
            sheets: file
                .arrayBuffer()
                .then((bytes) => readWorkbook(new Uint8Array(bytes), show === 'as-formatted')),
        };
    return last.sheets;
}

const excelFile = (input: PathFile[]) => needFile(input, WORKBOOK_LIMIT).file;

export const excelViewer = defineTool<typeof options, PathFile[], SheetPage>({
    id: 'excel-viewer',
    description:
        'Open an Excel, OpenDocument or Numbers file on this device, sheet by sheet, and save a sheet as CSV, JSON, SQL or Excel, or every sheet as CSV files in a ZIP.',
    input: 'files',
    output: 'files',
    options,
    run: async (input, o) => {
        const file = excelFile(input);
        const sheets = await sheetsOf(file, o.show);
        const at = Math.min(o.sheet, sheets.length) - 1;
        const sheet = sheets[at];
        const { columns, rows }: OpenSheet = sheet
            ? sheetTable(sheet, o.headerRow)
            : { columns: [], rows: [] };
        const start = Math.min(o.row - 1, Math.max(0, rows.length - 1));
        return {
            name: file.name,
            size: file.size,
            sheets: sheets.map(({ name, hidden, rows }) => ({ name, hidden, rows: rows.length })),
            sheet: at,
            columns,
            start,
            total: rows.length,
            rows: rows.slice(start, start + SHEET_PAGE),
            uncalculated: sheet?.uncalculated ?? 0,
        };
    },
    summary: ({ sheets, total, columns, uncalculated }) => [
        countOf(sheets.length, 'sheet'),
        countOf(total, 'row'),
        countOf(columns.length, 'column'),
        ...(uncalculated ? [`${countOf(uncalculated, 'formula')} without a saved result`] : []),
    ],
    downloads: [...EXCEL_FORMATS],
    emailText: ({ name, sheets, sheet, columns, total }) =>
        [
            `${name} · ${countOf(sheets.length, 'sheet')}`,
            '',
            `${sheets[sheet]?.name ?? ''}: ${countOf(total, 'row')}`,
            ...columns,
        ].join('\n'),
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});

const csvOf = ({ columns, rows }: OpenSheet) =>
    writeTable({ columns, rows: rows.map(({ cells }) => cells) }, ',');

const tableName = (name: string) =>
    name
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '_')
        .replace(/^_+|_+$/g, '') || 'items';

const NOTHING = () =>
    new ToolError('This sheet has no rows', 'Choose another sheet, or check Header row.');

export async function saveSheet(
    input: PathFile[],
    { format, ...given }: Partial<Options> & { format: ExcelFormat },
): Promise<Blob> {
    const o = options.parse(optionsOf(options, given));
    const sheets = await sheetsOf(excelFile(input), o.show);
    if (format === 'Every sheet (.zip)') {
        const files = sheets.flatMap((sheet, at) => {
            const isOpen = at === Math.min(o.sheet, sheets.length) - 1;
            const table = sheetTable(sheet, isOpen ? o.headerRow : 1);
            return table.columns.length
                ? [{ name: sheet.name, data: new TextEncoder().encode(`${csvOf(table)}\n`) }]
                : [];
        });
        if (!files.length) throw NOTHING();
        const used = new Set<string>();
        return zip(
            files.map(({ name, data }) => {
                const base = name.replace(/[<>:"/\\|?*\p{Cc}]/gu, '_').trim() || 'sheet';
                let path = `${base}.csv`;
                for (let next = 2; used.has(path.toLowerCase()); next++)
                    path = `${base} (${next}).csv`;
                used.add(path.toLowerCase());
                return { name: path, data };
            }),
        );
    }
    const sheet = sheets[Math.min(o.sheet, sheets.length) - 1];
    const table = sheet && sheetTable(sheet, o.headerRow);
    if (!sheet || !table?.columns.length) throw NOTHING();
    if (format === 'Excel (.xlsx)')
        return new Blob(
            [
                await writeWorkbook([
                    {
                        name: sheet.name,
                        columns: table.columns,
                        rows: table.rows.map(({ cells }) => cells),
                    },
                ]),
            ],
            { type: EXCEL_TYPE },
        );
    const csv = csvOf(table);
    if (format === 'JSON')
        return new Blob([`${csvJson(csv, ',', 2)}\n`], { type: 'application/json' });
    if (format === 'SQL') {
        const text = await csvToSqlInsert.run(
            csv,
            csvToSqlInsert.options.parse({ delimiter: ',', tableName: tableName(sheet.name) }),
            idleContext(),
        );
        return new Blob([`${text}\n`], { type: 'application/sql' });
    }
    return new Blob([`${csv}\n`], { type: 'text/csv' });
}

const quoted = (cell: string) =>
    /[,;\t|"\n\r]|^\s|\s$/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;

const plainCsv = ({ columns, rows }: OpenSheet, mark: string) =>
    [columns, ...rows.map(({ cells }) => cells)]
        .map((cells) => cells.map(quoted).join(mark) || '""')
        .join('\n');

export async function readSheetTexts(file: File, mark: string): Promise<SheetText[]> {
    if (file.size > WORKBOOK_LIMIT)
        throw new ToolError(`“${file.name}” is over 50 MB`, 'Save the sheet you need as CSV.');
    const sheets = await readWorkbook(new Uint8Array(await file.arrayBuffer()));
    const texts = sheets
        .toSorted((a, b) => Number(a.hidden) - Number(b.hidden))
        .flatMap((sheet) => {
            const table = sheetTable(sheet);
            if (!table.columns.length) return [];
            const text = plainCsv(table, mark);
            const size = new TextEncoder().encode(text).length;
            return [{ name: sheet.name, text, size, hidden: sheet.hidden }];
        });
    if (!texts.length)
        throw new ToolError(`“${file.name}” has no rows`, 'Every sheet in it is empty.');
    return texts;
}

export async function writeSheet(input: { name: string; text: string; delimiter: string }) {
    const { grid } = openTable(input.text, input.delimiter);
    return new Blob(
        [await writeWorkbook([{ name: input.name, columns: grid.columns, rows: grid.rows }])],
        { type: EXCEL_TYPE },
    );
}
