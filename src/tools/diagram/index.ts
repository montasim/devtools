import type { AnyTool } from '@/tools/index';
import { z } from 'zod';

import {
    DIAGRAM_LIMIT,
    DIAGRAM_THEMES,
    errorText,
    renderDiagram,
    withDirection,
    type Diagram,
} from '@/lib/mermaid';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import {
    DIALECTS,
    OUTPUTS,
    readSchema,
    SOURCES,
    toMermaid,
    writeSchema,
    type DbSchema,
} from '@/tools/diagram/schema';

export type SchemaResult = {
    output: string;
    tables: number;
    relationships: number;
    mermaid: string;
    schema: DbSchema;
};

const KINDS: Record<string, string> = {
    'flowchart-v2': 'Flowchart',
    c4: 'C4',
    er: 'Entity relationship',
    classDiagram: 'Class',
    stateDiagram: 'State',
    'flowchart-elk': 'Flowchart',
    agentflow: 'Agent flow',
    eventmodeling: 'Event modeling',
    gitGraph: 'Git graph',
    quadrantChart: 'Quadrant',
    railroadAbnf: 'Railroad ABNF',
    railroadEbnf: 'Railroad EBNF',
    railroadPeg: 'Railroad PEG',
    treeView: 'Tree view',
    usecase: 'Use case',
    xychart: 'XY',
};
export const diagramKind = (type: string) =>
    KINDS[type] ?? type.replace(/-?v?\d+$/, '').replace(/^./, (first) => first.toUpperCase());

export const mermaidTool = defineTool({
    id: 'mermaid-renderer',
    description: 'Draw a Mermaid diagram and save it as SVG or PNG.',
    input: 'text',
    output: 'image',
    options: z.object({
        direction: z
            .enum(['As written', 'LR', 'TB'])
            .default('As written')
            .describe('Which way a flowchart runs'),
        theme: z.enum(DIAGRAM_THEMES).default('default').describe('Colors of the diagram'),
    }),
    run: async (input: string, options): Promise<Diagram> => {
        if (input.length > DIAGRAM_LIMIT)
            throw new ToolError(
                'This diagram is too long',
                `Up to ${DIAGRAM_LIMIT.toLocaleString('en')} characters can be drawn.`,
            );
        try {
            return await renderDiagram(withDirection(input, options.direction), options.theme);
        } catch (error) {
            const { title, detail } = errorText(error, input);
            throw new ToolError(title, detail);
        }
    },
    summary: (result) => [
        `${diagramKind(result.type)} diagram`,
        `${result.width} × ${result.height} px`,
    ],
    downloads: ['SVG', 'PNG', 'Mermaid source'],
    emailText: (result) => `${diagramKind(result.type)} diagram`,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

const convert = (input: string, options: { source: string; output: string; dialect: string }) => {
    const schema = readSchema(input, options.source);
    return {
        output: writeSchema(schema, options.output, options.dialect as (typeof DIALECTS)[number]),
        tables: schema.tables.length,
        relationships: schema.refs.length,
        mermaid: toMermaid(schema),
        schema,
    };
};

const EXAMPLE = 'Table sample {\n  id integer [pk]\n}';

export const schemaTool = defineTool({
    id: 'db-diagram',
    description:
        'Draw a database from DBML, Mermaid ER or SQL, and convert it to DBML, SQL, Mermaid or JSON.',
    input: 'text',
    output: 'json',
    options: z.object({
        source: z.enum(SOURCES).default('auto').describe('What the input is written in'),
        output: z.enum(OUTPUTS).default('mermaid').describe('What to convert it to'),
        dialect: z.enum(DIALECTS).default('postgres').describe('Database the SQL output is for'),
        theme: z.enum(['light', 'dark']).default('light').describe('Colors of the diagram'),
    }),
    run: (input: string, options): SchemaResult => convert(input, options),
    summary: (result) => [
        countOf(result.tables, 'table'),
        countOf(result.relationships, 'reference'),
    ],
    downloads: ['SVG', 'PNG', 'SQL', 'DBML', 'Mermaid', 'JSON'],
    emailText: (result) => result.output,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'db-diagram', slug: 'convert' },
    examples: [
        {
            input: EXAMPLE,
            options: {},
            result: convert(EXAMPLE, { source: 'auto', output: 'mermaid', dialect: 'postgres' }),
        },
    ],
});

export const diagramTools = [mermaidTool, schemaTool] as unknown as AnyTool[];
