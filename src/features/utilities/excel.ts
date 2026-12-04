import { parseCsv, writeCsv } from '@/features/json/engine/csv';

/** A cell as the sheet holds it: text, a number, a yes/no. Dates come out as ISO 8601 text. */
export type Cell = string | number | boolean;

export interface SheetData {
    name: string;
    /** The first row, as column names (blank ones are named, repeats numbered). */
    headers: string[];
    /** The rows under it, each as wide as the widest row. */
    rows: Cell[][];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** SheetJS builds dates in local time; midnight means a date with no time. */
function isoDate(d: Date): string {
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    if (!d.getHours() && !d.getMinutes() && !d.getSeconds()) return day;
    return `${day}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const toCell = (v: unknown): Cell =>
    v instanceof Date
        ? isoDate(v)
        : typeof v === 'number' || typeof v === 'boolean'
          ? v
          : v === null || v === undefined
            ? ''
            : String(v);

export const cellText = (c: Cell) => (typeof c === 'string' ? c : String(c));

function headerNames(row: Cell[], width: number): string[] {
    const seen = new Map<string, number>();
    return Array.from({ length: width }, (_, i) => {
        const base = cellText(row[i] ?? '').trim() || `Column ${i + 1}`;
        const n = (seen.get(base) ?? 0) + 1;
        seen.set(base, n);
        return n > 1 ? `${base}_${n}` : base;
    });
}

/** Every sheet of an .xlsx, .xls or .ods file. Formulas give their last calculated value. */
export async function readWorkbook(bytes: Uint8Array): Promise<SheetData[]> {
    // .xlsx/.ods are ZIP, .xls is OLE; SheetJS would otherwise read any bytes as a text sheet
    const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
    if (!zip && !ole) throw new Error('This file isn’t a spreadsheet: use .xlsx, .xls or .ods');
    const X = await import('xlsx');
    let wb: import('xlsx').WorkBook;
    try {
        wb = X.read(bytes, { type: 'array', cellDates: true });
    } catch {
        throw new Error('This file can’t be read as a spreadsheet: use .xlsx, .xls or .ods');
    }
    if (!wb.SheetNames.length) throw new Error('The workbook has no sheets');
    return wb.SheetNames.map((name) => {
        const aoa = X.utils.sheet_to_json<unknown[]>(wb.Sheets[name], {
            header: 1,
            raw: true,
            defval: '',
            blankrows: false,
        });
        const cells = aoa.map((r) => r.map(toCell));
        const [head = [], ...body] = cells;
        const width = Math.max(head.length, ...body.map((r) => r.length), 0);
        return {
            name,
            headers: headerNames(head, width),
            rows: body.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? '')),
        };
    });
}

export const sheetCsv = (s: SheetData) =>
    s.headers.length
        ? writeCsv(
              s.headers,
              s.rows.map((r) => r.map(cellText)),
          )
        : '';

/** Rows as objects keyed by column; numbers and yes/no stay typed. */
export const sheetRecords = (s: SheetData) =>
    s.rows.map((r) => Object.fromEntries(s.headers.map((h, i) => [h, r[i] ?? ''])));

const NUMBER = /^-?(0|[1-9]\d{0,14})(\.\d+)?$/;

/** CSV → an .xlsx workbook with one sheet. Plain numbers become numbers; everything else stays text. */
export async function csvToXlsx(csv: string, sheet = 'Sheet1'): Promise<Uint8Array> {
    const parsed = parseCsv(csv);
    if (!parsed.ok) {
        if (parsed.empty) throw new Error('No CSV to convert');
        throw new Error(parsed.error.message);
    }
    const { headers, rows } = parsed.table;
    const X = await import('xlsx');
    const aoa = [
        headers,
        ...rows.map((r) =>
            headers.map((_, i) => (NUMBER.test(r[i] ?? '') ? Number(r[i]) : (r[i] ?? ''))),
        ),
    ];
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(aoa), sheet.slice(0, 31) || 'Sheet1');
    return new Uint8Array(X.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
