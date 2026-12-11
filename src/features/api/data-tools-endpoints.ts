import { z } from 'zod';

import { chartSvg } from '@/features/data-tools/chart-svg';
import {
    CHART_TYPES,
    FILTER_TYPES,
    NORMALIZATIONS,
    csvDefaults,
    csvPreview,
    runCsvStudio,
    type CsvStudioOptions,
} from '@/features/data-tools/csv-studio';
import { MOCK_CSV_DEFAULTS, mockCsv } from '@/features/data-tools/mock-csv';
import {
    CSV_TASK_IDS,
    CSV_TASKS,
    DATA_INPUT_LIMIT,
    STATS_TASK_IDS,
    STATS_TASKS,
    type CsvDataTask,
} from '@/features/data-tools/specs';
import { INSERT_DEFAULTS, INSERT_DIALECTS } from '@/features/data-tools/sql-insert';
import { runStatistics } from '@/features/data-tools/statistics';
import { CSV_DELIMITERS } from '@/features/json/engine/csv';
import type { Language } from '@/features/json/engine';
import type { TaskOptions } from '@/features/json/tasks/options';
import { TASKS } from '@/features/json/tasks/registry';

import { indent, type Endpoint } from './endpoint';

const emit = (text: string, language: Language, filename: string, mime: string) => ({
    view: { kind: 'code' as const, text, language },
    copy: text,
    filename,
    mime,
});
const stringOption = (value: string) => z.string().max(300).default(value);
const insertFields = {
    tableName: stringOption(INSERT_DEFAULTS.tableName),
    dialect: z.enum(INSERT_DIALECTS).default(INSERT_DEFAULTS.dialect),
    createTable: z.boolean().default(INSERT_DEFAULTS.createTable),
    batchSize: z.number().int().min(1).max(1000).default(INSERT_DEFAULTS.batchSize),
};
function csvOptions(task: CsvDataTask) {
    const defaults = csvDefaults(task);
    const studio = task === 'csv-studio';
    const clean = studio || task === 'csv-clean';
    const split = clean || task === 'csv-split';
    return z.strictObject({
        ...(task !== 'csv-from-tsv' && {
            delimiter: z.enum(['auto', ...CSV_DELIMITERS]).default(defaults.delimiter),
        }),
        ...(![
            'csv-from-tsv',
            'csv-to-tsv',
            'csv-analyze',
            'csv-charts',
            'csv-missing',
            'csv-to-sql',
        ].includes(task) && {
            outputDelimiter: z.enum(CSV_DELIMITERS).default(defaults.outputDelimiter),
        }),
        ...(studio && { view: z.enum(['table', 'profile', 'chart']).default(defaults.view) }),
        ...(clean && {
            trim: z.boolean().default(defaults.trim),
            dropEmpty: z.boolean().default(defaults.dropEmpty),
            rename: stringOption(defaults.rename),
            normalize: z.enum(NORMALIZATIONS).default(defaults.normalize),
            cleanSplit: z.boolean().default(defaults.cleanSplit),
        }),
        ...((clean || task === 'csv-duplicates') && {
            deduplicate: z.boolean().default(defaults.deduplicate),
        }),
        ...(split && {
            column: stringOption(defaults.column),
            splitOn: stringOption(defaults.splitOn),
            splitPrefix: stringOption(defaults.splitPrefix),
        }),
        ...((split || task === 'csv-merge') && {
            keepOriginal: z.boolean().default(defaults.keepOriginal),
        }),
        ...(task === 'csv-merge' && {
            mergeColumns: z.array(z.string().max(300)).max(80).default([]),
            mergeName: stringOption(defaults.mergeName),
            mergeWith: stringOption(defaults.mergeWith),
        }),
        ...((studio || task === 'csv-sort-filter') && {
            sortBy: stringOption(defaults.sortBy),
            descending: z.boolean().default(defaults.descending),
            filterBy: stringOption(defaults.filterBy),
            filter: z.enum(FILTER_TYPES).default(defaults.filter),
            filterText: stringOption(defaults.filterText),
            caseSensitive: z.boolean().default(defaults.caseSensitive),
        }),
        ...((studio || task === 'csv-analyze' || task === 'csv-missing') && {
            missingMarkers: stringOption(defaults.missingMarkers),
        }),
        ...((studio || task === 'csv-charts') && {
            chartType: z.enum(CHART_TYPES).default(defaults.chartType),
            chartX: stringOption(defaults.chartX),
            chartY: stringOption(defaults.chartY),
            bins: z.number().int().min(2).max(50).default(defaults.bins),
        }),
        ...(task === 'csv-to-sql' && {
            ...insertFields,
            inferTypes: z.boolean().default(defaults.inferTypes),
            emptyAsNull: z.boolean().default(defaults.emptyAsNull),
        }),
    });
}

function csvResponse(task: CsvDataTask, input: string, options: CsvStudioOptions) {
    const result = runCsvStudio(task, input, options);
    const { headers, rows, inputRows, report, chart, duplicates } = result;
    const svg = chart ? chartSvg(chart) : '';
    const json = chart || report;
    const sql = task === 'csv-to-sql';
    const tsv = result.delimiter === '\t';
    const text = json ? JSON.stringify(json, null, 2) : result.output;
    const response = {
        output: text,
        columns: headers,
        count: rows.length,
        inputRows,
        ...(duplicates && { duplicateCount: duplicates.length, duplicates }),
        ...(report && { report }),
        ...(chart && { chart, svg }),
        ...(task === 'csv-studio' && json && { table: result.output }),
    };
    const file = json ? 'report.json' : sql ? 'inserts.sql' : tsv ? 'table.tsv' : 'table.csv';
    return {
        response,
        // The chat shows the page's result from this (its first rows, not the whole text)
        data: { task, ...csvPreview(result, 200), output: '', sourceHeaders: [] },
        ...emit(
            text,
            json ? 'json' : sql ? 'sql' : 'csv',
            file,
            json
                ? 'application/json'
                : sql
                  ? 'application/sql'
                  : tsv
                    ? 'text/tab-separated-values'
                    : 'text/csv',
        ),
    };
}

export const CSV_DATA_ENDPOINTS: Endpoint[] = CSV_TASK_IDS.map((task) => {
    const spec = CSV_TASKS[task];
    const options = csvOptions(task);
    const source =
        task === 'csv-from-tsv'
            ? 'name\tqty\nAda\t7\nLin\t3\nAda\t7'
            : 'name,qty\nAda,7\nLin,3\nAda,7';
    const exampleOptions =
        task === 'csv-studio'
            ? { view: 'chart' as const }
            : task === 'csv-merge'
              ? { mergeColumns: ['name', 'qty'] }
              : task === 'csv-split'
                ? { splitOn: 'd' }
                : task === 'csv-sort-filter'
                  ? { sortBy: 'qty' }
                  : {};
    const body = {
        input: source,
        ...(Object.keys(exampleOptions).length ? { options: exampleOptions } : {}),
    };
    const example = csvResponse(task, source, { ...csvDefaults(task), ...exampleOptions });
    return {
        slug: spec.slug,
        task,
        summary: spec.label,
        description: spec.description,
        input: 'text',
        inputAbout: 'CSV or TSV text with column names in the first row',
        maxInput: DATA_INPUT_LIMIT,
        options,
        output: (o) =>
            task === 'csv-to-sql'
                ? 'sql'
                : task === 'csv-analyze' ||
                    task === 'csv-charts' ||
                    task === 'csv-missing' ||
                    (task === 'csv-studio' && o.view !== 'table')
                  ? 'json'
                  : 'csv',
        run: (o, input) =>
            csvResponse(task, input, { ...csvDefaults(task), ...(o as Partial<CsvStudioOptions>) }),
        shape: ({ result }) => (result as ReturnType<typeof csvResponse>).response,
        ...((task === 'csv-charts' || task === 'csv-studio') && {
            raws: {
                svg: {
                    mime: 'image/svg+xml',
                    build: ({ result }) =>
                        (result as ReturnType<typeof csvResponse>).response.svg ?? '',
                },
            },
        }),
        example: { body, result: example.response },
    } satisfies Endpoint;
});

export const STATISTICS_ENDPOINTS: Endpoint[] = STATS_TASK_IDS.map((task) => {
    const { slug, label, description } = STATS_TASKS[task];
    const input = '1, 2, 2, 3, 7';
    return {
        task,
        slug,
        summary: label,
        description,
        input: 'text',
        output: 'json',
        inputAbout: 'Numbers separated by spaces, commas, semicolons or line breaks',
        options:
            task === 'stats-percentile'
                ? z.strictObject({ percentile: z.number().min(0).max(100).default(90) })
                : z.strictObject({}),
        run: (o, value) => {
            const report = runStatistics(task, value, o.percentile as number | undefined);
            return {
                ...emit(
                    JSON.stringify(report, null, 2),
                    'json',
                    'statistics.json',
                    'application/json',
                ),
                report,
            };
        },
        shape: ({ result }) =>
            (result as typeof result & { report: ReturnType<typeof runStatistics> }).report,
        example: { body: { input }, result: runStatistics(task, input) },
    } satisfies Endpoint;
});

const jsonOperations = [
    {
        task: 'json-sort-keys',
        slug: 'sort-keys',
        summary: 'Sort keys',
        sample: { z: true, a: { z: 1, a: 2 } },
        value: { a: { a: 2, z: 1 }, z: true },
    },
    {
        task: 'json-flatten',
        slug: 'flatten',
        summary: 'Flatten',
        sample: { person: { name: 'Ada' } },
        value: { 'person.name': 'Ada' },
    },
    {
        task: 'json-unflatten',
        slug: 'unflatten',
        summary: 'Unflatten',
        sample: { 'person.name': 'Ada' },
        value: { person: { name: 'Ada' } },
    },
] as const;
export const JSON_DATA_ENDPOINTS: Endpoint[] = [
    ...jsonOperations.map(({ task, slug, summary, sample, value }) => ({
        task,
        slug,
        summary,
        description: TASKS[task].description, // the page's own words: flatten vs unflatten tell apart
        input: 'json' as const,
        output: 'json' as const,
        options: z.strictObject({ indent }),
        apply: (o: Record<string, unknown>, options: TaskOptions) => {
            options.indent = o.indent as TaskOptions['indent'];
        },
        shape: ({ result }: Parameters<Endpoint['shape']>[0]) => ({ output: result.copy ?? '' }),
        example: { body: { input: sample }, result: { output: JSON.stringify(value, null, 2) } },
    })),
    {
        task: 'json-to-sql',
        slug: 'to-sql',
        summary: 'To SQL INSERT',
        description: 'Generate SQL statements from a JSON array of objects',
        input: 'json',
        output: 'sql',
        options: z.strictObject(insertFields),
        apply: (o, options) => {
            options.insert = { ...INSERT_DEFAULTS, ...o };
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: [{ id: 1 }] },
            result: {
                output: 'CREATE TABLE "items" (\n  "id" BIGINT\n);\n\nINSERT INTO "items" ("id") VALUES\n  (1);',
            },
        },
    },
];

export const MOCK_CSV_ENDPOINT: Endpoint = {
    task: 'sample-mock-csv',
    slug: 'mock-csv',
    summary: 'Mock CSV',
    description: 'Generate repeatable CSV using name:type column definitions',
    input: 'text',
    output: 'csv',
    inputAbout: 'One name:type column definition per line, with optional type arguments',
    options: z.strictObject({
        count: z.number().int().min(1).max(1000).default(MOCK_CSV_DEFAULTS.count),
        seed: z.number().int().safe().default(MOCK_CSV_DEFAULTS.seed),
        delimiter: z.enum(CSV_DELIMITERS).default(MOCK_CSV_DEFAULTS.delimiter),
    }),
    run: (o, input) => {
        const table = mockCsv(input, o as typeof MOCK_CSV_DEFAULTS);
        return {
            table,
            ...emit(
                table.output,
                'csv',
                o.delimiter === '\t' ? 'mock-data.tsv' : 'mock-data.csv',
                o.delimiter === '\t' ? 'text/tab-separated-values' : 'text/csv',
            ),
        };
    },
    shape: ({ result }) => (result as typeof result & { table: ReturnType<typeof mockCsv> }).table,
    example: {
        body: { input: 'id:id\nplan:constant:starter', options: { count: 2 } },
        result: {
            headers: ['id', 'plan'],
            rows: [
                ['1', 'starter'],
                ['2', 'starter'],
            ],
            output: 'id,plan\n1,starter\n2,starter',
        },
    },
};
