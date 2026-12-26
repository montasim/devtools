import type { CellObject, WorkBook, WorkSheet } from 'xlsx';

import { decodeText } from '@/lib/text-import';
import { ToolError } from '@/tools/define';

export const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type SheetRow = { line: number; cells: string[] };
export type Sheet = { name: string; hidden: boolean; rows: SheetRow[]; uncalculated: number };
export type SheetTable = { name: string; columns: string[]; rows: string[][] };
export type OpenSheet = { columns: string[]; rows: SheetRow[] };

type Library = typeof import('xlsx');

const MOST_ROWS = 1_048_576;
const MOST_COLUMNS = 16_384;
const LONGEST_CELL = 32_767;
const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(1899, 11, 30);
const FIRST_SAFE_SERIAL = 61;

const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:(?:\.\d+)?(?:[eE][-+]\d{1,2})?|\.\d+[eE]\d{1,2})$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

const pad = (value: number, size = 2) => String(value).padStart(size, '0');

const NOT_READABLE = 'It may be damaged, or not a spreadsheet at all.';

function dateText(library: Library, value: number, is1904: boolean) {
    const at = library.SSF.parse_date_code(value, { date1904: is1904 }) as
        { y: number; m: number; d: number; H: number; M: number; S: number } | undefined;
    if (!at) return undefined;
    const time = `${pad(at.H)}:${pad(at.M)}:${pad(Math.floor(at.S))}`;
    if (value >= 0 && value < 1) return time;
    const day = `${pad(at.y, 4)}-${pad(at.m)}-${pad(at.d)}`;
    return time === '00:00:00' ? day : `${day} ${time}`;
}

function cellText(library: Library, cell: CellObject, is1904: boolean, asShown: boolean) {
    if (cell.v === undefined || cell.t === 'z') return '';
    if (asShown && cell.w !== undefined) return cell.w;
    if (cell.t === 'e') return cell.w ?? '#ERROR';
    if (cell.v instanceof Date)
        return cell.v
            .toISOString()
            .replace(/T00:00:00\.000Z$|\.000Z$/, '')
            .replace('T', ' ');
    if (typeof cell.v === 'boolean') return cell.v ? 'TRUE' : 'FALSE';
    if (typeof cell.v !== 'number') return String(cell.v);
    const format = typeof cell.z === 'string' ? cell.z : '';
    if (format && library.SSF.is_date(format)) {
        if (/\[[hms]+\]/i.test(format)) return cell.w ?? String(cell.v);
        return dateText(library, cell.v, is1904) ?? cell.w ?? String(cell.v);
    }
    if (/^0{2,}$/.test(format)) return cell.w ?? String(cell.v);
    return String(Number(cell.v.toPrecision(15)));
}

function openBook(library: Library, bytes: Uint8Array): WorkBook {
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const isOldOffice = bytes[0] === 0xd0 && bytes[1] === 0xcf;
    const isBareBiff = bytes[0] === 0x09 && (bytes[1] ?? 9) <= 8;
    const options = { dense: true, cellNF: true, cellText: true, cellHTML: false } as const;
    try {
        if (isZip || isOldOffice || isBareBiff)
            return library.read(bytes, { ...options, type: 'array' });
        const text = decodeText(bytes);
        if (!text.trim() || text.includes('\u0000')) throw new Error('not a spreadsheet');
        return library.read(text, { ...options, type: 'string', raw: true });
    } catch (error) {
        const reason = error instanceof Error ? error.message : '';
        if (/password/i.test(reason))
            throw new ToolError(
                'This file has a password',
                'Open it in Excel, remove the password, save a copy and open that here.',
            );
        throw new ToolError('This file can’t be read', NOT_READABLE);
    }
}

function rowsOf(
    library: Library,
    sheet: WorkSheet | undefined,
    is1904: boolean,
    asShown: boolean,
): Pick<Sheet, 'rows' | 'uncalculated'> {
    const data = (sheet?.['!data'] ?? []) as (CellObject | undefined)[][];
    const rows: SheetRow[] = [];
    let uncalculated = 0;
    data.forEach((row, at) => {
        const cells: string[] = [];
        row.forEach((cell, column) => {
            if (!cell) return;
            if (cell.f && cell.v === undefined) uncalculated++;
            const text = cellText(library, cell, is1904, asShown);
            if (!text) return;
            while (cells.length < column) cells.push('');
            cells[column] = text;
        });
        if (cells.some((cell) => cell.trim())) rows.push({ line: at + 1, cells });
    });
    return { rows, uncalculated };
}

export async function readWorkbook(bytes: Uint8Array, asShown = false): Promise<Sheet[]> {
    const library = await import('xlsx');
    const book = openBook(library, bytes);
    const is1904 = Boolean(book.Workbook?.WBProps?.date1904);
    const sheets = book.SheetNames.map((name, at) => ({
        name,
        hidden: Boolean(book.Workbook?.Sheets?.[at]?.Hidden),
        ...rowsOf(library, book.Sheets[name], is1904, asShown),
    }));
    if (!sheets.length) throw new ToolError('This file can’t be read', NOT_READABLE);
    return sheets;
}

export function uniqueNames(given: string[], size = given.length) {
    const used = new Set<string>();
    return Array.from({ length: size }, (_, at) => {
        const wanted = given[at]?.trim() || `column_${at + 1}`;
        let name = wanted;
        for (let next = 2; used.has(name); next++) name = `${wanted}_${next}`;
        used.add(name);
        return name;
    });
}

export function sheetTable(sheet: Sheet, headerRow = 1): OpenSheet {
    const [header, ...body] = sheet.rows.filter(({ line }) => line >= headerRow);
    if (!header) return { columns: [], rows: [] };
    const width = [header, ...body].reduce((most, row) => Math.max(most, row.cells.length), 0);
    const used = Array.from({ length: width }, () => false);
    for (const { cells } of [header, ...body])
        cells.forEach((cell, at) => {
            if (cell.trim()) used[at] = true;
        });
    const kept = used.flatMap((isUsed, at) => (isUsed ? [at] : []));
    return {
        columns: uniqueNames(kept.map((at) => header.cells[at] ?? '')),
        rows: body.map(({ line, cells }) => ({ line, cells: kept.map((at) => cells[at] ?? '') })),
    };
}

function sheetNames(given: string[]) {
    const used = new Set<string>();
    return given.map((name, at) => {
        const clean =
            name
                .replace(/[[\]:*?/\\]/g, ' ')
                .replace(/^[\s']+/, '')
                .slice(0, 31)
                .replace(/[\s']+$/, '') || `Sheet${at + 1}`;
        let next = clean;
        for (let count = 2; used.has(next.toLowerCase()); count++)
            next = `${clean.slice(0, 31 - ` (${count})`.length)} (${count})`;
        used.add(next.toLowerCase());
        return next;
    });
}

function serialOf(text: string) {
    const [, year, month, day, hour = '0', minute = '0', second = '0'] = DATE.exec(text) ?? [];
    if (!year) return undefined;
    const at = Date.UTC(Number(year), Number(month) - 1, Number(day));
    const isReal = new Date(at).toISOString().slice(0, 10) === `${year}-${month}-${day}`;
    const [hours, minutes, seconds] = [Number(hour), Number(minute), Number(second)];
    if (!isReal || hours > 23 || minutes > 59 || seconds > 59) return undefined;
    const serial = (at - FIRST_DAY) / DAY_MS;
    return serial < FIRST_SAFE_SERIAL
        ? undefined
        : serial + (hours * 3600 + minutes * 60 + seconds) / 86_400;
}

const isPlainNumber = (cell: string) =>
    JSON_NUMBER.test(cell) && cell.replace(/[eE].*$|\D/g, '').length < 16;

type CellKind = 'text' | 'number' | 'date' | 'yesno';

function kindOf(cells: string[]): CellKind {
    const filled = cells.map((cell) => cell.trim()).filter(Boolean);
    if (!filled.length) return 'text';
    if (filled.every(isPlainNumber)) return 'number';
    if (filled.every((cell) => serialOf(cell) !== undefined)) return 'date';
    return filled.every((cell) => /^(?:true|false)$/i.test(cell)) ? 'yesno' : 'text';
}

function cellFor(text: string, kind: CellKind): CellObject | undefined {
    const value = text.trim();
    if (!text || (!value && kind !== 'text')) return undefined;
    if (kind === 'number') return { t: 'n', v: Number(value) };
    if (kind === 'yesno') return { t: 'b', v: value.toLowerCase() === 'true' };
    if (kind === 'date')
        return {
            t: 'n',
            v: serialOf(value),
            z: value.length > 10 ? 'yyyy-mm-dd hh:mm:ss' : 'yyyy-mm-dd',
        };
    return { t: 's', v: text };
}

const widthOf = (name: string, rows: string[][], column: number) =>
    Math.min(
        60,
        rows
            .slice(0, 500)
            .reduce(
                (most, row) => Math.max(most, (row[column] ?? '').length),
                Math.max(8, name.length),
            ) + 2,
    );

export async function writeWorkbook(tables: SheetTable[]): Promise<Uint8Array<ArrayBuffer>> {
    const library = await import('xlsx');
    const book = library.utils.book_new();
    const names = sheetNames(tables.map(({ name }) => name));
    for (const [at, { columns, rows }] of tables.entries()) {
        if (rows.length >= MOST_ROWS || columns.length > MOST_COLUMNS)
            throw new ToolError(
                'Too big for one Excel sheet',
                'Excel holds 1,048,576 rows and 16,384 columns. Download it as CSV instead.',
            );
        const kinds = columns.map((_, column) => kindOf(rows.map((row) => row[column] ?? '')));
        const data = [
            columns.map((name) => cellFor(name, 'text')),
            ...rows.map((row) =>
                columns.map((_, column) => cellFor(row[column] ?? '', kinds[column] ?? 'text')),
            ),
        ];
        const long = data.findIndex((row) =>
            row.some((cell) => typeof cell?.v === 'string' && cell.v.length > LONGEST_CELL),
        );
        if (long >= 0)
            throw new ToolError(
                `Row ${long + 1} has a value too long for Excel`,
                'An Excel cell holds 32,767 characters. Download it as CSV instead.',
            );
        const sheet = {
            '!data': data,
            '!ref': library.utils.encode_range(
                { r: 0, c: 0 },
                { r: rows.length, c: Math.max(0, columns.length - 1) },
            ),
            '!cols': columns.map((name, column) => ({ wch: widthOf(name, rows, column) })),
        } as unknown as WorkSheet;
        library.utils.book_append_sheet(book, sheet, names[at]);
    }
    return new Uint8Array(
        library.write(book, {
            type: 'array',
            bookType: 'xlsx',
            compression: true,
        }) as ArrayBuffer,
    );
}

console.assert(
    uniqueNames(['id', '', 'id', ' id ']).join() === 'id,column_2,id_2,id_3' &&
        sheetNames(['a/b', 'A b', '', 'x'.repeat(40)]).join() ===
            `a b,A b (2),Sheet3,${'x'.repeat(31)}`,
    'columns and sheets get names a program accepts',
);
console.assert(
    serialOf('2026-01-15') === 46_037 &&
        serialOf('2026-01-15 12:00') === 46_037.5 &&
        serialOf('2026-02-30') === undefined &&
        serialOf('1900-01-01') === undefined &&
        kindOf(['007', '12']) === 'text' &&
        kindOf(['1.5', '', '-2']) === 'number' &&
        kindOf(['12345678901234567']) === 'text',
    'dates become Excel dates, codes and long numbers stay text',
);
console.assert(
    JSON.stringify(
        sheetTable({
            name: 's',
            hidden: false,
            uncalculated: 0,
            rows: [
                { line: 2, cells: ['', 'a', '', 'b'] },
                { line: 4, cells: ['', '1', '', '2', '3'] },
            ],
        }),
    ) === '{"columns":["a","b","column_3"],"rows":[{"line":4,"cells":["1","2","3"]}]}',
    'a table that starts away from A1 loses its empty edges',
);
