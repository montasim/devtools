import type { Json } from '@/features/json/engine/types';
import { numeric } from './statistics';

export const INSERT_DIALECTS = ['postgresql', 'sqlite', 'mysql', 'sqlserver'] as const;
export type InsertDialect = (typeof INSERT_DIALECTS)[number];
export interface InsertOptions {
    tableName: string;
    dialect: InsertDialect;
    createTable: boolean;
    inferTypes: boolean;
    emptyAsNull: boolean;
    batchSize: number;
}
export const INSERT_DEFAULTS: InsertOptions = {
    tableName: 'items',
    dialect: 'postgresql',
    createTable: true,
    inferTypes: true,
    emptyAsNull: true,
    batchSize: 100,
};

const id = (value: string, dialect: InsertDialect) => {
    if (!value || value.includes('\0'))
        throw new Error('Table and column names must be nonempty and contain no null characters.');
    if (dialect === 'sqlserver') return '[' + value.replaceAll(']', ']]') + ']';
    const mark = dialect === 'mysql' ? String.fromCharCode(96) : '"';
    return mark + value.replaceAll(mark, mark + mark) + mark;
};

export function quote(text: string, dialect: InsertDialect) {
    const hex = () =>
        Array.from(new TextEncoder().encode(text), (c) => c.toString(16).padStart(2, '0')).join('');
    if (dialect === 'mysql' && /[\\\x00\x1a]/.test(text))
        return "CONVERT(X'" + hex() + "' USING utf8mb4)";
    if (text.includes('\0')) {
        if (dialect === 'sqlite') return "CAST(X'" + hex() + "' AS TEXT)";
        throw new Error('Text values cannot contain null characters in this dialect.');
    }
    if (dialect === 'sqlserver') return "N'" + text.replaceAll("'", "''") + "'";
    if (dialect === 'postgresql' && text.includes('\\'))
        return "E'" + text.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'";
    return "'" + text.replaceAll("'", "''") + "'";
}

function fieldType(values: Json[]) {
    const set = new Set(values.filter((value) => value !== null).map((value) => typeof value));
    if (set.size !== 1) return 'TEXT';
    if (set.has('boolean')) return 'BOOLEAN';
    if (!set.has('number')) return 'TEXT';
    return values.every((v) => v === null || Number.isSafeInteger(v))
        ? 'BIGINT'
        : 'DOUBLE PRECISION';
}

export function makeInserts(columns: string[], rows: Json[][], options: InsertOptions) {
    if (!columns.length) throw new Error('Add at least one named column.');
    if (!Number.isInteger(options.batchSize) || options.batchSize < 1 || options.batchSize > 1000)
        throw new Error('Rows per statement must be between 1 and 1,000.');
    const table = id(options.tableName.trim(), options.dialect);
    const names = columns.map((column) => id(column, options.dialect));
    const types = columns.map((_, i) => fieldType(rows.map((row) => row[i] ?? null)));
    if (!rows.length && !options.createTable) return '';
    const blocks = options.createTable
        ? [
              'CREATE TABLE ' +
                  table +
                  ' (\n' +
                  names
                      .map((name, i) => {
                          const type = types[i];
                          return (
                              '  ' +
                              name +
                              ' ' +
                              (options.dialect === 'sqlserver'
                                  ? {
                                        TEXT: 'NVARCHAR(MAX)',
                                        BOOLEAN: 'BIT',
                                        'DOUBLE PRECISION': 'FLOAT',
                                        BIGINT: 'BIGINT',
                                    }[type]
                                  : type)
                          );
                      })
                      .join(',\n') +
                  '\n);',
          ]
        : [];
    const valueOut = (value: Json, i: number) => {
        if (value === null) return 'NULL';
        if (typeof value === 'number' && !Number.isFinite(value))
            throw new Error('SQL requires finite numbers.');
        if (types[i] !== 'TEXT' && typeof value === 'number') {
            return String(value);
        }
        if (types[i] === 'BOOLEAN' && typeof value === 'boolean')
            return options.dialect === 'sqlserver' ? (value ? '1' : '0') : value ? 'TRUE' : 'FALSE';
        return quote(
            typeof value === 'object' ? JSON.stringify(value) : String(value),
            options.dialect,
        );
    };
    for (let i = 0; i < rows.length; i += options.batchSize) {
        const batch = rows.slice(i, i + options.batchSize);
        blocks.push(
            'INSERT INTO ' +
                table +
                ' (' +
                names.join(', ') +
                ') VALUES\n' +
                batch
                    .map(
                        (row) =>
                            '  (' +
                            columns.map((_, i) => valueOut(row[i] ?? null, i)).join(', ') +
                            ')',
                    )
                    .join(',\n') +
                ';',
        );
    }
    return blocks.join('\n\n');
}

export function csvToInsert(headers: string[], rows: string[][], options: InsertOptions) {
    const isNumber = (cell: string) =>
        numeric(cell) &&
        !/^[+-]?0\d/.test(cell) &&
        (!Number.isInteger(Number(cell)) || Number.isSafeInteger(Number(cell)));
    const kinds = headers.map((_, index) => {
        if (!options.inferTypes) return 'text';
        const values = rows
            .map((row) => (row[index] ?? '').trim())
            .filter((cell) => cell || !options.emptyAsNull);
        if (values.length && values.every((cell) => /^(true|false)$/i.test(cell))) return 'boolean';
        if (values.length && values.every(isNumber)) return 'number';
        return 'text';
    });
    const data = rows.map((row) =>
        headers.map((_, i) => {
            const value = row[i] ?? '';
            const clean = value.trim();
            if (!clean && options.emptyAsNull) return null;
            if (kinds[i] === 'boolean') return clean.toLowerCase() === 'true';
            if (kinds[i] === 'number') return Number(clean);
            return value;
        }),
    );
    return makeInserts(headers, data, options);
}

export function jsonToInsert(input: Json, options: InsertOptions) {
    if (
        !Array.isArray(input) ||
        input.some((row) => !row || typeof row !== 'object' || Array.isArray(row))
    )
        throw new Error('Enter an array of JSON objects.');
    const rows = input as Record<string, Json>[];
    const columns = [...new Set(rows.flatMap(Object.keys))];
    return makeInserts(
        columns,
        rows.map((row) => columns.map((key) => (Object.hasOwn(row, key) ? row[key] : null))),
        options,
    );
}
