import { decodeText } from '@/lib/text-import';
import { isWorkbook, WORKBOOK_LIMIT } from '@/lib/workbook-types';
import { jsonGrid, openTable } from '@/tools/data/csv';
import type { NewTable } from '@/tools/data/database';
import { SHEETS_READ, type SheetText } from '@/tools/data/excel-jobs';
import { idleContext, ToolError } from '@/tools/define';
import { runInWorker } from '@/tools/worker-pool';

export type DatabaseFile =
    | { kind: 'database'; name: string; bytes: Uint8Array }
    | { kind: 'sql'; name: string; text: string }
    | { kind: 'tables'; name: string; tables: NewTable[] };

const MB = 1024 * 1024;
const MOST_DATABASE = 300 * MB;
const SQLITE = 'SQLite format 3\u0000';

export const DATABASE_LIMIT = 'SQLite files up to 300 MB; SQL, CSV, JSON and Excel up to 50 MB';

const csvTable = (name: string, text: string): NewTable => {
    const { columns, rows } = openTable(text, 'auto').grid;
    if (!columns.length)
        throw new ToolError(`“${name}” has no columns`, 'Add a first row with the column names.');
    return { name, columns, rows };
};

export async function readDatabaseFile(file: File): Promise<DatabaseFile> {
    const { name } = file;
    const start = await file.slice(0, SQLITE.length).text();
    if (start === SQLITE) {
        if (file.size > MOST_DATABASE)
            throw new ToolError(`“${name}” is over 300 MB`, 'Open a smaller database.');
        return { kind: 'database', name, bytes: new Uint8Array(await file.arrayBuffer()) };
    }
    if (/\.(?:db|db3|sqlite|sqlite3)$/i.test(name))
        throw new ToolError(
            `“${name}” isn’t a SQLite database`,
            'It may be encrypted, damaged or made by another program.',
        );
    if (file.size > WORKBOOK_LIMIT)
        throw new ToolError(`“${name}” is over 50 MB`, 'Split it into smaller files.');
    if (isWorkbook(name)) {
        const sheets = (await runInWorker(
            SHEETS_READ,
            { file, mark: ',' },
            {},
            idleContext(),
        )) as SheetText[];
        return {
            kind: 'tables',
            name,
            tables: sheets.map((sheet) =>
                csvTable(sheets.length > 1 ? sheet.name : name, sheet.text),
            ),
        };
    }
    const text = decodeText(new Uint8Array(await file.arrayBuffer()));
    if (text.includes('\u0000'))
        throw new ToolError(
            `“${name}” can’t be opened here`,
            'Open a SQLite, SQL, CSV, JSON or Excel file.',
        );
    if (/\.(?:csv|tsv)$/i.test(name))
        return { kind: 'tables', name, tables: [csvTable(name, text)] };
    if (/\.json$/i.test(name))
        return { kind: 'tables', name, tables: [{ name, ...jsonGrid(text).grid }] };
    return { kind: 'sql', name, text };
}
