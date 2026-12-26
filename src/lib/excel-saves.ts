import { downloadBlob } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { EXCEL_SAVE, SHEETS_WRITE, type ExcelFormat } from '@/tools/data/excel-jobs';
import { idleContext } from '@/tools/define';
import { runInWorker } from '@/tools/worker-pool';

const ENDINGS: Record<ExcelFormat, string> = {
    CSV: 'csv',
    JSON: 'json',
    SQL: 'sql',
    'Excel (.xlsx)': 'xlsx',
    'Every sheet (.zip)': 'zip',
};

export async function saveSheet(
    file: File,
    format: ExcelFormat,
    values: Record<string, unknown> = {},
    sheet = '',
) {
    const { headerRow, show, sheet: at } = values;
    const blob = await runInWorker(
        EXCEL_SAVE,
        [{ file, path: file.name }],
        { headerRow, show, sheet: at, format },
        idleContext(),
    );
    const base = file.name.replace(/\.[a-z]+$/i, '');
    const isAll = format === 'Every sheet (.zip)';
    downloadBlob(
        fileNameFor(isAll || !sheet ? base : `${base} ${sheet}`, ENDINGS[format]),
        blob as Blob,
    );
}

export async function saveAsExcel(name: string, text: string, delimiter: unknown) {
    const blob = await runInWorker(
        SHEETS_WRITE,
        { name, text, delimiter: typeof delimiter === 'string' ? delimiter : ',' },
        {},
        idleContext(),
    );
    downloadBlob(fileNameFor(name, 'xlsx'), blob as Blob);
}
