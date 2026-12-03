import { z } from 'zod';

import { CSV_DELIMITERS, type CsvDelimiter, type CsvDelimiterOption } from '@/features/json/engine';
import type { TaskOptions } from '@/features/json/tasks/options';

import { compareParts, type Endpoint, indent } from './endpoint';

/** The CSV tool's REST API (/api/v1/tools/csv/<slug>): one endpoint per task on the CSV page. */

const about = 'CSV text, the first row naming the columns';
const delimiter = z
    .enum(['auto', ...CSV_DELIMITERS])
    .default('auto')
    .describe('The delimiter to read with: "auto" finds it, or ",", ";", "\\t" or "|"');
const outputDelimiter = z
    .enum(CSV_DELIMITERS)
    .default(',')
    .describe('The delimiter to write with: ",", ";", "\\t" or "|"');
const read = (o: Record<string, unknown>, into: TaskOptions) => {
    into.csvDelimiter = o.delimiter as CsvDelimiterOption;
};
const compare = compareParts('csv', true);
const doc = 'name,age,city\nAda,36,London\nAlan,41,Wilmslow';

export const CSV_ENDPOINTS: Endpoint[] = [
    {
        slug: 'table',
        task: 'csv-table',
        summary: 'Table view',
        description:
            'The rows as objects keyed by column, with the column names and the delimiter found.',
        input: 'text',
        inputAbout: about,
        options: z.object({ delimiter }),
        apply: read,
        shape: ({ result }) =>
            result.view.kind === 'table'
                ? {
                      columns: result.view.cols,
                      rows: result.view.rows,
                      count: result.view.rows.length,
                  }
                : {},
        example: {
            body: { input: doc },
            result: {
                columns: ['name', 'age', 'city'],
                rows: [
                    { name: 'Ada', age: '36', city: 'London' },
                    { name: 'Alan', age: '41', city: 'Wilmslow' },
                ],
                count: 2,
            },
        },
    },
    {
        slug: 'format',
        task: 'csv-format',
        summary: 'Format',
        description:
            'Tidy CSV: quotes only where needed, the same delimiter on every row, or a different one.',
        input: 'text',
        inputAbout: about,
        output: 'csv',
        options: z.object({ delimiter, outputDelimiter }),
        apply: (o, into) => {
            read(o, into);
            into.csvOutput = o.outputDelimiter as CsvDelimiter;
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: 'name;age\n"Ada";36', options: { outputDelimiter: ',' } },
            result: { output: 'name,age\nAda,36' },
        },
    },
    {
        slug: 'validate',
        task: 'csv-validate',
        summary: 'Validate',
        description:
            'Check the CSV: rows with the wrong number of cells, empty cells and the columns. Unreadable CSV is still a 200: valid is false and error says where.',
        input: 'text',
        inputAbout: about,
        answersInvalid: true,
        options: z.object({ delimiter }),
        apply: read,
        shape: ({ result }) =>
            result.view.kind === 'csv-validate'
                ? { valid: true, stats: result.view.stats }
                : { valid: true },
        example: {
            body: { input: doc },
            result: {
                valid: true,
                stats: {
                    rows: 2,
                    columns: 3,
                    emptyCells: 0,
                    delimiter: ',',
                    uneven: [],
                    unevenCount: 0,
                },
            },
        },
    },
    {
        slug: 'to-json',
        task: 'csv-to-json',
        summary: 'To JSON',
        description: 'The rows as a JSON list of objects keyed by column.',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ delimiter, indent }),
        apply: (o, into) => {
            read(o, into);
            into.indent = o.indent as TaskOptions['indent'];
        },
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: 'name,age\nAda,36' },
            result: {
                output: '[\n  {\n    "name": "Ada",\n    "age": "36"\n  }\n]',
                value: [{ name: 'Ada', age: '36' }],
            },
        },
    },
    {
        slug: 'from-json',
        task: 'csv-from-json',
        summary: 'From JSON',
        description:
            'A list of objects as CSV: each item is a row, nested fields become columns like customer.name.',
        input: 'json',
        output: 'csv',
        options: z.object({ outputDelimiter }),
        apply: (o, into) => {
            into.csvOutput = o.outputDelimiter as CsvDelimiter;
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: {
                input: [
                    { name: 'Ada', age: 36 },
                    { name: 'Alan', age: 41 },
                ],
            },
            result: { output: 'name,age\nAda,36\nAlan,41' },
        },
    },
    {
        slug: 'compare',
        task: 'csv-compare',
        summary: 'Compare',
        description:
            'Every difference between two CSV files (a and b), row by row and cell by cell, as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            delimiter,
            ignoreOrder: z
                .boolean()
                .default(true)
                .describe('Ignore column order (rows with the same cells in another order match)'),
            ignoreCase: z.boolean().default(false).describe('Compare text without case'),
        }),
        apply: (o, into) => {
            read(o, into);
            into.compare = {
                ...into.compare,
                ignoreOrder: o.ignoreOrder as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: 'name,age\nAda,36', b: 'name,age\nAda,37\nAlan,41' },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$[0].age', from: '36', to: '37' },
                    { kind: 'added', path: '$[1]', to: { name: 'Alan', age: '41' } },
                ],
                patch: [
                    { op: 'replace', path: '/0/age', value: '37' },
                    { op: 'add', path: '/1', value: { name: 'Alan', age: '41' } },
                ],
                diff: '--- a/original.csv\n+++ b/changed.csv\n@@ -1,2 +1,3 @@\n name,age\n-Ada,36\n+Ada,37\n+Alan,41\n',
            },
        },
    },
];
