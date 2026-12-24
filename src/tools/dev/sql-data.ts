import { z } from 'zod';

import { csvLine, detectDelimiter, parseCsv } from '@/lib/csv-table';
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { textTool } from '@/tools/dev/text-tool';

const DIALECTS = ['PostgreSQL', 'MySQL', 'SQLite', 'SQL Server'] as const;
type Dialect = (typeof DIALECTS)[number];

class Exact {
    constructor(readonly text: string) {}
}

export type SqlCell = string | number | boolean | null | Exact;

export const exactNumber = (text: string): SqlCell => new Exact(text);

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

export const sqlName = (name: string, dialect: Dialect) =>
    dialect === 'MySQL'
        ? `\`${name.replace(/`/g, '``')}\``
        : dialect === 'SQL Server'
          ? `[${name.replace(/\]/g, ']]')}]`
          : `"${name.replace(/"/g, '""')}"`;

export function sqlText(text: string, dialect: Dialect) {
    if (text.includes('\u0000'))
        throw new ToolError(
            'Unsafe character',
            'A value has a null character, which SQL text can’t hold.',
        );
    const quoted = text.replace(/'/g, "''");
    if (dialect === 'MySQL') return `'${quoted.replace(/\\/g, '\\\\')}'`;
    return `${dialect === 'SQL Server' && /\P{ASCII}/u.test(text) ? 'N' : ''}'${quoted}'`;
}

const cellText = (value: SqlCell, dialect: Dialect) => {
    if (value === null) return 'NULL';
    if (value instanceof Exact) return value.text;
    if (typeof value === 'boolean')
        return dialect === 'SQLite' || dialect === 'SQL Server'
            ? String(Number(value))
            : String(value).toUpperCase();
    return typeof value === 'number' ? String(value) : sqlText(value, dialect);
};

function typeOf(values: SqlCell[], dialect: Dialect) {
    const some = values.filter((value) => value !== null);
    const all = (test: (value: SqlCell) => boolean) => some.length > 0 && some.every(test);
    const digits = (value: SqlCell) =>
        value instanceof Exact ? value.text : typeof value === 'number' ? String(value) : '';
    if (all((value) => typeof value === 'boolean'))
        return dialect === 'SQL Server' ? 'BIT' : dialect === 'SQLite' ? 'INTEGER' : 'BOOLEAN';
    if (all((value) => /^-?\d+$/.test(digits(value))))
        return some.some((value) => Math.abs(Number(digits(value))) > 2_147_483_647)
            ? dialect === 'SQLite'
                ? 'INTEGER'
                : some.some(
                        (value) =>
                            BigInt(digits(value)) !== BigInt.asIntN(64, BigInt(digits(value))),
                    )
                  ? 'DECIMAL(38, 0)'
                  : 'BIGINT'
            : 'INTEGER';
    if (all((value) => digits(value) !== ''))
        return { PostgreSQL: 'NUMERIC', MySQL: 'DOUBLE', SQLite: 'REAL', 'SQL Server': 'FLOAT' }[
            dialect
        ];
    return dialect === 'SQL Server' ? 'NVARCHAR(MAX)' : 'TEXT';
}

export function writeInserts(
    names: string[],
    rows: SqlCell[][],
    options: { table: string; dialect: Dialect; create: boolean; batch: number },
) {
    const { dialect } = options;
    const table = options.table
        .split('.')
        .map((part) => sqlName(part.trim(), dialect))
        .join('.');
    const columns = names.map((name) => sqlName(name, dialect));
    const statements: string[] = [];
    if (options.create)
        statements.push(
            `CREATE TABLE ${table} (\n${columns
                .map(
                    (column, index) =>
                        `  ${column} ${typeOf(
                            rows.map((row) => row[index] ?? null),
                            dialect,
                        )}`,
                )
                .join(',\n')}\n);\n`,
        );
    for (let at = 0; at < rows.length; at += options.batch)
        statements.push(
            `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n${rows
                .slice(at, at + options.batch)
                .map(
                    (row) =>
                        `  (${names.map((_, index) => cellText(row[index] ?? null, dialect)).join(', ')})`,
                )
                .join(',\n')};`,
        );
    return statements.join('\n');
}

export const writeCsv = (names: string[], rows: SqlCell[][]) =>
    [names, ...rows.map((row) => row.map((value) => (value === null ? '' : String(value))))]
        .map((row) => csvLine(row, ','))
        .join('\n');

function readJson(text: string) {
    try {
        const exact = (_key: string, value: unknown, context?: { source?: string }) =>
            typeof value === 'number' && context?.source && String(value) !== context.source
                ? NUMBER.test(context.source)
                    ? new Exact(context.source)
                    : value
                : value;
        return JSON.parse(text, exact as (key: string, value: unknown) => unknown) as unknown;
    } catch (error) {
        throw new ToolError(
            'Not valid JSON',
            error instanceof Error ? error.message : 'Check the brackets and quotes.',
        );
    }
}

const cellOf = (value: unknown): SqlCell =>
    value === null || value === undefined
        ? null
        : value instanceof Exact || ['string', 'number', 'boolean'].includes(typeof value)
          ? (value as SqlCell)
          : JSON.stringify(value, (_key, item: unknown) =>
                item instanceof Exact ? item.text : item,
            );

function tableOf(text: string, source: 'CSV' | 'JSON') {
    if (source === 'JSON') {
        const data = readJson(text);
        const list = Array.isArray(data) ? data : [data];
        if (
            !list.length ||
            list.some(
                (row) =>
                    row === null ||
                    typeof row !== 'object' ||
                    Array.isArray(row) ||
                    row instanceof Exact,
            )
        )
            throw new ToolError(
                'Not a list of rows',
                'The JSON must be a list of objects, one for each row.',
            );
        const records = list as Record<string, unknown>[];
        const names = [...new Set(records.flatMap((row) => Object.keys(row)))];
        if (!names.length) throw new ToolError('No columns', 'The objects have no names in them.');
        return { names, rows: records.map((row) => names.map((name) => cellOf(row[name]))) };
    }
    const grid = parseCsv(text.replace(/^\ufeff/, '').trim(), detectDelimiter(text));
    if (!grid.rows.length)
        throw new ToolError('No rows', 'The first line is the column names; add rows under it.');
    const blank = grid.columns.findIndex((name) => !name.trim());
    if (blank >= 0)
        throw new ToolError('A column has no name', `Name column ${blank + 1} in the first line.`);
    const names = grid.columns.map((name) => name.trim());
    if (new Set(names).size < names.length)
        throw new ToolError('Two columns share a name', 'Give each column its own name.');
    const wide = grid.rows.findIndex((row) => row.length > names.length);
    if (wide >= 0)
        throw new ToolError(
            `Row ${wide + 2} is too long`,
            `It has ${grid.rows[wide]?.length} values for ${names.length} columns.`,
        );
    const numeric = names.map((_, index) =>
        grid.rows.every((row) => !row[index]?.trim() || NUMBER.test(row[index]?.trim() ?? '')),
    );
    return {
        names,
        rows: grid.rows.map((row) =>
            names.map((_, index): SqlCell => {
                const cell = row[index] ?? '';
                if (!cell.trim()) return null;
                return numeric[index] ? new Exact(cell.trim()) : cell;
            }),
        ),
    };
}

export const sqlInsertGenerator = textTool({
    id: 'sql-insert-generator',
    description:
        'Turn CSV or JSON rows into INSERT statements, with values quoted for your database.',
    options: {
        source: z.enum(['CSV', 'JSON']).default('CSV').describe('The format of the input'),
        table: z.string().default('items').describe('The table to insert into; schema.table works'),
        dialect: z.enum(DIALECTS).default('PostgreSQL').describe('The database the SQL is for'),
        create: z.enum(['No', 'Yes']).default('No').describe('Also write CREATE TABLE'),
        batch: z.number().int().min(1).max(1000).default(100).describe('Rows in each statement'),
    },
    run: (text, options) => {
        const { names, rows } = tableOf(text, options.source);
        return writeInserts(names, rows, {
            table: options.table.trim() || 'items',
            dialect: options.dialect,
            create: options.create === 'Yes',
            batch: options.batch,
        });
    },
    summary: (_result, options, input) => {
        const { names, rows } = tableOf(input, options.source);
        return [
            `${countOf(rows.length, 'row')} of ${countOf(names.length, 'column')}`,
            countOf(Math.ceil(rows.length / options.batch), 'statement'),
            ...(options.source === 'CSV' ? ['Empty cells become NULL'] : []),
        ];
    },
    downloads: ['SQL'],
    api: ['sql', 'insert'],
    examples: [
        [
            "id,name\n1,Ada\n2,O'Brien\n3,",
            {},
            'INSERT INTO "items" ("id", "name") VALUES\n  (1, \'Ada\'),\n  (2, \'O\'\'Brien\'),\n  (3, NULL);',
        ],
    ],
});

function valuesOf(text: string, source: 'Lines' | 'CSV' | 'JSON'): string[] {
    if (source === 'JSON') {
        const data = readJson(text);
        if (!Array.isArray(data))
            throw new ToolError('Not a list', 'The JSON must be a list such as [1, 2].');
        return data
            .filter((value) => value !== null)
            .map((value) =>
                value instanceof Exact
                    ? value.text
                    : typeof value === 'object'
                      ? JSON.stringify(value)
                      : String(value),
            );
    }
    if (source === 'CSV') {
        const trimmed = text.replace(/^\ufeff/, '').trim();
        const grid = parseCsv(trimmed, detectDelimiter(trimmed));
        return [grid.columns, ...grid.rows]
            .flat()
            .map((value) => value.trim())
            .filter(Boolean);
    }
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
}

export const sqlInClause = textTool({
    id: 'sql-in-clause-generator',
    description: 'Turn a list of values into a SQL IN (…) clause, quoted for your database.',
    options: {
        source: z
            .enum(['Lines', 'CSV', 'JSON'])
            .default('Lines')
            .describe('The format of the input'),
        dialect: z.enum(DIALECTS).default('PostgreSQL').describe('The database the SQL is for'),
        type: z
            .enum(['Text', 'Number', 'Auto'])
            .default('Text')
            .describe('Quote every value, none, or only those that aren’t numbers'),
        unique: z.enum(['Yes', 'No']).default('Yes').describe('Leave out repeated values'),
        column: z.string().default('').describe('A column name to put before IN'),
    },
    run: (text, options) => {
        const all = valuesOf(text, options.source);
        const values = options.unique === 'Yes' ? [...new Set(all)] : all;
        if (!values.length) throw new ToolError('No values', 'An empty IN () isn’t valid SQL.');
        const bad =
            options.type === 'Number' ? values.find((value) => !NUMBER.test(value)) : undefined;
        if (bad !== undefined)
            throw new ToolError(
                `“${bad}” isn’t a number`,
                'Set Value type to Text or Auto to keep it.',
            );
        const list = values.map((value) =>
            options.type === 'Number' || (options.type === 'Auto' && NUMBER.test(value))
                ? value
                : sqlText(value, options.dialect),
        );
        const column = options.column
            .trim()
            .split('.')
            .filter(Boolean)
            .map((part) => sqlName(part, options.dialect))
            .join('.');
        return `${column && `${column} `}IN (${list.join(', ')})`;
    },
    summary: (_result, options, input) => {
        const all = valuesOf(input, options.source);
        const kept = options.unique === 'Yes' ? new Set(all).size : all.length;
        return [
            countOf(kept, 'value'),
            ...(kept < all.length ? [`${countOf(all.length - kept, 'duplicate')} left out`] : []),
            ...(kept > 1000 ? ['Over 1,000: some databases refuse that many'] : []),
        ];
    },
    downloads: ['SQL'],
    api: ['sql', 'in-clause'],
    examples: [
        ['apple\npear\napple', {}, "IN ('apple', 'pear')"],
        [
            '1042,007,1043',
            { source: 'CSV', type: 'Auto', column: 'id' },
            '"id" IN (1042, \'007\', 1043)',
        ],
    ],
});
