import {
    formatCsv,
    parseCsv,
    writeCsv,
    type CsvDelimiter,
    type CsvDelimiterOption,
} from '@/features/json/engine/csv';
import { csvToInsert, INSERT_DEFAULTS, type InsertOptions } from './sql-insert';
import { DATA_INPUT_LIMIT, type CsvDataTask } from './specs';
import { describeNumbers, histogram, numeric } from './statistics';

const MAX_COLUMNS = 500;
const MAX_CELLS = 2_000_000;

export const CHART_TYPES = ['bar', 'line', 'histogram', 'scatter', 'pie'] as const;
export type ChartType = (typeof CHART_TYPES)[number];
export const FILTER_TYPES = [
    'contains',
    'equals',
    'starts-with',
    'greater-than',
    'less-than',
    'empty',
    'not-empty',
] as const;
export const NORMALIZATIONS = [
    'keep',
    'lowercase',
    'uppercase',
    'number',
    'boolean',
    'date',
] as const;
type Filter = (typeof FILTER_TYPES)[number];
type Normalize = (typeof NORMALIZATIONS)[number];

export interface CsvStudioOptions extends InsertOptions {
    delimiter: CsvDelimiterOption;
    outputDelimiter: CsvDelimiter;
    view: 'table' | 'profile' | 'chart';
    trim: boolean;
    deduplicate: boolean;
    dropEmpty: boolean;
    column: string;
    rename: string;
    normalize: Normalize;
    cleanSplit: boolean;
    splitOn: string;
    splitPrefix: string;
    keepOriginal: boolean;
    mergeColumns: string[];
    mergeName: string;
    mergeWith: string;
    sortBy: string;
    descending: boolean;
    filterBy: string;
    filter: Filter;
    filterText: string;
    caseSensitive: boolean;
    missingMarkers: string;
    chartType: ChartType;
    chartX: string;
    chartY: string;
    bins: number;
}

export const CSV_STUDIO_DEFAULTS: CsvStudioOptions = {
    ...INSERT_DEFAULTS,
    delimiter: 'auto',
    outputDelimiter: ',',
    view: 'table',
    trim: false,
    deduplicate: false,
    dropEmpty: false,
    column: '',
    rename: '',
    normalize: 'keep',
    cleanSplit: false,
    splitOn: ' ',
    splitPrefix: '',
    keepOriginal: false,
    mergeColumns: [],
    mergeName: 'Merged',
    mergeWith: ' ',
    sortBy: '',
    descending: false,
    filterBy: '',
    filter: 'contains',
    filterText: '',
    caseSensitive: false,
    missingMarkers: '',
    chartType: 'bar',
    chartX: '',
    chartY: '',
    bins: 10,
};

export function csvDefaults(task: CsvDataTask): CsvStudioOptions {
    if (task === 'csv-clean') return { ...CSV_STUDIO_DEFAULTS, trim: true };
    if (task === 'csv-duplicates') return { ...CSV_STUDIO_DEFAULTS, deduplicate: true };
    if (task === 'csv-from-tsv') return { ...CSV_STUDIO_DEFAULTS, delimiter: '\t' };
    if (task === 'csv-to-tsv') return { ...CSV_STUDIO_DEFAULTS, outputDelimiter: '\t' };
    return CSV_STUDIO_DEFAULTS;
}

function requiredColumn(headers: string[], name: string, fallback = 0) {
    if (!name) return fallback;
    const index = headers.indexOf(name);
    if (index < 0) throw new Error('Column not found: ' + name);
    return index;
}

function duplicateRows(rows: string[][]) {
    const firstSeen = new Map<string, number>();
    const duplicates: { row: number; first: number }[] = [];
    const clean = rows.filter((row, index) => {
        const key = JSON.stringify(row);
        const first = firstSeen.get(key);
        if (first !== undefined) {
            duplicates.push({ row: index + 1, first });
            return false;
        }
        firstSeen.set(key, index + 1);
        return true;
    });
    return { clean, duplicates };
}

function splitColumn(
    headers: string[],
    rows: string[][],
    index: number,
    settings: CsvStudioOptions,
) {
    if (!settings.splitOn) return { headers, rows };
    const parts = rows.map((r) => r[index].split(settings.splitOn));
    const count = parts.reduce((max, arr) => Math.max(max, arr.length), 1);
    // The separator appears nowhere: nothing to split, so the column keeps its name.
    if (count === 1) return { headers, rows };
    if (count > 128) throw new Error('The separator would create more than 128 columns.');
    const width = headers.length + count - (settings.keepOriginal ? 0 : 1);
    if (width > MAX_COLUMNS || width * rows.length > MAX_CELLS)
        throw new Error('The split would make the table too large.');
    const prefix = settings.splitPrefix.trim() || headers[index];
    const newNames = Array.from({ length: count }, (_, i) => prefix + '_' + (i + 1));
    if (newNames.some((label) => headers.includes(label)))
        throw new Error('Choose a prefix that does not match existing column names.');
    const after = index + (settings.keepOriginal ? 1 : 0);
    return {
        headers: [...headers.slice(0, after), ...newNames, ...headers.slice(index + 1)],
        rows: rows.map((row, r) => [
            ...row.slice(0, after),
            ...newNames.map((_, p) => parts[r][p] ?? ''),
            ...row.slice(index + 1),
        ]),
    };
}

function dateCell(cell: string) {
    if (!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2}))?$/.test(cell)) return false;
    const day = new Date(cell.slice(0, 10) + 'T00:00:00Z');
    return (
        Number.isFinite(day.getTime()) &&
        day.toISOString().slice(0, 10) === cell.slice(0, 10) &&
        Number.isFinite(Date.parse(cell))
    );
}

const boolCell = (cell: string) => /^(true|false|yes|no)$/i.test(cell);
function normalizeCell(text: string, mode: Normalize) {
    const cell = text.trim();
    if (mode === 'uppercase') return text.toUpperCase();
    if (mode === 'lowercase') return text.toLowerCase();
    if (mode === 'number' && numeric(cell)) return String(Number(cell));
    if (mode === 'boolean' && boolCell(cell)) return /^(true|yes)$/i.test(cell) ? 'true' : 'false';
    if (mode === 'date' && dateCell(cell)) return new Date(cell).toISOString().slice(0, 10);
    return text;
}

function filterRows(headers: string[], rows: string[][], o: CsvStudioOptions) {
    const column = requiredColumn(headers, o.filterBy, -1);
    const query = o.caseSensitive ? o.filterText : o.filterText.toLowerCase();
    if (!query && o.filter !== 'empty' && o.filter !== 'not-empty') return rows;
    if (['greater-than', 'less-than'].includes(o.filter) && !numeric(query.trim()))
        throw new Error('Enter a number for a numeric filter.');
    const matches = (value: string) => {
        const actual = o.caseSensitive ? value : value.toLowerCase();
        switch (o.filter) {
            case 'empty':
                return !value.trim();
            case 'not-empty':
                return !!value.trim();
            case 'equals':
                return actual === query;
            case 'starts-with':
                return actual.startsWith(query);
            case 'greater-than':
                return numeric(actual.trim()) && Number(actual) > Number(query);
            case 'less-than':
                return numeric(actual.trim()) && Number(actual) < Number(query);
            default:
                return actual.includes(query);
        }
    };
    return rows.filter((row) => (column < 0 ? row.some(matches) : matches(row[column])));
}

function sortRows(rows: string[][], column: number, descending: boolean) {
    if (column < 0) return rows;
    const text = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
    const number = rows.every((row) => !row[column].trim() || numeric(row[column].trim()));
    const date =
        !number && rows.every((row) => !row[column].trim() || dateCell(row[column].trim()));
    return [...rows].sort((left, right) => {
        const a = left[column].trim();
        const b = right[column].trim();
        if (!a || !b) return Number(!a) - Number(!b);
        const comparison = number
            ? Number(a) - Number(b)
            : date
              ? Date.parse(a) - Date.parse(b)
              : text.compare(a, b);
        return descending ? -comparison : comparison;
    });
}

export function profileColumns(
    headers: string[],
    rows: string[][],
    markers: string,
    missingOnly = false,
) {
    const missing = new Set(markers.split(',').map((part) => part.trim().toLowerCase()));
    return headers.map((name, i) => {
        const values = rows
            .map((row) => (row[i] ?? '').trim())
            .filter((cell) => cell && !missing.has(cell.toLowerCase()));
        const count = values.length;
        const summary = { name, rows: rows.length, missing: rows.length - count, present: count };
        if (missingOnly) return summary;
        const type = !count
            ? 'Empty'
            : values.every(numeric)
              ? 'Number'
              : values.every(boolCell)
                ? 'Boolean'
                : values.every(dateCell)
                  ? 'Date'
                  : 'Text';
        const counts = new Map<string, number>();
        for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
        const top = [...counts]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([value, count]) => ({ value, count }));
        const numbers = type === 'Number' ? values.map(Number) : [];
        const stats = numbers.length ? describeNumbers(numbers) : undefined;
        return {
            ...summary,
            type,
            distinct: counts.size,
            top,
            ...(stats && {
                stats: {
                    ...stats,
                    outlierCount: stats.outliers.length,
                    outliers: stats.outliers.slice(0, 100),
                },
                distribution: histogram(numbers, 10),
            }),
        };
    });
}

export interface ChartPoint {
    label: string;
    y: number;
    x?: number;
}
export interface CsvChart {
    type: ChartType;
    xLabel: string;
    yLabel: string;
    points: ChartPoint[];
    total: number;
}
export function csvChart(headers: string[], rows: string[][], o: CsvStudioOptions): CsvChart {
    const type = o.chartType;
    const numericColumns = headers
        .map((_, i) => i)
        .filter((i) => rows.some((row) => numeric(row[i].trim())));
    const xColumn = requiredColumn(
        headers,
        o.chartX,
        type === 'scatter' ? (numericColumns[0] ?? 0) : 0,
    );
    const countRows = o.chartY === '__count__';
    const yColumn = countRows
        ? -1
        : requiredColumn(
              headers,
              o.chartY,
              type === 'scatter'
                  ? (numericColumns[1] ?? numericColumns[0] ?? 0)
                  : (numericColumns[0] ?? -1),
          );
    const number = (row: string[], i: number) =>
        i < 0 ? 1 : numeric(row[i].trim()) ? Number(row[i]) : undefined;
    let points: ChartPoint[];
    if (type === 'histogram') {
        if (!Number.isInteger(o.bins) || o.bins < 2 || o.bins > 50)
            throw new Error('Choose 2 to 50 histogram bins.');
        const column = o.chartX ? xColumn : yColumn >= 0 ? yColumn : xColumn;
        const numbers = rows.flatMap((row) => {
            const value = number(row, column);
            return value === undefined ? [] : [value];
        });
        points = histogram(numbers, o.bins).map(({ start, end, count }) => ({
            label:
                start === end
                    ? String(start)
                    : Number(start.toPrecision(5)) + '–' + Number(end.toPrecision(5)),
            y: count,
        }));
        return { type, xLabel: headers[column], yLabel: 'Count', points, total: points.length };
    }
    if (type === 'bar' || type === 'pie') {
        const groups = new Map<string, number>();
        for (const row of rows) {
            const value = number(row, yColumn);
            if (value === undefined) continue;
            const key = row[xColumn] || '(empty)';
            groups.set(key, (groups.get(key) ?? 0) + value);
        }
        points = [...groups].map(([label, y]) => ({ label, y }));
        if (type === 'pie' && points.some(({ y }) => y < 0))
            throw new Error('Pie charts need nonnegative totals.');
        if (type === 'pie') points = points.filter(({ y }) => y > 0);
    } else {
        points = rows.flatMap((row, i) => {
            const y = number(row, yColumn);
            const x = type === 'scatter' ? number(row, xColumn) : i;
            return x === undefined || y === undefined
                ? []
                : [{ x, y, label: row[xColumn] || String(i + 1) }];
        });
    }
    const total = points.length;
    const maxPoints = type === 'pie' ? 32 : type === 'bar' ? 100 : 1000;
    if (type === 'pie' && points.length > maxPoints) {
        points.sort((a, b) => b.y - a.y);
        points = [
            ...points.slice(0, maxPoints - 1),
            {
                label: 'Other categories',
                y: points.slice(maxPoints - 1).reduce((sum, p) => sum + p.y, 0),
            },
        ];
    } else if (points.length > maxPoints && (type === 'scatter' || type === 'line')) {
        points = Array.from(
            { length: maxPoints },
            (_, i) => points[Math.round((i * (total - 1)) / (maxPoints - 1))],
        );
    } else points = points.slice(0, maxPoints);
    return {
        type,
        xLabel: headers[xColumn] ?? 'Row',
        yLabel: headers[yColumn] ?? 'Count',
        points,
        total,
    };
}

export function runCsvStudio(task: CsvDataTask, input: string, o: CsvStudioOptions) {
    if (input.length > DATA_INPUT_LIMIT)
        throw new Error('Open CSV text below 5 million characters.');
    const parsed = parseCsv(input, task === 'csv-from-tsv' ? '\t' : o.delimiter, {
        trimCells: false,
        records: false,
        maxColumns: MAX_COLUMNS,
        maxCells: MAX_CELLS,
    });
    if (!parsed.ok)
        throw new Error(
            parsed.empty
                ? 'Enter CSV with a header row.'
                : parsed.error.message +
                      ' at line ' +
                      parsed.error.line +
                      ', column ' +
                      parsed.error.col +
                      '.',
        );
    const original = parsed.table;
    let headers = original.headers;
    let rows = original.rows.map((row) => headers.map((_, i) => row[i] ?? ''));
    const editing = task === 'csv-clean' || task === 'csv-studio';
    let duplicates: { row: number; first: number }[] | undefined;
    if (editing || task === 'csv-duplicates') {
        if (editing && o.trim) rows = rows.map((row) => row.map((cell) => cell.trim()));
        if (editing && o.dropEmpty) rows = rows.filter((row) => row.some((c) => !!c.trim()));
        if (task === 'csv-duplicates' || o.deduplicate) {
            const result = duplicateRows(rows);
            duplicates = result.duplicates;
            if (o.deduplicate) rows = result.clean;
        }
    }
    if (editing && (o.rename.trim() || o.normalize !== 'keep')) {
        const column = requiredColumn(headers, o.column);
        const name = o.rename.trim();
        if (name && headers.some((header, i) => header === name && i !== column))
            throw new Error('A column already uses that name.');
        if (name) headers = headers.map((h, i) => (i === column ? name : h));
        if (o.normalize !== 'keep')
            rows = rows.map((row) =>
                row.map((cell, i) => (i === column ? normalizeCell(cell, o.normalize) : cell)),
            );
    }
    if (task === 'csv-split' || (editing && o.cleanSplit)) {
        const index = requiredColumn(original.headers, o.column);
        ({ headers, rows } = splitColumn(headers, rows, index, o));
    }
    if (task === 'csv-merge' && o.mergeColumns.length > 0) {
        const columns = [...new Set(o.mergeColumns)].map((name) => requiredColumn(headers, name));
        const label = o.mergeName.trim();
        if (!label || headers.includes(label))
            throw new Error('Enter a new name for the merged column.');
        rows = rows.map((row) => [
            ...row.filter((_, i) => o.keepOriginal || !columns.includes(i)),
            columns.map((i) => row[i]).join(o.mergeWith),
        ]);
        headers = [...headers.filter((_, i) => o.keepOriginal || !columns.includes(i)), label];
    }
    if (task === 'csv-sort-filter' || task === 'csv-studio') {
        rows = filterRows(headers, rows, o);
        rows = sortRows(rows, requiredColumn(headers, o.sortBy, -1), o.descending);
    }
    const report =
        task === 'csv-analyze' ||
        task === 'csv-missing' ||
        (task === 'csv-studio' && o.view === 'profile')
            ? profileColumns(headers, rows, o.missingMarkers, task === 'csv-missing')
            : undefined;
    const chart =
        task === 'csv-charts' || (task === 'csv-studio' && o.view === 'chart')
            ? csvChart(headers, rows, o)
            : undefined;
    const delimiter =
        task === 'csv-to-tsv' ? '\t' : task === 'csv-from-tsv' ? ',' : o.outputDelimiter;
    const output =
        task === 'csv-to-sql'
            ? csvToInsert(headers, rows, o)
            : task === 'csv-from-tsv' || task === 'csv-to-tsv'
              ? formatCsv(original, delimiter)
              : writeCsv(headers, rows, delimiter);
    return {
        output,
        headers,
        sourceHeaders: original.headers,
        rows,
        inputRows: original.rows.length,
        duplicates,
        report,
        chart,
        delimiter,
    };
}
export type CsvStudioResult = ReturnType<typeof runCsvStudio>;

/** What the page and the chat show: the first rows and duplicates, with their full counts. */
export const csvPreview = (result: CsvStudioResult, shown = 500) => ({
    ...result,
    rowCount: result.rows.length,
    rows: result.rows.slice(0, shown),
    duplicateCount: result.duplicates?.length ?? 0,
    duplicates: result.duplicates?.slice(0, 100),
});
export type CsvPreview = ReturnType<typeof csvPreview>;
