import {
    csvToInsert,
    INSERT_DEFAULTS,
    jsonToInsert,
    quote,
    type InsertDialect,
} from '@/features/data-tools/sql-insert';
import { parseCsv } from '@/features/json/engine/csv';
import type { Json } from '@/features/json/engine/types';
import { random } from '@/features/sample/fake';

const dialects: Record<string, InsertDialect> = {
    PostgreSQL: 'postgresql',
    MySQL: 'mysql',
    SQLite: 'sqlite',
    'SQL Server': 'sqlserver',
};
function parseJson(input: string) {
    try {
        return JSON.parse(input) as Json;
    } catch {
        throw new Error('Enter valid JSON.');
    }
}

export function insertSql(
    input: string,
    source: string,
    dialect: string,
    table: string,
    create: boolean,
    batch: number,
) {
    const options = {
        ...INSERT_DEFAULTS,
        tableName: table,
        createTable: create,
        batchSize: batch,
        dialect: dialects[dialect] ?? 'postgresql',
    };
    if (source === 'JSON') return jsonToInsert(parseJson(input), options);
    const parsed = parseCsv(input, 'auto', {
        records: false,
        strict: true,
        maxColumns: 300,
        maxCells: 30000,
    });
    if (!parsed.ok)
        throw new Error(
            /^\s*[[{]/.test(input)
                ? 'This looks like JSON. Set Input format to JSON.'
                : 'Enter valid CSV with a header row.',
        );
    return csvToInsert(parsed.table.headers, parsed.table.rows, options);
}

const numericLiteral = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
export function inClause(
    input: string,
    source: string,
    dialect: string,
    valueType: string,
    unique: boolean,
) {
    let items: Json[];
    if (source === 'JSON') {
        const array = parseJson(input);
        if (
            !Array.isArray(array) ||
            array.some((value) => typeof value === 'object' && value !== null)
        )
            throw new Error('Enter an array of JSON strings, numbers, booleans or nulls.');
        items = array;
    } else if (source === 'CSV') {
        // Prepend a dummy row to use the shared CSV parser without assigning user values as headers.
        const parsed = parseCsv('Value\n' + input, ',', {
            records: false,
            strict: false,
            trimCells: false,
            maxColumns: 500,
            maxCells: 10000,
        });
        if (!parsed.ok) throw new Error('Enter valid comma-separated values.');
        items = parsed.table.rows.flat();
    } else
        items = input
            .split(/\r?\n/)
            .map((value) => value.trim())
            .filter(Boolean);
    if (!items.length) throw new Error('Enter at least one value.');
    const target = dialects[dialect] ?? 'postgresql';
    const numbers = (value: string) => numericLiteral.test(value) && Number.isFinite(Number(value));
    const values = items.map((value) => {
        if (value === null && valueType === 'Auto') return 'NULL';
        if (typeof value === 'boolean' && valueType === 'Auto')
            return target === 'sqlserver' ? (value ? '1' : '0') : value ? 'TRUE' : 'FALSE';
        const raw = String(value);
        if (valueType === 'Number' && !numbers(raw))
            throw new Error('Each value must be a number.');
        if (valueType === 'Number' || (valueType === 'Auto' && numbers(raw))) return raw;
        return quote(raw, target);
    });
    return 'IN (' + (unique ? [...new Set(values)] : values).join(', ') + ')';
}

type Shape = Record<string, Json>;
const shape = (value: Json): value is Shape =>
    !!value && typeof value === 'object' && !Array.isArray(value);
export function mockJson(input: string, count: number, seed: number) {
    const root = parseJson(input);
    if (!shape(root)) throw new Error('Enter a JSON Schema object.');
    const rng = random(seed);
    let budget = 30000;
    const make = (schema: Json, depth: number): Json => {
        if (depth > 12 || --budget < 0)
            throw new Error('Use a smaller schema or generate fewer records.');
        if (!shape(schema)) throw new Error('Each field needs a schema object.');
        if (typeof schema.$ref === 'string') {
            if (!schema.$ref.startsWith('#/')) throw new Error('Use a local schema reference.');
            let node: Json = root;
            for (const token of schema.$ref.slice(2).split('/')) {
                const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
                if (!shape(node) || !Object.hasOwn(node, key))
                    throw new Error('Unknown schema reference: ' + schema.$ref);
                node = node[key];
            }
            return make(node, depth + 1);
        }
        if (Object.hasOwn(schema, 'const')) return schema.const;
        if (Array.isArray(schema.enum) && schema.enum.length)
            return schema.enum[Math.floor(rng() * schema.enum.length)];
        if (Array.isArray(schema.examples) && schema.examples.length)
            return schema.examples[Math.floor(rng() * schema.examples.length)];
        if (Object.hasOwn(schema, 'default')) return schema.default;
        const choices = schema.oneOf ?? schema.anyOf;
        if (Array.isArray(choices) && choices.length)
            return make(choices[Math.floor(rng() * choices.length)], depth + 1);
        const type = Array.isArray(schema.type)
            ? (schema.type.find((type) => type !== 'null') ?? 'null')
            : (schema.type ?? (schema.properties ? 'object' : 'string'));
        switch (type) {
            case 'object':
                return Object.fromEntries(
                    Object.entries(shape(schema.properties) ? schema.properties : {}).map(
                        ([name, child]) => [name, make(child, depth + 1)],
                    ),
                );
            case 'array': {
                const low = typeof schema.minItems === 'number' ? schema.minItems : 1;
                const high =
                    typeof schema.maxItems === 'number' ? schema.maxItems : Math.max(low, 3);
                if (
                    !Number.isInteger(low) ||
                    !Number.isInteger(high) ||
                    low < 0 ||
                    high < low ||
                    low > 50
                )
                    throw new Error('Array size must allow 50 items or fewer.');
                const size = low + Math.floor(rng() * (Math.min(50, high) - low + 1));
                return Array.from({ length: size }, () =>
                    make(schema.items ?? { type: 'string' }, depth + 1),
                );
            }
            case 'boolean':
                return rng() >= 0.5;
            case 'null':
                return null;
            case 'integer':
            case 'number': {
                let low = typeof schema.minimum === 'number' ? schema.minimum : 0;
                let high =
                    typeof schema.maximum === 'number' ? schema.maximum : Math.max(low + 100, 100);
                if (type === 'integer') {
                    low = Math.ceil(low);
                    high = Math.floor(high);
                }
                if (
                    !Number.isFinite(low) ||
                    !Number.isFinite(high) ||
                    high < low ||
                    !Number.isFinite(high - low)
                )
                    throw new Error('Use a valid numeric range in the schema.');
                return type === 'integer'
                    ? low + Math.floor(rng() * (high - low + 1))
                    : low + rng() * (high - low);
            }
            case 'string': {
                const id = Math.floor(rng() * 1000000);
                const token = id.toString(36).padStart(5, '0');
                switch (schema.format) {
                    case 'email':
                        return 'person-' + token + '@example.com';
                    case 'uri':
                        return 'https://example.com/' + token;
                    case 'uuid':
                        return '00000000-0000-4000-8000-' + id.toString(16).padStart(12, '0');
                    case 'date':
                        return new Date(Date.UTC(2026, 0, 1 + (id % 365)))
                            .toISOString()
                            .slice(0, 10);
                    case 'date-time':
                        return new Date(Date.UTC(2026, 0, 1) + id * 1000).toISOString();
                }
                if (schema.pattern)
                    throw new Error('Provide examples or an enum for fields with a pattern.');
                const min = typeof schema.minLength === 'number' ? schema.minLength : 0;
                const max =
                    typeof schema.maxLength === 'number' ? schema.maxLength : Math.max(12, min);
                if (
                    !Number.isInteger(min) ||
                    !Number.isInteger(max) ||
                    min < 0 ||
                    max < min ||
                    min > 1000
                )
                    throw new Error(
                        'Use string bounds that allow a length of 1,000 characters or fewer.',
                    );
                const length = Math.max(min, Math.min(max, 11));
                return ('sample-' + token).padEnd(length, 'x').slice(0, length);
            }
            default:
                throw new Error('Unknown schema type: ' + String(type));
        }
    };
    const records = Array.from({ length: count }, () => make(root, 0));
    return records;
}
