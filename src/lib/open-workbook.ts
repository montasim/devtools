import type { NamedTable } from '@/lib/combined-tables';
import { MAX_TEXT_BYTES, readTextFile } from '@/lib/text-import';
import { isWorkbook } from '@/lib/workbook-types';
import { useOpenSheets } from '@/stores/open-sheets';
import { useToolValuesStore } from '@/stores/tool-values';
import { SHEETS_READ, type SheetText } from '@/tools/data/excel-jobs';
import { idleContext, ToolError } from '@/tools/define';
import { runInWorker } from '@/tools/worker-pool';

const TABLE_TOOLS = new Set([
    'chart-generator',
    'combine-tables',
    'compare-tables',
    'csv-analyzer',
    'csv-charts',
    'csv-cleaner',
    'csv-column-merger',
    'csv-column-splitter',
    'csv-delimiter-converter',
    'csv-studio',
    'csv-to-json',
    'csv-to-parquet',
    'csv-to-sql-insert',
    'csv-to-tsv',
    'csv-validator',
    'csv-viewer',
    'duplicate-row-finder',
    'missing-value-analyzer',
    'pivot-table',
    'sort-and-filter-data',
    'tsv-to-csv',
]);

export const TABLE_LIMIT = 'Text or Excel files up to 5 MB of text';

export const opensWorkbooks = (toolId: string | undefined) =>
    toolId !== undefined && TABLE_TOOLS.has(toolId);

export const isTooLong = ({ size }: SheetText) => size > MAX_TEXT_BYTES;

export const tooLong = ({ name }: SheetText) =>
    new ToolError(
        `The sheet “${name}” is over 5 MB as text. Open the file in Excel viewer instead.`,
        'Excel viewer opens files up to 50 MB.',
    );

async function workbookSheets(toolId: string, file: File) {
    const chosen = useToolValuesStore.getState().tools[toolId]?.delimiter;
    const mark =
        toolId === 'tsv-to-csv'
            ? '\t'
            : typeof chosen === 'string' && chosen.length === 1
              ? chosen
              : ',';
    return (await runInWorker(SHEETS_READ, { file, mark }, {}, idleContext())) as SheetText[];
}

export const sheetSpot = (toolId: string, pane = 'Input') => `${toolId}/${pane}`;

export async function tablesIn(toolId: string, file: File): Promise<NamedTable[]> {
    if (!isWorkbook(file.name)) return [{ name: file.name, text: await readTextFile(file) }];
    const every = await workbookSheets(toolId, file);
    const visible = every.filter(({ hidden }) => !hidden);
    const sheets = visible.length ? visible : every;
    const long = sheets.find(isTooLong);
    if (long) throw tooLong(long);
    return sheets.map(({ name, text }) => ({
        name: sheets.length > 1 ? `${file.name} · ${name}` : file.name,
        text,
    }));
}

export async function openWorkbook(
    toolId: string,
    spot: string,
    file: File,
    isWanted = () => true,
) {
    const sheets = await workbookSheets(toolId, file);
    const [first] = sheets;
    const shown = sheets.find((sheet) => !isTooLong(sheet));
    if (!shown) throw first ? tooLong(first) : new ToolError('No rows', 'The file is empty.');
    if (isWanted()) useOpenSheets.getState().open(spot, sheets);
    return shown.text;
}
