import { z } from 'zod';

import { toJson, toMermaid, toSvg } from '@/features/diagrams/db/export';
import { placeMissing, splitLayout, withLayout } from '@/features/diagrams/db/layout';
import { importMermaid } from '@/features/diagrams/db/mermaid-import';
import { parseDbml } from '@/features/diagrams/db/model';
import {
    exportSql,
    EXPORT_DIALECTS,
    importSql,
    IMPORT_DIALECTS,
    type ExportDialect,
    type ImportDialect,
} from '@/features/diagrams/db/sql';
import { parseFlowchart } from '@/features/diagrams/mermaid-flowchart';

import { noOptions, type Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

export const MERMAID_ENDPOINTS: Endpoint[] = [
    {
        slug: 'flowchart',
        task: 'mermaid-render',
        summary: 'Read Mermaid flowchart',
        description:
            'Read editable flowchart nodes, shapes, links and direction. Rendering and PNG export run in the browser.',
        input: 'text',
        output: 'json',
        maxInput: 50_000,
        options: noOptions,
        run: (_options, input) => {
            const result = parseFlowchart(input);
            if ('error' in result) throw new Error(result.error);
            return carrying(
                JSON.stringify(result.chart, null, 2),
                'flowchart.json',
                result.chart,
                'application/json',
            );
        },
        shape: asData,
        example: {
            body: { input: 'flowchart TD\nA[Start]' },
            result: {
                keyword: 'flowchart',
                direction: 'TD',
                nodes: [{ id: 'A', label: 'Start', shape: 'rect' }],
                edges: [],
                preamble: '',
                extra: [],
            },
        },
    },
];

const importChoices = ['dbml', 'mermaid', ...IMPORT_DIALECTS.map(({ id }) => id)] as [
    'dbml',
    'mermaid',
    ...ImportDialect[],
];
const exportDialects = EXPORT_DIALECTS.map(({ id }) => id) as [ExportDialect, ...ExportDialect[]];
const sampleDbml = 'Table sample {\n  id integer [pk]\n}';
export const DB_DIAGRAM_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'db-diagram-edit',
        summary: 'Convert a database diagram',
        description:
            'Import DBML, Mermaid ER or SQL DDL. Export DBML, SQL, Mermaid ER, SVG or the graph model.',
        input: 'text',
        maxInput: 300_000,
        output: 'text',
        options: z.object({
            source: z.enum(importChoices).default('dbml'),
            output: z.enum(['dbml', 'json', 'sql', 'mermaid', 'svg']).default('mermaid'),
            dialect: z.enum(exportDialects).default('postgres'),
            theme: z.enum(['light', 'dark']).default('light'),
        }),
        run: async (options, input) => {
            const source = options.source as (typeof importChoices)[number];
            const imported =
                source === 'dbml'
                    ? { ok: true as const, text: input }
                    : source === 'mermaid'
                      ? importMermaid(input)
                      : await importSql(input, source);
            if (!imported.ok)
                throw new Error(imported.errors.map(({ message }) => message).join('\n'));
            const { schema, layout: saved } = splitLayout(imported.text);
            const result = parseDbml(schema);
            if (!result.ok) throw new Error(result.errors.map(({ message }) => message).join('\n'));
            const { model } = result;
            const layout = placeMissing(model, saved);
            const svg = toSvg(model, layout, options.theme as 'light' | 'dark').svg;
            const mermaid = toMermaid(model);
            let output: string;
            switch (options.output) {
                case 'dbml':
                    output = withLayout(schema, layout);
                    break;
                case 'json':
                    output = toJson(model, layout);
                    break;
                case 'svg':
                    output = svg;
                    break;
                case 'sql': {
                    const sql = await exportSql(schema, options.dialect as ExportDialect);
                    if (!sql.ok)
                        throw new Error(sql.errors.map(({ message }) => message).join('\n'));
                    output = sql.text;
                    break;
                }
                default:
                    output = mermaid;
            }
            const format = String(options.output);
            return carrying(output, 'schema.' + (format === 'mermaid' ? 'mmd' : format), {
                output,
                tables: model.tables.length,
                relationships: model.refs.length,
                svg,
                mermaid,
            });
        },
        shape: asData,
        raws: {
            svg: { mime: 'image/svg+xml', build: (ran) => (asData(ran) as { svg: string }).svg },
            mermaid: {
                mime: 'text/plain',
                build: (ran) => (asData(ran) as { mermaid: string }).mermaid,
            },
        },
        example: {
            body: { input: sampleDbml },
            result: { output: '', tables: 1, relationships: 0, svg: '', mermaid: '' },
            varies: true,
        },
    },
];
