import type { Get } from '@/lib/csv-table';

type Column = {
    name: string;
    type: 'int' | 'text' | 'money';
    pk?: boolean;
    unique?: boolean;
    ref?: string;
};

export const TABLES: { name: string; columns: Column[] }[] = [
    {
        name: 'users',
        columns: [
            { name: 'id', type: 'int', pk: true },
            { name: 'name', type: 'text' },
            { name: 'email', type: 'text', unique: true },
        ],
    },
    {
        name: 'orders',
        columns: [
            { name: 'id', type: 'int', pk: true },
            { name: 'user_id', type: 'int', ref: 'users.id' },
            { name: 'total', type: 'money' },
        ],
    },
    {
        name: 'items',
        columns: [
            { name: 'order_id', type: 'int', ref: 'orders.id' },
            { name: 'sku', type: 'text' },
        ],
    },
];

const TYPES: Record<string, Record<Column['type'], string>> = {
    dbml: { int: 'integer', text: 'varchar', money: 'decimal' },
    mermaid: { int: 'int', text: 'string', money: 'decimal' },
    postgres: { int: 'integer', text: 'varchar(255)', money: 'numeric(12,2)' },
    mysql: { int: 'int', text: 'varchar(255)', money: 'decimal(12,2)' },
    mssql: { int: 'int', text: 'nvarchar(255)', money: 'decimal(12,2)' },
    oracle: { int: 'number(10)', text: 'varchar2(255)', money: 'number(12,2)' },
    snowflake: { int: 'number', text: 'varchar', money: 'number(12,2)' },
    sqlite: { int: 'integer', text: 'text', money: 'real' },
};

const NAMES: Record<string, string> = {
    dbml: 'DBML',
    mermaid: 'Mermaid ER',
    postgres: 'PostgreSQL',
    mysql: 'MySQL',
    mssql: 'SQL Server',
    oracle: 'Oracle',
    snowflake: 'Snowflake',
    sqlite: 'SQLite',
    json: 'JSON',
    sql: 'SQL',
    svg: 'SVG',
};

const EXTENSIONS: Record<string, string> = {
    dbml: 'dbml',
    json: 'json',
    sql: 'sql',
    mermaid: 'mmd',
    svg: 'svg',
};

function sql(dialect: string) {
    const types = TYPES[dialect] ?? TYPES.postgres;
    const quote = (name: string) =>
        dialect === 'mysql' ? `\`${name}\`` : dialect === 'mssql' ? `[${name}]` : name;
    return TABLES.flatMap((table, index) => [
        ...(index ? [''] : []),
        `CREATE TABLE ${quote(table.name)} (`,
        ...table.columns.map((column, at) => {
            const extra = `${column.pk ? ' PRIMARY KEY' : ''}${column.unique ? ' UNIQUE' : ''}${column.ref ? ` REFERENCES ${column.ref.replace('.', '(')})` : ''}`;
            return `  ${quote(column.name)} ${types?.[column.type] ?? column.type}${extra}${at < table.columns.length - 1 ? ',' : ''}`;
        }),
        ');',
    ]);
}

export function schemaSource(format: string) {
    if (format === 'dbml')
        return TABLES.flatMap((table, index) => [
            ...(index ? [''] : []),
            `Table ${table.name} {`,
            ...table.columns.map((column) => {
                const notes = [
                    column.pk ? 'pk' : '',
                    column.unique ? 'unique' : '',
                    column.ref ? `ref: > ${column.ref}` : '',
                ]
                    .filter(Boolean)
                    .join(', ');
                return `  ${column.name} ${TYPES.dbml?.[column.type] ?? ''}${notes ? ` [${notes}]` : ''}`;
            }),
            '}',
        ]);
    if (format === 'mermaid')
        return [
            'erDiagram',
            ...TABLES.flatMap((table) => [
                `  ${table.name} {`,
                ...table.columns.map(
                    (column) =>
                        `    ${TYPES.mermaid?.[column.type] ?? ''} ${column.name}${column.pk ? ' PK' : column.ref ? ' FK' : ''}`,
                ),
                '  }',
            ]),
            ...TABLES.flatMap((table) =>
                table.columns
                    .filter((column) => column.ref)
                    .map(
                        (column) =>
                            `  ${column.ref?.split('.')[0]} ||--o{ ${table.name} : "${column.name}"`,
                    ),
            ),
        ];
    if (format === 'json') return JSON.stringify({ tables: TABLES }, null, 2).split('\n');
    return sql(format);
}

export function schemaExport(get: Get) {
    const output = String(get('output') ?? 'mermaid');
    const dialect = String(get('dialect') ?? 'postgres');
    const source = String(get('source') ?? 'dbml');
    return {
        source: schemaSource(source),
        sourceName: NAMES[source] ?? source,
        file: `schema.${EXTENSIONS[output] ?? output}`,
        format: output === 'sql' ? `SQL, ${NAMES[dialect] ?? dialect}` : (NAMES[output] ?? output),
        dialect: `${NAMES[dialect] ?? dialect}${output === 'sql' ? '' : ' · used for SQL'}`,
        theme: (get('theme') === 'dark' ? 'dark' : 'light') as 'light' | 'dark',
    };
}

console.assert(schemaSource('mysql')[1] === '  `id` int PRIMARY KEY,', 'mysql quoting');
console.assert(
    schemaSource('mermaid').at(-1) === '  orders ||--o{ items : "order_id"',
    'mermaid refs',
);
