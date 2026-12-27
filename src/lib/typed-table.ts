import { csvLine, detectDelimiter } from '@/lib/csv-table';
import { readTable } from '@/tools/data/csv';

const blankCells = (rows: number, columns: number) =>
    Array.from({ length: rows }, () => Array.from({ length: columns }, () => ''));

export function tableCells(text: string): string[][] {
    if (!text.trim()) return blankCells(4, 2);
    const { columns, rows } = readTable(text, 'auto').grid;
    const width = rows.reduce((most, row) => Math.max(most, row.length), columns.length);
    return [columns, ...rows].map((row) => Array.from({ length: width }, (_, at) => row[at] ?? ''));
}

export function tableText(cells: string[][]) {
    const used = (cells[0] ?? []).map((_, at) => cells.some((row) => row[at]?.trim()));
    const kept = cells
        .filter((row, at) => at === 0 || row.some((cell) => cell.trim()))
        .map((row) => row.filter((_, at) => used[at]));
    if (!kept[0]?.length) return '';
    const text = kept.map((row) => csvLine(row, ',')).join('\n');
    return detectDelimiter(text) === ',' ? text : `sep=,\n${text}`;
}

export function fillCells(cells: string[][], row: number, column: number, pasted: string) {
    const block = readTable(pasted, pasted.includes('\t') ? '\t' : 'auto').grid;
    const lines = [block.columns, ...block.rows];
    const height = Math.max(cells.length, row + lines.length);
    const width = lines.reduce(
        (most, line) => Math.max(most, column + line.length),
        cells[0]?.length ?? 0,
    );
    return Array.from({ length: height }, (_, y) =>
        Array.from(
            { length: width },
            (_, x) => lines[y - row]?.[x - column] ?? cells[y]?.[x] ?? '',
        ),
    );
}

console.assert(
    tableText([
        ['', 'Sales', ''],
        ['Jan, Feb', '1', ''],
        ['', '', ''],
    ]) === ',Sales\n"Jan, Feb",1' &&
        tableText(tableCells(tableText([['a'], ['x;y']]))) === tableText([['a'], ['x;y']]) &&
        fillCells([['', '']], 0, 1, 'a\tb\n1\t2').join('|') === ',a,b|,1,2',
    'a typed table keeps its values and drops only blank rows and columns',
);
