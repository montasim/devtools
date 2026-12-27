import type { PGlite } from '@electric-sql/pglite';
import type { Database, SqlJsStatic, SqlValue, Statement as SqlStatement } from 'sql.js';

import { postgresScript } from '@/tools/data/postgres-script';

export type EngineName = 'SQLite' | 'PostgreSQL';
export type Cell = string | null;
export type Statement = {
    columns: string[];
    rows: Cell[][];
    total?: number;
    changed?: number;
};
export type ScriptProblem = { text: string; line?: number; note?: string };
export type ScriptResult = {
    statements: Statement[];
    problem?: ScriptProblem;
    ms: number;
    wrote: boolean;
};
export type SavedScript = { text: string; missing: string[] };
export type ColumnInfo = {
    name: string;
    type: string;
    isKey: boolean;
    isNeeded: boolean;
    refers?: string;
};
export type TableInfo = {
    name: string;
    schema?: string;
    kind: 'table' | 'view';
    rows: number;
    columns: ColumnInfo[];
    indexes: string[];
};
export type NewTable = { name: string; columns: string[]; rows: string[][] };

export type Engine = {
    run: (sql: string) => Promise<ScriptResult>;
    tables: () => Promise<TableInfo[]>;
    rows: (
        table: Pick<TableInfo, 'name' | 'schema' | 'kind'>,
        start: number,
        isWhole?: boolean,
    ) => Promise<Cell[][]>;
    script: () => Promise<SavedScript>;
    file?: () => Promise<Uint8Array>;
};

export const ROWS_KEPT = 10_000;
export const ROWS_SHOWN = 500;
const ROWS_IN_INSERT = 200;
const LONGEST_NAME = 56;
const MOST_DIGITS = 15;

const quoted = (name: string) => `"${name.replace(/"/g, '""')}"`;
const literal = (value: string) => `'${value.replace(/\0/g, '').replace(/'/g, "''")}'`;
const placeOf = ({ name, schema = 'public' }: { name: string; schema?: string }) =>
    `${quoted(schema)}.${quoted(name)}`;

const inChunks = <T>(items: T[], size: number) =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, at) =>
        items.slice(at * size, (at + 1) * size),
    );

const lineAt = (sql: string, offset: number) => sql.slice(0, offset).split('\n').length;

const LEADING = /^(?:\s+|;|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/;

const BLOB_KEPT = 4096;
const hexOf = (bytes: Uint8Array) =>
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

type ExactGet = (params: null, config: { useBigInt: boolean }) => (SqlValue | bigint)[];
const exactRow = (from: SqlStatement) =>
    (from.get as ExactGet).call(from, null, { useBigInt: true });

function sqliteCell(value: SqlValue | bigint, isWhole = false): Cell {
    if (value === null) return null;
    if (value instanceof Uint8Array)
        return isWhole || value.length <= BLOB_KEPT
            ? `x'${hexOf(value)}'`
            : `x'${hexOf(value.subarray(0, BLOB_KEPT))}…'`;
    return typeof value === 'number' && Number.isInteger(value) && Math.abs(value) < 1e15
        ? value.toFixed(1)
        : String(value);
}

function sqliteLiteral(value: SqlValue | bigint) {
    if (value === null) return 'NULL';
    if (value instanceof Uint8Array) return `x'${hexOf(value)}'`;
    if (typeof value === 'string')
        return value.includes('\0')
            ? `CAST(x'${hexOf(new TextEncoder().encode(value))}' AS TEXT)`
            : `'${value.replace(/'/g, "''")}'`;
    if (value === Infinity) return '9e999';
    if (value === -Infinity) return '-9e999';
    return typeof value === 'number' ? value.toExponential() : String(value);
}

export function sqliteEngine(sql: SqlJsStatic, bytes?: Uint8Array): Engine {
    const db: Database = new sql.Database(bytes);
    const ask = (query: string) => {
        const found = db.prepare(query);
        const rows: (SqlValue | bigint)[][] = [];
        try {
            while (found.step()) rows.push(exactRow(found));
        } finally {
            found.free();
        }
        return rows;
    };
    const texts = (query: string) => ask(query).map((row) => row.map((cell) => String(cell ?? '')));
    texts('SELECT count(*) FROM sqlite_master');
    const changes = () => Number(texts('SELECT total_changes()')[0]?.[0]);

    const run = (script: string): ScriptResult => {
        const from = performance.now();
        const statements: Statement[] = [];
        const each = db.iterateStatements(script);
        let left = script;
        const problemOf = (error: unknown): ScriptProblem => {
            const start = script.length - left.length;
            const [skipped = ''] = LEADING.exec(left) ?? [];
            return {
                text: error instanceof Error ? error.message : String(error),
                line: lineAt(script, start + skipped.length),
                ...(statements.length ? { note: 'The statements before this line did run.' } : {}),
            };
        };
        const done = (problem?: ScriptProblem) => ({
            statements,
            ...(problem ? { problem } : {}),
            ms: performance.now() - from,
            wrote:
                Boolean(problem) ||
                statements.some(({ columns, changed }) => !columns.length || changed !== undefined),
        });
        try {
            for (;;) {
                const next = each.next();
                if (next.done) return done();
                const before = changes();
                const columns = next.value.getColumnNames();
                const rows: Cell[][] = [];
                let isMore = false;
                while (next.value.step()) {
                    if (rows.length === ROWS_KEPT) {
                        isMore = true;
                        break;
                    }
                    rows.push(exactRow(next.value).map((cell) => sqliteCell(cell)));
                }
                const isChange = changes() > before;
                statements.push({
                    columns,
                    rows,
                    ...(isMore ? {} : { total: rows.length }),
                    ...(isChange ? { changed: db.getRowsModified() } : {}),
                });
                left = each.getRemainingSQL();
            }
        } catch (error) {
            return done(problemOf(error));
        }
    };

    const listed = () =>
        texts(
            "SELECT name, type, coalesce(sql, '') FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY type, name",
        );

    const tables = (): TableInfo[] =>
        listed().map(([name = '', kind]) => {
            const place = literal(name);
            const refers = new Map(
                texts(
                    `SELECT "from", "table", coalesce("to", '') FROM pragma_foreign_key_list(${place})`,
                ).map(([from = '', table, to]) => [from, to ? `${table}.${to}` : `${table}`]),
            );
            const countRows = () => {
                try {
                    return Number(texts(`SELECT count(*) FROM ${quoted(name)}`)[0]?.[0]);
                } catch {
                    return 0;
                }
            };
            return {
                name,
                kind: kind === 'view' ? 'view' : 'table',
                rows: countRows(),
                columns: texts(
                    `SELECT name, type, pk, "notnull" FROM pragma_table_xinfo(${place}) WHERE hidden <> 1`,
                ).map(([column = '', type = '', key, needed]) => ({
                    name: column,
                    type: type.toLowerCase(),
                    isKey: Number(key) > 0,
                    isNeeded: needed === '1',
                    ...(refers.has(column) ? { refers: refers.get(column) } : {}),
                })),
                indexes: texts(
                    `SELECT l.name || CASE l."unique" WHEN 1 THEN ' (unique)' ELSE '' END || ': ' || (SELECT group_concat(coalesce(i.name, 'expression'), ', ') FROM pragma_index_info(l.name) i) FROM pragma_index_list(${place}) l WHERE l.origin = 'c' ORDER BY l.name`,
                ).map(([text = '']) => text),
            };
        });

    const script = () => {
        const lines = ['PRAGMA foreign_keys = OFF;', 'BEGIN;'];
        const all = texts(
            "SELECT name, type, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'view' THEN 2 ELSE 3 END, rowid",
        );
        const shadows = new Set(
            texts(
                "SELECT name FROM pragma_table_list WHERE schema = 'main' AND type = 'shadow'",
            ).map(([name = '']) => name),
        );
        for (const [name = '', type, made = ''] of all) {
            if (type !== 'table' || shadows.has(name)) continue;
            lines.push(`${made}\n;`);
            const columns = texts(
                `SELECT name FROM pragma_table_xinfo(${literal(name)}) WHERE hidden = 0`,
            ).map(([column = '']) => quoted(column));
            if (!columns.length) continue;
            if (/^\s*create\s+virtual\s+table\b[\s\S]*?\busing\s+fts/i.test(made))
                columns.unshift('rowid');
            const rows = ask(`SELECT ${columns.join(', ')} FROM ${quoted(name)}`);
            for (const some of inChunks(rows, ROWS_IN_INSERT))
                lines.push(
                    `INSERT INTO ${quoted(name)} (${columns.join(', ')}) VALUES\n${some
                        .map((row) => `(${row.map(sqliteLiteral).join(', ')})`)
                        .join(',\n')};`,
                );
        }
        if (texts("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").length) {
            lines.push('DELETE FROM sqlite_sequence;');
            for (const row of ask('SELECT name, seq FROM sqlite_sequence'))
                lines.push(
                    `INSERT INTO sqlite_sequence VALUES (${row.map(sqliteLiteral).join(', ')});`,
                );
        }
        for (const [, type, made] of all) if (type !== 'table') lines.push(`${made}\n;`);
        for (const pragma of ['user_version', 'application_id']) {
            const [value = '0'] = texts(`PRAGMA ${pragma}`)[0] ?? [];
            if (value !== '0') lines.push(`PRAGMA ${pragma} = ${value};`);
        }
        return { text: [...lines, 'COMMIT;', ''].join('\n'), missing: [] };
    };

    const file = () => {
        const copy = new sql.Database();
        const { filename } = copy as unknown as { filename: string };
        try {
            db.run(`VACUUM main INTO ${literal(`/${filename}`)}`);
            return copy.export();
        } catch (error) {
            throw String(error).includes('within a transaction')
                ? new Error('A transaction is still open. Run COMMIT or ROLLBACK first.')
                : error;
        } finally {
            copy.close();
        }
    };

    return {
        run: async (text) => run(text),
        tables: async () => tables(),
        rows: async (table, start, isWhole) =>
            ask(
                `SELECT * FROM ${quoted(table.name)}${isWhole ? '' : ` LIMIT ${ROWS_SHOWN} OFFSET ${start}`}`,
            ).map((row) => row.map((cell) => sqliteCell(cell, isWhole))),
        script: async () => script(),
        file: async () => file(),
    };
}

type PostgresProblem = Error & { position?: string; detail?: string; hint?: string };

const OWN_SCHEMAS = "n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname !~ '^pg_'";

export function postgresEngine(pg: PGlite): Engine {
    const ask = async (query: string) => {
        const parsers = Object.fromEntries(
            Object.keys(pg.parsers).map((type) => [type, (value: string) => value]),
        );
        const results = await pg.exec(query, { rowMode: 'array', parsers });
        return results.map((result) => ({
            ...result,
            rows: result.rows as unknown as Cell[][],
        }));
    };
    const texts = async (query: string) =>
        ((await ask(query)).at(-1)?.rows ?? []).map((row) => row.map((cell) => cell ?? ''));

    const nextChange = async () => {
        const [state] = await texts(
            'SELECT pg_snapshot_xmax(pg_current_snapshot()), pg_current_xact_id_if_assigned()',
        ).catch(() => []);
        return state;
    };

    const run = async (script: string): Promise<ScriptResult> => {
        const before = await nextChange();
        const from = performance.now();
        try {
            const results = await ask(script);
            const ms = performance.now() - from;
            const after = await nextChange();
            return {
                statements: results.map(({ rows, fields, command, rowCount }) => ({
                    columns: fields.map(({ name }) => name),
                    rows: rows.slice(0, ROWS_KEPT),
                    total: rows.length,
                    ...(/^(?:INSERT|UPDATE|DELETE|MERGE|COPY)$/.test(command ?? '')
                        ? { changed: rowCount ?? 0 }
                        : {}),
                })),
                ms,
                wrote:
                    !after ||
                    Boolean(after[1]) ||
                    after[0] !== before?.[0] ||
                    results.some(({ fields }) => !fields.length),
            };
        } catch (error) {
            const { message, position, detail, hint } = error as PostgresProblem;
            const own = /\b(?:begin|commit|start\s+transaction)\b/i.test(script);
            return {
                statements: [],
                problem: {
                    text: [message, detail, hint].filter(Boolean).join('. '),
                    ...(position
                        ? {
                              line: lineAt(
                                  script,
                                  [...script].slice(0, Number(position) - 1).join('').length,
                              ),
                          }
                        : {}),
                    ...(own ? {} : { note: 'Nothing from this run was kept.' }),
                },
                ms: performance.now() - from,
                wrote: true,
            };
        }
    };

    const tables = async (): Promise<TableInfo[]> => {
        const listed = await texts(
            `SELECT c.oid, n.nspname, c.relname, CASE WHEN c.relkind IN ('v', 'm') THEN 'view' ELSE 'table' END FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r', 'p', 'v', 'm') AND ${OWN_SCHEMAS} ORDER BY n.nspname <> 'public', n.nspname, 4, c.relname`,
        );
        const columns = await texts(
            `SELECT a.attrelid, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, coalesce((SELECT true FROM pg_index i WHERE i.indrelid = a.attrelid AND i.indisprimary AND a.attnum = ANY(i.indkey)), false), (SELECT f.confrelid::regclass || '.' || b.attname FROM pg_constraint f JOIN pg_attribute b ON b.attrelid = f.confrelid AND b.attnum = f.confkey[array_position(f.conkey, a.attnum)] WHERE f.contype = 'f' AND f.conrelid = a.attrelid AND a.attnum = ANY(f.conkey) LIMIT 1) FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE a.attnum > 0 AND NOT a.attisdropped AND c.relkind IN ('r', 'p', 'v', 'm') AND ${OWN_SCHEMAS} ORDER BY a.attrelid, a.attnum`,
        );
        const indexes = await texts(
            `SELECT i.indrelid, c.relname || CASE WHEN i.indisunique THEN ' (unique)' ELSE '' END || ': ' || (SELECT string_agg(pg_get_indexdef(i.indexrelid, k, true), ', ' ORDER BY k) FROM generate_series(1, i.indnkeyatts) k) FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE ${OWN_SCHEMAS} AND NOT EXISTS (SELECT 1 FROM pg_constraint p WHERE p.conindid = i.indexrelid AND p.contype IN ('p', 'u', 'x')) ORDER BY c.relname`,
        );
        const found: TableInfo[] = [];
        for (const [id, schema = '', name = '', kind] of listed) {
            const table = {
                name,
                ...(schema === 'public' ? {} : { schema }),
                kind: kind === 'view' ? ('view' as const) : ('table' as const),
            };
            const [count] = await texts(`SELECT count(*) FROM ${placeOf(table)}`).catch(() => []);
            found.push({
                ...table,
                rows: Number(count?.[0] ?? 0),
                columns: columns
                    .filter(([owner]) => owner === id)
                    .map(([, column = '', type = '', needed, key, refers]) => ({
                        name: column,
                        type,
                        isKey: key === 't',
                        isNeeded: needed === 't',
                        ...(refers ? { refers } : {}),
                    })),
                indexes: indexes.filter(([owner]) => owner === id).map(([, text = '']) => text),
            });
        }
        return found;
    };

    return {
        run,
        tables,
        rows: async (table, start, isWhole) =>
            (
                await ask(
                    `SELECT * FROM ${placeOf(table)}${table.kind === 'table' ? ' ORDER BY tableoid, ctid' : ''}${isWhole ? '' : ` LIMIT ${ROWS_SHOWN} OFFSET ${start}`}`,
                )
            )[0]?.rows ?? [],
        script: async () => {
            const [path = ''] = (await texts("SELECT current_setting('search_path')"))[0] ?? [];
            const choosePath = (value: string) =>
                texts(`SELECT set_config('search_path', ${literal(value)}, false)`);
            await choosePath('');
            try {
                return await postgresScript(ask, texts);
            } finally {
                await choosePath(path);
            }
        },
    };
}

const WHOLE = /^-?(?:0|[1-9]\d{0,17})$/;
const DECIMAL = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[-+]?\d+)?$/i;

const isExact = (text: string) =>
    WHOLE.test(text)
        ? Number.isSafeInteger(Number(text))
        : DECIMAL.test(text) &&
          Number.isFinite(Number(text)) &&
          text.replace(/e.*$/i, '').replace(/\D/g, '').replace(/^0+/, '').length <= MOST_DIGITS;

const short = (name: string) => {
    let kept = name;
    while (new TextEncoder().encode(kept).length > LONGEST_NAME)
        kept = [...kept].slice(0, -1).join('');
    return kept;
};

const unique = (names: string[], taken: Iterable<string> = []) => {
    const used = new Set([...taken].map((name) => name.toLowerCase()));
    return names.map((given) => {
        let name = given;
        for (let count = 2; used.has(name.toLowerCase()); count += 1) name = `${given}_${count}`;
        used.add(name.toLowerCase());
        return name;
    });
};

const plainName = (name: string) =>
    short(
        name
            .replace(/\.[a-z]+$/i, '')
            .normalize('NFC')
            .replace(/[^\p{L}\p{N}_]+/gu, '_')
            .replace(/^_+|_+$/g, '')
            .toLowerCase()
            .replace(/^(?=sqlite_)/, 'table_'),
    );

export const UNDO_IMPORT = 'ROLLBACK TO import_rows; RELEASE import_rows;';
export const takenNames = (tables: TableInfo[]) =>
    tables.flatMap(({ name, indexes }) => [
        name,
        ...indexes.map((text) => text.replace(/(?: \(unique\))?: [\s\S]*$/, '')),
    ]);

export function importScript(engine: EngineName, tables: NewTable[], taken: string[]) {
    const names = unique(
        tables.map(({ name }) => plainName(name) || 'table_1'),
        taken,
    );
    const lines = tables.flatMap(({ columns, rows }, at) => {
        const titles = unique(
            columns.map((title, index) => short(title.trim()) || `column_${index + 1}`),
        );
        const types = titles.map((_, index) => {
            const cells = rows.map((row) => row[index] ?? '').filter(Boolean);
            if (!cells.length) return 'text';
            if (cells.every((cell) => WHOLE.test(cell)))
                return engine === 'SQLite' ? 'integer' : 'bigint';
            if (engine === 'SQLite') return cells.every(isExact) ? 'real' : 'text';
            return cells.every((cell) => DECIMAL.test(cell)) ? 'numeric' : 'text';
        });
        const name = names[at] ?? '';
        const place = engine === 'SQLite' ? quoted(name) : placeOf({ name });
        return [
            `CREATE TABLE ${place} (${titles.map((title, index) => `${quoted(title)} ${types[index]}`).join(', ')});`,
            ...inChunks(rows, ROWS_IN_INSERT).map(
                (some) =>
                    `INSERT INTO ${place} VALUES\n${some
                        .map(
                            (row) =>
                                `(${titles.map((_, index) => (row[index] ? literal(row[index]) : 'NULL')).join(', ')})`,
                        )
                        .join(',\n')};`,
            ),
        ];
    });
    return {
        names,
        script: (engine === 'SQLite'
            ? ['SAVEPOINT import_rows;', ...lines, 'RELEASE import_rows;']
            : lines
        ).join('\n'),
    };
}

export function resultText(
    { columns, rows }: Pick<Statement, 'columns' | 'rows'>,
    format: 'CSV' | 'JSON',
) {
    if (format === 'CSV') {
        const cell = (text: Cell) =>
            text === null
                ? ''
                : /[",\r\n]/.test(text) || !text
                  ? `"${text.replace(/"/g, '""')}"`
                  : text;
        return [columns, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
    }
    const names = unique(columns);
    const isNumber = columns.map((_, at) =>
        rows.every((row) => row[at] === null || isExact(row[at] ?? '')),
    );
    return JSON.stringify(
        rows.map((row) =>
            Object.fromEntries(
                names.map((name, at) => {
                    const cell = row[at] ?? null;
                    return [name, cell !== null && isNumber[at] ? Number(cell) : cell];
                }),
            ),
        ),
        null,
        2,
    );
}
