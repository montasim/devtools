/**
 * The CSV engine (dependency-free; works on the server and in the browser): read CSV with quoted
 * fields and line breaks inside quotes, detect the delimiter, explain errors in plain words, write
 * CSV back with any delimiter, and know the editor line of every row so Compare can mark differences.
 */
import type { ParseError } from './parse';
import { escapeHtml, type Json } from './types';

/** The delimiters people actually use. */
export const CSV_DELIMITERS = [',', ';', '\t', '|'] as const;
export type CsvDelimiter = (typeof CSV_DELIMITERS)[number];
/** Reading: a delimiter, or let the engine detect it. */
export type CsvDelimiterOption = CsvDelimiter | 'auto';

export const DELIMITER_NAMES: Record<CsvDelimiter, string> = {
    ',': 'Comma',
    ';': 'Semicolon',
    '\t': 'Tab',
    '|': 'Pipe',
};

export interface CsvTable {
    /** Column names from the first row (blank or repeated names made unique). */
    headers: string[];
    /** Data rows as written (cells trimmed), without the header. */
    rows: string[][];
    delimiter: CsvDelimiter;
    /** How many cells the header row has (rows with another count are uneven). */
    headerCells: number;
    /** The editor line each data row starts on. */
    rowLines: number[];
    duplicateHeaders?: string[];
}

export type CsvParseResult =
    | { ok: true; table: CsvTable; value: Json }
    | { ok: false; empty: true }
    | { ok: false; empty: false; error: ParseError };

/** The delimiter that splits the first lines most often (ignoring quoted text). */
export function detectDelimiter(text: string): CsvDelimiter {
    const sample = text.slice(0, 4000);
    let best: CsvDelimiter = ',';
    let bestCount = 0;
    for (const d of CSV_DELIMITERS) {
        let count = 0;
        let quoted = false;
        for (let i = 0; i < sample.length; i++) {
            const ch = sample[i];
            if (ch === '"') {
                if (quoted && sample[i + 1] === '"') i++;
                else quoted = !quoted;
            } else if (!quoted && ch === d) count++;
        }
        if (count > bestCount) {
            bestCount = count;
            best = d;
        }
    }
    return best;
}

/** Split into rows of raw cells. Throws a ParseError-shaped object on an unclosed quote. */
function tokenize(text: string, d: string, strict = false): { cells: string[][]; lines: number[] } {
    const cells: string[][] = [];
    const lines: number[] = [];
    let row: string[] = [];
    let cell = '';
    let line = 1;
    let rowLine = 1;
    let i = 0;
    let quoteLine = 0;
    let hasQuotedCell = false;
    let quoteCol = 0;
    let lineStart = 0;
    const endRow = () => {
        row.push(cell);
        // Skip blank lines (a row that is one empty cell)
        if (hasQuotedCell || !(row.length === 1 && row[0].trim() === '')) {
            cells.push(row);
            lines.push(rowLine);
        }
        row = [];
        cell = '';
        hasQuotedCell = false;
    };
    while (i < text.length) {
        const ch = text[i];
        if (ch === '"' && cell.trim() === '') {
            hasQuotedCell = true;
            // A quoted cell: read to the closing quote ("" is a literal quote)
            quoteLine = line;
            quoteCol = i - lineStart + 1;
            cell = '';
            i++;
            let closed = false;
            while (i < text.length) {
                if (text[i] === '"') {
                    if (text[i + 1] === '"') {
                        cell += '"';
                        i += 2;
                        continue;
                    }
                    closed = true;
                    i++;
                    break;
                }
                if (text[i] === '\n') {
                    line++;
                    lineStart = i + 1;
                }
                cell += text[i++];
            }
            if (!closed)
                throw {
                    line: quoteLine,
                    col: quoteCol,
                    message: 'A quoted value is never closed',
                    hint: 'Add the closing " — and write a quote inside a quoted value as "".',
                } satisfies ParseError;
            // Anything between the closing quote and the next delimiter is kept as written
            while (i < text.length && text[i] !== d && text[i] !== '\n' && text[i] !== '\r') {
                if (strict && text[i].trim())
                    throw {
                        line,
                        col: i - lineStart + 1,
                        message: 'Unexpected text after a closing quote',
                        hint: 'Separate the quoted value from the next cell with a delimiter.',
                    } satisfies ParseError;
                cell += text[i++];
            }
            continue;
        }
        if (ch === d) {
            row.push(cell);
            cell = '';
            i++;
        } else if (ch === '\r' || ch === '\n') {
            endRow();
            if (ch === '\r' && text[i + 1] === '\n') i++;
            i++;
            line++;
            lineStart = i;
            rowLine = line;
        } else {
            if (strict && ch === '"')
                throw {
                    line,
                    col: i - lineStart + 1,
                    message: 'Unexpected quote in an unquoted cell',
                    hint: 'Enclose the whole cell in quotes and write an inner quote as two quotes.',
                } satisfies ParseError;
            cell += ch;
            i++;
        }
    }
    if (cell !== '' || row.length || hasQuotedCell) endRow();
    return { cells, lines };
}

/** Blank or repeated column names become "Column 3", "name (2)"… so every column has its own key. */
function uniqueHeaders(raw: string[]): string[] {
    const used = new Set<string>();
    const reserved = new Set(raw.filter(Boolean));
    return raw.map((h, i) => {
        const base = h || `Column ${i + 1}`;
        let name = base;
        for (let suffix = 2; used.has(name) || (reserved.has(name) && name !== h); suffix++)
            name = `${base} (${suffix})`;
        used.add(name);
        return name;
    });
}

/** Read CSV whose first row names the columns. Never throws. */
export function parseCsv(
    text: string,
    delimiter: CsvDelimiterOption = 'auto',
    {
        trimCells = true,
        records = true,
        strict = false,
        maxColumns,
        maxCells,
    }: {
        trimCells?: boolean;
        records?: boolean;
        strict?: boolean;
        maxColumns?: number;
        maxCells?: number;
    } = {},
): CsvParseResult {
    text = text.replace(/^\uFEFF/, '');
    if (!text.trim()) return { ok: false, empty: true };
    const d = delimiter === 'auto' ? detectDelimiter(text) : delimiter;
    let tok: ReturnType<typeof tokenize>;
    try {
        tok = tokenize(text, d, strict);
    } catch (e) {
        return { ok: false, empty: false, error: e as ParseError };
    }
    const [head = [], ...rawBody] = tok.cells;
    // Rows longer than the header get their own columns, so no value is lost
    const width = rawBody.reduce((max, row) => Math.max(max, row.length), head.length);
    if ((maxColumns && width > maxColumns) || (maxCells && width * rawBody.length > maxCells))
        return {
            ok: false,
            empty: false,
            error: {
                line: 1,
                col: 1,
                message: 'This table exceeds the supported number of columns or cells',
                hint: 'Split the file before opening it.',
            },
        };
    const body = trimCells ? rawBody.map((row) => row.map((cell) => cell.trim())) : rawBody;
    const headerNames = head.map((cell) => cell.trim());
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const name of headerNames) {
        if (name && seen.has(name)) repeated.add(name);
        seen.add(name);
    }
    const headers = uniqueHeaders([...headerNames, ...Array<string>(width - head.length).fill('')]);
    const table: CsvTable = {
        headers,
        rows: body,
        delimiter: d,
        headerCells: head.length,
        rowLines: tok.lines.slice(1),
        ...(repeated.size > 0 && { duplicateHeaders: [...repeated] }),
    };
    return { ok: true, table, value: records ? csvRecords(table) : null };
}

/** Each row as an object keyed by column name (all values are text, as in the file). */
export const csvRecords = (t: CsvTable): Json =>
    t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? ''])));

const cellOut = (v: string, d: string) =>
    v.includes(d) || /["\n\r]/.test(v) || v !== v.trim() ? `"${v.replace(/"/g, '""')}"` : v;

/** Rows → CSV text with the chosen delimiter (quotes only where needed). */
export function writeCsv(
    headers: string[],
    rows: string[][],
    d: CsvDelimiter = ',',
    newline = '\n',
): string {
    return [headers, ...rows.map((r) => headers.map((_, i) => r[i] ?? ''))]
        .map((r) => (r.length === 1 && r[0] === '' ? '""' : r.map((c) => cellOut(c, d)).join(d)))
        .join(newline);
}

/** The table rewritten tidily: trimmed cells, every row as wide as the header, minimal quotes. */
export const formatCsv = (t: CsvTable, d: CsvDelimiter = ',') => writeCsv(t.headers, t.rows, d);

export interface CsvStats {
    rows: number;
    columns: number;
    emptyCells: number;
    delimiter: CsvDelimiter;
    /** Rows whose cell count differs from the header (line and count), first ones only. */
    uneven: { line: number; cells: number }[];
    unevenCount: number;
    duplicateHeaders?: string[];
}

export function csvStats(t: CsvTable): CsvStats {
    const uneven: CsvStats['uneven'] = [];
    let unevenCount = 0;
    let emptyCells = 0;
    t.rows.forEach((r, i) => {
        if (r.length !== t.headerCells) {
            unevenCount++;
            if (uneven.length < 5) uneven.push({ line: t.rowLines[i], cells: r.length });
        }
        for (let c = 0; c < t.headers.length; c++) if (!(r[c] ?? '').trim()) emptyCells++;
    });
    return {
        rows: t.rows.length,
        columns: t.headers.length,
        emptyCells,
        delimiter: t.delimiter,
        uneven,
        unevenCount,
        ...(t.duplicateHeaders && { duplicateHeaders: t.duplicateHeaders }),
    };
}

/** The editor line of every row and cell (`$[2]`, `$[2].price`), matching the JSON diff's paths. */
export function csvPathLines(t: CsvTable): Map<string, number> {
    const out = new Map<string, number>();
    t.rows.forEach((_, i) => {
        const line = t.rowLines[i];
        out.set(`$[${i}]`, line);
        for (const h of t.headers) out.set(`$[${i}].${h}`, line);
    });
    return out;
}

// ---------- Colouring (line-safe: no span crosses a line break) ----------
/** Header names, delimiters, quoted text and numbers, using the tok-* classes. */
export function highlightCsv(text: string, delimiter: CsvDelimiterOption = 'auto'): string {
    const d = delimiter === 'auto' ? detectDelimiter(text) : delimiter;
    let out = '';
    let quoted = false;
    let header = true;
    let cell = '';
    const flush = () => {
        if (!cell) return;
        const v = cell.trim();
        const cls = quoted
            ? 'tok-str'
            : header
              ? 'tok-key'
              : /^-?\d[\d,_]*(\.\d+)?$/.test(v)
                ? 'tok-num'
                : /^(true|false)$/i.test(v)
                  ? 'tok-bool'
                  : '';
        out += cls ? `<span class="${cls}">${escapeHtml(cell)}</span>` : escapeHtml(cell);
        cell = '';
    };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '\n') {
            // Close spans at line ends; a quoted value carries on, coloured, on the next line
            flush();
            out += '\n';
            if (!quoted) header = false;
        } else if (ch === '"') {
            if (quoted && text[i + 1] === '"') {
                cell += '""';
                i++;
            } else if (quoted) {
                cell += '"';
                flush();
                quoted = false;
            } else {
                flush();
                quoted = true;
                cell = '"';
            }
        } else if (ch === d && !quoted) {
            flush();
            out += `<span class="tok-punc">${escapeHtml(ch)}</span>`;
        } else cell += ch;
    }
    flush();
    return out;
}
