import { parseCsv } from '@/lib/csv-table';
import { writeJson } from '@/lib/json-tree';
import type { ToolValue } from '@/stores/tool-values';

export type DataView = 'table' | 'tree' | 'chart' | 'svg';

const TABLES = new Set([
    'combine-tables',
    'csv-studio',
    'csv-viewer',
    'csv-analyzer',
    'csv-cleaner',
    'csv-column-merger',
    'csv-column-splitter',
    'csv-to-parquet',
    'csv-validator',
    'duplicate-row-finder',
    'missing-value-analyzer',
    'pivot-table',
    'sort-and-filter-data',
]);

type Values = Record<string, ToolValue | undefined>;

export function dataView(id: string, values: Values, result: string): DataView | undefined {
    if (id === 'json-viewer') return 'tree';
    if (id === 'svg-optimizer') return 'svg';
    if (id === 'csv-charts' || (id === 'csv-studio' && values.view === 'chart')) return 'chart';
    if (id === 'csv-validator' && result === 'No problems found') return undefined;
    return TABLES.has(id) ? 'table' : undefined;
}

export const hasDataDetails = (id: string) => id === 'json-viewer' || TABLES.has(id);

export const isReport = (id: string, values: Values) =>
    ['csv-analyzer', 'csv-to-parquet', 'csv-validator', 'missing-value-analyzer'].includes(id) ||
    values.view === 'profile';

export const resultGrid = (values: Values, result: string) =>
    parseCsv(result, String(values.outputDelimiter ?? ','));

const isJson = (text: string) => {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
};

export function dataDownloads(id: string, values: Values, labels: string[], result: string) {
    const only = (...names: string[]) => labels.filter((label) => names.includes(label));
    if (id === 'csv-studio')
        return values.view === 'chart'
            ? only('SVG', 'PNG')
            : only('CSV', 'TSV', 'JSON', 'Excel (.xlsx)');
    if (id === 'yaml-to-json') return only(values.direction === 'JSON → YAML' ? 'YAML' : 'JSON');
    if (id === 'toml-formatter') return only(values.output === 'JSON' ? 'JSON' : 'TOML');
    if (id === 'jsonpath-tester') return only(values.show === 'paths' ? 'Text' : 'JSON');
    if (id === 'json-schema-generator') return only(values.mode === 'check' ? 'Text' : 'JSON');
    if (id === 'mock-json-generator') return only(String(values.format ?? 'JSON'));
    if (id === 'linked-test-data') return only(String(values.format ?? 'SQL'));
    if (id === 'jq-playground' || id === 'json-unescape')
        return only(result && isJson(result) ? 'JSON' : 'Text');
    return labels;
}

export function tableJson(text: string, delimiter: string) {
    const { columns, rows } = parseCsv(text, delimiter);
    return writeJson({
        kind: 'array',
        items: rows.map((row) => ({
            kind: 'object',
            entries: columns.map((column, at) => [
                column,
                { kind: 'string', value: row[at] ?? '' },
            ]),
        })),
    });
}
