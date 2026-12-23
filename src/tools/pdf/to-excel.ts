import { count } from '@/tools/images/report';
import type { Piece, Zone } from '@/tools/pdf/page-layout';
import { needWords, readPages, unreadNote } from '@/tools/pdf/page-reader';
import type { PdfEngine } from '@/tools/pdf/pages';
import { stemOf } from '@/tools/pdf/report';

export const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Value = string | number;
export type Part = { page: number; table: boolean; rows: string[][] };

const GROUPED =
    /^\(?[-+−]?\s?[$€£¥₹]?\s?\d{1,3}(?:([,. '\u00a0])\d{3})*(?:([.,])\d+)?\s?[$€£¥₹]?\)?$/;

export function numberIn(text: string): number | undefined {
    const clean = text.trim();
    if (!/\d/.test(clean) || /^0\d/.test(clean)) return undefined;
    const share = clean.endsWith('%');
    const body = share ? clean.slice(0, -1).trim() : clean;
    const plain = /^[-+−]?\d+(?:\.\d+)?$/.test(body);
    if (!plain && !GROUPED.test(body)) return undefined;
    const digits = body.replace(/[$€£¥₹()\s\u00a0'+−-]/g, '');
    const mark = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
    const both = digits.includes('.') && digits.includes(',');
    const several = mark >= 0 && digits.split(digits[mark]).length > 2;
    const after = digits.length - mark - 1;
    const decimal = mark >= 0 && !several && (both || after !== 3 || (plain && body.includes('.')));
    const value = Number(
        decimal
            ? `${digits.slice(0, mark).replace(/[.,]/g, '')}.${digits.slice(mark + 1)}`
            : digits.replace(/[.,]/g, ''),
    );
    if (!Number.isFinite(value) || digits.length > 15) return undefined;
    const signed = /^[-−(]/.test(body) ? -value : value;
    return share ? signed / 100 : signed;
}

const spread = (piece: Piece) =>
    (piece.grid?.rows ?? []).map((row) =>
        row.flatMap((cell) => [cell.text, ...Array.from({ length: cell.span - 1 }, () => '')]),
    );

export function partsOf(zones: Zone[], page: number): Part[] {
    const parts: Part[] = [];
    for (const piece of zones.flatMap((zone) => zone.pieces)) {
        if (piece.grid) {
            parts.push({ page, table: true, rows: spread(piece) });
            continue;
        }
        if (!piece.text) continue;
        const last = parts.at(-1);
        if (last && !last.table) last.rows.push([piece.text]);
        else parts.push({ page, table: false, rows: [[piece.text]] });
    }
    return parts;
}

const cellValue = (text: string): Value => numberIn(text) ?? text;

export const pdfToExcel: PdfEngine = async (files, o, context) => {
    const { file, pages, unread } = await readPages(files, o, context, {});
    needWords(pages, unread);
    const parts = pages.flatMap((page) => partsOf(page.zones, page.number));
    const tables = parts.filter((part) => part.table);
    const only = o.s('content') !== 'Tables and text' && tables.length > 0;
    const kept = only ? tables : parts;
    const layout = o.s('sheets');
    const sheets = new Map<string, Part[]>();
    for (const [index, part] of kept.entries()) {
        const name =
            layout === 'One sheet'
                ? 'Data'
                : layout === 'One for each table'
                  ? `${part.table ? 'Table' : 'Text'} ${index + 1}`
                  : `Page ${part.page}`;
        sheets.set(name, [...(sheets.get(name) ?? []), part]);
    }
    const X = await import('xlsx');
    const book = X.utils.book_new();
    for (const [name, list] of sheets) {
        const rows = list.flatMap((part, index) => [...(index ? [[]] : []), ...part.rows]);
        const sheet = X.utils.aoa_to_sheet(
            rows.map((row) => row.map(cellValue).map((value) => (value === '' ? null : value))),
        );
        rows.forEach((row, r) =>
            row.forEach((text, c) => {
                const cell = sheet[X.utils.encode_cell({ r, c })] as { z?: string } | undefined;
                if (cell && numberIn(text) !== undefined)
                    if (text.trim().endsWith('%')) cell.z = /[.,]\d/.test(text) ? '0.00%' : '0%';
                    else if (/\d[,.]\d{3}(?!\d)/.test(text))
                        cell.z = /[.,]\d{1,2}\)?$/.test(text) ? '#,##0.00' : '#,##0';
            }),
        );
        const widest = Math.max(0, ...rows.map((row) => row.length));
        sheet['!cols'] = Array.from({ length: widest }, (_, column) => ({
            wch: Math.min(60, Math.max(8, ...rows.map((row) => (row[column] ?? '').length + 2))),
        }));
        X.utils.book_append_sheet(book, sheet, name);
    }
    const bytes = X.write(book, {
        type: 'array',
        bookType: 'xlsx',
        compression: true,
    }) as ArrayBuffer;
    const shown = kept.flatMap((part) => part.rows.map((row) => [String(part.page), ...row]));
    const widest = Math.max(1, ...shown.map((row) => row.length));
    const stem = stemOf(file.name);
    return {
        files: [{ name: `${stem}.xlsx`, blob: new Blob([bytes], { type: EXCEL_TYPE }) }],
        base: stem,
        status: [
            tables.length
                ? `${count(tables.length, 'table')} found`
                : 'No tables found, so each line of text is a row',
            count(sheets.size, 'sheet'),
        ],
        tone: tables.length && !unread ? 'success' : 'warning',
        sections: unread ? [{ title: 'Good to know', facts: unreadNote(unread) }] : [],
        table: {
            title: 'Rows found',
            stats: [
                ['Tables', String(tables.length)],
                ['Rows', shown.length.toLocaleString('en-US')],
                ['Sheets', String(sheets.size)],
            ],
            columns: [
                'Page',
                ...Array.from({ length: widest - 1 }, (_, index) => X.utils.encode_col(index)),
            ],
            rows: shown.map((row) => Array.from({ length: widest }, (_, at) => row[at] ?? '')),
        },
    };
};

console.assert(
    numberIn('$1,234.50') === 1234.5 &&
        numberIn('1.234,50 €') === 1234.5 &&
        numberIn('(300)') === -300 &&
        numberIn('12,5%') === 0.125 &&
        numberIn('1,234') === 1234 &&
        numberIn('007') === undefined &&
        numberIn('2024-01-02') === undefined &&
        numberIn('12 May') === undefined,
    'amounts become numbers, codes and dates stay as text',
);
