import { devConvert } from '@/lib/dev-convert';
import { csvLine, delimiterName, readGrid, type Get } from '@/lib/csv-table';

export type Conversion = {
    from: string[];
    to: string[];
    valid: string;
    detail: string;
    size: string;
    input?: string;
    output?: string;
    secret?: { mode: 'encrypt' | 'decrypt'; text: string; password: string; cipher: string };
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const CSV = ['id,customer,total', 'A1, Rahim ,120.00', 'A2,Lena,85.50', 'A3,Kofi,240.00'].join(
    '\n',
);
const SQL_CSV = [
    'id,customer,total',
    'A1,Rahim,120.00',
    'A2,Lena,85.50',
    'A3,Kofi,',
    'A4,Mei,60.00',
].join('\n');
const ROWS: Json = [
    { id: 'A1', customer: 'Rahim', total: 120 },
    { id: 'A2', customer: 'Lena', total: 85.5 },
    { id: 'A3', customer: 'Kofi', total: 240 },
];
const NESTED: Json = {
    user: {
        name: 'Ada',
        roles: ['admin', 'editor'],
        address: { city: 'Dhaka', zip: '1207' },
    },
    active: true,
};
const UNSORTED: Json = { total: 120, id: 'A1', customer: { name: 'Rahim', city: 'Dhaka' } };
const SERVICE: Json = {
    service: 'api',
    port: 8080,
    replicas: 3,
    env: [{ name: 'LOG_LEVEL', value: 'info' }],
};
const NOTE: Json = { name: 'Ada', note: 'Line 1\nLine 2' };

const indentOf = (get: Get) => {
    const value = Math.round(Number(get('indent') ?? 2));
    return Number.isFinite(value) ? Math.min(8, Math.max(0, value)) : 2;
};
const lines = (value: string) => value.split('\n');
const bytes = (value: string) => new TextEncoder().encode(value).length;
const sizeOf = (value: string, kind = 'UTF-8') =>
    `${kind} · ${bytes(value).toLocaleString('en-GB')} B`;
const json = (value: Json, indent: number) => JSON.stringify(value, null, indent);
const isNumeric = (cell: string) => /^-?\d+(\.\d+)?$/.test(cell.trim());
const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));

function csvRecords(source: string, delimiter: unknown) {
    const read = readGrid(source, delimiter);
    const records = read.grid.rows.map((row) =>
        Object.fromEntries(
            read.grid.columns.map((column, index) => {
                const cell = (row[index] ?? '').trim();
                return [column, isNumeric(cell) ? Number(cell) : cell];
            }),
        ),
    );
    return { ...read, records };
}

function sortKeys(value: Json): Json {
    if (Array.isArray(value)) return value.map(sortKeys);
    if (value && typeof value === 'object')
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map((key) => [key, sortKeys(value[key] ?? null)]),
        );
    return value;
}

function flatten(value: Json, prefix = '', into: Record<string, Json> = {}) {
    if (value && typeof value === 'object' && Object.keys(value).length)
        Object.entries(value).forEach(([key, child]) =>
            flatten(child, prefix ? `${prefix}.${key}` : key, into),
        );
    else into[prefix] = value;
    return into;
}

function unflatten(flat: Record<string, Json>) {
    const root: Record<string, Json> = {};
    Object.entries(flat).forEach(([path, value]) => {
        const keys = path.split('.');
        let node: Record<string, Json> | Json[] = root;
        keys.forEach((key, index) => {
            const last = index === keys.length - 1;
            const target = node as Record<string, Json>;
            if (last) target[key] = value;
            else {
                target[key] ??= /^\d+$/.test(keys[index + 1] ?? '') ? [] : {};
                node = target[key] as Record<string, Json>;
            }
        });
    });
    return root as Json;
}

export function toYaml(value: Json, indent: number, depth = 0): string {
    const pad = ' '.repeat(indent * depth);
    const scalar = (item: Json) =>
        typeof item === 'string' && /[:#\n]|^\s|\s$|^$/.test(item)
            ? JSON.stringify(item)
            : String(item);
    if (Array.isArray(value))
        return value
            .map((item) => {
                if (item && typeof item === 'object')
                    return `${pad}- ${' '.repeat(indent - 2)}${toYaml(item, indent, depth + 1).slice(pad.length + indent)}`;
                return `${pad}- ${scalar(item)}`;
            })
            .join('\n');
    if (value && typeof value === 'object')
        return Object.entries(value)
            .map(([key, item]) =>
                item && typeof item === 'object'
                    ? `${pad}${key}:\n${toYaml(item, indent, depth + 1)}`
                    : `${pad}${key}: ${scalar(item)}`,
            )
            .join('\n');
    return `${pad}${scalar(value)}`;
}

function schemaOf(value: Json): Json {
    if (Array.isArray(value))
        return { type: 'array', items: value.length ? schemaOf(value[0] ?? null) : {} };
    if (value && typeof value === 'object')
        return {
            type: 'object',
            properties: Object.fromEntries(
                Object.entries(value).map(([key, item]) => [key, schemaOf(item)]),
            ),
            required: Object.keys(value),
        };
    if (value === null) return { type: 'null' };
    return {
        type: Number.isInteger(value)
            ? 'integer'
            : typeof value === 'number'
              ? 'number'
              : typeof value,
    };
}

function typeName(name: string) {
    const clean = name.replace(/[^A-Za-z0-9_$]+(.)?/g, (_, next: string | undefined) =>
        (next ?? '').toUpperCase(),
    );
    const cased = clean.charAt(0).toUpperCase() + clean.slice(1);
    return /^[A-Za-z_$]/.test(cased) ? cased : `T${cased}`;
}

function typescript(value: Json, root: string) {
    const blocks: string[] = [];
    const typeOf = (item: Json, key: string): string => {
        if (Array.isArray(item))
            return item.length ? `${typeOf(item[0] ?? null, key)}[]` : 'unknown[]';
        if (item && typeof item === 'object') return build(item, typeName(key));
        return item === null ? 'null' : typeof item;
    };
    const build = (item: { [key: string]: Json }, name: string) => {
        const body = Object.entries(item).map(([key, child]) => `  ${key}: ${typeOf(child, key)};`);
        blocks.push([`export interface ${name} {`, ...body, '}'].join('\n'));
        return name;
    };
    typeOf(value, root || 'Root');
    return blocks.reverse().join('\n\n');
}

const QUOTES: Record<string, [string, string]> = {
    postgresql: ['"', '"'],
    sqlite: ['"', '"'],
    mysql: ['`', '`'],
    sqlserver: ['[', ']'],
};
const DIALECTS: Record<string, string> = {
    postgresql: 'PostgreSQL',
    sqlite: 'SQLite',
    mysql: 'MySQL',
    sqlserver: 'SQL Server',
};

function sqlInserts(records: Record<string, Json>[], get: Get, typed: boolean, nulls: boolean) {
    const dialect = text(get('dialect')) || 'postgresql';
    const [open, close] = QUOTES[dialect] ?? ['"', '"'];
    const name = (value: string) => `${open}${value}${close}`;
    const table = name(text(get('tableName')).trim() || 'items');
    const columns = Object.keys(records[0] ?? {});
    const batch = Math.max(1, Math.round(Number(get('batchSize') ?? 100)) || 100);
    const literal = (value: Json) => {
        if (value === '' && nulls) return 'NULL';
        if (value === null) return 'NULL';
        if (typed && (typeof value === 'number' || typeof value === 'boolean'))
            return String(value);
        return `'${String(value).replace(/'/g, "''")}'`;
    };
    const numeric = (column: string) =>
        records.every((row) => typeof row[column] === 'number' || row[column] === '');
    const out: string[] = [];
    if (get('createTable') !== false) {
        out.push(`CREATE TABLE ${table} (`);
        columns.forEach((column, index) =>
            out.push(
                `  ${name(column)} ${typed && numeric(column) ? (dialect === 'sqlserver' ? 'DECIMAL(12,2)' : 'NUMERIC') : dialect === 'sqlserver' ? 'NVARCHAR(255)' : 'TEXT'}${index < columns.length - 1 ? ',' : ''}`,
            ),
        );
        out.push(');', '');
    }
    let statements = 0;
    for (let start = 0; start < records.length; start += batch) {
        const part = records.slice(start, start + batch);
        statements++;
        out.push(`INSERT INTO ${table} (${columns.map(name).join(', ')}) VALUES`);
        part.forEach((row, index) =>
            out.push(
                `  (${columns.map((column) => literal(row[column] ?? null)).join(', ')})${index === part.length - 1 ? ';' : ','}`,
            ),
        );
    }
    return {
        out,
        detail: `${DIALECTS[dialect] ?? dialect} · ${statements} INSERT ${statements === 1 ? 'statement' : 'statements'}, up to ${batch} rows each`,
    };
}

function report(
    from: string,
    to: string,
    valid: string,
    detail: string,
    size?: string,
): Conversion {
    return { from: lines(from), to: lines(to), valid, detail, size: size ?? sizeOf(to) };
}

const RUNS: Record<string, (get: Get) => Conversion> = {
    'csv-to-json': (get) => {
        const read = csvRecords(CSV, get('delimiter'));
        const out = json(read.records as Json, indentOf(get));
        return report(
            CSV,
            out,
            `${read.records.length} rows · ${read.grid.columns.length} columns`,
            `Read ${read.note} · header row used as keys`,
        );
    },
    'json-to-csv': () => {
        const rows = ROWS as Record<string, Json>[];
        const columns = Object.keys(rows[0] ?? {});
        const out = [columns, ...rows.map((row) => columns.map((column) => text(row[column])))]
            .map((row) => csvLine(row, ','))
            .join('\n');
        return report(
            json(ROWS, 2),
            out,
            `${rows.length} objects · ${columns.length} columns`,
            'Keys from every object become columns',
        );
    },
    'json-schema-generator': (get) => {
        const schema = {
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            ...(schemaOf(ROWS) as object),
        };
        if (text(get('mode')) === 'check') {
            const out = (ROWS as Record<string, Json>[]).map(
                (row, index) => `✓ $[${index}] matches · ${Object.keys(row).length} properties`,
            );
            return {
                ...report(
                    json(ROWS, 2),
                    out.join('\n'),
                    'Valid against the schema',
                    '3 of 3 items match',
                ),
                output: 'Check',
                size: 'Draft 2020-12',
            };
        }
        const out = json(schema as Json, 2);
        return report(
            json(ROWS, 2),
            out,
            'Schema generated',
            '3 properties · all required',
            `Draft 2020-12 · ${bytes(out)} B`,
        );
    },
    'tsv-to-csv': () => {
        const read = readGrid(CSV.replace(/,/g, '\t'), '\t');
        const out = [read.grid.columns, ...read.grid.rows]
            .map((row) => csvLine(row, ','))
            .join('\n');
        return report(
            CSV.replace(/,/g, '\t'),
            out,
            `${read.grid.rows.length + 1} rows · ${read.grid.columns.length} columns`,
            'Tabs replaced with commas',
        );
    },
    'csv-to-tsv': (get) => {
        const read = readGrid(CSV, get('delimiter'));
        const out = [read.grid.columns, ...read.grid.rows].map((row) => row.join('\t')).join('\n');
        return report(
            CSV,
            out,
            `${read.grid.rows.length + 1} rows · ${read.grid.columns.length} columns`,
            `Read ${read.note}`,
        );
    },
    'csv-delimiter-converter': (get) => {
        const read = readGrid(CSV, get('delimiter'));
        const to = text(get('outputDelimiter')) || ',';
        const trim = get('trim') !== false;
        const crlf = text(get('lineEndings')) === 'crlf';
        const rows = [read.grid.columns, ...read.grid.rows].map((row) =>
            csvLine(trim ? row.map((cell) => cell.trim()) : row, to),
        );
        const out = rows.join(crlf ? '\r\n' : '\n');
        return {
            ...report(
                CSV,
                rows.join('\n'),
                `${rows.length} rows · ${read.grid.columns.length} columns`,
                `${delimiterName(read.delimiter)} → ${delimiterName(to)}${trim ? ' · spaces trimmed' : ''}`,
            ),
            size: `${crlf ? 'CRLF' : 'LF'} · ${bytes(out)} B`,
            input: `CSV, ${delimiterName(read.delimiter)}`,
            output: `CSV, ${delimiterName(to)}`,
        };
    },
    'yaml-to-json': (get) => {
        const indent = indentOf(get);
        const toJson = text(get('direction')) !== 'JSON → YAML';
        const yaml = toYaml(SERVICE, toJson ? 2 : Math.max(2, indent));
        const source = toJson ? yaml : json(SERVICE, 2);
        const out = toJson ? json(SERVICE, indent) : yaml;
        return {
            ...report(source, out, toJson ? 'Valid YAML' : 'Valid JSON', '4 keys · 1 list'),
            input: toJson ? 'YAML' : 'JSON',
            output: toJson ? 'JSON' : 'YAML',
        };
    },
    'json-minifier': () => {
        const source = json(NESTED, 2);
        const out = JSON.stringify(NESTED);
        return report(
            source,
            out,
            'Valid JSON',
            `${bytes(source)} B → ${bytes(out)} B · ${Math.round((1 - bytes(out) / bytes(source)) * 100)}% smaller`,
            '1 line',
        );
    },
    'json-sort-keys': (get) =>
        report(
            json(UNSORTED, 2),
            json(sortKeys(UNSORTED), indentOf(get)),
            'Valid JSON',
            '5 keys sorted A–Z at every level',
        ),
    'json-flatten': (get) => {
        const flat = flatten(NESTED);
        return report(
            json(NESTED, 2),
            json(flat, indentOf(get)),
            'Valid JSON',
            `3 levels → ${Object.keys(flat).length} keys, joined with “.”`,
        );
    },
    'json-unflatten': (get) => {
        const flat = flatten(NESTED);
        return report(
            json(flat, 2),
            json(unflatten(flat), indentOf(get)),
            'Valid JSON',
            `${Object.keys(flat).length} keys → 3 levels, split on “.”`,
        );
    },
    'json-escape': () => {
        const source = json(NOTE, 2);
        const out = JSON.stringify(source);
        return report(
            source,
            out,
            'Escaped',
            `${(out.match(/\\"/g) ?? []).length} quotes · ${(source.match(/\n/g) ?? []).length} line breaks escaped`,
            `1 line · ${bytes(out)} B`,
        );
    },
    'json-unescape': () => {
        const out = json(NOTE, 2);
        return report(JSON.stringify(out), out, 'Valid JSON', 'Unescaped and formatted');
    },
    'json-to-typescript': (get) => {
        const out = typescript(NESTED, typeName(text(get('rootName')).trim() || 'Root'));
        return report(
            json(NESTED, 2),
            out,
            `${(out.match(/interface/g) ?? []).length} interfaces`,
            'Nested objects get their own type',
            `TypeScript · ${bytes(out)} B`,
        );
    },
    'csv-to-sql-insert': (get) => {
        const read = csvRecords(SQL_CSV, get('delimiter'));
        const typed = get('inferTypes') !== false;
        const records = typed
            ? read.records
            : read.records.map((row) =>
                  Object.fromEntries(Object.entries(row).map(([key, value]) => [key, text(value)])),
              );
        const sql = sqlInserts(
            records as Record<string, Json>[],
            get,
            typed,
            get('emptyAsNull') !== false,
        );
        return {
            ...report(SQL_CSV, sql.out.join('\n'), `${read.records.length} rows`, sql.detail),
            size: `Read ${read.note} · ${bytes(sql.out.join('\n'))} B`,
        };
    },
    'json-to-sql-insert': (get) => {
        const sql = sqlInserts(ROWS as Record<string, Json>[], get, true, true);
        return report(
            json(ROWS, 2),
            sql.out.join('\n'),
            '3 objects',
            sql.detail,
            `SQL · ${bytes(sql.out.join('\n'))} B`,
        );
    },
};

export function convert(id: string, get: Get) {
    return RUNS[id]?.(get) ?? devConvert(id, get);
}

const get = (values: Record<string, unknown>) => (key: string) => values[key];
console.assert(convert('csv-to-json', get({ indent: 0 }))?.to.length === 1, 'indent 0 is one line');
console.assert(
    convert('json-unflatten', get({ indent: 2 }))?.to.join('\n') === json(NESTED, 2),
    'unflatten undoes flatten',
);
console.assert(
    convert('csv-to-sql-insert', get({ batchSize: 2, createTable: false }))?.to.filter((line) =>
        line.startsWith('INSERT'),
    ).length === 2,
    'batches split inserts',
);
console.assert(
    convert('json-to-typescript', get({ rootName: 'order item' }))?.to[0] ===
        'export interface OrderItem {',
    'root name',
);
console.assert(toYaml(SERVICE, 2).split('\n')[4] === '  - name: LOG_LEVEL', 'yaml lists');

export type JsonDocument = {
    lines: string[];
    valid: string;
    detail: string;
    size: string;
    facts: [string, string][];
};

const RESPONSE: Json = {
    status: 'ok',
    data: {
        count: 3,
        orders: [
            { id: 'A1', customer: 'Rahim', total: 120 },
            { id: 'A2', customer: 'Lena', total: 85.5 },
            { id: 'A3', customer: 'Kofi', total: 240 },
        ],
    },
};

const CARGO: [string, [string, string][]][] = [
    [
        '[package]',
        [
            ['name', '"devtools"'],
            ['version', '"1.4.0"'],
        ],
    ],
    [
        '[dependencies]',
        [
            ['serde', '{ version = "1.0", features = ["derive"] }'],
            ['tokio', '"1.38"'],
        ],
    ],
    [
        '[[bin]]',
        [
            ['name', '"cli"'],
            ['path', '"src/main.rs"'],
        ],
    ],
];

function depthOf(value: Json): number {
    if (value && typeof value === 'object')
        return 1 + Math.max(0, ...Object.values(value).map((child) => depthOf(child)));
    return 0;
}

export function jsonDocument(id: string, get: Get): JsonDocument | undefined {
    const indent = indentOf(get);
    if (id === 'json-studio') {
        const value = get('sortKeys') === true ? sortKeys(RESPONSE) : RESPONSE;
        const out = json(value, indent);
        const keys = Object.keys(flatten(RESPONSE)).length;
        return {
            lines: lines(out),
            valid: 'Valid JSON',
            detail: indent
                ? `Formatted, ${get('sortKeys') === true ? 'keys sorted A–Z' : 'key order kept'}`
                : 'Minified to one line',
            size: `${bytes(JSON.stringify(RESPONSE))} B → ${bytes(out)} B`,
            facts: [
                ['Values', String(keys)],
                ['Depth', `${depthOf(RESPONSE)} levels`],
                ['Lines', String(lines(out).length)],
            ],
        };
    }
    if (id === 'toml-formatter') {
        const pad = ' '.repeat(indent);
        const folded = text(get('expand-collapse')) === 'Collapse';
        const out = CARGO.flatMap(([table, entries], index) => [
            ...(index ? [''] : []),
            folded ? `${table} … ${entries.length} keys` : table,
            ...(folded ? [] : entries.map(([key, value]) => `${pad}${key} = ${value}`)),
        ]);
        return {
            lines: out,
            valid: 'Valid TOML',
            detail: `${CARGO.length} tables · ${CARGO.reduce((sum, [, entries]) => sum + entries.length, 0)} keys`,
            size: `${bytes(out.join('\n'))} B`,
            facts: [
                ['Type', 'Inline table'],
                ['Keys', 'version, features'],
            ],
        };
    }
    return undefined;
}

console.assert(
    jsonDocument('json-studio', get({ indent: 0 }))?.lines.length === 1,
    'indent 0 minifies',
);
console.assert(
    jsonDocument('toml-formatter', get({ indent: 4 }))?.lines[1] === '    name = "devtools"',
    'toml entries indented',
);
