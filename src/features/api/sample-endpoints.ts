import { z } from 'zod';

import { SAMPLE_DATA_LIST } from '@legacy/sample/utils/sample-data';
import type { Language } from '@/features/json/engine';
import {
    DEFAULT_FIELDS,
    DATASETS,
    FORMATS,
    type Dataset,
    FIELDS,
    type FieldId,
    type Format,
    generateDataset,
    sampleExtension,
} from '@/features/sample/fake';

import type { Endpoint } from './endpoint';

/**
 * The Sample data tool's REST API (/api/v1/tools/sample/<slug>): fake people and companies, and the
 * ready-made samples. Nothing to send but options.
 */

const FIELD_IDS = FIELDS.map((f) => f.id) as [FieldId, ...FieldId[]];
const MIME: Record<Format, string> = {
    json: 'application/json',
    csv: 'text/csv',
    sql: 'application/sql',
    typescript: 'text/plain',
};
const CATEGORIES = [
    'json',
    'xml',
    'text',
    'base64',
    'html',
    'css',
    'js',
    'http',
    'sql',
    'yaml',
] as const;
const LANGUAGE: Partial<Record<string, Language>> = {
    json: 'json',
    xml: 'xml',
    html: 'html',
    css: 'css',
    sql: 'sql',
    yaml: 'yaml',
};
const CATEGORY_MIME: Partial<Record<string, string>> = {
    json: 'application/json',
    xml: 'application/xml',
    html: 'text/html',
    css: 'text/css',
    js: 'text/javascript',
    sql: 'application/sql',
    yaml: 'text/yaml',
};

export const SAMPLE_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'sample-generate',
        summary: 'Generate',
        description:
            'Synthetic people, companies, orders or products as JSON, CSV, SQL or TypeScript. The same seed always gives the same records.',
        input: 'none',
        output: (o) => o.format as Language,
        options: z.object({
            dataset: z
                .enum(DATASETS)
                .default('people')
                .describe('People fields are customizable; other datasets use their own schema'),
            fields: z
                .array(z.enum(FIELD_IDS))
                .min(1)
                .default(DEFAULT_FIELDS)
                .describe(`The fields, in the order listed: ${FIELD_IDS.join(', ')}`),
            count: z
                .number()
                .int()
                .min(1)
                .max(1000)
                .default(25)
                .describe('How many records (1–1000)'),
            seed: z.number().int().default(1).describe('The same seed gives the same records'),
            format: z
                .enum(FORMATS)
                .default('json')
                .describe('"json", "csv", "sql" or "typescript"'),
        }),
        run: (o) => {
            const fields = FIELD_IDS.filter((id) => (o.fields as FieldId[]).includes(id));
            const format = o.format as Format;
            const dataset = o.dataset as Dataset;
            const {
                columns,
                records,
                output: text,
            } = generateDataset(dataset, fields, o.count as number, o.seed as number, format);
            return {
                view: { kind: 'table', cols: columns, rows: records },
                copy: text,
                filename: dataset + '.' + sampleExtension(format),
                mime: MIME[format],
            };
        },
        shape: ({ result }) =>
            result.view.kind === 'table'
                ? {
                      count: result.view.rows.length,
                      records: result.view.rows,
                      output: result.copy ?? '',
                  }
                : {},
        example: {
            body: {
                options: { fields: ['id', 'fullName', 'email'], count: 2, seed: 1, format: 'csv' },
            },
            result: {
                count: 2,
                records: [
                    { id: 1, fullName: 'Mei Abebe', email: 'mei_abebe@example.com' },
                    { id: 2, fullName: 'Ivan Kaur', email: 'ivankaur@example.com' },
                ],
                output: 'id,fullName,email\n1,Mei Abebe,mei_abebe@example.com\n2,Ivan Kaur,ivankaur@example.com',
            },
        },
    },
    {
        slug: 'library',
        task: 'sample-library',
        summary: 'Library',
        description:
            'The ready-made samples (JSON, XML, CSV, SQL, YAML and more). Without id: the list, optionally of one category. With id: that sample, its content included.',
        input: 'none',
        output: 'json',
        options: z.object({
            category: z
                .enum(CATEGORIES)
                .optional()
                .describe(`Only this kind: ${CATEGORIES.join(', ')}`),
            id: z.string().max(80).optional().describe('One sample by its id, with its content'),
        }),
        run: (o) => {
            if (o.id) {
                const s = SAMPLE_DATA_LIST.find((x) => x.id === o.id);
                if (!s) throw new Error(`No sample "${String(o.id)}": leave out id for the list`);
                return {
                    view: {
                        kind: 'code',
                        text: s.content,
                        language: LANGUAGE[s.category] ?? 'text',
                        wrap: false,
                    },
                    copy: s.content,
                    filename: s.id,
                    mime: CATEGORY_MIME[s.category] ?? 'text/plain',
                };
            }
            const list = SAMPLE_DATA_LIST.filter(
                (s) => !o.category || s.category === o.category,
            ).map(({ id, title, description, category }) => ({ id, title, description, category }));
            const text = JSON.stringify(list, null, 2);
            return {
                view: { kind: 'code', text, language: 'json', wrap: false },
                copy: text,
                filename: 'samples.json',
                mime: 'application/json',
            };
        },
        shape: ({ result }, o) => {
            if (o.id) {
                const { content: _content, ...about } = SAMPLE_DATA_LIST.find(
                    (x) => x.id === o.id,
                )!;
                return { sample: { ...about, content: result.copy ?? '' } };
            }
            const samples = JSON.parse(result.copy ?? '[]') as object[];
            return { count: samples.length, samples };
        },
        example: {
            body: { options: { category: 'yaml' } },
            result: {
                count: 4,
                samples: [
                    {
                        id: 'yaml-docker-compose',
                        title: 'Docker Compose Service Stack',
                        description:
                            'Multi-service docker-compose.yml with app, PostgreSQL, and Redis containers.',
                        category: 'yaml',
                    },
                    {
                        id: 'yaml-openapi',
                        title: 'OpenAPI 3.1 Endpoint Spec',
                        description:
                            'Partial OpenAPI spec defining a GET /users endpoint with query params and responses.',
                        category: 'yaml',
                    },
                    {
                        id: 'yaml-github-actions',
                        title: 'GitHub Actions CI Workflow',
                        description:
                            'CI workflow triggered on push and PR to main, running lint, type-check, and tests.',
                        category: 'yaml',
                    },
                    {
                        id: 'yaml-app-config',
                        title: 'Application Config File',
                        description:
                            'Structured YAML app configuration with server, database, auth, and logging sections.',
                        category: 'yaml',
                    },
                ],
            },
        },
    },
];
