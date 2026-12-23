import { byteLabel } from '@/lib/text-counts';
import type { ImageSection } from '@/tools/images/report';

export type PdfMade = {
    name: string;
    blob: Blob;
    pages?: number;
    width?: number;
    height?: number;
};

export type PdfTable = {
    title: string;
    stats: [string, string][];
    columns: string[];
    rows: string[][];
};

export type PdfWords = { label: string; name: string; type: string; content: string };

export type PdfResult = {
    files: PdfMade[];
    status: [string, string];
    tone?: 'success' | 'warning' | 'muted';
    sections: ImageSection[];
    table?: PdfTable;
    words?: PdfWords;
    html?: string;
    base?: string;
};

export const isPdf = (file: Blob) => file.type === 'application/pdf';

export const isPicture = (file: Blob) => file.type.startsWith('image/');

export const stemOf = (name: string) => name.replace(/\.[^.]+$/, '') || 'document';

export const pdfMade = (bytes: Uint8Array, name: string, pages: number): PdfMade => ({
    name: `${name}.pdf`,
    blob: new Blob([Uint8Array.from(bytes)], { type: 'application/pdf' }),
    pages,
});

export function pdfResultText(result: PdfResult) {
    const words = result.words?.content;
    if (words) return words.length > 20_000 ? `${words.slice(0, 20_000)}…` : words;
    const { table } = result;
    if (table)
        return [
            table.title,
            ...table.stats.map(([label, value]) => `${label}: ${value}`),
            '',
            table.columns.join(' | '),
            ...table.rows.slice(0, 200).map((row) => row.join(' | ')),
        ].join('\n');
    return [
        result.status.filter(Boolean).join(' · '),
        ...result.files.slice(0, 50).map((file) => `${file.name}: ${byteLabel(file.blob.size)}`),
    ].join('\n');
}

const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export const tableCsv = ({ columns, rows }: PdfTable) =>
    [columns, ...rows].map((row) => row.map(cell).join(',')).join('\n');

export const tableJson = ({ title, stats, columns, rows }: PdfTable) =>
    JSON.stringify(
        {
            title,
            ...Object.fromEntries(stats),
            rows: rows.map((row) =>
                Object.fromEntries(columns.map((column, index) => [column, row[index] ?? ''])),
            ),
        },
        null,
        2,
    );

console.assert(
    tableCsv({ title: '', stats: [], columns: ['a', 'b'], rows: [['1,2', 'x "y"']] }) ===
        'a,b\n"1,2","x ""y"""',
    'reports are saved as safe CSV',
);
