import { ToolError } from '@/tools/define';

export type DbColumn = {
    name: string;
    type: string;
    pk: boolean;
    unique: boolean;
    notNull: boolean;
    increment: boolean;
    default?: string;
    note?: string;
};
export type DbTable = {
    name: string;
    note?: string;
    columns: DbColumn[];
    uniques?: string[][];
};
export type DbEnd = { table: string; columns: string[]; many: boolean; optional: boolean };
export type DbRef = { from: DbEnd; to: DbEnd; onDelete?: string; onUpdate?: string };
export type DbEnum = { name: string; values: string[] };
export type DbSchema = { tables: DbTable[]; refs: DbRef[]; enums: DbEnum[] };

export const SOURCES = ['auto', 'dbml', 'mermaid', 'sql'] as const;
export const OUTPUTS = ['mermaid', 'dbml', 'sql', 'json'] as const;
export const DIALECTS = ['postgres', 'mysql', 'mssql', 'oracle', 'sqlite'] as const;
export type Dialect = (typeof DIALECTS)[number];

type Kind = 'word' | 'name' | 'text' | 'code' | 'mark' | 'line';
type Token = { kind: Kind; text: string; line: number };

const TOKENS =
    /(\r?\n)|[^\S\r\n]+|(--[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('''[\s\S]*?'''|'(?:[^'\\]|\\.|'')*')|(`[^`]*`)|("(?:[^"]|"")*")|([\p{L}_][\p{L}\p{N}_$]*|\d+(?:\.\d+)?)|([^\s])/gu;

function tokens(source: string, sql: boolean): Token[] {
    const found: Token[] = [];
    let line = 1;
    for (const match of source.matchAll(TOKENS)) {
        const [all, newline, comment, text, tick, quoted, word, mark] = match;
        const add = (kind: Kind, value: string) => found.push({ kind, text: value, line });
        if (newline) add('line', '\n');
        else if (text)
            add(
                'text',
                text.startsWith("'''")
                    ? text.slice(3, -3).trim()
                    : text.slice(1, -1).replace(/''|\\'/g, "'"),
            );
        else if (tick) add(sql ? 'name' : 'code', tick.slice(1, -1));
        else if (quoted) add('name', quoted.slice(1, -1).replace(/""/g, '"'));
        else if (word) add('word', word);
        else if (mark && !comment) add('mark', mark);
        line += all.split('\n').length - 1;
    }
    return found;
}

const refuse = (line: number, detail: string): never => {
    throw new ToolError(`Line ${line} can’t be read`, detail);
};

class Reader {
    private at = 0;
    constructor(private readonly list: Token[]) {}
    peek(ahead = 0) {
        return this.list[this.at + ahead];
    }
    next(): Token {
        const token = this.list[this.at++];
        return token ?? refuse(this.list.at(-1)?.line ?? 1, 'The text ends too early.');
    }
    is(text: string, ahead = 0) {
        const token = this.peek(ahead);
        return (
            token?.kind !== 'text' &&
            token?.kind !== 'name' &&
            token?.text.toLowerCase() === text.toLowerCase()
        );
    }
    take(...texts: string[]) {
        if (!texts.every((text, index) => this.is(text, index))) return false;
        this.at += texts.length;
        return true;
    }
    need(text: string) {
        const token = this.peek();
        if (!this.take(text))
            refuse(
                token?.line ?? this.list.at(-1)?.line ?? 1,
                `Expected “${text}”${token && token.kind !== 'line' ? ` before “${token.text}”` : ''}.`,
            );
    }
    lines() {
        while (this.peek()?.kind === 'line') this.at++;
    }
    name(what: string) {
        const token = this.next();
        if (token.kind === 'mark' || token.kind === 'line' || token.kind === 'text')
            refuse(
                token.line,
                `Expected ${what}, not “${token.text === '\n' ? 'the end of the line' : token.text}”.`,
            );
        return token.text;
    }
    path(what: string) {
        const parts = [this.name(what)];
        while (this.take('.')) parts.push(this.name(what));
        return parts;
    }
    skipBlock() {
        this.need('{');
        for (let depth = 1; depth;) {
            const token = this.next();
            if (token.kind === 'mark')
                depth += token.text === '{' ? 1 : token.text === '}' ? -1 : 0;
        }
    }
    done() {
        return this.at >= this.list.length;
    }
}

const addUnique = (table: DbTable, names: string[]) => {
    const known = names.flatMap((name) => {
        const found = table.columns.find((one) => one.name.toLowerCase() === name.toLowerCase());
        return found ? [found.name] : [];
    });
    if (names.length > 1 && known.length === names.length)
        table.uniques = [...(table.uniques ?? []), known];
};
const PUBLIC = new Set(['public', 'dbo']);
const tableName = (parts: string[]) =>
    (parts.length > 1 && PUBLIC.has(parts[0] ?? '') ? parts.slice(1) : parts).join('.');
const column = (name: string, type: string): DbColumn => ({
    name,
    type,
    pk: false,
    unique: false,
    notNull: false,
    increment: false,
});

const MANY: Record<string, [boolean, boolean]> = {
    '>': [true, false],
    '<': [false, true],
    '-': [false, false],
    '<>': [true, true],
};

function dbmlEnd(parts: string[], line: number) {
    if (parts.length < 2) refuse(line, 'A reference needs a table and a column, like users.id.');
    return { table: tableName(parts.slice(0, -1)), columns: [parts.at(-1) ?? ''] };
}

function readDbml(source: string): DbSchema {
    const r = new Reader(tokens(source, false));
    const schema: DbSchema = { tables: [], refs: [], enums: [] };
    const aliases = new Map<string, string>();
    const partials = new Map<string, DbTable>();
    const end = () => {
        const line = r.peek()?.line ?? 1;
        const parts = [r.name('a table')];
        while (r.take('.')) {
            if (r.take('(')) {
                const columns = [r.name('a column')];
                while (r.take(',')) columns.push(r.name('a column'));
                r.need(')');
                return { table: tableName(parts), columns };
            }
            parts.push(r.name('a column'));
        }
        return dbmlEnd(parts, line);
    };
    const sign = () => {
        const token = r.next();
        const two = token.text === '<' && r.take('>') ? '<>' : token.text;
        return MANY[two] ?? refuse(token.line, `Expected >, < , - or <>, not “${token.text}”.`);
    };
    const link = (
        left: { table: string; columns: string[] },
        many: [boolean, boolean],
        right: { table: string; columns: string[] },
    ) => {
        const ref: DbRef = {
            from: { ...left, many: many[0], optional: many[0] },
            to: { ...right, many: many[1], optional: many[1] },
        };
        schema.refs.push(ref);
        return ref;
    };
    const settings = (each: (key: string, value: Token | undefined) => void) => {
        if (!r.take('[')) return;
        while (!r.take(']')) {
            r.lines();
            const words: string[] = [];
            let value: Token | undefined;
            while (!r.is(',') && !r.is(']') && !r.is(':')) {
                const token = r.next();
                if (token.kind !== 'line') words.push(token.text);
            }
            if (r.take(':')) {
                const key = words.join(' ').toLowerCase();
                if (key === 'ref') {
                    each('ref', undefined);
                    r.lines();
                } else {
                    while (!r.is(',') && !r.is(']')) {
                        const token = r.next();
                        value = value ? { ...value, text: value.text + token.text } : token;
                    }
                    each(key, value);
                }
            } else each(words.join(' ').toLowerCase(), undefined);
            r.take(',');
        }
    };
    const body = (table: DbTable) => {
        r.need('{');
        for (;;) {
            r.lines();
            if (r.take('}')) return;
            if (r.take('~')) {
                const name = r.name('a partial');
                const partial = partials.get(name);
                table.columns.push(...(partial?.columns ?? []).map((one) => ({ ...one })));
                for (const names of partial?.uniques ?? []) addUnique(table, names);
                continue;
            }
            if (r.is('note') && (r.is(':', 1) || r.is('{', 1))) {
                r.next();
                if (r.take(':')) table.note = r.next().text;
                else {
                    r.need('{');
                    r.lines();
                    table.note = r.next().text;
                    r.lines();
                    r.need('}');
                }
                continue;
            }
            if ((r.is('indexes') || r.is('checks')) && r.is('{', 1)) {
                const indexes = r.is('indexes');
                r.next();
                if (!indexes) r.skipBlock();
                else {
                    r.need('{');
                    for (r.lines(); !r.take('}'); r.lines()) {
                        const names: string[] = [];
                        if (r.take('(')) {
                            while (!r.take(')')) {
                                const token = r.next();
                                if (token.kind !== 'mark') names.push(token.text);
                            }
                        } else names.push(r.next().text);
                        settings((key) => {
                            for (const one of table.columns) {
                                if (!names.includes(one.name)) continue;
                                if (key === 'pk') one.pk = true;
                                if (key === 'unique' && names.length === 1) one.unique = true;
                            }
                            if (key === 'unique') addUnique(table, names);
                        });
                    }
                }
                continue;
            }
            const name = r.name('a column name');
            const first = r.peek();
            if (!first || first.kind === 'line' || first.text === '[' || first.text === '}')
                refuse(first?.line ?? 1, `“${name}” needs a type, like: ${name} integer`);
            let type = r.path('a type').join('.');
            if (r.take('(')) {
                let inner = '';
                while (!r.take(')')) inner += r.next().text;
                type += `(${inner})`;
            }
            while (r.take('[', ']')) type += '[]';
            const made = column(name, type);
            settings((key, value) => {
                if (key === 'ref') {
                    const many = sign();
                    link({ table: table.name, columns: [name] }, many, end());
                } else if (key === 'pk' || key === 'primary key') made.pk = true;
                else if (key === 'unique') made.unique = true;
                else if (key === 'not null') made.notNull = true;
                else if (key === 'increment') made.increment = true;
                else if (key === 'note') made.note = value?.text;
                else if (key === 'default')
                    made.default =
                        value?.kind === 'text'
                            ? `'${value.text.replace(/'/g, "''")}'`
                            : value?.text;
            });
            const after = r.peek();
            if (after && after.kind !== 'line' && after.text !== '}')
                refuse(after.line, `“${after.text}” isn’t expected after the column’s type.`);
            table.columns.push(made);
        }
    };
    for (r.lines(); !r.done(); r.lines()) {
        const token = r.next();
        const word = token.text.toLowerCase();
        if (word === 'table') {
            const table: DbTable = { name: tableName(r.path('a table name')), columns: [] };
            if (r.take('as')) aliases.set(r.name('an alias'), table.name);
            settings((key, value) => {
                if (key === 'note') table.note = value?.text;
            });
            r.lines();
            body(table);
            schema.tables.push(table);
        } else if (word === 'tablepartial') {
            const partial: DbTable = { name: r.name('a name'), columns: [] };
            settings(() => undefined);
            r.lines();
            body(partial);
            partials.set(partial.name, partial);
        } else if (word === 'ref') {
            if (!r.is(':') && !r.is('{')) r.name('a name');
            const block = !r.take(':');
            if (block) r.need('{');
            do {
                r.lines();
                if (block && r.take('}')) break;
                const left = end();
                const many = sign();
                const ref = link(left, many, end());
                settings((key, value) => {
                    if (key === 'delete') ref.onDelete = value?.text;
                    if (key === 'update') ref.onUpdate = value?.text;
                });
            } while (block);
        } else if (word === 'enum') {
            const one: DbEnum = { name: tableName(r.path('a name')), values: [] };
            r.lines();
            r.need('{');
            for (r.lines(); !r.take('}'); r.lines()) {
                one.values.push(r.name('a value'));
                settings(() => undefined);
            }
            schema.enums.push(one);
        } else if (['project', 'tablegroup', 'note', 'diagramview'].includes(word)) {
            while (!r.is('{')) r.next();
            r.skipBlock();
        } else
            refuse(
                token.line,
                `“${token.text}” isn’t DBML. A block starts with Table, Ref, Enum, TableGroup or Project.`,
            );
    }
    for (const ref of schema.refs)
        for (const side of [ref.from, ref.to]) side.table = aliases.get(side.table) ?? side.table;
    return schema;
}

const COLUMN_WORDS = new Set(
    'constraint primary unique not null default references check generated auto_increment autoincrement identity comment collate on key character as encode'.split(
        ' ',
    ),
);

function readSql(source: string): DbSchema {
    const clean = source.replace(/\[([^\]\n]+)\]/g, (all, name: string) =>
        /^\d*$/.test(name) ? all : `"${name}"`,
    );
    const r = new Reader(tokens(clean, true).filter((token) => token.kind !== 'line'));
    const schema: DbSchema = { tables: [], refs: [], enums: [] };
    const find = (name: string) =>
        schema.tables.find((table) => table.name.toLowerCase() === name.toLowerCase());
    const names = () => {
        r.need('(');
        const list: string[] = [];
        while (!r.take(')')) {
            const token = r.next();
            if (token.kind === 'word' || token.kind === 'name') {
                if (!/^(asc|desc)$/i.test(token.text)) list.push(token.text);
            }
        }
        return list;
    };
    const skipParens = () => {
        let text = '';
        if (!r.take('(')) return text;
        for (let depth = 1; depth;) {
            const token = r.next();
            if (token.kind === 'mark')
                depth += token.text === '(' ? 1 : token.text === ')' ? -1 : 0;
            if (depth) text += token.kind === 'text' ? `'${token.text}'` : token.text;
        }
        return text;
    };
    const later: (() => void)[] = [];
    const mark = (table: DbTable, columns: string[], key: 'pk' | 'unique') => {
        for (const one of table.columns)
            if (columns.some((name) => name.toLowerCase() === one.name.toLowerCase())) {
                if (key === 'pk') one.pk = true;
                else if (columns.length === 1) one.unique = true;
            }
        if (key === 'unique') addUnique(table, columns);
    };
    const references = (table: string, columns: string[]) => {
        const to = tableName(r.path('a table'));
        const target = r.is('(') ? names() : [];
        const ref: DbRef = {
            from: { table, columns, many: true, optional: true },
            to: { table: to, columns: target, many: false, optional: false },
        };
        while (r.is('on')) {
            r.next();
            const when = r.next().text.toLowerCase();
            const first = r.next().text.toLowerCase();
            const action = first === 'set' || first === 'no' ? `${first} ${r.next().text}` : first;
            if (when === 'delete') ref.onDelete = action.toLowerCase();
            if (when === 'update') ref.onUpdate = action.toLowerCase();
        }
        schema.refs.push(ref);
    };
    const constraint = (table: DbTable) => {
        if (r.take('constraint')) r.name('a name');
        if (r.take('primary', 'key')) {
            while (!r.is('(')) r.next();
            const columns = names();
            later.push(() => mark(table, columns, 'pk'));
        } else if (r.take('foreign', 'key')) {
            if (!r.is('(')) r.name('a name');
            const columns = names();
            r.need('references');
            references(table.name, columns);
        } else if (r.take('unique')) {
            while (!r.is('(')) r.next();
            const columns = names();
            later.push(() => mark(table, columns, 'unique'));
        } else return false;
        return true;
    };
    const rest = (stops: string[]) => {
        while (!r.done() && !stops.some((stop) => r.is(stop))) if (!skipParens()) r.next();
    };
    const definition = (table: DbTable) => {
        const starts =
            r.is('constraint') ||
            (r.is('primary') && r.is('key', 1)) ||
            (r.is('foreign') && r.is('key', 1)) ||
            (r.is('unique') && (r.is('(', 1) || r.is('key', 1) || r.is('index', 1)));
        if (starts) {
            constraint(table);
            rest([',', ')']);
            return;
        }
        if (
            r.is('check') ||
            ((r.is('key') || r.is('index') || r.is('fulltext') || r.is('exclude')) &&
                (r.is('(', 1) || r.is('(', 2)))
        ) {
            rest([',', ')']);
            return;
        }
        const name = r.name('a column name');
        let type = '';
        while (
            !r.done() &&
            !r.is(',') &&
            !r.is(')') &&
            !(r.peek()?.kind === 'word' && COLUMN_WORDS.has(r.peek()?.text.toLowerCase() ?? ''))
        ) {
            if (r.is('(')) type += `(${skipParens()})`;
            else if (r.take('[')) {
                rest([']']);
                r.need(']');
                type += '[]';
            } else {
                const part = r.next().text;
                type += /^[.]$/.test(part) || type.endsWith('.') || !type ? part : ` ${part}`;
            }
        }
        const made = column(name, type || 'unknown');
        if (/serial/i.test(type)) made.increment = true;
        table.columns.push(made);
        while (!r.done() && !r.is(',') && !r.is(')')) {
            if (r.take('constraint')) r.name('a name');
            else if (r.take('primary', 'key')) made.pk = true;
            else if (r.take('not', 'null')) made.notNull = true;
            else if (r.take('unique')) made.unique = true;
            else if (r.take('references')) references(table.name, [name]);
            else if (r.take('comment')) made.note = r.next().text;
            else if (r.take('auto_increment') || r.take('autoincrement') || r.take('identity')) {
                made.increment = true;
                skipParens();
            } else if (r.take('default')) {
                const token = r.peek();
                if (token?.text === '(' && token.kind === 'mark') made.default = skipParens();
                else {
                    let value = '';
                    if (r.take('-')) value = '-';
                    const next = r.next();
                    value +=
                        next.kind === 'text' ? `'${next.text.replace(/'/g, "''")}'` : next.text;
                    if (r.is('(')) value += `(${skipParens()})`;
                    made.default = value;
                }
            } else if (r.is('(')) skipParens();
            else {
                if (r.take('generated')) made.increment = true;
                else r.next();
            }
        }
    };
    let statements = 0;
    while (!r.done()) {
        const line = r.peek()?.line ?? 1;
        if (r.take(';') || r.take('go')) continue;
        if (r.take('create')) {
            for (const word of [
                'or',
                'replace',
                'global',
                'local',
                'temporary',
                'temp',
                'unlogged',
            ])
                r.take(word);
            if (r.take('table')) {
                statements++;
                r.take('if', 'not', 'exists');
                const table: DbTable = { name: tableName(r.path('a table name')), columns: [] };
                if (!r.is('(')) {
                    rest([';']);
                    continue;
                }
                r.need('(');
                do definition(table);
                while (r.take(','));
                if (!r.take(')')) refuse(line, `Table ${table.name} has no closing bracket.`);
                for (const apply of later.splice(0)) apply();
                schema.tables.push(table);
                while (!r.done() && !r.is(';') && !r.is('create') && !r.is('alter')) {
                    if (r.take('comment')) {
                        r.take('=');
                        table.note = r.next().text;
                    } else if (!skipParens()) r.next();
                }
                continue;
            }
            if (r.take('type')) {
                const name = tableName(r.path('a name'));
                if (r.take('as', 'enum')) {
                    r.need('(');
                    const values: string[] = [];
                    while (!r.take(')')) {
                        const token = r.next();
                        if (token.kind === 'text') values.push(token.text);
                    }
                    schema.enums.push({ name, values });
                }
            }
        } else if (r.take('alter', 'table')) {
            r.take('only');
            r.take('if', 'exists');
            const table = find(tableName(r.path('a table name')));
            while (!r.done() && !r.is(';') && !r.is('go')) {
                if (table && r.take('add')) {
                    if (!constraint(table)) r.next();
                    for (const apply of later.splice(0)) apply();
                } else r.next();
            }
        } else if (r.take('comment', 'on')) {
            const what = r.next().text.toLowerCase();
            const path = r.path('a name');
            r.need('is');
            const note = r.next().text;
            const table = find(tableName(what === 'column' ? path.slice(0, -1) : path));
            const one = table?.columns.find((item) => item.name === path.at(-1));
            if (what === 'table' && table) table.note = note;
            else if (one) one.note = note;
        }
        rest([';', 'go', 'create', 'alter']);
    }
    if (!statements)
        throw new ToolError(
            'No tables found',
            'Paste the CREATE TABLE statements of the database.',
        );
    for (const ref of schema.refs) {
        const from = find(ref.from.table);
        const to = find(ref.to.table);
        if (!ref.to.columns.length)
            ref.to.columns = to?.columns.filter((one) => one.pk).map((one) => one.name) ?? [];
        const own = from?.columns.filter((one) => ref.from.columns.includes(one.name)) ?? [];
        if (own.length === 1 && own[0] && (own[0].unique || (own[0].pk && isOnlyKey(from)))) {
            ref.from.many = false;
            ref.from.optional = true;
        }
        if (own.some((one) => !one.notNull && !one.pk)) ref.to.optional = true;
        if (from) ref.from.table = from.name;
        if (to) ref.to.table = to.name;
    }
    return schema;
}

const isOnlyKey = (table?: DbTable) => table?.columns.filter((one) => one.pk).length === 1;

const ER_LINE =
    /^("[^"]+"|[\p{L}\p{N}_.*-]+?)\s*(\|o|\|\||\}o|\}\|)(?:--|\.\.)(o\||\|\||o\{|\|\{)\s*("[^"]+"|[\p{L}\p{N}_.*-]+)\s*(?::\s*(.*))?$/u;

function readMermaid(source: string): DbSchema {
    const schema: DbSchema = { tables: [], refs: [], enums: [] };
    const bare = (name: string) => name.replace(/^"|"$/g, '');
    const table = (name: string) => {
        const known = schema.tables.find((one) => one.name === name);
        if (known) return known;
        const made: DbTable = { name, columns: [] };
        schema.tables.push(made);
        return made;
    };
    let open: DbTable | undefined;
    source.split(/\r?\n/).forEach((raw, index) => {
        const line = raw.replace(/%%.*$/, '').trim();
        if (!line || /^(erDiagram|direction|title|style|classDef|class|---)\b/.test(line)) return;
        if (open) {
            if (line === '}') {
                open = undefined;
                return;
            }
            const match = /^(\S+)\s+(\S+)((?:\s*,?\s*(?:PK|FK|UK))*)\s*(?:"([^"]*)")?$/.exec(line);
            if (!match) return refuse(index + 1, 'A column looks like: string name PK "a note".');
            open.columns.push({
                ...column(match[2] ?? '', match[1] ?? ''),
                pk: /PK/.test(match[3] ?? ''),
                unique: /UK/.test(match[3] ?? ''),
                ...(match[4] ? { note: match[4] } : {}),
            });
            return;
        }
        const block = /^("[^"]+"|[\p{L}\p{N}_.*-]+)(?:\[[^\]]*\])?\s*(\{)?\s*(\})?$/u.exec(line);
        if (block) {
            const made = table(bare(block[1] ?? ''));
            if (block[2] && !block[3]) open = made;
            return;
        }
        const link = ER_LINE.exec(line);
        if (!link)
            return refuse(index + 1, 'A relationship looks like: users ||--o{ orders : places');
        const [, left = '', leftEnd = '', rightEnd = '', right = '', label = ''] = link;
        const side = (name: string, mark: string): DbEnd => ({
            table: table(bare(name)).name,
            columns: [],
            many: /[{}]/.test(mark),
            optional: mark.includes('o'),
        });
        const a = side(left, leftEnd);
        const b = side(right, rightEnd);
        const child = b.many || !a.many ? b : a;
        const name = bare(label.trim());
        const own = table(child.table).columns.find((one) => one.name === name);
        if (own) child.columns = [name];
        schema.refs.push(child === b ? { from: b, to: a } : { from: a, to: b });
    });
    if (open) refuse(source.split('\n').length, 'A table block has no closing }.');
    for (const ref of schema.refs)
        if (ref.from.columns.length)
            ref.to.columns = table(ref.to.table)
                .columns.filter((one) => one.pk)
                .map((one) => one.name);
    return schema;
}

export function sourceKind(source: string): 'dbml' | 'mermaid' | 'sql' {
    if (/^\s*(---[\s\S]*?---\s*)?(%%[^\n]*\s*)*erDiagram\b/.test(source)) return 'mermaid';
    return /\bcreate\s+(\w+\s+){0,3}table\b/i.test(source) ? 'sql' : 'dbml';
}

export function readSchema(source: string, kind: string): DbSchema {
    const as = kind === 'auto' ? sourceKind(source) : kind;
    const schema =
        as === 'mermaid' ? readMermaid(source) : as === 'sql' ? readSql(source) : readDbml(source);
    if (!schema.tables.length)
        throw new ToolError('No tables found', 'Add at least one table to draw.');
    const seen = new Set<string>();
    for (const { name } of schema.tables) {
        if (seen.has(name)) throw new ToolError(`Table ${name} is there twice`, 'Rename one.');
        seen.add(name);
    }
    for (const ref of schema.refs)
        for (const side of [ref.from, ref.to]) {
            const table = schema.tables.find((one) => one.name === side.table);
            if (!table)
                throw new ToolError(
                    `Table ${side.table} isn’t defined`,
                    'A reference points to it. Add the table, or correct the name.',
                );
            const lost = side.columns.find(
                (name) => !table.columns.some((one) => one.name === name),
            );
            if (lost)
                throw new ToolError(
                    `${side.table} has no column ${lost}`,
                    'A reference uses it. Add the column, or correct the name.',
                );
        }
    return schema;
}

const isPlain = (name: string) => /^[A-Za-z_][\w]*$/.test(name);
const dbmlName = (name: string) =>
    name
        .split('.')
        .map((part) => (isPlain(part) ? part : `"${part}"`))
        .join('.');
const quoteText = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const isForeign = (schema: DbSchema, table: DbTable, one: DbColumn) =>
    schema.refs.some(
        (ref) =>
            (ref.from.table === table.name &&
                ref.from.columns.includes(one.name) &&
                !ref.to.many) ||
            (ref.to.table === table.name && ref.to.columns.includes(one.name) && ref.to.many),
    );

export function toMermaid(schema: DbSchema) {
    const id = (name: string) =>
        /^[A-Za-z][\w-]*$/.test(name) ? name : `"${name.replace(/"/g, "'")}"`;
    const word = (text: string) =>
        text
            .replace(/\s*,\s*/g, '-')
            .replace(/[^\p{L}\p{N}_()[\]-]+/gu, '_')
            .replace(/^(?=[^\p{L}])/u, '_');
    const left = (side: DbEnd) =>
        side.many ? (side.optional ? '}o' : '}|') : side.optional ? '|o' : '||';
    const right = (side: DbEnd) =>
        side.many ? (side.optional ? 'o{' : '|{') : side.optional ? 'o|' : '||';
    return [
        'erDiagram',
        ...schema.tables.flatMap((table) =>
            table.columns.length
                ? [
                      `    ${id(table.name)} {`,
                      ...table.columns.map((one) => {
                          const keys = [
                              one.pk && 'PK',
                              isForeign(schema, table, one) && 'FK',
                              one.unique && !one.pk && 'UK',
                          ].filter(Boolean);
                          return `        ${word(one.type) || 'unknown'} ${word(one.name)}${keys.length ? ` ${keys.join(', ')}` : ''}${one.note ? ` "${one.note.replace(/["\n\r]/g, ' ')}"` : ''}`;
                      }),
                      '    }',
                  ]
                : [`    ${id(table.name)}`],
        ),
        ...schema.refs.map(
            (ref) =>
                `    ${id(ref.to.table)} ${left(ref.to)}--${right(ref.from)} ${id(ref.from.table)} : "${(ref.from.columns.join(', ') || 'has').replace(/"/g, "'")}"`,
        ),
    ].join('\n');
}

export function toDbml(schema: DbSchema) {
    const path = (side: DbEnd) =>
        `${dbmlName(side.table)}.${side.columns.length > 1 ? `(${side.columns.map(dbmlName).join(', ')})` : dbmlName(side.columns[0] ?? 'id')}`;
    const blocks = [
        ...schema.enums.map((one) =>
            [
                `Enum ${dbmlName(one.name)} {`,
                ...one.values.map((value) => `  ${dbmlName(value)}`),
                '}',
            ].join('\n'),
        ),
        ...schema.tables.map((table) =>
            [
                `Table ${dbmlName(table.name)} {`,
                ...table.columns.map((one) => {
                    const settings = [
                        one.pk && 'pk',
                        one.increment && 'increment',
                        one.unique && 'unique',
                        one.notNull && 'not null',
                        one.default !== undefined &&
                            `default: ${/^'.*'$/s.test(one.default) ? quoteText(one.default.slice(1, -1).replace(/''/g, "'")) : /^(-?[\d.]+|true|false|null)$/i.test(one.default) ? one.default : `\`${one.default}\``}`,
                        one.note && `note: ${quoteText(one.note)}`,
                    ].filter(Boolean);
                    const type = /^[\w.]+(\([^)]*\))?(\[\])*$/.test(one.type)
                        ? one.type
                        : `"${one.type}"`;
                    return `  ${dbmlName(one.name)} ${type}${settings.length ? ` [${settings.join(', ')}]` : ''}`;
                }),
                ...(table.uniques?.length
                    ? [
                          '',
                          '  indexes {',
                          ...table.uniques.map(
                              (names) => `    (${names.map(dbmlName).join(', ')}) [unique]`,
                          ),
                          '  }',
                      ]
                    : []),
                ...(table.note ? ['', `  Note: ${quoteText(table.note)}`] : []),
                '}',
            ].join('\n'),
        ),
        ...(schema.refs.length
            ? [
                  schema.refs
                      .map((ref) => {
                          const sign = ref.from.many
                              ? ref.to.many
                                  ? '<>'
                                  : '>'
                              : ref.to.many
                                ? '<'
                                : '-';
                          const actions = [
                              ref.onDelete && `delete: ${ref.onDelete}`,
                              ref.onUpdate && `update: ${ref.onUpdate}`,
                          ].filter(Boolean);
                          return `Ref: ${path(ref.from)} ${sign} ${path(ref.to)}${actions.length ? ` [${actions.join(', ')}]` : ''}`;
                      })
                      .join('\n'),
              ]
            : []),
    ];
    return blocks.join('\n\n');
}

type Family =
    | 'int'
    | 'big'
    | 'text'
    | 'varchar'
    | 'bool'
    | 'time'
    | 'money'
    | 'float'
    | 'json'
    | 'uuid'
    | 'bytes';
const FAMILY: [RegExp, Family][] = [
    [/^(big_?serial|bigint|int8)$/, 'big'],
    [/^(serial|int|integer|int4|mediumint)$/, 'int'],
    [/^(varchar|nvarchar|varchar2|character varying|string)$/, 'varchar'],
    [/^(text|longtext|mediumtext|clob|ntext)$/, 'text'],
    [/^(bool|boolean|bit)$/, 'bool'],
    [/^(timestamp|timestamptz|datetime|datetime2|timestamp (with|without) time zone)$/, 'time'],
    [/^(decimal|numeric|money|number)$/, 'money'],
    [/^(float|double|double precision|real)$/, 'float'],
    [/^(json|jsonb)$/, 'json'],
    [/^(uuid|uniqueidentifier)$/, 'uuid'],
    [/^(bytea|blob|varbinary)$/, 'bytes'],
];
const SQL_TYPES: Record<Dialect, Record<Family, string>> = {
    postgres: {
        int: 'integer',
        big: 'bigint',
        text: 'text',
        varchar: 'varchar',
        bool: 'boolean',
        time: 'timestamp',
        money: 'numeric',
        float: 'double precision',
        json: 'jsonb',
        uuid: 'uuid',
        bytes: 'bytea',
    },
    mysql: {
        int: 'int',
        big: 'bigint',
        text: 'text',
        varchar: 'varchar',
        bool: 'boolean',
        time: 'datetime',
        money: 'decimal',
        float: 'double',
        json: 'json',
        uuid: 'char(36)',
        bytes: 'blob',
    },
    mssql: {
        int: 'int',
        big: 'bigint',
        text: 'nvarchar(max)',
        varchar: 'nvarchar',
        bool: 'bit',
        time: 'datetime2',
        money: 'decimal',
        float: 'float',
        json: 'nvarchar(max)',
        uuid: 'uniqueidentifier',
        bytes: 'varbinary(max)',
    },
    oracle: {
        int: 'number(10)',
        big: 'number(19)',
        text: 'clob',
        varchar: 'varchar2',
        bool: 'number(1)',
        time: 'timestamp',
        money: 'number',
        float: 'binary_double',
        json: 'clob',
        uuid: 'char(36)',
        bytes: 'blob',
    },
    sqlite: {
        int: 'integer',
        big: 'integer',
        text: 'text',
        varchar: 'text',
        bool: 'integer',
        time: 'text',
        money: 'numeric',
        float: 'real',
        json: 'text',
        uuid: 'text',
        bytes: 'blob',
    },
};

export function sqlType(type: string, dialect: Dialect) {
    const match = /^(.*?)\s*(\([^)]*\))?((?:\[\])*)$/.exec(type.trim());
    const name = (match?.[1] ?? type).toLowerCase();
    const size = match?.[2] ?? '';
    const long = /^\(max\)$/i.test(size);
    const family = long ? 'text' : FAMILY.find(([pattern]) => pattern.test(name))?.[1];
    if (!family) return type;
    const made = SQL_TYPES[dialect][family];
    const array = dialect === 'postgres' ? (match?.[3] ?? '') : '';
    if (family === 'varchar' && dialect !== 'sqlite')
        return `${made}${size || (dialect === 'postgres' ? '' : '(255)')}${array}`;
    return `${made}${family === 'money' && dialect !== 'sqlite' ? size : ''}${array}`;
}

export function toSql(schema: DbSchema, dialect: Dialect) {
    const quote = (name: string) =>
        name
            .split('.')
            .map((part) =>
                dialect === 'mysql'
                    ? `\`${part}\``
                    : dialect === 'mssql'
                      ? `[${part}]`
                      : `"${part.replace(/"/g, '""')}"`,
            )
            .join('.');
    const list = (columns: string[]) => columns.map(quote).join(', ');
    const text = (value: string) => `'${value.replace(/'/g, "''")}'`;
    const refs = schema.refs.flatMap((ref) => {
        if (ref.from.many && ref.to.many) return [];
        const [child, parent] = ref.to.many ? [ref.to, ref.from] : [ref.from, ref.to];
        if (!child.columns.length || child.columns.length !== parent.columns.length) return [];
        const update =
            ref.onUpdate && dialect !== 'oracle' ? ` ON UPDATE ${ref.onUpdate.toUpperCase()}` : '';
        return [
            {
                child: child.table,
                line: `FOREIGN KEY (${list(child.columns)}) REFERENCES ${quote(parent.table)} (${list(parent.columns)})${ref.onDelete ? ` ON DELETE ${ref.onDelete.toUpperCase()}` : ''}${update}`,
            },
        ];
    });
    const enums = new Map(schema.enums.map((one) => [one.name, one.values]));
    const tables = schema.tables.map((table) => {
        const keys = table.columns.filter((one) => one.pk).map((one) => one.name);
        const lines = table.columns.map((one) => {
            const values = enums.get(one.type);
            const own = keys.length === 1 && one.pk;
            const type = values
                ? dialect === 'postgres'
                    ? quote(one.type)
                    : dialect === 'mysql'
                      ? `enum(${values.map(text).join(', ')})`
                      : sqlType('varchar', dialect)
                : sqlType(one.type, dialect);
            const auto = !one.increment
                ? ''
                : {
                      postgres: ' GENERATED BY DEFAULT AS IDENTITY',
                      oracle: ' GENERATED BY DEFAULT AS IDENTITY',
                      mysql: ' AUTO_INCREMENT',
                      mssql: ' IDENTITY(1,1)',
                      sqlite: own ? ' PRIMARY KEY AUTOINCREMENT' : '',
                  }[dialect];
            return [
                `${quote(one.name)} ${type}`,
                one.default !== undefined && dialect === 'oracle' ? ` DEFAULT ${one.default}` : '',
                one.notNull ? ' NOT NULL' : '',
                one.default !== undefined && dialect !== 'oracle' ? ` DEFAULT ${one.default}` : '',
                auto,
                own && !(dialect === 'sqlite' && one.increment) ? ' PRIMARY KEY' : '',
                one.unique && !own ? ' UNIQUE' : '',
                values && !['postgres', 'mysql'].includes(dialect)
                    ? ` CHECK (${quote(one.name)} IN (${values.map(text).join(', ')}))`
                    : '',
            ].join('');
        });
        if (keys.length > 1) lines.push(`PRIMARY KEY (${list(keys)})`);
        for (const names of table.uniques ?? []) lines.push(`UNIQUE (${list(names)})`);
        if (dialect === 'sqlite')
            lines.push(...refs.filter((ref) => ref.child === table.name).map((ref) => ref.line));
        return lines.length
            ? `CREATE TABLE ${quote(table.name)} (\n  ${lines.join(',\n  ')}\n);`
            : `-- ${table.name} has no columns yet`;
    });
    return [
        ...(dialect === 'postgres'
            ? schema.enums.map(
                  (one) =>
                      `CREATE TYPE ${quote(one.name)} AS ENUM (${one.values.map(text).join(', ')});`,
              )
            : []),
        ...tables,
        ...(dialect === 'sqlite'
            ? []
            : refs.map((ref) => `ALTER TABLE ${quote(ref.child)} ADD ${ref.line};`)),
    ].join('\n\n');
}

export function writeSchema(schema: DbSchema, output: string, dialect: Dialect) {
    if (output === 'dbml') return toDbml(schema);
    if (output === 'sql') return toSql(schema, dialect);
    if (output === 'json') return JSON.stringify(schema, null, 2);
    return toMermaid(schema);
}

const PAIR = 'CREATE TABLE seats (hall int, seat int, UNIQUE (hall, seat));';
console.assert(
    toSql(readSchema(toDbml(readSchema(PAIR, 'sql')), 'dbml'), 'postgres').includes(
        'UNIQUE ("hall", "seat")',
    ),
    'a UNIQUE over two columns survives SQL to DBML to SQL',
);
const SHOP = `Table users {
  id integer [pk, increment]
  email varchar(120) [unique, not null, note: 'Sign-in']
}
Table orders as o {
  id integer [pk]
  user_id integer [ref: > users.id]
  state order_state [default: 'new']
  total decimal(12,2)
}
Table items {
  order_id integer
  sku varchar
  indexes { (order_id, sku) [pk] }
}
Enum order_state { new paid }
Ref: items.order_id > o.id [delete: cascade]`.replace('{ new paid }', '{\n new\n paid\n}');
const shop = readSchema(SHOP, 'auto');
console.assert(
    shop.tables.length === 3 && shop.refs.length === 2 && shop.refs[1]?.to.table === 'orders',
    'DBML with an alias, an inline reference and an index key is read',
);
console.assert(
    toDbml(readSchema(toDbml(shop), 'dbml')) === toDbml(shop),
    'DBML survives a round trip',
);
for (const dialect of DIALECTS) {
    const back = readSchema(toSql(shop, dialect), 'auto');
    console.assert(
        back.tables.length === 3 &&
            back.refs.length === 2 &&
            back.tables[2]?.columns.every((one) => one.pk) &&
            back.refs[1]?.onDelete === 'cascade',
        `${dialect} SQL survives a round trip`,
    );
}
console.assert(
    toMermaid(readSchema(toMermaid(shop), 'auto')) === toMermaid(shop),
    'Mermaid survives a round trip',
);
