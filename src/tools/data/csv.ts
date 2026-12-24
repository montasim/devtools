import { z } from 'zod';

import {
    csvLine,
    delimiterName,
    detectDelimiter,
    isMissing,
    missingSet,
    parseCsv,
    type Grid,
} from '@/lib/csv-table';
import { readJson, valueOf, writeJson, type JsonNode } from '@/lib/json-tree';
import { countOf } from '@/lib/text-tools';
import { parseJson } from '@/tools/data/json';
import { ToolError } from '@/tools/define';
import { writeInserts, type SqlCell, exactNumber } from '@/tools/dev/sql-data';
import { fail, textTool } from '@/tools/dev/text-tool';

const MARKS = [',', ';', '\t', '|'] as const;

export const delimiter = z
    .enum(['auto', ...MARKS])
    .default('auto')
    .describe('What separates the values; auto works it out');
export const outputDelimiter = z
    .enum(MARKS)
    .default(',')
    .describe('What separates the values in the result');

export function readTable(text: string, chosen: string) {
    let source = text.replace(/^\ufeff/, '');
    let mark = chosen === 'auto' ? '' : chosen;
    const told = /^sep=(.)\r?\n/i.exec(source);
    if (told) {
        source = source.slice(told[0].length);
        mark ||= told[1] ?? '';
    }
    source = source.replace(/^(?:[ \t]*\r?\n)+/, '');
    mark ||= detectDelimiter(source);
    const grid = parseCsv(source, mark);
    return { grid, mark, note: `${delimiterName(mark)}${chosen === 'auto' ? ', detected' : ''}` };
}

const isJson = (text: string) => {
    try {
        readJson(text);
        return true;
    } catch {
        return false;
    }
};

export function openTable(text: string, chosen: string) {
    if (/^\s*[[{]/.test(text) && isJson(text))
        throw new ToolError('This is JSON, not CSV', 'Turn it into rows with JSON to CSV first.');
    const read = readTable(text, chosen);
    if (read.grid.open)
        throw new ToolError(
            'A quote is never closed',
            `The value that starts on line ${read.grid.open} opens with " but has no closing ".`,
        );
    const names = new Set<string>();
    const columns = Array.from(
        {
            length: read.grid.rows.reduce(
                (most, row) => Math.max(most, row.length),
                read.grid.columns.length,
            ),
        },
        (_, at) => {
            const given = read.grid.columns[at]?.trim() || `column_${at + 1}`;
            let name = given;
            for (let next = 2; names.has(name); next++) name = `${given}_${next}`;
            names.add(name);
            return name;
        },
    );
    const kept = read.grid.rows
        .map((row, index) => ({ row, line: read.grid.lines?.[index] ?? index + 2 }))
        .filter(({ row }) => row.length > 1 || row[0]?.trim() || columns.length === 1);
    return {
        ...read,
        grid: {
            columns,
            rows: kept.map(({ row }) =>
                row.length < columns.length
                    ? [...row, ...Array.from({ length: columns.length - row.length }, () => '')]
                    : row,
            ),
            lines: kept.map(({ line }) => line),
        },
    };
}

export const writeTable = (grid: Pick<Grid, 'columns' | 'rows'>, mark: string) =>
    [grid.columns, ...grid.rows].map((row) => csvLine(row, mark)).join('\n');

const size = (grid: Grid) => [
    countOf(grid.rows.length, 'row'),
    countOf(grid.columns.length, 'column'),
];

const NONE = missingSet('');
const JSON_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/;
const plainNumber = (cell: string) => JSON_NUMBER.test(cell) && cell.replace(/\D/g, '').length < 16;

export function csvJson(text: string, chosen: string, indent: number) {
    const { grid } = openTable(text, chosen);
    const kinds = grid.columns.map((_, at) => {
        const cells = grid.rows.map((row) => row[at]?.trim() ?? '').filter(Boolean);
        if (!cells.length) return 'text';
        return cells.every(plainNumber)
            ? 'number'
            : cells.every((cell) => /^(true|false)$/i.test(cell))
              ? 'yesno'
              : 'text';
    });
    const nodeFor = (cell: string, at: number): JsonNode => {
        if (kinds[at] === 'text') return { kind: 'string', value: cell };
        if (isMissing(cell, NONE)) return { kind: 'literal', value: null };
        return kinds[at] === 'number'
            ? { kind: 'number', raw: cell.trim() }
            : { kind: 'literal', value: cell.trim().toLowerCase() === 'true' };
    };
    return writeJson(
        {
            kind: 'array',
            items: grid.rows.map((row) => ({
                kind: 'object',
                entries: grid.columns.map((name, at): [string, JsonNode] => [
                    name,
                    nodeFor(row[at] ?? '', at),
                ]),
            })),
        },
        indent,
    );
}

export const csvToJson = textTool({
    id: 'csv-to-json',
    description:
        'Turn CSV into a JSON list of objects; columns that hold only numbers or true/false keep that type.',
    options: {
        delimiter,
        indent: z
            .number()
            .int()
            .min(0)
            .max(8)
            .default(2)
            .describe('Spaces for each level; 0 writes one line'),
    },
    run: (text, options) => csvJson(text, options.delimiter, options.indent),
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        return [...size(grid), note];
    },
    downloads: ['JSON'],
    api: ['csv', 'to-json'],
    examples: [
        [
            'id,name,zip,paid\n1,"Ada, L.",007,true\n2,Bo,120,',
            { indent: 0 },
            '[{"id":1,"name":"Ada, L.","zip":"007","paid":true},{"id":2,"name":"Bo","zip":"120","paid":null}]',
        ],
    ],
});

const cellText = (node: JsonNode | undefined): string => {
    if (!node || (node.kind === 'literal' && node.value === null)) return '';
    if (node.kind === 'string') return node.value;
    return writeJson(node, 0);
};

function flatRow(node: JsonNode, path: string, into: Map<string, JsonNode>) {
    if (node.kind === 'object' && (node.entries.length || !path))
        for (const [key, item] of node.entries) flatRow(item, path ? `${path}.${key}` : key, into);
    else into.set(path, node);
    return into;
}

export function rowsOf(text: string) {
    const { node } = parseJson(text);
    let list = node.kind === 'array' ? node.items : [node];
    let from = '';
    if (node.kind === 'object') {
        const lists = node.entries.filter(
            ([, item]) =>
                item.kind === 'array' &&
                item.items.length &&
                item.items.every((row) => row.kind === 'object'),
        );
        const only = lists.length === 1 ? lists[0] : undefined;
        if (only && only[1].kind === 'array') {
            list = only[1].items;
            from = only[0];
        }
    }
    if (!list.length) fail('No rows', 'The list is empty, so there is nothing to put in a table.');
    return { list, from };
}

function jsonGrid(text: string) {
    const { list, from } = rowsOf(text);
    if (list.every((item) => item.kind === 'array')) {
        const [columns = [], ...rows] = list.map((item) => item.items.map(cellText));
        return { grid: { columns, rows }, from };
    }
    if (!list.some((item) => item.kind === 'object'))
        return { grid: { columns: ['value'], rows: list.map((item) => [cellText(item)]) }, from };
    const odd = list.findIndex((item) => item.kind !== 'object');
    if (odd >= 0)
        fail(
            'The list is mixed',
            `Item ${odd + 1} isn’t an object like the others, so it has no columns.`,
        );
    const rows = list.map((item) => flatRow(item, '', new Map()));
    const columns = [...new Set(rows.flatMap((row) => [...row.keys()]))];
    if (!columns.length) fail('No columns', 'The objects in the list are empty.');
    return {
        grid: { columns, rows: rows.map((row) => columns.map((name) => cellText(row.get(name)))) },
        from,
    };
}

export const jsonToCsv = textTool({
    id: 'json-to-csv',
    description:
        'Turn a JSON list of objects into CSV; nested objects become columns such as address.city.',
    run: (text) => writeTable(jsonGrid(text).grid, ','),
    summary: (_result, _options, input) => {
        const { grid, from } = jsonGrid(input);
        return [...size(grid), from ? `Rows from “${from}”` : 'Every key in any row is a column'];
    },
    downloads: ['CSV', 'TSV'],
    api: ['json', 'to-csv'],
    examples: [
        [
            '[{"id":1,"at":{"city":"Oslo"}},{"id":2,"tags":["a","b"],"note":"x, y"}]',
            {},
            'id,at.city,tags,note\n1,Oslo,,\n2,,"[""a"",""b""]","x, y"',
        ],
    ],
});

export const tsvToCsv = textTool({
    id: 'tsv-to-csv',
    description: 'Turn tab-separated rows, such as cells copied from a spreadsheet, into CSV.',
    run: (text) => writeTable(openTable(text, '\t').grid, ','),
    summary: (_result, _options, input) => [...size(openTable(input, '\t').grid), 'tab → comma'],
    downloads: ['CSV'],
    api: ['csv', 'from-tsv'],
    examples: [['id\tname\n1\tAda, L.', {}, 'id,name\n1,"Ada, L."']],
});

export const csvToTsv = textTool({
    id: 'csv-to-tsv',
    description: 'Turn CSV into tab-separated rows you can paste into a spreadsheet.',
    options: { delimiter },
    run: (text, options) => writeTable(openTable(text, options.delimiter).grid, '\t'),
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        return [...size(grid), `${note} → tab`];
    },
    downloads: ['TSV'],
    api: ['csv', 'to-tsv'],
    examples: [['id;name\n1;"Ada; L."', {}, 'id\tname\n1\tAda; L.']],
});

export const csvDelimiterConverter = textTool({
    id: 'csv-delimiter-converter',
    description: 'Change what separates the values in a CSV, and quote only where it is needed.',
    options: {
        delimiter,
        outputDelimiter,
        trim: z.boolean().default(true).describe('Take spaces off both ends of every value'),
        lineEndings: z
            .enum(['lf', 'crlf'])
            .default('lf')
            .describe('Line endings of the result: lf, or crlf for older Windows programs'),
    },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        const tidy = (row: string[]) => (options.trim ? row.map((cell) => cell.trim()) : row);
        return [grid.columns, ...grid.rows]
            .map((row) => csvLine(tidy(row), options.outputDelimiter))
            .join(options.lineEndings === 'crlf' ? '\r\n' : '\n');
    },
    summary: (_result, options, input) => {
        const { grid, note } = openTable(input, options.delimiter);
        return [...size(grid), `${note} → ${delimiterName(options.outputDelimiter)}`];
    },
    downloads: ['CSV'],
    api: ['csv', 'delimiter'],
    examples: [
        ['a, b\n1 ,"x;y"', { outputDelimiter: ';' }, 'a;b\n1;"x;y"'],
        ['a;b\n1;2', { outputDelimiter: '|', lineEndings: 'crlf' }, 'a|b\r\n1|2'],
    ],
});

const DIALECTS = {
    postgresql: 'PostgreSQL',
    sqlite: 'SQLite',
    mysql: 'MySQL',
    sqlserver: 'SQL Server',
} as const;

const insertOptions = {
    tableName: z.string().default('items').describe('The table to insert into; schema.table works'),
    dialect: z
        .enum(['postgresql', 'sqlite', 'mysql', 'sqlserver'])
        .default('postgresql')
        .describe('The database the SQL is for'),
    createTable: z.boolean().default(true).describe('Also write CREATE TABLE'),
    batchSize: z.number().int().min(1).max(1000).default(100).describe('Rows in each statement'),
};

type InsertOptions = {
    tableName: string;
    dialect: keyof typeof DIALECTS;
    createTable: boolean;
    batchSize: number;
};

const inserts = (names: string[], rows: SqlCell[][], options: InsertOptions) => {
    if (!rows.length)
        throw new ToolError('No rows', 'The first line is the column names; add rows under it.');
    return writeInserts(names, rows, {
        table: options.tableName.trim() || 'items',
        dialect: DIALECTS[options.dialect],
        create: options.createTable,
        batch: options.batchSize,
    });
};

export const csvToSqlInsert = textTool({
    id: 'csv-to-sql-insert',
    description: 'Turn CSV rows into SQL INSERT statements, quoted for your database.',
    options: {
        delimiter,
        ...insertOptions,
        inferTypes: z
            .boolean()
            .default(true)
            .describe('Write columns of only numbers without quotes'),
        emptyAsNull: z.boolean().default(true).describe('Write empty cells as NULL'),
    },
    run: (text, options) => {
        const { grid } = openTable(text, options.delimiter);
        const numeric = grid.columns.map(
            (_, at) =>
                options.inferTypes &&
                grid.rows.every((row) => {
                    const cell = row[at]?.trim() ?? '';
                    return cell ? /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(cell) : options.emptyAsNull;
                }),
        );
        const rows = grid.rows.map((row) =>
            row.map((cell, at): SqlCell =>
                !cell.trim() && options.emptyAsNull
                    ? null
                    : numeric[at]
                      ? exactNumber(cell.trim())
                      : cell,
            ),
        );
        return inserts(grid.columns, rows, options);
    },
    summary: (_result, options, input) => {
        const { grid } = openTable(input, options.delimiter);
        return [
            ...size(grid),
            countOf(Math.ceil(grid.rows.length / options.batchSize), 'statement'),
        ];
    },
    downloads: ['SQL'],
    api: ['csv', 'to-sql'],
    examples: [
        [
            "id,name\n1,O'Brien\n2,",
            { createTable: false },
            'INSERT INTO "items" ("id", "name") VALUES\n  (1, \'O\'\'Brien\'),\n  (2, NULL);',
        ],
    ],
});

function sqlRows(text: string) {
    const { list } = rowsOf(text);
    const odd = list.findIndex((item) => item.kind !== 'object');
    if (odd >= 0)
        fail('Not a list of rows', `Item ${odd + 1} isn’t an object, so it has no columns.`);
    const maps = list.map((item) => new Map(item.kind === 'object' ? item.entries : []));
    const names = [...new Set(maps.flatMap((row) => [...row.keys()]))];
    if (!names.length) fail('No columns', 'The objects in the list are empty.');
    const cell = (node: JsonNode | undefined): SqlCell => {
        if (!node) return null;
        if (node.kind === 'number') return exactNumber(node.raw);
        if (node.kind === 'array' || node.kind === 'object') return writeJson(node, 0);
        return valueOf(node) as SqlCell;
    };
    return { names, rows: maps.map((row) => names.map((name) => cell(row.get(name)))) };
}

export const jsonToSqlInsert = textTool({
    id: 'json-to-sql-insert',
    description:
        'Turn a JSON list of objects into SQL INSERT statements; nested values are stored as JSON text.',
    options: insertOptions,
    run: (text, options) => {
        const { names, rows } = sqlRows(text);
        return inserts(names, rows, options);
    },
    summary: (_result, options, input) => {
        const { names, rows } = sqlRows(input);
        return [
            countOf(rows.length, 'row'),
            countOf(names.length, 'column'),
            countOf(Math.ceil(rows.length / options.batchSize), 'statement'),
        ];
    },
    downloads: ['SQL'],
    api: ['json', 'to-sql'],
    examples: [
        [
            '[{"id":1,"ok":true},{"id":2,"tags":["a"]}]',
            { createTable: false, dialect: 'sqlite' },
            'INSERT INTO "items" ("id", "ok", "tags") VALUES\n  (1, 1, NULL),\n  (2, NULL, \'["a"]\');',
        ],
    ],
});
