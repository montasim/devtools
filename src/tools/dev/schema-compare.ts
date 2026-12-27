import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { SqlOpenError, sqlTokens } from '@/tools/dev/sql';
import { swapDistance } from '@/tools/dev/sql-check';
import { isPair, type ComparePair } from '@/tools/text/compare';

const DIALECTS = ['postgres', 'mysql', 'sqlite'] as const;
type Dialect = (typeof DIALECTS)[number];

type Risk = 'Safe' | 'May fail' | 'Deletes data';
export type SchemaChange = {
    kind: 'added' | 'removed' | 'changed';
    what:
        | 'Table'
        | 'Column'
        | 'Index'
        | 'Foreign key'
        | 'Unique'
        | 'Check'
        | 'Enum'
        | 'Primary key'
        | 'View';
    table?: string;
    name: string;
    from?: string;
    to?: string;
    risk: Risk;
    note?: string;
    line: string;
};
export type SchemaComparison = {
    identical: boolean;
    count: number;
    changes: SchemaChange[];
    migration: string;
    rollback: string;
    notes: string[];
    report: string;
};

type Kind = 'name' | 'quoted' | 'text' | 'number' | 'sign';
type Tok = { kind: Kind; raw: string; name: string; up: string; gap: '' | ' ' | '\n'; at: number };

type NameTok = Tok & { kind: 'name' | 'quoted' };

type Column = {
    name: string;
    type: string;
    typeKey: string;
    notNull: boolean;
    pk: boolean;
    fallback?: Tok[];
    generated?: Tok[];
    storage: string;
    auto: string;
    counter: string[];
    conflict: string;
    sequence: string;
    collate: string;
    charset: string;
    comment: string;
    onUpdate: string;
    hidden: boolean;
};
type RuleKind = 'Primary key' | 'Unique' | 'Foreign key' | 'Check' | 'Exclude' | 'Index';
type Rule = {
    kind: RuleKind;
    name: string;
    isNamed: boolean;
    parts: Tok[][];
    expr: Tok[];
    where: Tok[];
    include: Tok[][];
    ref: string;
    refColumns: string[];
    onDelete: string;
    onUpdate: string;
    isUnique: boolean;
    method: string;
    tail: string;
    isImplied: boolean;
};
type Table = {
    name: string;
    columns: Column[];
    rules: Rule[];
    settings: Map<string, string>;
    tail: string;
    comment: string;
    isUnlogged: boolean;
};
type Enum = { name: string; values: string[] };
type View = { name: string; isMaterialized: boolean; body: Tok[]; rules: Rule[] };
type Sequence = { name: string; tail: string; counter: string[]; owner: string };
type Schema = {
    tables: Map<string, Table>;
    views: Map<string, View>;
    enums: Map<string, Enum>;
    sequences: Map<string, Sequence>;
    notes: Set<string>;
    skipped: Map<string, string>;
    hasTriggers: boolean;
};
type Renames = { tables: Map<string, string>; columns: Map<string, Map<string, string>> };
type Hazard = { risk: Risk; note: string };

const DOT = '\u0001';
const DEEPEST = 150;
const MOST_TOKENS = 4000;
const MOST_ALIKE = 200;

const RESERVED = new Set(
    'add all alter analyse analyze and any array as asc asymmetric authorization autoincrement between binary both case cast check collate collation column commit concurrently constraint create cross current_catalog current_date current_role current_schema current_time current_timestamp current_user default deferrable delete desc distinct do drop else end escape except exists false fetch for foreign freeze from full grant group having ilike in index initially inner insert intersect into is isnull join lateral leading left like limit localtime localtimestamp natural not nothing notnull null offset on only or order outer overlaps placing primary raise references returning right select session_user set similar some symmetric system_user table tablesample then to trailing transaction true union unique update user using values variadic verbose when where window with'.split(
        ' ',
    ),
);

const nameKey = (name: string, d: Dialect) => (d === 'postgres' ? name : name.toLowerCase());
const shown = (name: string) => name.replaceAll(DOT, '.');
const lastPart = (name: string) => name.slice(name.lastIndexOf(DOT) + 1);
const beforeLast = (name: string) => name.slice(0, name.lastIndexOf(DOT) + 1);
const quoteText = (text: string, d: Dialect) =>
    `'${(d === 'mysql' ? text.replaceAll('\\', '\\\\') : text).replaceAll("'", "''")}'`;
const quoteName = (name: string, d: Dialect) =>
    name
        .split(DOT)
        .map((part) => {
            if (d === 'mysql') return `\`${part.replaceAll('`', '``')}\``;
            const isPlain =
                (d === 'postgres' ? /^[a-z_][a-z0-9_$]*$/ : /^[A-Za-z_][\w$]*$/).test(part) &&
                !RESERVED.has(part.toLowerCase());
            return isPlain ? part : `"${part.replaceAll('"', '""')}"`;
        })
        .join('.');

const MYSQL_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', 0: '\0', Z: '\u001a' };

const textValue = (raw: string, d: Dialect) => {
    if (raw.startsWith('$')) {
        const size = raw.indexOf('$', 1) + 1;
        return raw.slice(size, -size);
    }
    const from = raw.search(/['"]/);
    const mark = raw[from] ?? "'";
    const inner = raw.slice(from + 1, -1).replaceAll(mark + mark, mark);
    const prefix = raw.slice(0, from).toLowerCase();
    if (/^[bx]$/.test(prefix)) return raw.toLowerCase();
    return d === 'mysql' || prefix === 'e'
        ? inner.replace(/\\([\s\S])/g, (_all, one: string) => MYSQL_ESCAPES[one] ?? one)
        : inner;
};

const OWN_SCHEMA: Record<Dialect, RegExp> = {
    postgres: /^(?:public|pg_catalog)$/,
    mysql: /^$/,
    sqlite: /^main$/i,
};

function sourceTokens(typed: string, d: Dialect): Tok[] {
    const blank = (text: string) => text.replace(/[^\n]+/g, ' ');
    let source = typed;
    if (d === 'postgres')
        source = source
            .replace(
                /^COPY [^;\n]*FROM stdin;[^\n]*\n(?:(?!\\\.)[^\n]*\n)*(?:\\\.[^\n]*$)?/gim,
                blank,
            )
            .replace(/^\\[^\n]*$/gm, blank);
    if (d === 'mysql') {
        const end = source.lastIndexOf('*/') + 2;
        const opened = source
            .slice(0, end)
            .replace(
                /\/\*M?!\d*([\s\S]*?)\*\//g,
                (all, inner: string) => `${' '.repeat(all.length - inner.length - 2)}${inner}  `,
            );
        source = opened + source.slice(end);
    }
    const out: Tok[] = [];
    let cut = false;
    for (const token of sqlTokens(source, d === 'postgres' ? 'postgresql' : d)) {
        if (token.kind.includes('comment')) {
            cut = true;
            continue;
        }
        const { text: raw, at } = token;
        const gap = token.lineBefore ? '\n' : token.gap || cut ? ' ' : '';
        cut = false;
        const mark = raw[0] ?? '';
        const isQuoted =
            token.kind === 'text' &&
            (mark === '`' || mark === '[' || (mark === '"' && d !== 'mysql'));
        const kind: Kind = isQuoted
            ? 'quoted'
            : token.kind === 'word'
              ? 'name'
              : token.kind === 'text' || token.kind === 'number'
                ? token.kind
                : 'sign';
        const name = isQuoted
            ? raw
                  .slice(1, -1)
                  .replaceAll(mark === '[' ? ']]' : mark + mark, mark === '[' ? ']' : mark)
            : kind === 'text'
              ? textValue(raw, d)
              : kind === 'name' && d === 'postgres'
                ? raw.toLowerCase()
                : raw;
        const up = kind === 'name' ? raw.toUpperCase() : kind === 'sign' ? raw : '';
        const last = out.at(-1);
        const isOwnSchema =
            raw === '.' &&
            last &&
            last.kind !== 'text' &&
            OWN_SCHEMA[d].test(last.name) &&
            out.at(-2)?.up !== '.';
        if (isOwnSchema) {
            out.pop();
            cut = last.gap !== '';
            continue;
        }
        out.push({ kind, raw, name, up, gap, at });
    }
    return out;
}

const render = (list: Tok[], keepsLines = false) =>
    list
        .map(({ raw, gap }, at) => (at ? (keepsLines ? gap : gap && ' ') : '') + raw)
        .join('')
        .trim();

const splitTop = (list: Tok[]) => {
    const parts: Tok[][] = [[]];
    let depth = 0;
    for (const token of list) {
        if (token.up === '(' || token.up === '[') depth += 1;
        if (token.up === ')' || token.up === ']') depth -= 1;
        if (token.up === ',' && !depth) parts.push([]);
        else parts.at(-1)?.push(token);
    }
    return parts.filter((part) => part.length);
};

const isNameTok = (token: Tok | undefined): token is NameTok =>
    token?.kind === 'name' || token?.kind === 'quoted';

const TYPE_NAMES: Record<string, string> = {
    int: 'integer',
    int4: 'integer',
    int8: 'bigint',
    int2: 'smallint',
    float4: 'real',
    float8: 'double precision',
    float: 'double precision',
    bool: 'boolean',
    decimal: 'numeric',
    dec: 'numeric',
    character: 'char',
    bpchar: 'char',
    'character varying': 'varchar',
    'char varying': 'varchar',
    'bit varying': 'varbit',
    serial4: 'serial',
    serial8: 'bigserial',
    serial2: 'smallserial',
    'timestamp with time zone': 'timestamptz',
    'time with time zone': 'timetz',
};
const MYSQL_TYPES: Record<string, string> = {
    integer: 'int',
    int4: 'int',
    int8: 'bigint',
    int2: 'smallint',
    int1: 'tinyint',
    int3: 'mediumint',
    middleint: 'mediumint',
    dec: 'decimal',
    numeric: 'decimal',
    fixed: 'decimal',
    character: 'char',
    'character varying': 'varchar',
    'char varying': 'varchar',
    'double precision': 'double',
    real: 'double',
    float8: 'double',
    float4: 'float',
};
const SERIALS: Record<string, string> = {
    serial: 'integer',
    bigserial: 'bigint',
    smallserial: 'smallint',
};

function typeName(words: string, args: string, d: Dialect) {
    const withArgs = (name: string, given = args) => (given ? `${name}(${given})` : name);
    if (d === 'mysql') {
        if (words === 'bool' || words === 'boolean') return 'tinyint(1)';
        const name = MYSQL_TYPES[words] ?? words;
        if (/^(?:tiny|small|medium|big)?int$/.test(name))
            return name === 'tinyint' && args === '1' ? 'tinyint(1)' : name;
        if (name === 'decimal')
            return withArgs(name, args.includes(',') ? args : `${args || 10},0`);
        if (name === 'year') return name;
        return withArgs(name, args || (/^(?:char|binary|bit)$/.test(name) ? '1' : ''));
    }
    const name = TYPE_NAMES[words] ?? words;
    if (words === 'float' && args) return Number(args) < 25 ? 'real' : 'double precision';
    if (d === 'postgres' && /^time/.test(name) && args === '6') return name;
    if (name === 'numeric' && args && !args.includes(',')) return withArgs(name, `${args},0`);
    if ((name === 'char' && words !== 'bpchar') || name === 'bit')
        return withArgs(name, args || '1');
    return withArgs(name);
}

const COLUMN_WORDS = new Set(
    'CONSTRAINT NOT NULL DEFAULT PRIMARY UNIQUE CHECK REFERENCES COLLATE GENERATED AS AUTO_INCREMENT AUTOINCREMENT ON COMMENT CHARACTER CHARSET KEY DEFERRABLE INITIALLY STORAGE COMPRESSION INVISIBLE VISIBLE STORED VIRTUAL PERSISTENT FIRST AFTER USING'.split(
        ' ',
    ),
);

const COUNTER = [
    'START WITH 1',
    'INCREMENT BY 1',
    'NO MINVALUE',
    'NO MAXVALUE',
    'CACHE 1',
    'NO CYCLE',
] as const;
const INTERVAL_FIELD = ['YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND'];

type Refuse = (token: Tok | undefined, detail: (line: string) => string) => never;

class Reader {
    at = 0;
    constructor(
        readonly list: Tok[],
        readonly d: Dialect,
        private readonly refuse: Refuse,
    ) {}
    inside(list: Tok[]) {
        return new Reader(list, this.d, this.refuse);
    }
    peek(ahead = 0) {
        return this.list[this.at + ahead];
    }
    up(ahead = 0) {
        return this.peek(ahead)?.up ?? '';
    }
    get isDone() {
        return this.at >= this.list.length;
    }
    take(...words: string[]) {
        if (!words.every((word, index) => this.up(index) === word)) return false;
        this.at += words.length;
        return true;
    }
    takeOne(...words: string[]) {
        const found = words.find((word) => this.up() === word);
        if (found) this.at += 1;
        return found ?? '';
    }
    next(): Tok {
        const token = this.list[this.at++];
        return (
            token ??
            this.refuse(
                this.list.at(-1),
                (line) => `Line ${line}: the statement ends too early. Something is missing.`,
            )
        );
    }
    need(word: string) {
        if (this.take(word)) return;
        const found = this.next();
        this.refuse(found, (line) => `Line ${line}: “${word}” was expected before “${found.raw}”.`);
    }
    unknown(): never {
        const found = this.next();
        return this.refuse(
            found,
            (line) =>
                `Line ${line}: “${found.raw}” isn’t understood here. Check the spelling and the chosen database.`,
        );
    }
    name() {
        const token = this.next();
        if (!isNameTok(token) && !(token.kind === 'text' && this.d === 'sqlite'))
            this.refuse(
                token,
                (line) => `Line ${line}: a name was expected here, not “${token.raw}”.`,
            );
        return token.name;
    }
    path() {
        const parts = [this.name()];
        while (this.take('.')) parts.push(this.name());
        return parts.join(DOT);
    }
    group() {
        const open = this.peek();
        this.need('(');
        const from = this.at;
        for (let depth = 1; depth;) {
            const token = this.list[this.at++];
            if (!token)
                return this.refuse(
                    open,
                    (line) => `Line ${line}: the “(” opened here is never closed.`,
                );
            if (token.up === '(') depth += 1;
            if (token.up === ')') depth -= 1;
        }
        return this.list.slice(from, this.at - 1);
    }
    names() {
        return splitTop(this.group()).map((part) => part[0]?.name ?? '');
    }
    rest() {
        const rest = this.list.slice(this.at);
        this.at = this.list.length;
        return rest;
    }
    args() {
        if (this.up() !== '(') return '';
        return this.group()
            .map(({ kind, name, raw }) =>
                kind === 'text' ? quoteText(name, this.d) : raw.toLowerCase(),
            )
            .join('');
    }
    type(): { text: string; key: string } {
        if (this.d === 'sqlite') return this.looseType();
        const isQuoted = this.peek()?.kind === 'quoted';
        const path = this.path();
        let words = isQuoted || path.includes(DOT) ? quoteName(path, this.d) : path.toLowerCase();
        if (/^(?:character|char|bit)$/.test(words) && this.take('VARYING')) words += ' varying';
        if (words === 'double' && this.take('PRECISION')) words += ' precision';
        if (words === 'interval' && this.d === 'postgres') words = this.interval();
        const args = this.args();
        if (this.d === 'mysql') return this.mysqlType(words, args);
        if (words === 'timestamp' || words === 'time') {
            if (this.take('WITH', 'TIME', 'ZONE')) words += ' with time zone';
            else this.take('WITHOUT', 'TIME', 'ZONE');
        }
        if (isQuoted && words === 'char') words = '"char"';
        let text = isQuoted ? words : typeName(words, args, this.d);
        while (this.up() === '[' || this.up() === 'ARRAY') {
            if (this.take('ARRAY') && this.up() === '[') continue;
            if (this.take('[')) {
                if (this.peek()?.kind === 'number') this.next();
                this.need(']');
            }
            if (!text.endsWith('[]')) text += '[]';
        }
        return { text, key: text };
    }
    counter(old: string[] = [...COUNTER]) {
        const out = [...old];
        const value = () => {
            this.takeOne('WITH', 'BY');
            return `${this.takeOne('-')}${this.next().raw}`;
        };
        while (!this.isDone) {
            const isNone = this.take('NO');
            const word = this.next().up;
            if (word === 'CYCLE') out[5] = isNone ? 'NO CYCLE' : 'CYCLE';
            else if (isNone && word === 'MINVALUE') out[2] = 'NO MINVALUE';
            else if (isNone && word === 'MAXVALUE') out[3] = 'NO MAXVALUE';
            else if (word === 'START') out[0] = `START WITH ${value()}`;
            else if (word === 'INCREMENT') out[1] = `INCREMENT BY ${value()}`;
            else if (word === 'CACHE') out[4] = `CACHE ${value()}`;
            else if (word === 'MINVALUE' || word === 'MAXVALUE') {
                const limit = value();
                const isUsual = /^(?:1|32767|2147483647|9223372036854775807)$/.test(limit);
                out[word === 'MINVALUE' ? 2 : 3] =
                    `${isUsual ? 'NO ' : ''}${word}${isUsual ? '' : ` ${limit}`}`;
            }
        }
        return out;
    }
    private interval() {
        let text = 'interval';
        const field = this.takeOne(...INTERVAL_FIELD).toLowerCase();
        if (field) text += ` ${field}`;
        if (field && this.take('TO')) text += ` to ${this.next().raw.toLowerCase()}`;
        const args = this.args();
        return text + (args && `(${args})`);
    }
    private looseType() {
        const from = this.at;
        const words: string[] = [];
        while (
            isNameTok(this.peek()) &&
            (!COLUMN_WORDS.has(this.up()) || this.up() === 'CHARACTER')
        )
            words.push(this.name().toLowerCase());
        if (!words.length) return { text: '', key: '' };
        const args = this.args();
        return {
            text: render(this.list.slice(from, this.at)),
            key: typeName(words.join(' '), args, this.d),
        };
    }
    private mysqlType(words: string, args: string) {
        const isList = /^(?:enum|set)$/.test(words);
        let text = typeName(words, isList ? args.replaceAll("','", "', '") : args, this.d);
        for (;;) {
            const word = this.takeOne('UNSIGNED', 'SIGNED', 'ZEROFILL', 'BINARY').toLowerCase();
            if (!word) return { text, key: text };
            if (word === 'zerofill' && !text.includes('unsigned')) text += ' unsigned';
            if (word !== 'signed') text += ` ${word}`;
        }
    }
}

class Unparsed extends Error {}
const unparsed: Refuse = () => {
    throw new Unparsed();
};

type Node = { text: string; op?: string; parts?: string[]; isLiteral?: boolean };

const COMPARES = new Set(['=', '<>', '!=', '<', '>', '<=', '>=', '==']);
const isStringType = (key: string) =>
    /^(?:varchar|char|text|citext|name)(?:\(\d+\))?(?:\[\])?$/.test(key);
const plainToken = ({ kind, raw, name, up }: Tok, d: Dialect) =>
    kind === 'text'
        ? quoteText(name, 'postgres')
        : kind === 'name' || kind === 'quoted'
          ? nameKey(name, d)
          : up || raw.toLowerCase();

function parseExpression(list: Tok[], d: Dialect) {
    const r = new Reader(list, d, unparsed);
    let depth = 0;
    const joined = (op: string, left: Node, right: Node): Node => {
        const parts = [left, right].flatMap((node) =>
            node.op === op ? (node.parts ?? []) : [node.text],
        );
        return { text: `(${parts.join(` ${op} `)})`, op, parts };
    };
    const itemsTo = (end: string) => {
        const out: string[] = [];
        while (!r.take(end)) {
            if (out.length) r.need(',');
            out.push(expression(0).text);
        }
        return out;
    };
    const literal = (text: string): Node => ({ text, isLiteral: true });
    const cast = (value: Node, type: string): Node =>
        value.isLiteral || isStringType(type) || value.text === '[]'
            ? value
            : { text: `${value.text}::${type}` };
    const caseOf = (): Node => {
        const words: string[] = ['case'];
        while (!r.take('END')) {
            const word = r.takeOne('WHEN', 'THEN', 'ELSE');
            if (word) words.push(word.toLowerCase());
            words.push(expression(0).text);
        }
        return { text: `(${words.join(' ').replace(/ else null$/, '')} end)` };
    };
    const word = (token: Tok): Node => {
        if (token.up === 'NOT') return { text: `(not ${expression(3).text})` };
        if (token.up === 'NULL') return literal('null');
        if (token.up === 'TRUE') return literal(d === 'postgres' ? 'true' : '1');
        if (token.up === 'FALSE') return literal(d === 'postgres' ? 'false' : '0');
        if (token.up === 'CASE') return caseOf();
        if (token.up === 'CAST' && r.take('(')) {
            const value = expression(0);
            r.need('AS');
            const type = r.type();
            r.need(')');
            return cast(value, type.key);
        }
        if (token.up === 'ARRAY' && r.take('[')) return { text: `[${itemsTo(']').join(',')}]` };
        if (token.up === 'SELECT' || token.up === 'EXISTS') throw new Unparsed();
        if (r.peek()?.kind === 'text') {
            if (/^(?:INTERVAL|DATE|TIME|TIMESTAMP|TIMESTAMPTZ|_\w+)$/.test(token.up))
                return primary();
            throw new Unparsed();
        }
        let name = nameKey(token.name, d);
        while (r.take('.')) name = nameKey(r.name(), d);
        const isNow =
            d !== 'sqlite' &&
            (/^(?:CURRENT_TIMESTAMP|NOW)$/.test(token.up) ||
                (d === 'mysql' && token.up === 'LOCALTIMESTAMP'));
        if (r.take('(')) return { text: `${isNow ? 'now' : name}(${itemsTo(')').join(',')})` };
        return { text: isNow && token.up !== 'NOW' ? 'now()' : name };
    };
    const primary = (): Node => {
        const token = r.next();
        if (token.kind === 'text')
            return literal(
                /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(token.name)
                    ? token.name
                    : quoteText(token.name.replace(/^public\./, ''), 'postgres'),
            );
        if (token.kind === 'number') return literal(token.raw.toLowerCase());
        if (token.up === '(') {
            const inner = expression(0);
            if (r.take(')')) return inner;
            r.need(',');
            return { text: `(${[inner.text, ...itemsTo(')')].join(',')})` };
        }
        if (token.up === '-' || token.up === '+') {
            const value = expression(10);
            if (token.up === '+') return value;
            return value.isLiteral ? literal(`-${value.text}`) : { text: `(-${value.text})` };
        }
        if (token.kind === 'sign') throw new Unparsed();
        return word(token);
    };
    const oneOf = (left: Node, isNot: boolean): Node => {
        r.need('(');
        const list = itemsTo(')');
        const only = list.length === 1 ? list[0] : undefined;
        if (only) return { text: `(${left.text} ${isNot ? '<>' : '='} ${only})` };
        return { text: `(${left.text} ${isNot ? '<> all' : '= any'} [${list.join(',')}])` };
    };
    const infix = (left: Node, min: number): Node | undefined => {
        const sign = r.up();
        const binds = (level: number) => {
            if (level < min) return false;
            r.at += 1;
            return true;
        };
        const plain = (op: string, level: number): Node => ({
            text: `(${left.text} ${op} ${expression(level + 1).text})`,
        });
        if (!sign) return undefined;
        if (sign === 'OR') return binds(1) ? joined('or', left, expression(2)) : undefined;
        if (sign === 'AND') return binds(2) ? joined('and', left, expression(3)) : undefined;
        if (sign === 'IS') {
            if (!binds(4)) return undefined;
            const isNot = r.take('NOT');
            const to = r.take('DISTINCT', 'FROM')
                ? `distinct from ${expression(7).text}`
                : r.next().raw.toLowerCase();
            return { text: `(${left.text} is ${isNot ? 'not ' : ''}${to})` };
        }
        if (COMPARES.has(sign)) {
            if (!binds(5)) return undefined;
            const op = sign === '!=' ? '<>' : sign === '==' ? '=' : sign;
            const many = r.up(1) === '(' ? r.takeOne('ANY', 'ALL') : '';
            if (!many) return plain(op, 5);
            r.need('(');
            const list = expression(0).text;
            r.need(')');
            return { text: `(${left.text} ${op} ${many.toLowerCase()} ${list})` };
        }
        if (/^(?:NOT|LIKE|ILIKE|IN|BETWEEN)$/.test(sign)) {
            if (!binds(6)) return undefined;
            const isNot = sign === 'NOT';
            const verb = isNot ? r.next().up : sign;
            if (verb === 'LIKE') return plain(isNot ? '!~~' : '~~', 6);
            if (verb === 'ILIKE') return plain(isNot ? '!~~*' : '~~*', 6);
            if (verb === 'IN') return oneOf(left, isNot);
            if (verb !== 'BETWEEN') throw new Unparsed();
            const low = expression(7).text;
            r.need('AND');
            const high = expression(7).text;
            return isNot
                ? joined(
                      'or',
                      { text: `(${left.text} < ${low})` },
                      { text: `(${left.text} > ${high})` },
                  )
                : joined(
                      'and',
                      { text: `(${left.text} >= ${low})` },
                      { text: `(${left.text} <= ${high})` },
                  );
        }
        if (sign === '::') return binds(13) ? cast(left, r.type().key) : undefined;
        if (sign === '[') {
            if (!binds(12)) return undefined;
            const index = expression(0).text;
            r.need(']');
            return { text: `${left.text}[${index}]` };
        }
        if (sign === 'COLLATE')
            return binds(11) ? { text: `${left.text} collate ${r.path()}` } : undefined;
        if (sign === 'AT') {
            if (!binds(11)) return undefined;
            r.need('TIME');
            r.need('ZONE');
            return { text: `timezone(${expression(12).text},${left.text})` };
        }
        if (r.peek()?.kind !== 'sign' || /^[),\].(]$/.test(sign)) return undefined;
        const level = /^[+-]$/.test(sign) ? 8 : /^[*/%]$/.test(sign) ? 9 : sign === '^' ? 10 : 7;
        return binds(level) ? plain(sign, level) : undefined;
    };
    const expression = (min: number): Node => {
        depth += 1;
        if (depth > DEEPEST) throw new Unparsed();
        let left = primary();
        for (let next = infix(left, min); next; next = infix(left, min)) left = next;
        depth -= 1;
        return left;
    };
    const { text } = expression(0);
    if (!r.isDone) throw new Unparsed();
    return text;
}

const canonicalSql = (list: Tok[], d: Dialect) => {
    try {
        if (list.length > MOST_TOKENS) throw new Unparsed();
        return parseExpression(list, d);
    } catch (error) {
        if (!(error instanceof Unparsed)) throw error;
        return list.map((token) => plainToken(token, d)).join(' ');
    }
};

const newRule = (kind: RuleKind, values: Partial<Rule> = {}): Rule => ({
    kind,
    name: '',
    isNamed: false,
    parts: [],
    expr: [],
    where: [],
    include: [],
    ref: '',
    refColumns: [],
    onDelete: '',
    onUpdate: '',
    isUnique: false,
    method: '',
    tail: '',
    isImplied: false,
    ...values,
});

function readTail(r: Reader, rule: Rule, isInline: boolean) {
    const tail: string[] = [];
    const deferrable = () => {
        if (!tail.includes('DEFERRABLE')) tail.push('DEFERRABLE');
    };
    for (;;) {
        if (r.take('USING', 'INDEX', 'TABLESPACE')) r.name();
        else if (r.take('USING')) rule.method = r.name().toLowerCase();
        else if (r.take('INCLUDE')) rule.include = splitTop(r.group());
        else if (r.take('NULLS', 'NOT', 'DISTINCT')) tail.push('NULLS NOT DISTINCT');
        else if (r.take('INVISIBLE')) tail.push('INVISIBLE');
        else if (r.take('WITH', 'PARSER')) tail.push(`WITH PARSER ${r.name()}`);
        else if (r.take('WITH')) tail.push(`WITH (${render(r.group())})`);
        else if (r.take('ON', 'CONFLICT')) tail.push(`ON CONFLICT ${r.next().up}`);
        else if (r.take('KEY_BLOCK_SIZE')) {
            r.take('=');
            tail.push(`KEY_BLOCK_SIZE=${r.next().raw}`);
        } else if (!isInline && r.take('COMMENT'))
            tail.push(`COMMENT ${quoteText(r.next().name, r.d)}`);
        else if (r.take('INITIALLY', 'DEFERRED')) {
            deferrable();
            tail.push('INITIALLY DEFERRED');
        } else if (r.take('DEFERRABLE')) deferrable();
        else if (r.take('NOT', 'ENFORCED')) tail.push('NOT ENFORCED');
        else if (r.take('NO', 'INHERIT')) tail.push('NO INHERIT');
        else if (
            ![
                ['NULLS', 'DISTINCT'],
                ['VISIBLE'],
                ['NOT', 'DEFERRABLE'],
                ['INITIALLY', 'IMMEDIATE'],
                ['NOT', 'VALID'],
                ['ENFORCED'],
            ].some((words) => r.take(...words))
        )
            break;
    }
    if (rule.method === 'btree') rule.method = '';
    rule.tail = tail.join(' ');
}

const ACTIONS = ['CASCADE', 'RESTRICT', 'SET NULL', 'SET DEFAULT', 'NO ACTION'];

function readReferences(r: Reader, rule: Rule, isInline: boolean) {
    rule.ref = r.path();
    if (r.up() === '(') rule.refColumns = r.names();
    let match = '';
    for (;;) {
        const isDelete = r.take('ON', 'DELETE');
        if (isDelete || r.take('ON', 'UPDATE')) {
            const action = ACTIONS.find((one) => r.take(...one.split(' '))) ?? r.unknown();
            const columns = action.startsWith('SET') && r.up() === '(' ? r.names() : [];
            const list = columns.map((one) => quoteName(one, r.d)).join(', ');
            const isNone = action === 'NO ACTION' || (r.d === 'mysql' && action === 'RESTRICT');
            const text = isNone ? '' : action + (list && ` (${list})`);
            if (isDelete) rule.onDelete = text;
            else rule.onUpdate = text;
        } else if (r.take('MATCH')) match = r.next().up;
        else break;
    }
    readTail(r, rule, isInline);
    rule.method = match === 'FULL' ? match : '';
}

const nameTok = (name: string, d: Dialect): Tok => ({
    kind: 'quoted',
    raw: quoteName(name, d),
    name,
    up: '',
    gap: '',
    at: 0,
});

function readRule(r: Reader, column?: string): Rule | undefined {
    const from = r.at;
    const isInline = column !== undefined;
    const isUnnamed = /^(?:PRIMARY|UNIQUE|FOREIGN|CHECK|EXCLUDE)$/;
    const given = r.take('CONSTRAINT') && !isUnnamed.test(r.up()) ? r.name() : '';
    const rule = (kind: RuleKind, values: Partial<Rule> = {}) =>
        newRule(kind, { name: given, isNamed: Boolean(given), ...values });
    const withParts = (kind: RuleKind, method = '') => {
        const made = rule(kind, { method });
        let nulls = '';
        if (isInline) made.parts = [[nameTok(column, r.d)]];
        else {
            if (r.d === 'mysql' && isNameTok(r.peek()) && r.up() !== 'USING') {
                const index = r.name();
                made.name ||= index;
            }
            if (r.take('USING')) made.method = r.name().toLowerCase();
            if (r.take('NULLS', 'NOT', 'DISTINCT')) nulls = 'NULLS NOT DISTINCT';
            r.take('NULLS', 'DISTINCT');
            made.parts = splitTop(r.group());
        }
        readTail(r, made, isInline);
        if (nulls) made.tail = [nulls, made.tail].filter(Boolean).join(' ');
        made.isNamed = Boolean(made.name);
        return made;
    };
    if (r.take('PRIMARY', 'KEY')) {
        if (isInline) r.takeOne('ASC', 'DESC');
        const made = withParts('Primary key');
        return r.d === 'mysql' ? { ...made, name: '', isNamed: false } : made;
    }
    if (r.take('UNIQUE')) {
        if (r.d === 'mysql') r.takeOne('KEY', 'INDEX');
        return withParts('Unique');
    }
    if (r.take('CHECK')) {
        const made = rule('Check', { expr: r.group() });
        readTail(r, made, isInline);
        return made;
    }
    if (isInline && r.up() === 'REFERENCES') {
        r.next();
        const made = rule('Foreign key', { parts: [[nameTok(column, r.d)]] });
        readReferences(r, made, isInline);
        return made;
    }
    if (!isInline && r.take('FOREIGN', 'KEY')) {
        const name = given || (r.up() === '(' ? '' : r.name());
        if (r.up() !== '(') r.name();
        const made = rule('Foreign key', {
            name,
            isNamed: Boolean(name),
            parts: splitTop(r.group()),
        });
        r.need('REFERENCES');
        readReferences(r, made, isInline);
        return made;
    }
    if (!isInline && r.up() === 'EXCLUDE' && /^(?:\(|USING)$/.test(r.up(1))) {
        r.next();
        return rule('Exclude', { expr: r.rest() });
    }
    if (!isInline && r.d === 'mysql') {
        const method = r.takeOne('FULLTEXT', 'SPATIAL').toLowerCase();
        const isKey = /^(?:KEY|INDEX)$/.test(r.up()) && (r.up(1) === '(' || r.up(2) !== '');
        if (method || isKey) {
            r.takeOne('KEY', 'INDEX');
            return withParts('Index', method);
        }
    }
    r.at = from;
    return undefined;
}

function readDefault(r: Reader) {
    const from = r.at;
    let depth = 0;
    while (!r.isDone) {
        const word = r.up();
        const isEnd = COLUMN_WORDS.has(word) && word !== 'KEY';
        if (!depth && r.at > from && isEnd && !/^(?:::|NOT|IS)$/.test(r.up(-1))) break;
        if (word === '(' || word === '[') depth += 1;
        if (word === ')' || word === ']') depth -= 1;
        r.at += 1;
    }
    if (r.at === from) r.next();
    const value = r.list.slice(from, r.at);
    const isNull = value[0]?.up === 'NULL' && (value.length === 1 || value[1]?.up === '::');
    return isNull ? undefined : value;
}

const readCounter = (r: Reader, column: Column) => {
    if (r.up() === '(') column.counter = r.inside(r.group()).counter();
};

const charsetName = (name: string) => name.toLowerCase().replace(/^utf8(?=_|$)/, 'utf8mb3');

function readColumn(r: Reader, table: Table): Column {
    const name = r.name();
    const type = r.type();
    const serial = r.d === 'postgres' ? SERIALS[type.key] : undefined;
    const isMysqlSerial = r.d === 'mysql' && type.key === 'serial';
    const whole = serial ?? (isMysqlSerial ? 'bigint unsigned' : undefined);
    const column: Column = {
        name,
        type: whole ?? type.text,
        typeKey: whole ?? type.key,
        notNull: Boolean(whole),
        pk: false,
        storage: '',
        auto: serial ? 'serial' : isMysqlSerial ? 'AUTO_INCREMENT' : '',
        counter: [...COUNTER],
        conflict: '',
        sequence: '',
        collate: '',
        charset: '',
        comment: '',
        onUpdate: '',
        hidden: false,
    };
    if (isMysqlSerial) table.rules.push(newRule('Unique', { parts: [[nameTok(name, r.d)]] }));
    while (!r.isDone) {
        const named = r.up() === 'CONSTRAINT' ? 2 : 0;
        if (r.up(named) === 'NOT' && r.up(named + 1) === 'NULL') {
            r.at += named + 2;
            column.notNull = true;
            r.take('NO', 'INHERIT');
            if (r.take('ON', 'CONFLICT')) column.conflict = `ON CONFLICT ${r.next().up}`;
        } else if (r.up(named) === 'NULL') r.at += named + 1;
        else if (r.take('DEFAULT')) column.fallback = readDefault(r);
        else if (r.takeOne('AUTO_INCREMENT', 'AUTOINCREMENT')) column.auto = 'AUTO_INCREMENT';
        else if (r.take('COLLATE'))
            column.collate =
                r.d === 'mysql' ? charsetName(r.next().name) : quoteName(r.path(), 'postgres');
        else if (r.take('CHARACTER', 'SET') || r.take('CHARSET'))
            column.charset = charsetName(r.name());
        else if (r.take('COMMENT')) column.comment = r.next().name;
        else if (r.take('ON', 'UPDATE')) {
            r.next();
            const args = r.args();
            column.onUpdate = `CURRENT_TIMESTAMP${args && `(${args})`}`;
        } else if (r.take('GENERATED', 'BY', 'DEFAULT', 'AS', 'IDENTITY')) {
            column.auto = 'BY DEFAULT';
            readCounter(r, column);
        } else if (r.take('GENERATED', 'ALWAYS', 'AS', 'IDENTITY')) {
            column.auto = 'ALWAYS';
            readCounter(r, column);
        } else if (r.take('GENERATED', 'ALWAYS', 'AS') || r.take('AS')) {
            column.generated = r.group();
            const isStored = r.takeOne('STORED', 'VIRTUAL', 'PERSISTENT');
            column.storage = isStored && isStored !== 'VIRTUAL' ? 'STORED' : 'VIRTUAL';
        } else if (r.take('INVISIBLE')) column.hidden = true;
        else if (r.takeOne('VISIBLE', 'FIRST')) continue;
        else if (r.takeOne('AFTER', 'STORAGE', 'COMPRESSION')) r.next();
        else if (r.d === 'mysql' && r.take('SRID')) {
            column.type += ` SRID ${r.next().raw}`;
            column.typeKey = column.type;
        } else if (r.d === 'mysql' && r.take('KEY'))
            table.rules.push(newRule('Primary key', { parts: [[nameTok(name, r.d)]] }));
        else table.rules.push(readRule(r, name) ?? r.unknown());
    }
    if (isIdentity(column) || (r.d === 'mysql' && column.auto)) column.notNull = true;
    return column;
}

const columnOf = (table: Table | undefined, name: string, d: Dialect) =>
    table?.columns.find((one) => nameKey(one.name, d) === nameKey(name, d));

const partColumns = (rule: Rule) =>
    rule.parts.flatMap((part) => {
        const [first, second, third, fourth] = part;
        const isPrefix = second?.up === '(' && third?.kind === 'number' && fourth?.up === ')';
        const isPlain = !second || isPrefix || /^(?:ASC|DESC|NULLS|COLLATE)$/.test(second.up);
        return isNameTok(first) && isPlain ? [first.name] : [];
    });

const NOT_COMPARED: [RegExp, string][] = [
    [/^CREATE (?:FUNCTION|PROCEDURE|AGGREGATE)/, 'Functions and procedures weren’t compared.'],
    [/^CREATE (?:CONSTRAINT )?(?:TRIGGER|EVENT)/, 'Triggers weren’t compared.'],
    [/^CREATE RULE/, 'Rules weren’t compared.'],
    [/^CREATE POLICY/, 'Row security policies weren’t compared.'],
    [/^CREATE EXTENSION/, 'Extensions weren’t compared.'],
    [/^CREATE DOMAIN/, 'Domains and composite types weren’t compared.'],
    [/^CREATE VIRTUAL/, 'Virtual tables weren’t compared.'],
    [/^(?:GRANT|REVOKE|ALTER DEFAULT)/, 'Grants weren’t compared.'],
    [/^(?:INSERT|REPLACE)/, 'Rows weren’t compared.'],
];
const noteFor = (words: string) => NOT_COMPARED.find(([rule]) => rule.test(words))?.[1];
const POLICIES = 'Row security policies weren’t compared.';
const TYPES = 'Domains and composite types weren’t compared.';
const PARTITIONS = 'Partitions and inherited tables weren’t compared.';
const SEQUENCES =
    'Sequences that no column owns are only created when they are missing. Nothing else about them was compared.';
const OTHER_TABLE = 'Some table settings weren’t compared.';
const TEMPORARY = 'Temporary tables weren’t compared.';
const MYSQL_INLINE =
    'MySQL before version 9 ignores REFERENCES written next to a column. Here it counts as a foreign key.';
const MYSQL_NAMES =
    'Foreign keys without a name are taken to have the name MySQL gives them. If a DROP FOREIGN KEY fails, look the name up with SHOW CREATE TABLE.';

const SIDES = ['The schema you have can’t be read', 'The schema you want can’t be read'];

const noColumn = (line: string, column: string, table: string) =>
    `Line ${line}: the column “${column}” isn’t in the table “${shown(table)}”.`;

function readSettings(tail: Tok[], table: Table, d: Dialect, notes: Set<string>) {
    if (tail.some(({ up }) => /^(?:PARTITION|INHERITS)$/.test(up))) notes.add(PARTITIONS);
    if (d === 'postgres') table.tail = render(tail);
    if (d === 'sqlite')
        for (const part of splitTop(tail))
            table.settings.set(part.map(({ up }) => up).join(' '), 'on');
    if (d !== 'mysql') return;
    for (let at = 0; at < tail.length; at++) {
        let word = tail[at]?.up ?? '';
        if (word === 'PARTITION') return;
        if (word === 'DEFAULT' || word === ',') continue;
        if (word === 'CHARACTER' && tail[at + 1]?.up === 'SET') {
            word = 'CHARSET';
            at += 1;
        }
        if (tail[at + 1]?.up === '=') at += 1;
        const value = tail[++at];
        if (word === 'COMMENT') table.comment = value?.name ?? '';
        else if (word !== 'AUTO_INCREMENT' && value) {
            const isText = word === 'CHARSET' || word === 'COLLATE';
            table.settings.set(word, isText ? charsetName(value.name) : value.raw);
        }
    }
}

type Owner = { sequence: string; owner: string };

function readSchema(source: string, d: Dialect, side: 0 | 1): Schema {
    const title = SIDES[side] ?? '';
    const refuse: Refuse = (token, detail) => {
        const line = source.slice(0, token?.at ?? 0).split('\n').length;
        throw new ToolError(title, detail(line.toLocaleString('en')));
    };
    const skipped = new Map<string, string>();
    const schema: Schema = {
        skipped,
        tables: new Map(),
        views: new Map(),
        enums: new Map(),
        sequences: new Map(),
        notes: new Set(),
        hasTriggers: false,
    };
    const owners: Owner[] = [];
    const comments: (() => void)[] = [];
    const key = (name: string) => nameKey(name, d);
    const readerOf = (list: Tok[]) => new Reader(list, d, refuse);

    const missing = (name: string, token: Tok | undefined) => {
        if (skipped.has(key(name))) return;
        refuse(
            token,
            (line) =>
                `Line ${line}: the table “${shown(name)}” isn’t created above this line. Paste its CREATE TABLE first.`,
        );
    };

    const readItem = (item: Tok[], table: Table, names: Set<string>) => {
        const r = readerOf(item);
        const named = r.up() === 'CONSTRAINT' ? 2 : 0;
        if (r.up(named) === 'NOT' && r.up(named + 1) === 'NULL') {
            r.at = named + 2;
            const column = columnOf(table, r.name(), d);
            if (column) column.notNull = true;
            return;
        }
        const starts =
            /^(?:CONSTRAINT|PRIMARY|UNIQUE|FOREIGN|CHECK|EXCLUDE|KEY|INDEX|FULLTEXT|SPATIAL)$/;
        const isRule = starts.test(r.up());
        const rule = isRule ? readRule(r) : undefined;
        if (rule) {
            if (!r.isDone) r.unknown();
            table.rules.push(rule);
            return;
        }
        if (isRule && (!isNameTok(r.peek(1)) || COLUMN_WORDS.has(r.up(1)))) r.unknown();
        const known = table.rules.length;
        const column = readColumn(r, table);
        if (d === 'mysql' && table.rules.slice(known).some(({ kind }) => kind === 'Foreign key'))
            schema.notes.add(MYSQL_INLINE);
        if (names.has(key(column.name)))
            refuse(
                item[0],
                (line) => `Line ${line}: the column “${column.name}” is created twice.`,
            );
        names.add(key(column.name));
        table.columns.push(column);
    };

    const readTable = (r: Reader, isUnlogged: boolean) => {
        const isKept = r.take('IF', 'NOT', 'EXISTS');
        const at = r.peek();
        const name = r.path();
        if (d === 'sqlite' && /^sqlite_/i.test(name)) return;
        const hasNoColumns = r.up() !== '(' || /^(?:SELECT|LIKE)$/.test(r.up(1));
        if (
            hasNoColumns ||
            r.list.some(({ up }, at) => up === 'LIKE' && r.list[at - 1]?.up === ',')
        ) {
            skipped.set(key(name), shown(name));
            if (/^(?:PARTITION|OF)$/.test(r.up())) schema.notes.add(PARTITIONS);
            return;
        }
        if (schema.tables.has(key(name))) {
            if (isKept) return;
            refuse(at, (line) => `Line ${line}: the table “${shown(name)}” is created twice.`);
        }
        const table: Table = {
            name,
            columns: [],
            rules: [],
            settings: new Map(),
            tail: '',
            comment: '',
            isUnlogged,
        };
        const names = new Set<string>();
        for (const item of splitTop(r.group())) readItem(item, table, names);
        if (r.up() === ')') r.unknown();
        readSettings(r.rest(), table, d, schema.notes);
        schema.tables.set(key(name), table);
    };

    const readIndex = (r: Reader, isUnique: boolean, method: string) => {
        r.take('CONCURRENTLY');
        r.take('IF', 'NOT', 'EXISTS');
        const name = r.up() === 'ON' ? '' : lastPart(r.path());
        const isKey = d === 'mysql' && isUnique;
        const rule = newRule(isKey ? 'Unique' : 'Index', {
            name,
            isNamed: Boolean(name),
            isUnique: isUnique && !isKey,
        });
        const before = r.take('USING') ? r.name().toLowerCase() : '';
        r.need('ON');
        r.take('ONLY');
        const at = r.peek();
        const path = r.path();
        const host = schema.tables.get(key(path)) ?? schema.views.get(key(path));
        const using = method || (r.take('USING') ? r.name().toLowerCase() : before);
        rule.parts = splitTop(r.group());
        rule.method = using;
        readTail(r, rule, false);
        if (r.take('TABLESPACE')) r.name();
        if (r.take('WHERE')) rule.where = r.rest();
        if (d === 'mysql') r.rest();
        if (!r.isDone) r.unknown();
        if (host) host.rules.push(rule);
        else missing(path, at);
    };

    const readView = (r: Reader, isMaterialized: boolean) => {
        r.take('IF', 'NOT', 'EXISTS');
        const name = r.path();
        const rest = r.rest();
        const ups = rest.slice(-3).map(({ up }) => up);
        const cut =
            isMaterialized && ups.at(-1) === 'DATA'
                ? ups.join(' ') === 'WITH NO DATA'
                    ? 3
                    : 2
                : 0;
        const body = rest.slice(0, rest.length - cut);
        schema.views.set(key(name), { name, isMaterialized, body, rules: [] });
    };

    const alterColumn = (r: Reader, table: Table) => {
        r.take('COLUMN');
        const at = r.peek();
        const name = r.name();
        const column = columnOf(table, name, d);
        if (!column) return refuse(at, (line) => noColumn(line, name, table.name));
        if (r.take('SET', 'DEFAULT')) column.fallback = readDefault(r);
        else if (r.take('DROP', 'DEFAULT')) column.fallback = undefined;
        else if (r.take('SET', 'NOT', 'NULL')) column.notNull = true;
        else if (r.take('DROP', 'NOT', 'NULL')) column.notNull = false;
        else if (r.take('TYPE') || r.take('SET', 'DATA', 'TYPE')) {
            const type = r.type();
            column.type = type.text;
            column.typeKey = type.key;
        } else if (r.take('ADD', 'GENERATED')) {
            column.auto = r.take('ALWAYS') ? 'ALWAYS' : 'BY DEFAULT';
            column.notNull = true;
            r.take('BY', 'DEFAULT');
            if (r.take('AS', 'IDENTITY')) readCounter(r, column);
        } else if (r.take('DROP', 'IDENTITY')) column.auto = '';
        else if (r.take('DROP', 'EXPRESSION')) {
            column.generated = undefined;
            column.storage = '';
        }
    };

    const alterDrop = (r: Reader, table: Table) => {
        if (r.take('PRIMARY', 'KEY')) {
            table.rules = table.rules.filter(({ kind }) => kind !== 'Primary key');
            return;
        }
        const isRule =
            r.take('FOREIGN', 'KEY') || r.takeOne('CONSTRAINT', 'INDEX', 'KEY', 'CHECK') !== '';
        if (!isRule) r.take('COLUMN');
        r.take('IF', 'EXISTS');
        const gone = key(r.name());
        if (isRule) table.rules = table.rules.filter((rule) => key(rule.name) !== gone);
        else {
            const names = new Set([gone]);
            table.columns = table.columns.filter((one) => key(one.name) !== gone);
            table.rules = table.rules.flatMap((rule) => {
                if (!mentions(rule, names, d)) return [rule];
                const parts = rule.parts.filter((part) => !usesNames(part, names, d));
                const isKept = d === 'mysql' && parts.length && rule.kind !== 'Foreign key';
                return isKept ? [{ ...rule, parts }] : [];
            });
        }
    };

    const rename = (names: Partial<Renames>, renamed: Table) => {
        if (d === 'postgres') nameForGood(renamed);
        const { tables, views } = withRenames(schema, { ...noRenames(), ...names }, d);
        schema.tables = tables;
        schema.views = views;
    };
    const renameRule = (table: Table, from: string, to: string) => {
        table.rules = table.rules.map((rule) =>
            key(rule.name) === key(from) ? { ...rule, name: to, isNamed: true } : rule,
        );
    };

    const alterTable = (r: Reader) => {
        r.take('ONLY');
        r.take('IF', 'EXISTS');
        r.take('ONLY');
        const at = r.peek();
        const name = r.path();
        if (!schema.tables.has(key(name))) {
            if (r.up() !== 'OWNER' && !schema.views.has(key(name))) missing(name, at);
            return;
        }
        for (const action of splitTop(r.rest())) {
            const table = schema.tables.get(key(name));
            if (!table) return;
            const a = readerOf(action);
            const word = a.next().up;
            if (word === 'ADD') {
                const names = new Set(table.columns.map((one) => key(one.name)));
                const isColumn = a.take('COLUMN');
                a.take('IF', 'NOT', 'EXISTS');
                const items = isColumn && a.up() === '(' ? splitTop(a.group()) : [a.rest()];
                for (const item of items) readItem(item, table, names);
            } else if (word === 'ALTER') alterColumn(a, table);
            else if (word === 'MODIFY' || word === 'CHANGE') {
                a.take('COLUMN');
                const old = key(word === 'CHANGE' ? a.name() : (a.peek()?.name ?? ''));
                const column = readColumn(a, table);
                table.columns = table.columns.map((one) => (key(one.name) === old ? column : one));
            } else if (word === 'DROP') alterDrop(a, table);
            else if (word === 'RENAME' && a.take('TO')) {
                const to = beforeLast(table.name) + a.name();
                rename({ tables: new Map([[key(table.name), to]]) }, table);
            } else if (word === 'RENAME') {
                const isRule = a.takeOne('CONSTRAINT', 'INDEX', 'KEY') !== '';
                a.take('COLUMN');
                const old = a.name();
                a.need('TO');
                const to = a.name();
                if (isRule) renameRule(table, old, to);
                else
                    rename(
                        { columns: new Map([[key(table.name), new Map([[key(old), to]])]]) },
                        table,
                    );
            } else if (/^(?:ATTACH|INHERIT|DETACH)$/.test(word)) schema.notes.add(PARTITIONS);
            else if (action.some(({ up }) => up === 'ROW')) schema.notes.add(POLICIES);
            else if (!/^(?:OWNER|ENABLE|DISABLE|AUTO_INCREMENT|REPLICA|VALIDATE)$/.test(word))
                schema.notes.add(OTHER_TABLE);
        }
    };

    const readType = (r: Reader) => {
        const name = r.path();
        if (r.take('AS', 'ENUM')) schema.enums.set(name, { name, values: r.names() });
        else schema.notes.add(TYPES);
    };
    const alterType = (r: Reader) => {
        const found = schema.enums.get(r.path());
        if (!found) return;
        if (r.take('ADD', 'VALUE')) {
            r.take('IF', 'NOT', 'EXISTS');
            const value = r.next().name;
            const place = r.takeOne('BEFORE', 'AFTER');
            const near = place ? found.values.indexOf(r.next().name) : -1;
            if (near < 0) found.values.push(value);
            else found.values.splice(place === 'AFTER' ? near + 1 : near, 0, value);
        } else if (r.take('RENAME', 'VALUE')) {
            const from = r.next().name;
            r.need('TO');
            const to = r.next().name;
            found.values = found.values.map((value) => (value === from ? to : value));
        }
    };

    const readOwner = (r: Reader, sequence: string) => {
        while (!r.isDone) {
            if (r.take('OWNED', 'BY')) {
                if (r.up() !== 'NONE') owners.push({ sequence, owner: r.path() });
                return;
            }
            r.at += 1;
        }
    };

    const readComment = (r: Reader) => {
        const what = r.takeOne('TABLE', 'COLUMN');
        if (!what) return;
        const path = r.path();
        r.need('IS');
        const token = r.next();
        const text = token.up === 'NULL' ? '' : token.name;
        comments.push(() => {
            const isTable = what === 'TABLE';
            const table = schema.tables.get(isTable ? path : beforeLast(path).slice(0, -1));
            const target = isTable ? table : columnOf(table, lastPart(path), d);
            if (target) target.comment = text;
        });
    };

    const dropObject = (r: Reader) => {
        r.take('MATERIALIZED');
        const what = r.next().up;
        r.take('CONCURRENTLY');
        r.take('IF', 'EXISTS');
        if (!/^(?:TABLE|VIEW|TYPE|INDEX)$/.test(what)) return;
        for (const part of splitTop(r.rest())) {
            const name = key(readerOf(part).path());
            if (what === 'TABLE') schema.tables.delete(name);
            if (what === 'VIEW') schema.views.delete(name);
            if (what === 'TYPE') schema.enums.delete(name);
            if (what === 'INDEX')
                for (const table of schema.tables.values())
                    table.rules = table.rules.filter((rule) => key(rule.name) !== name);
        }
    };

    const create = (r: Reader) => {
        r.take('OR', 'REPLACE');
        r.takeOne('GLOBAL', 'LOCAL');
        if (r.takeOne('TEMP', 'TEMPORARY')) {
            const name = r.list.slice(r.at + 1).find(({ up }) => !/^(?:IF|NOT|EXISTS)$/.test(up));
            if (name) skipped.set(key(name.name), '');
            schema.notes.add(TEMPORARY);
            return;
        }
        const isUnlogged = r.take('UNLOGGED');
        r.take('RECURSIVE');
        if (/^(?:ALGORITHM|DEFINER|SQL)$/.test(r.up()))
            r.at = Math.max(
                r.at,
                r.list.findIndex(({ up }) =>
                    /^(?:VIEW|TRIGGER|FUNCTION|PROCEDURE|EVENT)$/.test(up),
                ),
            );
        const isUnique = r.take('UNIQUE');
        const method = r.takeOne('FULLTEXT', 'SPATIAL').toLowerCase();
        if (r.take('INDEX')) return readIndex(r, isUnique, method);
        if (r.take('TABLE')) return readTable(r, isUnlogged);
        if (r.take('MATERIALIZED', 'VIEW')) return readView(r, true);
        if (r.take('VIEW')) return readView(r, false);
        if (r.take('TYPE')) return readType(r);
        if (r.take('SEQUENCE')) {
            r.take('IF', 'NOT', 'EXISTS');
            const name = r.path();
            const from = r.at;
            const tail = render(r.list.slice(from));
            const counter = r.counter();
            r.at = from;
            schema.sequences.set(name, { name, tail, counter, owner: '' });
            return readOwner(r, name);
        }
        const words = `CREATE ${r.up()} ${r.up(1)}`;
        const note = noteFor(words);
        if (note) schema.notes.add(note);
        else if (!/^CREATE (?:SCHEMA|DATABASE|ROLE|USER)/.test(words)) r.unknown();
        if (/TRIGGER/.test(words)) schema.hasTriggers = true;
        if (r.take('VIRTUAL', 'TABLE')) {
            r.take('IF', 'NOT', 'EXISTS');
            const name = r.path();
            skipped.set(key(name), shown(name));
        }
    };

    const checkStart = (statement: Tok[]) => {
        const [first] = statement;
        const known = ['CREATE', 'ALTER', 'DROP'];
        const isMisspelled =
            first?.kind === 'name' &&
            first.up.length > 3 &&
            !known.includes(first.up) &&
            known.some((word) => swapDistance(first.up.slice(0, 9), word) <= 2);
        if (isMisspelled) readerOf(statement).unknown();
        const hasBody = /^(?:TRIGGER|PROCEDURE|FUNCTION|EVENT|SCHEMA|RULE)$/;
        if (statement.slice(0, 12).some(({ up }) => hasBody.test(up))) return;
        const next = statement.find(
            ({ up }, at) =>
                at > 0 &&
                /^(?:CREATE|ALTER)$/.test(up) &&
                /^(?:TABLE|INDEX|UNIQUE|VIEW|TYPE|SEQUENCE)$/.test(statement[at + 1]?.up ?? ''),
        );
        if (next)
            refuse(
                next,
                (line) => `Line ${line}: a semicolon is missing before this “${next.raw}”.`,
            );
    };

    const run = (typed: Tok[]) => {
        const from =
            typed[0]?.up === 'DELIMITER' ? typed.findIndex(({ up }) => up === 'CREATE') : 0;
        const statement = from < 0 ? [] : typed.slice(from);
        const r = readerOf(statement);
        checkStart(statement);
        if (r.take('CREATE')) create(r);
        else if (r.take('ALTER', 'TABLE')) alterTable(r);
        else if (r.take('ALTER', 'TYPE')) alterType(r);
        else if (r.take('ALTER', 'SEQUENCE')) {
            r.take('IF', 'EXISTS');
            const name = r.path();
            const from = r.at;
            const found = schema.sequences.get(name);
            if (found && /^(?:INCREMENT|START|CACHE|MINVALUE|MAXVALUE|NO|CYCLE)$/.test(r.up()))
                found.counter = r.counter(found.counter);
            r.at = from;
            readOwner(r, name);
        } else if (r.take('ALTER', 'INDEX')) {
            r.take('IF', 'EXISTS');
            const name = lastPart(r.path());
            if (r.take('RENAME', 'TO')) {
                const to = r.name();
                for (const table of schema.tables.values()) renameRule(table, name, to);
            }
        } else if (r.take('COMMENT', 'ON')) readComment(r);
        else if (r.take('DROP')) dropObject(r);
        else {
            const note = noteFor(`${r.up()} ${r.up(1)}`);
            if (note) schema.notes.add(note);
        }
        return (
            statement[0]?.up === 'CREATE' &&
            statement.some(({ up }) => /^(?:TRIGGER|PROCEDURE|FUNCTION|EVENT)$/.test(up)) &&
            statement.some(({ up }) => up === 'BEGIN')
        );
    };

    let list: Tok[];
    try {
        list = sourceTokens(source, d);
    } catch (error) {
        if (error instanceof SqlOpenError) throw new ToolError(title, error.detail);
        throw error;
    }
    let from = 0;
    let isInBody = false;
    for (let at = 0; at <= list.length; at++) {
        if (at < list.length && list[at]?.up !== ';') continue;
        const statement = list.slice(from, at);
        from = at + 1;
        if (!statement.length) continue;
        if (!isInBody) isInBody = run(statement);
        else if (statement[0]?.up === 'END')
            isInBody = /^(?:IF|LOOP|WHILE|REPEAT|CASE)$/.test(statement[1]?.up ?? '');
    }
    if (source.trim() && !schema.tables.size && !schema.enums.size && !schema.views.size)
        throw new ToolError(
            side ? 'No tables in the schema you want' : 'No tables in the schema you have',
            'Paste the CREATE TABLE statements, such as the output of pg_dump --schema-only.',
        );
    for (const apply of comments) apply();
    for (const table of schema.tables.values()) {
        if (table.columns.length === 0 || /\bINHERITS\b/i.test(table.tail)) continue;
        const names = new Set(table.columns.map((one) => key(one.name)));
        for (const { parts } of table.rules)
            for (const [first, second] of parts) {
                if (!isNameTok(first) || second?.up === '(' || second?.up === '.') continue;
                if (names.has(key(first.name)) || (d === 'sqlite' && first.kind === 'quoted'))
                    continue;
                refuse(first, (line) => noColumn(line, first.name, table.name));
            }
    }
    finishSchema(schema, owners, d);
    return schema;
}

const sequenceOf = (fallback: Tok[] | undefined) =>
    fallback?.[0]?.up === 'NEXTVAL' && fallback[2]?.kind === 'text'
        ? fallback[2].name
              .replace(/^public\./, '')
              .split('.')
              .map((part) => part.replace(/^"(.*)"$/, '$1'))
              .join(DOT)
        : '';

const shortName = (first: string, second: string, label: string) => {
    let [one, two] = [first.length, second.length];
    const room = 63 - label.length - 1 - (second ? 1 : 0);
    while (one + two > room) {
        if (one > two) one -= 1;
        else two -= 1;
    }
    return [first.slice(0, one), second.slice(0, two), label].filter(Boolean).join('_');
};

const LABELS: Record<RuleKind, string> = {
    'Primary key': 'pkey',
    Unique: 'key',
    'Foreign key': 'fkey',
    Check: 'check',
    Exclude: 'excl',
    Index: 'idx',
};

const partName = (part: Tok[]): string => {
    const [first, second] = part;
    if (first?.up === '(' && part.at(-1)?.up === ')') return partName(part.slice(1, -1));
    if (!isNameTok(first)) return 'expr';
    if (!second || second.up === '::' || second.kind === 'name') return first.name;
    return second.up === '(' ? first.name.toLowerCase() : 'expr';
};

const excludedParts = ({ expr }: Rule) => {
    const r = new Reader(expr, 'postgres', unparsed);
    r.at = expr.findIndex(({ up }) => up === '(');
    return splitTop(r.group());
};

function postgresName(rule: Rule, table: Table, used: Map<string, number>) {
    const names = new Set<string>();
    const parts = rule.kind === 'Exclude' ? excludedParts(rule) : rule.parts;
    for (const part of [...parts, ...rule.include]) {
        const base = partName(part);
        let name = base;
        for (let n = 1; names.has(name); n++) name = `${base}${n}`;
        names.add(name);
    }
    if (rule.kind === 'Check') {
        const inside = new Set(rule.expr.filter(isNameTok).map(({ name }) => name));
        const found = table.columns.filter(({ name }) => inside.has(name));
        if (found.length === 1 && found[0]) names.add(found[0].name);
    }
    const middle = rule.kind === 'Primary key' ? '' : [...names].join('_');
    const label = LABELS[rule.kind];
    const short = lastPart(table.name);
    const home = beforeLast(table.name);
    const base = shortName(short, middle, label);
    let name = base;
    let n = used.get(home + base) ?? 0;
    while (used.has(home + name)) name = shortName(short, middle, `${label}${++n}`);
    used.set(home + name, 0);
    used.set(home + base, n);
    return name;
}

const serialName = (table: Table, column: Column) =>
    beforeLast(table.name) + shortName(lastPart(table.name), column.name, 'seq');

function nameForGood(table: Table) {
    const home = beforeLast(table.name);
    const used = new Map(table.rules.map(({ name }) => [home + name, 0]));
    for (const rule of table.rules) {
        rule.name ||= postgresName(rule, table, used);
        rule.isNamed = true;
    }
    for (const column of table.columns)
        if (column.auto) column.sequence ||= serialName(table, column);
}

function nameMysqlRules(table: Table, notes: Set<string>) {
    const counts = { chk: 0, ibfk: 0 };
    const taken = new Set(table.rules.map((one) => one.name.toLowerCase()));
    const next = new Map<string, number>();
    for (const rule of table.rules) {
        if (rule.isNamed) continue;
        if (rule.kind === 'Primary key') rule.name = 'PRIMARY';
        else if (rule.kind === 'Foreign key' || rule.kind === 'Check') {
            const label = rule.kind === 'Check' ? 'chk' : 'ibfk';
            counts[label] += 1;
            rule.name = `${lastPart(table.name)}_${label}_${counts[label]}`;
            if (label === 'ibfk') notes.add(MYSQL_NAMES);
        } else {
            const first = partColumns(rule)[0] ?? 'functional_index';
            rule.name = first;
            let n = next.get(first) ?? 2;
            while (taken.has(rule.name.toLowerCase())) rule.name = `${first}_${n++}`;
            next.set(first, n);
            taken.add(rule.name.toLowerCase());
        }
    }
}

function addImpliedKeys(table: Table) {
    const columnsOf = (rule: Rule) => partColumns(rule).map((name) => name.toLowerCase());
    const keys = table.rules
        .filter(({ kind }) => kind === 'Index' || kind === 'Unique' || kind === 'Primary key')
        .map(columnsOf);
    for (const rule of table.rules.filter(({ kind }) => kind === 'Foreign key')) {
        const columns = columnsOf(rule);
        if (keys.some((one) => columns.every((name, at) => one[at] === name))) continue;
        keys.push(columns);
        const name = rule.isNamed ? rule.name : (partColumns(rule)[0] ?? '');
        table.rules.push(newRule('Index', { name, parts: rule.parts, isImplied: true }));
    }
}

function withoutWideCasts(list: Tok[], table: Table) {
    const wider = /^(?:int|integer|bigint|numeric)$/;
    return list.filter((_, at) => {
        const from = list[at]?.up === '::' ? at : at - 1;
        const to = list[from + 1]?.name ?? '';
        if (list[from]?.up !== '::' || !wider.test(to) || list[from + 2]?.up === '[') return true;
        const isWrapped = list[from - 1]?.up === ')' && list[from - 3]?.up === '(';
        const value = list[from - (isWrapped ? 2 : 1)];
        const type = isNameTok(value)
            ? columnOf(table, value.name, 'postgres')?.typeKey
            : undefined;
        const target = to === 'int' ? 'integer' : to;
        const before = list[from - (isWrapped ? 4 : 2)]?.up ?? '(';
        const isCompared =
            COMPARES.has(list[from + 2]?.up ?? '') && /^(?:\(|AND|OR|NOT)$/.test(before);
        if (to === 'numeric' && !isCompared) return true;
        return !type || !INTEGERS[type] || typeLoss(type, target, 'postgres').fails;
    });
}

function finishSchema(schema: Schema, owners: Owner[], d: Dialect) {
    for (const { sequence, owner } of owners) {
        const found = schema.sequences.get(sequence);
        if (found) found.owner = owner;
    }
    const used = new Map<string, number>();
    for (const { name, rules } of [...schema.tables.values(), ...schema.views.values()])
        for (const rule of rules) if (rule.isNamed) used.set(beforeLast(name) + rule.name, 0);

    for (const table of schema.tables.values()) {
        for (const column of table.columns) {
            const automatic = serialName(table, column);
            if (column.auto) column.sequence ||= automatic;
            const sequence = sequenceOf(column.fallback);
            const found = schema.sequences.get(sequence);
            if (!sequence || !(sequence === automatic || found?.owner)) continue;
            schema.sequences.delete(sequence);
            Object.assign(column, { auto: 'serial', sequence, fallback: undefined });
            column.counter = found?.counter ?? column.counter;
        }
        const primary = table.rules.find(({ kind }) => kind === 'Primary key');
        for (const name of primary ? partColumns(primary) : []) {
            const column = columnOf(table, name, d);
            if (!column) continue;
            column.pk = true;
            if (d !== 'sqlite') column.notNull = true;
        }
    }
    for (const table of schema.tables.values()) {
        for (const rule of table.rules) {
            if (rule.kind !== 'Foreign key' || rule.refColumns.length) continue;
            const target = schema.tables.get(nameKey(rule.ref, d));
            const primary = target?.rules.find(({ kind }) => kind === 'Primary key');
            if (primary) rule.refColumns = partColumns(primary);
        }
        if (d === 'mysql') {
            nameMysqlRules(table, schema.notes);
            addImpliedKeys(table);
            continue;
        }
        for (const rule of table.rules) {
            if (d === 'postgres') {
                rule.expr = withoutWideCasts(rule.expr, table);
                rule.where = withoutWideCasts(rule.where, table);
            }
            if (!rule.isNamed)
                rule.name =
                    d === 'postgres'
                        ? postgresName(rule, table, used)
                        : partColumns(rule).join('_') || render(rule.expr);
        }
    }
    if (schema.sequences.size) schema.notes.add(SEQUENCES);
}

const partKey = (part: Tok[], d: Dialect) => {
    const ups = part.map(({ up }) => up);
    let end = part.length;
    let order = '';
    if (ups[end - 2] === 'NULLS') {
        order = ups[end - 1] ?? '';
        end -= 2;
    }
    const isDown = ups[end - 1] === 'DESC';
    if (isDown || ups[end - 1] === 'ASC') end -= 1;
    if (order === (isDown ? 'FIRST' : 'LAST')) order = '';
    return `${canonicalSql(part.slice(0, end), d)}${isDown ? ' desc' : ''}${order}`;
};

const ruleKey = (rule: Rule, d: Dialect) =>
    [
        rule.kind,
        rule.isUnique,
        rule.method,
        rule.parts.map((part) => partKey(part, d)).join(),
        rule.include.map((part) => partKey(part, d)).join(),
        rule.where.length ? canonicalSql(rule.where, d) : '',
        rule.expr.length ? canonicalSql(rule.expr, d) : '',
        nameKey(rule.ref, d),
        nameKey(rule.refColumns.join(), d),
        rule.onDelete,
        rule.onUpdate,
        rule.tail,
    ].join('|');

const usesNames = (list: Tok[], names: Set<string>, d: Dialect) =>
    list.some((token) => isNameTok(token) && names.has(nameKey(token.name, d)));

const mentions = (rule: Rule, names: Set<string>, d: Dialect) =>
    [...rule.parts, ...rule.include, rule.expr, rule.where].some((list) =>
        usesNames(list, names, d),
    );

const usesExpression = (rule: Rule) =>
    rule.expr.length > 0 || rule.where.length > 0 || partColumns(rule).length < rule.parts.length;

const isIdentity = ({ auto }: Column) => auto === 'ALWAYS' || auto === 'BY DEFAULT';
const counterText = ({ counter }: Column) =>
    counter.filter((text, at) => text !== COUNTER[at]).join(' ');
const autoText = (column: Column) => {
    const text = isIdentity(column) ? `GENERATED ${column.auto} AS IDENTITY` : column.auto;
    const counter = counterText(column);
    return text + (counter && ` (${counter})`);
};

const ASPECT = {
    type: 0,
    notNull: 1,
    fallback: 2,
    generated: 3,
    auto: 4,
    charset: 5,
    collate: 6,
    comment: 9,
} as const;

function aspectsOf(column: Column, table: Table, d: Dialect): [key: string, text: string][] {
    const { fallback, generated } = column;
    const value = fallback ? canonicalSql(fallback, d) : '';
    const isDecimal = numberOf(column.typeKey) && /^-?\d+\.\d+$/.test(value);
    const own = (text: string, setting: string) => {
        const plain = text.toLowerCase();
        const usual = setting === 'CHARSET' ? 'utf8mb4' : undefined;
        const outer = table.settings.get(setting)?.toLowerCase() ?? usual;
        return plain === outer || /^(?:"default"|binary)$/.test(plain) ? '' : text;
    };
    return [
        [
            d === 'sqlite' && column.pk ? column.type.toLowerCase() : column.typeKey,
            column.type || 'no type',
        ],
        [
            `${column.notNull} ${column.conflict}`,
            column.notNull ? ['NOT NULL', column.conflict].filter(Boolean).join(' ') : 'NULL',
        ],
        [
            isDecimal ? value.replace(/\.?0+$/, '') : value,
            fallback ? `DEFAULT ${render(fallback)}` : 'no default',
        ],
        [
            generated ? `${canonicalSql(generated, d)} ${column.storage}` : '',
            generated
                ? `GENERATED ALWAYS AS (${render(generated)}) ${column.storage}`
                : 'not generated',
        ],
        [autoText(column), autoText(column) || 'not numbered automatically'],
        [
            own(column.charset, 'CHARSET'),
            column.charset ? `CHARACTER SET ${column.charset}` : 'default character set',
        ],
        [
            own(column.collate, 'COLLATE'),
            column.collate ? `COLLATE ${column.collate}` : 'default collation',
        ],
        [column.onUpdate, column.onUpdate ? `ON UPDATE ${column.onUpdate}` : 'no ON UPDATE'],
        [String(column.hidden), column.hidden ? 'INVISIBLE' : 'VISIBLE'],
        [
            column.comment,
            column.comment ? `COMMENT ${quoteText(column.comment, 'postgres')}` : 'no comment',
        ],
    ];
}

function columnSql(column: Column, d: Dialect, inlineKey = '') {
    const { generated, fallback, auto } = column;
    const isSerial = auto === 'serial';
    const serial = Object.keys(SERIALS).find((name) => SERIALS[name] === column.typeKey);
    const isImpliedNotNull = isSerial || isIdentity(column);
    return [
        quoteName(column.name, d),
        isSerial ? serial : column.type,
        inlineKey,
        column.charset && `CHARACTER SET ${column.charset}`,
        column.collate && `COLLATE ${column.collate}`,
        generated && `GENERATED ALWAYS AS (${render(generated)}) ${column.storage}`,
        isIdentity(column) && autoText(column),
        column.notNull && !isImpliedNotNull && 'NOT NULL',
        column.notNull && column.conflict,
        !column.notNull && d === 'mysql' && /^timestamp/.test(column.type) && 'NULL',
        fallback && `DEFAULT ${render(fallback)}`,
        column.onUpdate && `ON UPDATE ${column.onUpdate}`,
        d === 'mysql' && auto,
        column.hidden && 'INVISIBLE',
        d === 'mysql' && column.comment && `COMMENT ${quoteText(column.comment, d)}`,
    ]
        .filter(Boolean)
        .join(' ');
}

const listSql = (parts: Tok[][]) => `(${parts.map((part) => render(part)).join(', ')})`;

function ruleBody(rule: Rule, d: Dialect) {
    const tail = rule.tail && ` ${rule.tail}`;
    const include = rule.include.length ? ` INCLUDE ${listSql(rule.include)}` : '';
    if (rule.kind === 'Check') return `CHECK (${render(rule.expr)})${tail}`;
    if (rule.kind === 'Exclude') return `EXCLUDE ${render(rule.expr)}`;
    if (rule.kind === 'Primary key') return `PRIMARY KEY ${listSql(rule.parts)}${include}${tail}`;
    if (rule.kind === 'Foreign key') {
        const columns = rule.refColumns.map((one) => quoteName(one, d)).join(', ');
        return [
            `FOREIGN KEY ${listSql(rule.parts)} REFERENCES ${quoteName(rule.ref, d)}`,
            columns && `(${columns})`,
            rule.method && `MATCH ${rule.method}`,
            rule.onDelete && `ON DELETE ${rule.onDelete}`,
            rule.onUpdate && `ON UPDATE ${rule.onUpdate}`,
            rule.tail,
        ]
            .filter(Boolean)
            .join(' ');
    }
    const nulls = 'NULLS NOT DISTINCT';
    if (rule.kind === 'Unique' && d !== 'mysql')
        return tail.startsWith(` ${nulls}`)
            ? `UNIQUE ${nulls} ${listSql(rule.parts)}${include}${tail.slice(nulls.length + 1)}`
            : `UNIQUE ${listSql(rule.parts)}${include}${tail}`;
    const isWord = rule.method === 'fulltext' || rule.method === 'spatial';
    const using = rule.method && !isWord ? `USING ${rule.method} ` : '';
    const where = rule.where.length ? ` WHERE ${render(rule.where)}` : '';
    return `${using}${listSql(rule.parts)}${include}${tail}${where}`;
}

function ruleSql(rule: Rule, d: Dialect, isAdded = false) {
    const name = quoteName(rule.name, d);
    if (d === 'mysql' && (rule.kind === 'Index' || rule.kind === 'Unique')) {
        const isWord = rule.method === 'fulltext' || rule.method === 'spatial';
        const word =
            rule.kind === 'Unique' ? 'UNIQUE ' : isWord ? `${rule.method.toUpperCase()} ` : '';
        return `${word}KEY ${name} ${ruleBody(rule, d)}`;
    }
    const showsName = rule.isNamed || (isAdded && d === 'postgres');
    return `${showsName ? `CONSTRAINT ${name} ` : ''}${ruleBody(rule, d)}`;
}

const indexSql = (rule: Rule, host: string, d: Dialect) =>
    `CREATE ${rule.isUnique ? 'UNIQUE ' : ''}INDEX ${quoteName(rule.name, d)} ON ${quoteName(host, d)} ${ruleBody(rule, d)}`;

function tableSql(table: Table, late: Rule[], d: Dialect, name = table.name) {
    const primary = table.rules.find(({ kind }) => kind === 'Primary key');
    const [alone] = primary?.parts.length === 1 && !primary.isNamed ? partColumns(primary) : [];
    const isInline = d === 'sqlite' && alone !== undefined;
    const inlineKey = (column: Column) =>
        isInline && nameKey(column.name, d) === nameKey(alone, d)
            ? ['PRIMARY KEY', primary?.tail, column.auto && 'AUTOINCREMENT']
                  .filter(Boolean)
                  .join(' ')
            : '';
    const rules = table.rules.filter(
        (rule) =>
            !late.includes(rule) &&
            !rule.isImplied &&
            !(isInline && rule === primary) &&
            (d === 'mysql' || rule.kind !== 'Index'),
    );
    const items = [
        ...table.columns.map((column) => columnSql(column, d, inlineKey(column))),
        ...rules.map((rule) => ruleSql(rule, d)),
    ];
    const settings = [...table.settings].map(([key, value]) =>
        d === 'sqlite' ? key : `${key}=${value}`,
    );
    if (d === 'mysql' && table.comment) settings.push(`COMMENT=${quoteText(table.comment, d)}`);
    const tail = table.tail || settings.join(d === 'sqlite' ? ', ' : ' ');
    return `CREATE ${table.isUnlogged ? 'UNLOGGED ' : ''}TABLE ${quoteName(name, d)} (\n    ${items.join(',\n    ')}\n)${tail && ` ${tail}`}`;
}

const INTEGERS: Record<string, number> = {
    tinyint: 3,
    'tinyint(1)': 3,
    smallint: 5,
    mediumint: 7,
    int: 10,
    integer: 10,
    bigint: 19,
};
type NumberType = {
    most: number;
    fits: number;
    scale: number;
    exact: number;
    isWhole: boolean;
    isUnsigned: boolean;
};

function numberOf(type: string): NumberType | undefined {
    const isUnsigned = / unsigned/.test(type);
    const base = type.replace(/ (?:unsigned|zerofill).*$/, '');
    const sign = { exact: Infinity, isWhole: false, isUnsigned };
    const whole = INTEGERS[base];
    if (whole) return { ...sign, most: whole, fits: whole - 1, scale: 0, isWhole: true };
    const [, name, size, scale = 0] =
        /^(\w+(?: precision)?)(?:\((\d+)(?:,(\d+))?\))?$/.exec(base) ?? [];
    if (name === 'numeric' || name === 'decimal') {
        const room = size ? Number(size) - Number(scale) : Infinity;
        return { ...sign, most: room, fits: room, scale: size ? Number(scale) : Infinity };
    }
    const exact = /^(?:real|float)$/.test(name ?? '') ? 6 : /^double/.test(name ?? '') ? 15 : 0;
    return exact ? { ...sign, most: Infinity, fits: Infinity, scale: Infinity, exact } : undefined;
}

const TEXT_SIZES: Record<string, number> = {
    tinytext: 255,
    mediumtext: 16777215,
    longtext: Infinity,
    citext: Infinity,
};

function textSize(type: string, d: Dialect) {
    const [, name = '', size] = /^(\w+)(?:\((\d+)\))?$/.exec(type) ?? [];
    if (name === 'char' || name === 'varchar') return size ? Number(size) : Infinity;
    if (name === 'text') return d === 'mysql' ? 65535 : Infinity;
    return TEXT_SIZES[name];
}

const familyOf = (type: string, d: Dialect) => {
    if (type.endsWith('[]')) return type;
    if (numberOf(type)) return 'number';
    if (textSize(type, d) !== undefined) return 'text';
    const base = /^\w+/.exec(type)?.[0] ?? '';
    if (/^(?:date|datetime|timestamp|timestamptz)$/.test(base)) return 'date';
    if (/^(?:time|timetz)$/.test(base)) return 'time';
    if (/^jsonb?$/.test(base)) return 'json';
    if (/^(?:bit|varbit)$/.test(base)) return 'bit';
    return type;
};

const enumValues = (type: string): string[] | undefined =>
    /^(?:enum|set)\(/.test(type) ? (type.match(/'(?:[^']|'')*'/g) ?? []) : undefined;

const affinityOf = (type: string) =>
    type.includes('int')
        ? 'integer'
        : /char|clob|text/.test(type)
          ? 'text'
          : !type || type.includes('blob')
            ? 'blob'
            : /real|floa|doub/.test(type)
              ? 'real'
              : 'numeric';

type Loss = { loses: boolean; fails: boolean };

function numberLoss(a: NumberType, b: NumberType, d: Dialect): Loss {
    if (b.exact < Infinity)
        return {
            loses: a.most + a.scale > b.exact && a.exact > b.exact,
            fails: b.exact < 15 && a.exact > b.exact && !a.isWhole,
        };
    const isWider =
        a.isWhole && b.isWhole
            ? a.most < b.most || (a.most === b.most && a.isUnsigned === b.isUnsigned)
            : a.most <= b.fits;
    return {
        loses: a.scale > b.scale || (d === 'postgres' && a.exact < Infinity),
        fails: !isWider || (b.isUnsigned && !a.isUnsigned),
    };
}

function typeLoss(from: string, to: string, d: Dialect): Loss {
    if (from.endsWith('[]') && to.endsWith('[]'))
        return typeLoss(from.slice(0, -2), to.slice(0, -2), d);
    if (d === 'sqlite') {
        const [a, b] = [affinityOf(from), affinityOf(to)];
        const isText = (one: string) => one === 'text' || one === 'blob';
        return { loses: (isText(a) && !isText(b)) || (b === 'real' && a !== b), fails: false };
    }
    const [a, b] = [numberOf(from), numberOf(to)];
    if (a && b) return numberLoss(a, b, d);
    const room = textSize(to, d);
    if (room !== undefined) {
        const size = a
            ? a.most + (a.scale ? a.scale + 2 : 1)
            : from === 'boolean'
              ? 5
              : from === 'uuid'
                ? 36
                : (textSize(from, d) ?? Infinity);
        return { loses: false, fails: size > room };
    }
    const [fromFamily, toFamily] = [familyOf(from, d), familyOf(to, d)];
    const digits = (type: string) =>
        type === 'date' ? 6 : Number(/\((\d)\)/.exec(type)?.[1] ?? (d === 'mysql' ? 0 : 6));
    const dropsZone = /tz/.test(from) && !/tz/.test(to);
    if (fromFamily === 'date' && toFamily === 'date')
        return {
            loses: from !== 'date' && (to === 'date' || dropsZone || digits(from) > digits(to)),
            fails: d === 'mysql' && /^timestamp/.test(to),
        };
    if (fromFamily === 'time' && toFamily === 'time')
        return { loses: dropsZone || digits(from) > digits(to), fails: false };
    if (fromFamily === 'date' && toFamily === 'time') return { loses: true, fails: false };
    if (fromFamily === 'json' && toFamily === 'json')
        return { loses: from === 'json' && to === 'jsonb', fails: false };
    if (from === 'boolean' && b) return { loses: false, fails: false };
    if (a && to === 'boolean') return { loses: true, fails: false };
    if (enumValues(from) && enumValues(to)) {
        const has = new Set(enumValues(to));
        return { loses: false, fails: !enumValues(from)?.every((value) => has.has(value)) };
    }
    const isRounded =
        b && (d === 'mysql' || b.exact < Infinity || (!b.isWhole && b.scale < Infinity));
    const isShaped =
        /^(?:date|time|bit)$/.test(toFamily) || /^(?:interval|money|cidr)\b/.test(to) || isRounded;
    return { loses: Boolean(isShaped) && fromFamily !== toFamily, fails: true };
}

function usingSql(name: string, from: string, to: string, d: Dialect): string {
    const [fromFamily, toFamily] = [familyOf(from, d), familyOf(to, d)];
    if (toFamily === 'text' || fromFamily === toFamily) return '';
    if (from.endsWith('[]') && to.endsWith('[]'))
        return (
            usingSql(name, from.slice(0, -2), to.slice(0, -2), d) && ` USING ${name}::text[]::${to}`
        );
    if (fromFamily === 'text') return ` USING ${name}::${to}`;
    if (fromFamily === 'number' && to === 'boolean') return ` USING (${name} <> 0)`;
    if (from === 'boolean' && toFamily === 'number') return ` USING ${name}::integer::${to}`;
    return ` USING ${name}::text::${to}`;
}

const isAlike = (a: string, b: string) => {
    const [one, two] = [a.toLowerCase().slice(0, 100), b.toLowerCase().slice(0, 100)];
    if (one.includes(two) || two.includes(one)) return true;
    const words = new Set(one.split('_').filter((word) => word.length > 2));
    return (
        two.split('_').some((word) => words.has(word)) ||
        swapDistance(one, two) <= Math.max(one.length, two.length) * 0.4
    );
};

function pairUp<Item>(
    removed: Item[],
    likelyFor: (from: Item) => Item[],
    tests: ((from: Item, to: Item) => boolean)[],
): [Item, Item][] {
    const pairs: [Item, Item][] = [];
    const taken = new Set<Item>();
    for (const test of tests) {
        const matches = removed
            .filter((one) => !taken.has(one))
            .map((from) => ({
                from,
                list: likelyFor(from).filter((to) => !taken.has(to) && test(from, to)),
            }));
        const wanted = new Map<Item, number>();
        for (const { list } of matches)
            for (const to of list) wanted.set(to, (wanted.get(to) ?? 0) + 1);
        for (const { from, list } of matches) {
            const [to] = list;
            if (to === undefined) continue;
            if (list.length === 1 && wanted.get(to) === 1) pairs.push([from, to]);
            for (const one of [from, ...list]) taken.add(one);
        }
    }
    return pairs;
}

function findTableRenames(a: Schema, b: Schema, d: Dialect) {
    const signs = (table: Table) =>
        table.columns.map((column) => `${nameKey(column.name, d)} ${column.typeKey}`);
    const gone = [...a.tables].filter(([key]) => !b.tables.has(key)).map(([, table]) => table);
    const fresh = [...b.tables].filter(([key]) => !a.tables.has(key)).map(([, table]) => table);
    const having = new Map<string, Table[]>();
    for (const table of fresh)
        for (const sign of signs(table)) {
            const list = having.get(sign);
            if (list) list.push(table);
            else having.set(sign, [table]);
        }
    const close = new Map<Table, Table[]>();
    for (const table of gone) {
        const shared = new Map<Table, number>();
        for (const sign of signs(table)) {
            const list = having.get(sign) ?? [];
            if (list.length > MOST_ALIKE) continue;
            for (const other of list) shared.set(other, (shared.get(other) ?? 0) + 1);
        }
        const near = [...shared].filter(
            ([other, count]) =>
                count / Math.max(table.columns.length, other.columns.length) >= 0.7 &&
                (count > 2 || isAlike(lastPart(table.name), lastPart(other.name))),
        );
        if (near.length)
            close.set(
                table,
                near.map(([other]) => other),
            );
    }
    return pairUp([...close.keys()], (table) => close.get(table) ?? [], [
        (one, two) => isAlike(lastPart(one.name), lastPart(two.name)),
        () => true,
    ]);
}

function findColumnRenames(old: Table, table: Table, d: Dialect) {
    const key = (column: Column) => nameKey(column.name, d);
    const sideOf = (one: Table, other: Table) => {
        const names = new Set(other.columns.map(key));
        const only = new Map<Column, { place: string; look: string }>();
        let last = '';
        let run = 0;
        for (const column of one.columns) {
            if (names.has(key(column))) {
                last = key(column);
                run = 0;
                continue;
            }
            const look = aspectsOf(column, one, d).slice(0, ASPECT.comment);
            only.set(column, {
                place: `${last} ${run++}`,
                look: look.map(([text]) => text).join('|'),
            });
        }
        return only;
    };
    const [removed, added] = [sideOf(old, table), sideOf(table, old)];
    const sameLook = new Map<string, Column[]>();
    for (const [column, { look }] of added) {
        const list = sameLook.get(look);
        if (list) list.push(column);
        else sameLook.set(look, [column]);
    }
    return pairUp(
        [...removed.keys()],
        (column) => {
            const list = sameLook.get(removed.get(column)?.look ?? '') ?? [];
            return list.length > MOST_ALIKE ? [] : list;
        },
        [
            (from, to) => isAlike(from.name, to.name),
            (from, to) => removed.get(from)?.place === added.get(to)?.place,
        ],
    );
}

const noRenames = (): Renames => ({ tables: new Map(), columns: new Map() });

function findRenames(a: Schema, b: Schema, d: Dialect): { there: Renames; back: Renames } {
    const [there, back] = [noRenames(), noRenames()];
    const key = (name: string) => nameKey(name, d);
    for (const [from, to] of findTableRenames(a, b, d)) {
        there.tables.set(key(to.name), from.name);
        back.tables.set(key(from.name), to.name);
    }
    for (const [name, table] of b.tables) {
        const old = a.tables.get(key(there.tables.get(name) ?? table.name));
        const pairs = old ? findColumnRenames(old, table, d) : [];
        if (!old || !pairs.length) continue;
        there.columns.set(name, new Map(pairs.map(([from, to]) => [key(to.name), from.name])));
        back.columns.set(
            key(old.name),
            new Map(pairs.map(([from, to]) => [key(from.name), to.name])),
        );
    }
    return { there, back };
}

function withRenames(a: Schema, back: Renames, d: Dialect): Schema {
    if (!back.tables.size && !back.columns.size) return a;
    const key = (name: string) => nameKey(name, d);
    const every = new Map([...back.columns.values()].flatMap((names) => [...names]));
    for (const [from, to] of back.tables) every.set(lastPart(from), lastPart(to));
    const swap = (list: Tok[], names: Map<string, string> | undefined) =>
        names
            ? list.map((token, at) => {
                  const to = isNameTok(token) ? names.get(key(token.name)) : undefined;
                  const isCall = list[at + 1]?.up === '(' && list[at + 2]?.kind !== 'number';
                  if (to === undefined || isCall) return token;
                  return { ...token, ...nameTok(to, d), gap: token.gap };
              })
            : list;
    const tableTo = (name: string) => back.tables.get(key(name)) ?? name;
    const mysqlName = (name: string, table: string) =>
        /^_(?:ibfk|chk)_\d+$/.test(name.slice(lastPart(table).length)) &&
        name.startsWith(lastPart(table))
            ? lastPart(tableTo(table)) + name.slice(lastPart(table).length)
            : name;
    const tables = [...a.tables].map(([name, table]): Table => {
        const names = back.columns.get(name);
        return {
            ...table,
            name: tableTo(table.name),
            columns: table.columns.map((column) => ({
                ...column,
                name: names?.get(key(column.name)) ?? column.name,
                sequence:
                    column.sequence && beforeLast(tableTo(table.name)) + lastPart(column.sequence),
                generated: column.generated && swap(column.generated, names),
            })),
            rules: table.rules.map((rule) => ({
                ...rule,
                name: d === 'mysql' ? mysqlName(rule.name, table.name) : rule.name,
                parts: rule.parts.map((part) => swap(part, names)),
                include: rule.include.map((part) => swap(part, names)),
                expr: swap(rule.expr, names),
                where: swap(rule.where, names),
                ref: tableTo(rule.ref),
                refColumns: rule.refColumns.map(
                    (one) => back.columns.get(key(rule.ref))?.get(key(one)) ?? one,
                ),
            })),
        };
    });
    return {
        ...a,
        tables: new Map(tables.map((table) => [key(table.name), table])),
        views: new Map(
            [...a.views].map(([name, view]) => [name, { ...view, body: swap(view.body, every) }]),
        ),
    };
}

type RuleMatch = {
    same: [Rule, Rule][];
    renamed: [Rule, Rule][];
    changed: [Rule, Rule][];
    removed: Rule[];
    added: Rule[];
};

function matchRules(before: Rule[], after: Rule[], d: Dialect): RuleMatch {
    const out: RuleMatch = { same: [], renamed: [], changed: [], removed: [], added: [] };
    const left = new Set(before);
    const right = new Set(after);
    const take = (list: [Rule, Rule][], from: Rule, to: Rule) => {
        list.push([from, to]);
        left.delete(from);
        right.delete(to);
    };
    const keys = new Map([...before, ...after].map((rule) => [rule, ruleKey(rule, d)]));
    const nameOf = (rule: Rule) => `${rule.kind} ${nameKey(rule.name, d)}`;
    const both = new Map(before.map((rule) => [`${keys.get(rule)} ${nameOf(rule)}`, rule]));
    for (const to of after) {
        const from = both.get(`${keys.get(to)} ${nameOf(to)}`);
        if (from && left.has(from)) take(out.same, from, to);
    }
    for (const to of [...right]) {
        const from = [...left].find((one) => keys.get(one) === keys.get(to));
        const isGiven =
            d === 'postgres' ? from?.isNamed || to.isNamed : from?.isNamed && to.isNamed;
        if (from) take(isGiven ? out.renamed : out.same, from, to);
    }
    for (const to of [...right]) {
        const from = [...left].find((one) =>
            to.kind === 'Primary key' ? one.kind === to.kind : nameOf(one) === nameOf(to),
        );
        if (from && !from.isImplied && !to.isImplied) take(out.changed, from, to);
    }
    out.removed = [...left];
    out.added = [...right].filter((rule) => !rule.isImplied);
    return out;
}

const ruleCount = ({ renamed, changed, removed, added }: RuleMatch) =>
    renamed.length + changed.length + removed.length + added.length;

type TablePair = {
    a: Table;
    b: Table;
    removed: Column[];
    added: Column[];
    kept: { a: Column; b: Column; differs: boolean[] }[];
    rules: RuleMatch;
    retyped: Set<string>;
    remade: Set<string>;
    settings: string[];
    isChanged: boolean;
    isReordered: boolean;
};

const isEnumOf = (column: Column, enums: Set<string>) =>
    enums.has(column.type.replace(/\[\]$/, ''));

function pairTables(
    a: Table,
    b: Table,
    d: Dialect,
    rebuiltEnums: Set<string>,
    rebuiltNames: Set<string>,
): TablePair {
    const key = (column: Column) => nameKey(column.name, d);
    const had = new Map(a.columns.map((column, place) => [key(column), { column, place }]));
    const has = new Set(b.columns.map(key));
    const places: number[] = [];
    const kept: TablePair['kept'] = [];
    for (const column of b.columns) {
        const old = had.get(key(column));
        if (!old) continue;
        const now = aspectsOf(column, b, d);
        places.push(old.place);
        kept.push({
            a: old.column,
            b: column,
            differs: aspectsOf(old.column, a, d).map(([text], at) => text !== now[at]?.[0]),
        });
    }
    const removed = a.columns.filter((column) => !has.has(key(column)));
    const added = b.columns.filter((column) => !had.has(key(column)));
    const isNewType = (one: TablePair['kept'][number]) => one.differs[ASPECT.type] ?? false;
    const crosses = (from: string, to: string) =>
        d === 'mysql' || familyOf(from, d) !== familyOf(to, d) || usingSql('', from, to, d) !== '';
    const retyped = kept.filter(
        (one) =>
            isEnumOf(one.b, rebuiltEnums) ||
            (isNewType(one) && crosses(one.a.typeKey, one.b.typeKey)),
    );
    const moved = new Set([
        ...rebuiltNames,
        ...[...removed, ...kept.filter(isNewType).map((one) => one.b)].map(key),
    ]);
    const remade = kept.filter(({ a: from, b: to, differs }) =>
        to.generated
            ? differs[ASPECT.generated] ||
              (d === 'postgres' && (differs[ASPECT.type] || usesNames(to.generated, moved, d)))
            : from.storage === 'VIRTUAL',
    );
    const settings = [...new Set([...a.settings.keys(), ...b.settings.keys()])].filter((name) => {
        const [old, now] = [a.settings.get(name), b.settings.get(name)];
        if (d === 'sqlite') return old !== now;
        return old && now && old.toLowerCase() !== now.toLowerCase();
    });
    const nameSet = (list: TablePair['kept']) => new Set(list.map((one) => key(one.b)));
    return {
        a,
        b,
        removed,
        added,
        kept,
        rules: matchRules(a.rules, b.rules, d),
        retyped: nameSet(retyped),
        remade: nameSet(remade),
        settings,
        isChanged:
            removed.length + added.length + settings.length + retyped.length > 0 ||
            kept.some(({ differs }) => differs.some(Boolean)),
        isReordered: places.some((place, at) => at > 0 && place < (places[at - 1] ?? 0)),
    };
}

function ordered(tables: Table[], d: Dialect): { table: Table; late: Rule[] }[] {
    const waiting = new Map(tables.map((table) => [nameKey(table.name, d), table]));
    const needs = (table: Table) =>
        table.rules.filter((rule) => {
            const ref = nameKey(rule.ref, d);
            return ref && ref !== nameKey(table.name, d) && waiting.has(ref);
        });
    const users = new Map<string, string[]>();
    const left = new Map<string, number>();
    const ready: string[] = [];
    for (const [key, table] of waiting) {
        const refs = needs(table).map((rule) => nameKey(rule.ref, d));
        left.set(key, refs.length);
        if (!refs.length) ready.push(key);
        for (const ref of refs) {
            const list = users.get(ref);
            if (list) list.push(key);
            else users.set(ref, [key]);
        }
    }
    const out: { table: Table; late: Rule[] }[] = [];
    for (let at = 0; waiting.size;) {
        const [first = ''] = waiting.keys();
        const key = ready[at] ?? first;
        if (at < ready.length) at += 1;
        const table = waiting.get(key);
        if (!table) continue;
        out.push({ table, late: needs(table) });
        waiting.delete(key);
        for (const user of users.get(key) ?? []) {
            const count = (left.get(user) ?? 0) - 1;
            left.set(user, count);
            if (!count) ready.push(user);
        }
    }
    return out;
}

const PHASES = [
    'dropViews',
    'schemas',
    'renameTables',
    'dropKeys',
    'dropTables',
    'dropRules',
    'renameRules',
    'renameColumns',
    'enums',
    'tables',
    'dropGenerated',
    'dropColumns',
    'columns',
    'addColumns',
    'addGenerated',
    'rules',
    'indexes',
    'keys',
    'cleanup',
    'views',
    'comments',
] as const;
type Phase = (typeof PHASES)[number];

const RISKS: Risk[] = ['Safe', 'May fail', 'Deletes data'];
const safe = (note: string): Hazard => ({ risk: 'Safe', note });
const fails = (note: string): Hazard => ({ risk: 'May fail', note });
const loses = (note: string): Hazard => ({ risk: 'Deletes data', note });

type Change = Omit<SchemaChange, 'risk' | 'note'>;
type RuleRename = { table: Table; home: string; from: string; to: string; isIndex: boolean };

function planChanges(before: Schema, b: Schema, d: Dialect, renames: Renames, back: Renames) {
    const key = (name: string) => nameKey(name, d);
    const q = (name: string) => quoteName(name, d);
    const alter = (table: Table) => `ALTER TABLE ${q(table.name)}`;
    const a = withRenames(before, back, d);
    const changes: SchemaChange[] = [];
    const notes = new Set<string>();
    const phases = new Map<Phase, string[]>(PHASES.map((phase) => [phase, []]));
    const enumSteps: string[] = [];

    const put = (phase: Phase, sql: string, hazards: Hazard[] = []) => {
        const warnings = hazards
            .filter(({ risk }) => risk !== 'Safe')
            .map(({ risk, note }) => `-- ${risk}: ${note}`);
        phases.get(phase)?.push([...new Set(warnings), `${sql};`].join('\n'));
    };
    const report = ({ line, ...change }: Change, hazards: Hazard[] = []) => {
        const note = hazards.map((one) => one.note).join(' ');
        const worst = Math.max(0, ...hazards.map(({ risk }) => RISKS.indexOf(risk)));
        changes.push({
            ...change,
            risk: RISKS[worst] ?? 'Safe',
            ...(note ? { note } : {}),
            line,
        });
    };
    const putCounter = (column: Column) => {
        const counter = counterText(column);
        if (column.auto === 'serial' && counter)
            put('comments', `ALTER SEQUENCE ${q(column.sequence)} ${counter}`);
    };
    const putComment = (what: 'TABLE' | 'COLUMN', name: string, text: string) =>
        put('comments', `COMMENT ON ${what} ${name} IS ${text ? quoteText(text, d) : 'NULL'}`);

    const rebuiltEnums = new Set<string>();
    const rebuiltNames = new Set<string>();
    planEnums();
    const pairs = new Map<string, TablePair>();
    for (const [name, table] of b.tables) {
        const old = a.tables.get(name);
        if (old) pairs.set(name, pairTables(old, table, d, rebuiltEnums, rebuiltNames));
    }
    const fresh = [...b.tables.values()].filter(({ name }) => !pairs.has(key(name)));
    const gone = [...a.tables.values()].filter(({ name }) => !pairs.has(key(name)));

    const redone = findRedoneViews();
    const ruleRenames: RuleRename[] = [];
    planGone();
    planFresh();
    for (const [name, pair] of pairs) planTable(name, pair);
    planRuleNames();
    planViews();
    if (d === 'postgres') planSchemas();
    return { changes, notes, enumSteps, steps: PHASES.flatMap((phase) => phases.get(phase) ?? []) };

    function planRuleNames() {
        const wanted = new Set(ruleRenames.map(({ home, to }) => home + to));
        const move = ({ table, isIndex }: RuleRename, from: string, to: string) =>
            put(
                'renameRules',
                isIndex
                    ? `ALTER INDEX ${q(beforeLast(table.name) + from)} RENAME TO ${q(to)}`
                    : `${alter(table)} RENAME CONSTRAINT ${q(from)} TO ${q(to)}`,
            );
        const spareOf = ({ from }: RuleRename) => `${from.slice(0, 55)}_moving`;
        const waiting = ruleRenames.filter(({ home, from }) => wanted.has(home + from));
        for (const one of waiting) move(one, one.from, spareOf(one));
        for (const one of ruleRenames)
            move(one, waiting.includes(one) ? spareOf(one) : one.from, one.to);
    }

    function planEnums() {
        const listOf = (values: string[]) => values.map((value) => quoteText(value, d)).join(', ');
        for (const [name, { values }] of a.enums) {
            if (b.enums.has(name)) continue;
            const [text, from] = [shown(name), listOf(values)];
            const line = `− Enum ${text}: ${from}`;
            report({ kind: 'removed', what: 'Enum', name: text, from, line });
            put('cleanup', `DROP TYPE ${q(name)}`);
        }
        for (const [name, { values }] of b.enums) {
            const old = a.enums.get(name)?.values;
            const [text, to] = [shown(name), listOf(values)];
            const create = `CREATE TYPE ${q(name)} AS ENUM (${to})`;
            if (!old) {
                const line = `+ Enum ${text}: ${to}`;
                report({ kind: 'added', what: 'Enum', name: text, to, line });
                put('enums', create);
                continue;
            }
            const from = listOf(old);
            if (from === to) continue;
            const [had, has] = [new Set(old), new Set(values)];
            const gone = old.filter((value) => !has.has(value));
            const hazards = gone.length
                ? [fails(`A row that still holds ${listOf(gone)} stops the change.`)]
                : [];
            const line = `~ Enum ${text}: ${from} → ${to}`;
            report({ kind: 'changed', what: 'Enum', name: text, from, to, line }, hazards);
            if (listOf(values.filter((value) => had.has(value))) === from) {
                const last = old.length ? values.lastIndexOf(old.at(-1) ?? '') : -1;
                values.forEach((value, at) => {
                    if (had.has(value)) return;
                    const place = at
                        ? ` AFTER ${quoteText(values[at - 1] ?? '', d)}`
                        : ` BEFORE ${quoteText(old[0] ?? '', d)}`;
                    enumSteps.push(
                        `ALTER TYPE ${q(name)} ADD VALUE IF NOT EXISTS ${quoteText(value, d)}${at > last ? '' : place};`,
                    );
                });
                continue;
            }
            rebuiltEnums.add(q(name));
            rebuiltNames.add(lastPart(name));
            let spare = `${lastPart(name)}_old`;
            while (a.enums.has(beforeLast(name) + spare) || b.enums.has(beforeLast(name) + spare))
                spare += '_old';
            put('enums', `ALTER TYPE ${q(name)} RENAME TO ${q(spare)}`);
            put('enums', create);
            put('cleanup', `DROP TYPE ${q(beforeLast(name) + spare)}`);
        }
    }

    function viewKey(view: View) {
        return `${view.isMaterialized} ${view.body.map((token) => plainToken(token, d)).join(' ')}`;
    }

    function findRedoneViews() {
        const moved = new Set(
            [
                ...renames.tables.keys(),
                ...renames.columns.keys(),
                ...gone.map(({ name }) => key(name)),
                ...rebuiltNames,
            ].map(lastPart),
        );
        for (const [name, pair] of pairs)
            if (pair.isChanged || (d === 'sqlite' && ruleCount(pair.rules)))
                moved.add(lastPart(name));
        const found = new Set<string>();
        for (const [name, view] of [...a.views, ...b.views]) {
            const [old, now] = [a.views.get(name), b.views.get(name)];
            const isSame = old && now && viewKey(old) === viewKey(now);
            if (!isSame || usesNames(view.body, moved, d)) found.add(name);
        }
        const users = new Map<string, Set<string>>();
        for (const [name, { body }] of a.views)
            for (const token of body.filter(isNameTok)) {
                const used = key(token.name);
                users.set(used, (users.get(used) ?? new Set()).add(name));
            }
        for (const name of found)
            for (const user of users.get(lastPart(name)) ?? []) found.add(user);
        return found;
    }

    function planSchemas() {
        const schemasOf = (one: Schema) =>
            new Set(
                [...one.tables.keys(), ...one.enums.keys(), ...one.views.keys()].map((name) =>
                    beforeLast(name).slice(0, -1),
                ),
            );
        const known = schemasOf(before);
        for (const name of schemasOf(b))
            if (name && !known.has(name)) put('schemas', `CREATE SCHEMA IF NOT EXISTS ${q(name)}`);
        for (const { name, tail } of b.sequences.values())
            if (!a.sequences.has(name))
                put('schemas', `CREATE SEQUENCE IF NOT EXISTS ${q(name)}${tail && ` ${tail}`}`);
    }

    function dropRule(table: Table, rule: Rule) {
        const phase = rule.kind === 'Foreign key' ? 'dropKeys' : 'dropRules';
        if (rule.kind === 'Index')
            put(phase, `DROP INDEX ${q(beforeLast(table.name) + rule.name)}`);
        else if (d === 'mysql' && rule.kind === 'Foreign key')
            put(phase, `${alter(table)} DROP FOREIGN KEY ${q(rule.name)}`);
        else put(phase, `${alter(table)} DROP CONSTRAINT ${q(rule.name)}`);
    }

    function planGone() {
        for (const { table, late } of ordered(gone, d).reverse()) {
            const name = shown(table.name);
            const hazards = [loses(`The table ${name} and all its rows are deleted.`)];
            const line = `− Table ${name}: ${countOf(table.columns.length, 'column')}`;
            report({ kind: 'removed', what: 'Table', name, line }, hazards);
            if (d !== 'sqlite') for (const rule of late) dropRule(table, rule);
            put('dropTables', `DROP TABLE ${q(table.name)}`, hazards);
        }
    }

    function planFresh() {
        for (const { table, late } of ordered(fresh, d)) {
            const name = shown(table.name);
            const line = `+ Table ${name}: ${countOf(table.columns.length, 'column')}`;
            report({ kind: 'added', what: 'Table', name, line });
            const held = table.rules.filter((rule) => {
                const target = pairs.get(key(rule.ref));
                const waits = target && (target.isChanged || ruleCount(target.rules) > 0);
                return d !== 'sqlite' && (late.includes(rule) || waits);
            });
            put('tables', tableSql(table, held, d));
            for (const rule of held) put('keys', `${alter(table)} ADD ${ruleSql(rule, d, true)}`);
            if (d === 'mysql') continue;
            for (const rule of table.rules)
                if (rule.kind === 'Index') put('indexes', indexSql(rule, table.name, d));
            if (table.comment) putComment('TABLE', q(table.name), table.comment);
            for (const column of table.columns) {
                putCounter(column);
                if (column.comment)
                    putComment('COLUMN', `${q(table.name)}.${q(column.name)}`, column.comment);
            }
        }
    }

    function ruleHazards({ b: table, added }: TablePair, rule: Rule, from?: Rule): Hazard[] {
        const where = shown(table.name);
        const columns = partColumns(rule);
        if (rule.kind === 'Index' && !rule.isUnique) return [];
        if (rule.kind === 'Check' || rule.kind === 'Exclude')
            return [
                fails(`A row in ${where} that breaks the rule “${rule.name}” stops the change.`),
            ];
        const isEmpty = columns.some((name) =>
            added.some(
                (one) =>
                    key(one.name) === key(name) &&
                    (one.auto || (!one.notNull && !one.fallback && !one.generated)),
            ),
        );
        const isStrict = rule.method === 'FULL' || rule.tail.includes('NULLS NOT DISTINCT');
        if (isEmpty && !isStrict) return [];
        if (rule.kind !== 'Foreign key') return [repeats(table, columns)];
        const pathOf = (one: Rule) =>
            key([one.ref, ...partColumns(one), ...one.refColumns].join(DOT));
        if (from && pathOf(from) === pathOf(rule)) return [];
        return [
            fails(
                d === 'sqlite'
                    ? `Rows in ${where} that point to a missing row in ${shown(rule.ref)} are listed by foreign_key_check.`
                    : `A row in ${where} that points to a missing row in ${shown(rule.ref)} stops the change.`,
            ),
        ];
    }

    function typeHazards(table: Table, from: Column, to: Column): Hazard[] {
        const path = `${shown(table.name)}.${to.name}`;
        const loss = typeLoss(from.typeKey, to.typeKey, d);
        const isStrict = table.settings.has('STRICT');
        return [
            ...(loss.fails || isStrict
                ? [fails(`A value in ${path} that doesn’t fit ${to.type} stops the change.`)]
                : []),
            ...(loss.loses ? [loses(`Detail in ${path} that ${to.type} can’t hold is lost.`)] : []),
        ];
    }

    function repeats(table: Table, columns: string[]) {
        return fails(
            `Repeated values in ${shown(table.name)} (${columns.join(', ')}) stop the change.`,
        );
    }

    function keptKeys({ b: table, rules }: TablePair, test: (column: string) => boolean): Hazard[] {
        return rules.same
            .map(([, rule]) => rule)
            .filter(
                (rule) => rule.kind === 'Unique' || rule.kind === 'Primary key' || rule.isUnique,
            )
            .map((rule) => rule.parts.flatMap((part) => part.filter(isNameTok)))
            .map((names) => [...new Set(names.map(({ name }) => name))])
            .filter((names) => names.some(test))
            .map((names) => repeats(table, names));
    }

    function addHazards(table: Table, column: Column): Hazard[] {
        const path = `${shown(table.name)}.${column.name}`;
        if (!column.notNull || column.fallback || column.auto || column.generated) return [];
        if (d === 'mysql' && !/^(?:date|timestamp|geo|point|line|poly|multi)/.test(column.type))
            return [
                safe(
                    `Rows already in the table get an empty value, 0 or the first choice in ${path}.`,
                ),
            ];
        return [
            fails(
                `${path} has no default, so this works only while the table is empty. Add a default, or add the column without NOT NULL and fill it first.`,
            ),
        ];
    }

    function isTouched(pair: TablePair, rule: Rule) {
        const names = new Set([...pair.retyped, ...pair.remade, ...rebuiltNames]);
        if (mentions(rule, pair.remade, d)) return true;
        if (rule.kind !== 'Foreign key') return usesExpression(rule) && mentions(rule, names, d);
        const target = pairs.get(key(rule.ref));
        const isConverted = [pair, target].some((one) =>
            one?.settings.some((name) => name === 'CHARSET' || name === 'COLLATE'),
        );
        if (isConverted || mentions(rule, names, d)) return true;
        if (!target) return false;
        const { removed, changed, same } = target.rules;
        const sorted = (list: string[]) => list.map(key).sort().join();
        const isBase = (one: Rule) =>
            one.kind !== 'Foreign key' && sorted(partColumns(one)) === sorted(rule.refColumns);
        return (
            rule.refColumns.some((name) => target.retyped.has(key(name))) ||
            [...removed, ...changed.map(([one]) => one)].some(isBase) ||
            same.some(([one]) => mentions(one, target.remade, d) && isBase(one))
        );
    }

    function planTable(name: string, pair: TablePair) {
        const { a: from, b: table, rules } = pair;
        const where = shown(table.name);
        const clauses: string[] = [];
        const clauseHazards: Hazard[] = [];
        const indexes: { rule: Rule; hazards: Hazard[] }[] = [];
        const constraints = [
            ...rules.added,
            ...rules.removed.filter((one) => !one.isImplied),
            ...[...rules.changed, ...rules.renamed].map(([, to]) => to),
        ].filter(({ kind }) => kind !== 'Index');
        let needsRebuild =
            constraints.length + pair.settings.length + pair.removed.length > 0 ||
            pair.kept.some(({ differs }) => differs.some(Boolean));

        const clause = (sql: string, hazards: Hazard[] = []) => {
            clauses.push(sql);
            clauseHazards.push(...hazards);
        };
        const describe = (column: Column) =>
            columnSql(column, d).slice(q(column.name).length + 1) || 'no type';
        const reportColumn = (
            kind: SchemaChange['kind'],
            column: Column,
            texts: { from?: string; to?: string },
            line: string,
            hazards: Hazard[],
        ) =>
            report(
                { kind, what: 'Column', table: where, name: column.name, ...texts, line },
                hazards,
            );
        const reportSetting = (old: string, now: string, hazards: Hazard[] = []) =>
            report(
                {
                    kind: 'changed',
                    what: 'Table',
                    name: where,
                    from: old,
                    to: now,
                    line: `~ Table ${where}: ${old} → ${now}`,
                },
                hazards,
            );

        if (pair.isReordered)
            notes.add(`The columns of ${where} are in another order. That alone isn’t a change.`);
        planTableName();
        planSettings();
        planColumnNames();
        if (d === 'postgres') planSequenceNames();
        for (const column of pair.removed) removeColumn(column);
        for (const { a: old, b: column, differs } of pair.kept) changeColumn(old, column, differs);
        for (const column of pair.added) addColumn(column);
        planRules();
        if (d === 'mysql' && clauses.length)
            put('columns', `${alter(table)}\n    ${clauses.join(',\n    ')}`, clauseHazards);
        if (d === 'sqlite') finishSqlite();
        return;

        function renameNote(old: string) {
            return safe(
                `Read as a rename of ${old}. If it is something new, turn off Find renames.`,
            );
        }

        function planTableName() {
            const oldName = renames.tables.get(name);
            if (oldName === undefined) return;
            const old = shown(oldName);
            const line = `~ Table ${old} → ${where}`;
            report({ kind: 'changed', what: 'Table', name: where, from: old, to: where, line }, [
                renameNote(old),
            ]);
            if (d !== 'postgres') {
                put('renameTables', `ALTER TABLE ${q(oldName)} RENAME TO ${q(table.name)}`);
                return;
            }
            const target = lastPart(table.name);
            if (lastPart(oldName) !== target)
                put('renameTables', `ALTER TABLE ${q(oldName)} RENAME TO ${q(target)}`);
            const home = beforeLast(table.name).slice(0, -1) || 'public';
            if (beforeLast(oldName) !== beforeLast(table.name))
                put(
                    'renameTables',
                    `ALTER TABLE ${q(beforeLast(oldName) + target)} SET SCHEMA ${q(home)}`,
                );
        }

        function settingHazards(setting: string): Hazard[] {
            if (d === 'sqlite') {
                if (!table.settings.has(setting)) return [];
                return [
                    setting === 'STRICT'
                        ? fails(
                              `A value in ${where} that isn’t of its column’s type stops the change.`,
                          )
                        : fails(
                              `A row in ${where} with no value in its primary key stops the change.`,
                          ),
                ];
            }
            if (setting !== 'CHARSET' && setting !== 'COLLATE') return [];
            const isText = (name: string) =>
                textSize(columnOf(table, name, d)?.typeKey ?? '', d) !== undefined;
            return [
                ...(setting === 'CHARSET'
                    ? charsetHazards(where, table.settings.get(setting))
                    : []),
                ...keptKeys(pair, isText),
            ];
        }

        function charsetHazards(path: string, charset = ''): Hazard[] {
            return charset === 'utf8mb4'
                ? []
                : [
                      fails(
                          `Text in ${path} that ${charset || 'the new character set'} can’t hold stops the change.`,
                      ),
                  ];
        }

        function planSettings() {
            if (d === 'postgres') {
                if (from.tail.toLowerCase() !== table.tail.toLowerCase()) notes.add(OTHER_TABLE);
                if (from.isUnlogged !== table.isUnlogged) {
                    const text = (one: Table) => (one.isUnlogged ? 'UNLOGGED' : 'LOGGED');
                    reportSetting(text(from), text(table));
                    put('columns', `${alter(table)} SET ${text(table)}`);
                }
            }
            for (const setting of pair.settings) {
                const text = (one: Table) =>
                    d === 'sqlite'
                        ? `${one.settings.has(setting) ? '' : 'not '}${setting}`
                        : `${setting}=${one.settings.get(setting) ?? ''}`;
                const hazards = settingHazards(setting);
                reportSetting(text(from), text(table), hazards);
                const collate = table.settings.get('COLLATE');
                const charset = table.settings.get('CHARSET') ?? collate?.split('_')[0];
                if (setting !== 'CHARSET' && setting !== 'COLLATE') clause(text(table), hazards);
                else if (setting === 'CHARSET' || !pair.settings.includes('CHARSET'))
                    clause(
                        `CONVERT TO CHARACTER SET ${charset}${collate ? ` COLLATE ${collate}` : ''}`,
                        hazards,
                    );
            }
            if (from.comment === table.comment) return;
            const text = ({ comment }: Table) =>
                comment ? `COMMENT ${quoteText(comment, 'postgres')}` : 'no comment';
            reportSetting(text(from), text(table));
            if (d === 'mysql') clause(`COMMENT=${quoteText(table.comment, d)}`);
            else putComment('TABLE', q(table.name), table.comment);
        }

        function planColumnNames() {
            const byName = new Map(table.columns.map((column) => [key(column.name), column]));
            const indexes = from.rules.filter(
                (rule) => rule.kind !== 'Check' && usesExpression(rule),
            );
            const inUse = new Set(
                [
                    ...from.columns.map(({ generated }) => generated ?? []),
                    ...indexes.flatMap(({ parts }) => parts),
                ].flatMap((list) => list.filter(isNameTok).map((token) => key(token.name))),
            );
            for (const [to, old] of renames.columns.get(name) ?? []) {
                const column = byName.get(to);
                if (!column) continue;
                const path = `${where}.${old}`;
                const isUsed = d === 'mysql' && inUse.has(to);
                const hazards = [
                    renameNote(path),
                    ...(isUsed
                        ? [
                              fails(
                                  `MySQL can’t rename ${path} while a generated column or an index expression uses it.`,
                              ),
                          ]
                        : []),
                ];
                const line = `~ ${path} → ${where}.${column.name}`;
                reportColumn('changed', column, { from: old, to: column.name }, line, hazards);
                put(
                    'renameColumns',
                    `${alter(table)} RENAME COLUMN ${q(old)} TO ${q(column.name)}`,
                    hazards,
                );
            }
        }

        function planSequenceNames() {
            for (const { a: old, b: column } of pair.kept) {
                const isMoved =
                    renames.tables.has(name) || renames.columns.get(name)?.has(key(column.name));
                const isNumbered = old.auto && column.auto;
                if (!isMoved || !isNumbered || old.sequence === column.sequence) continue;
                put(
                    'renameColumns',
                    `ALTER SEQUENCE ${q(old.sequence)} RENAME TO ${q(lastPart(column.sequence))}`,
                );
                old.sequence = column.sequence;
            }
        }

        function removeColumn(column: Column) {
            const path = `${where}.${column.name}`;
            const hazards = column.generated
                ? []
                : [loses(`The column ${path} and its values are deleted.`)];
            const text = describe(column);
            reportColumn('removed', column, { from: text }, `− ${path}: ${text}`, hazards);
            const sql = `DROP COLUMN ${q(column.name)}`;
            clause(sql, hazards);
            if (d === 'postgres')
                put(
                    column.generated ? 'dropGenerated' : 'dropColumns',
                    `${alter(table)} ${sql}`,
                    hazards,
                );
        }

        function addColumn(column: Column) {
            const path = `${where}.${column.name}`;
            const hazards = addHazards(table, column);
            const text = describe(column);
            reportColumn('added', column, { to: text }, `+ ${path}: ${text}`, hazards);
            const isConstant = (column.fallback ?? []).every(
                ({ kind, up }) =>
                    kind === 'text' || kind === 'number' || /^(?:[-+]|TRUE|FALSE)$/.test(up),
            );
            needsRebuild ||=
                column.pk ||
                !isConstant ||
                (column.notNull && !column.fallback) ||
                column.storage === 'STORED';
            const sql = `ADD COLUMN ${columnSql(column, d)}`;
            clause(sql, hazards);
            if (d !== 'postgres') return;
            put(
                column.generated ? 'addGenerated' : 'addColumns',
                `${alter(table)} ${sql}`,
                hazards,
            );
            putCounter(column);
            if (column.comment)
                putComment('COLUMN', `${q(table.name)}.${q(column.name)}`, column.comment);
        }

        function changeColumn(old: Column, column: Column, differs: boolean[]) {
            const isRemade = pair.remade.has(key(column.name));
            const isRebuilt = isEnumOf(column, rebuiltEnums);
            const isChanged = differs.some(Boolean);
            if (!isChanged && !isRebuilt && !isRemade) return;
            const path = `${where}.${column.name}`;
            const isTighter =
                differs[ASPECT.notNull] && column.notNull && !column.generated && !old.generated;
            const typeRisks =
                differs[ASPECT.type] && !isRemade ? typeHazards(table, old, column) : [];
            const nullRisks = isTighter
                ? [fails(`A row with no value in ${path} stops the change. Fill it first.`)]
                : [];
            const lostRisks =
                isRemade && !(old.generated && column.generated)
                    ? [
                          loses(
                              column.generated
                                  ? `The values in ${path} are replaced by calculated ones.`
                                  : `The calculated values in ${path} are deleted.`,
                          ),
                      ]
                    : [];
            const isResorted =
                (d !== 'postgres' && differs[ASPECT.collate]) ||
                column.typeKey === 'citext' ||
                typeRisks.some(({ risk }) => risk === 'Deletes data');
            const hazards = [
                ...typeRisks,
                ...nullRisks,
                ...lostRisks,
                ...(differs[ASPECT.charset] ? charsetHazards(path, column.charset) : []),
                ...(isResorted ? keptKeys(pair, (one) => key(one) === key(column.name)) : []),
            ];
            if (isChanged) {
                const textOf = (one: Column, host: Table) =>
                    aspectsOf(one, host, d)
                        .filter((_, at) => differs[at])
                        .map(([, text]) => text)
                        .join(' ');
                const [had, has] = [textOf(old, from), textOf(column, table)];
                const line = `~ ${path}: ${had} → ${has}`;
                reportColumn('changed', column, { from: had, to: has }, line, hazards);
            }
            if (d !== 'postgres') {
                if (isRemade) clause(`DROP COLUMN ${q(column.name)}`);
                clause(`${isRemade ? 'ADD' : 'MODIFY'} COLUMN ${columnSql(column, d)}`, hazards);
                return;
            }
            const sql = q(column.name);
            const hasComment = isRemade ? column.comment : differs[ASPECT.comment];
            if (hasComment) putComment('COLUMN', `${q(table.name)}.${sql}`, column.comment);
            if (isRemade) {
                put('dropGenerated', `${alter(table)} DROP COLUMN ${sql}`, lostRisks);
                put('addGenerated', `${alter(table)} ADD COLUMN ${columnSql(column, d)}`);
                return;
            }
            const edit = (text: string, risks: Hazard[] = []) =>
                put('columns', `${alter(table)} ALTER COLUMN ${sql} ${text}`, risks);
            const isAutoNew = differs[ASPECT.auto];
            const isStillIdentity = isIdentity(old) && isIdentity(column);
            const isStillSerial = old.auto === 'serial' && column.auto === 'serial';
            const steps = column.counter.filter((text, at) => text !== old.counter[at]);
            if (differs[ASPECT.generated])
                put('dropGenerated', `${alter(table)} ALTER COLUMN ${sql} DROP EXPRESSION`);
            if (isAutoNew && isStillSerial)
                put('comments', `ALTER SEQUENCE ${q(old.sequence)} ${steps.join(' ')}`);
            else if (isAutoNew && old.auto === 'serial') {
                edit('DROP DEFAULT');
                put('columns', `DROP SEQUENCE ${q(old.sequence)}`);
            } else if (isAutoNew && isIdentity(old))
                edit(
                    isStillIdentity
                        ? [
                              `SET GENERATED ${column.auto}`,
                              ...steps.map((text) => `SET ${text}`),
                          ].join(' ')
                        : 'DROP IDENTITY',
                );
            const array = column.type.endsWith('[]') ? '[]' : '';
            const using = isRebuilt
                ? ` USING ${sql}::text${array}::${column.type}`
                : usingSql(sql, old.type, column.type, d);
            const isRetyped = isRebuilt || differs[ASPECT.type];
            const isReset = old.fallback && pair.retyped.has(key(column.name));
            if (isReset || (differs[ASPECT.fallback] && old.fallback)) edit('DROP DEFAULT');
            if (isRetyped || differs[ASPECT.collate]) {
                const collate =
                    column.collate || (differs[ASPECT.collate] && !isRetyped ? '"default"' : '');
                edit(
                    `TYPE ${column.type}${collate && ` COLLATE ${collate}`}${isRetyped ? using : ''}`,
                    hazards.filter((one) => !nullRisks.includes(one)),
                );
                if (isRetyped && column.auto === 'serial' && !isAutoNew)
                    put('columns', `ALTER SEQUENCE ${q(old.sequence)} AS ${column.type}`);
            }
            if (column.fallback && (isReset || differs[ASPECT.fallback]))
                edit(`SET DEFAULT ${render(column.fallback)}`);
            if (differs[ASPECT.notNull])
                edit(`${column.notNull ? 'SET' : 'DROP'} NOT NULL`, nullRisks);
            if (!isAutoNew || !column.auto || isStillIdentity || isStillSerial) return;
            const isSerial = column.auto === 'serial';
            const sequence = quoteText(q(column.sequence), d);
            if (isSerial) {
                put(
                    'columns',
                    `CREATE SEQUENCE ${q(column.sequence)} AS ${column.type} OWNED BY ${q(table.name)}.${sql}`,
                );
                edit(`SET DEFAULT nextval(${sequence}::regclass)`);
                putCounter(column);
            } else edit(`ADD ${autoText(column)}`);
            const counter = isSerial
                ? sequence
                : `pg_get_serial_sequence(${quoteText(q(table.name), d)}, ${quoteText(column.name, d)})`;
            put(
                'columns',
                `SELECT setval(${counter}, COALESCE((SELECT max(${sql}) FROM ${q(table.name)}), 0) + 1, false)`,
            );
        }

        function reportRule(
            kind: SchemaChange['kind'],
            rule: Rule,
            old?: Rule,
            hazards: Hazard[] = [],
        ) {
            const what = rule.kind === 'Exclude' ? 'Index' : rule.kind;
            const body = (one: Rule) => `${one.isUnique ? 'UNIQUE ' : ''}${ruleBody(one, d)}`;
            const isRename = old && ruleKey(old, d) === ruleKey(rule, d);
            const was = isRename ? old.name : body(old ?? rule);
            const now = isRename ? rule.name : body(rule);
            const sign = kind === 'added' ? '+' : kind === 'removed' ? '−' : '~';
            const text = old ? `${was} → ${now}` : now;
            report(
                {
                    kind,
                    what,
                    table: where,
                    name: rule.name,
                    ...(kind === 'added' ? {} : { from: was }),
                    ...(kind === 'removed' ? {} : { to: now }),
                    line: `${sign} ${what} ${isRename ? old.name : rule.name} on ${where}: ${text}`,
                },
                hazards,
            );
        }

        function drop(rule: Rule) {
            const isKey = rule.kind !== 'Foreign key' && rule.kind !== 'Check';
            if (d === 'mysql' && isKey)
                clauses.unshift(
                    rule.kind === 'Primary key' ? 'DROP PRIMARY KEY' : `DROP INDEX ${q(rule.name)}`,
                );
            else if (d !== 'sqlite') dropRule(from, rule);
            else if (rule.kind === 'Index') put('dropRules', `DROP INDEX ${q(rule.name)}`);
        }

        function make(rule: Rule, hazards: Hazard[] = []) {
            if (rule.kind === 'Index' && d !== 'mysql') indexes.push({ rule, hazards });
            if (d === 'sqlite') {
                if (rule.kind !== 'Index') clauseHazards.push(...hazards);
            } else if (rule.kind === 'Foreign key')
                put('keys', `${alter(table)} ADD ${ruleSql(rule, d, true)}`, hazards);
            else if (d === 'mysql') clause(`ADD ${ruleSql(rule, d, true)}`, hazards);
            else if (rule.kind === 'Index') put('indexes', indexSql(rule, table.name, d), hazards);
            else put('rules', `${alter(table)} ADD ${ruleSql(rule, d, true)}`, hazards);
        }

        function planRules() {
            for (const rule of rules.removed) {
                if (rule.isImplied) {
                    const isLeft = partColumns(rule).every((one) => columnOf(table, one, d));
                    if (!isLeft) continue;
                    notes.add(
                        `The index “${rule.name}” that MySQL made for a foreign key stays on ${where}.`,
                    );
                    continue;
                }
                reportRule('removed', rule);
                drop(rule);
            }
            for (const [old, rule] of rules.changed) {
                const hazards = ruleHazards(pair, rule, old);
                reportRule('changed', rule, old, hazards);
                drop(old);
                make(rule, hazards);
            }
            const automatic = rules.same.filter(
                ([old, rule]) =>
                    d === 'postgres' && !old.isNamed && !rule.isNamed && old.name !== rule.name,
            );
            for (const [old, rule] of [...rules.renamed, ...automatic]) {
                if (old.isNamed || rule.isNamed) reportRule('changed', rule, old);
                const isIndex = rule.kind === 'Index' || (d === 'mysql' && rule.kind === 'Unique');
                const canRename =
                    !isTouched(pair, rule) && (d === 'postgres' || (d === 'mysql' && isIndex));
                if (!canRename) {
                    drop(old);
                    make(rule);
                } else if (d === 'mysql') clause(`RENAME INDEX ${q(old.name)} TO ${q(rule.name)}`);
                else
                    ruleRenames.push({
                        table,
                        home:
                            rule.kind === 'Foreign key' || rule.kind === 'Check' ? `${name} ` : '',
                        from: old.name,
                        to: rule.name,
                        isIndex,
                    });
            }
            const newNames = new Set(renames.columns.get(name)?.keys() ?? []);
            for (const [old, rule] of rules.same) {
                const isBlocked =
                    d === 'mysql' && rule.kind === 'Check' && mentions(rule, newNames, d);
                const isDone =
                    d === 'sqlite' || old.isImplied || automatic.some(([one]) => one === old);
                if (isDone || !(isBlocked || isTouched(pair, rule))) continue;
                drop(old);
                make({
                    ...rule,
                    name: old.name,
                    isNamed: rule.kind !== 'Primary key' || d !== 'mysql',
                });
            }
            for (const rule of rules.added) {
                const hazards = ruleHazards(pair, rule);
                reportRule('added', rule, undefined, hazards);
                make(rule, hazards);
            }
        }

        function isCounted({ columns }: Table) {
            return columns.some(({ auto }) => auto);
        }

        function finishSqlite() {
            if (!needsRebuild) {
                for (const sql of clauses) put('columns', `${alter(table)} ${sql}`);
                for (const { rule, hazards } of indexes)
                    put('indexes', indexSql(rule, table.name, d), hazards);
                return;
            }
            let spare = `new_${table.name}`;
            while (a.tables.has(key(spare)) || b.tables.has(key(spare))) spare = `new_${spare}`;
            const copied = pair.kept
                .filter((one) => !one.b.generated)
                .map((one) => q(one.b.name))
                .join(', ');
            put('columns', tableSql(table, [], d, spare), clauseHazards);
            if (copied)
                put(
                    'columns',
                    `INSERT INTO ${q(spare)} (${copied}) SELECT ${copied} FROM ${q(table.name)}`,
                );
            if (isCounted(from) && isCounted(table)) {
                const [old, now] = [quoteText(table.name, d), quoteText(spare, d)];
                put('columns', `DELETE FROM sqlite_sequence WHERE name = ${now}`);
                put(
                    'columns',
                    `INSERT INTO sqlite_sequence (name, seq) SELECT ${now}, seq FROM sqlite_sequence WHERE name = ${old}`,
                );
            }
            put('columns', `DROP TABLE ${q(table.name)}`);
            put('columns', 'PRAGMA legacy_alter_table = ON');
            put('columns', `ALTER TABLE ${q(spare)} RENAME TO ${q(table.name)}`);
            put('columns', 'PRAGMA legacy_alter_table = OFF');
            for (const rule of table.rules)
                if (rule.kind === 'Index')
                    put(
                        'indexes',
                        indexSql(rule, table.name, d),
                        indexes.find((one) => one.rule === rule)?.hazards,
                    );
            if (before.hasTriggers)
                notes.add(
                    `Triggers on ${where} are deleted when the table is rebuilt. Create them again after the migration.`,
                );
        }
    }

    function planViews() {
        const word = (view: View) => (view.isMaterialized ? 'MATERIALIZED VIEW' : 'VIEW');
        for (const [name, view] of [...a.views].reverse())
            if (redone.has(name)) put('dropViews', `DROP ${word(view)} ${q(view.name)}`);
        for (const [key, view] of a.views) {
            const name = shown(view.name);
            if (!b.views.has(key))
                report({ kind: 'removed', what: 'View', name, line: `− View ${name}` });
        }
        for (const [key, view] of b.views) {
            const old = a.views.get(key);
            const name = shown(view.name);
            const [from, to] = [render(old?.body ?? []), render(view.body)];
            if (!old) report({ kind: 'added', what: 'View', name, to, line: `+ View ${name}` });
            else if (viewKey(old) !== viewKey(view)) {
                const line = `~ View ${name}: ${from} → ${to}`;
                report({ kind: 'changed', what: 'View', name, from, to, line });
            }
            const rules = matchRules(old?.rules ?? [], view.rules, d);
            const moved = [...rules.changed, ...rules.renamed];
            const dropped = [...rules.removed, ...moved.map(([one]) => one)];
            const made = [...rules.added, ...moved.map(([, one]) => one)];
            const reportIndex = (kind: 'added' | 'removed', rule: Rule) =>
                report({
                    kind,
                    what: 'Index',
                    table: name,
                    name: rule.name,
                    line: `${kind === 'added' ? '+' : '−'} Index ${rule.name} on ${name}: ${ruleBody(rule, d)}`,
                });
            if (old) for (const rule of dropped) reportIndex('removed', rule);
            if (old) for (const rule of made) reportIndex('added', rule);
            if (redone.has(key)) {
                put('views', `CREATE ${word(view)} ${q(view.name)} ${render(view.body, true)}`);
                for (const rule of view.rules) put('views', indexSql(rule, view.name, d));
                continue;
            }
            for (const rule of dropped)
                put('dropRules', `DROP INDEX ${q(beforeLast(view.name) + rule.name)}`);
            for (const rule of made) put('indexes', indexSql(rule, view.name, d));
        }
    }
}

const NO_WAY_BACK = '-- Deleted data doesn’t come back: this restores only the structure.';
const ENUMS_FIRST = '-- A new enum value can’t be used until it is committed, so these come first.';
const STOP_FIRST =
    '-- Stop at the first error (sqlite3 -bail). Going on after a failed copy would delete the rows.';
const NO_GROUP = '-- MySQL can’t undo these changes as one group: make a backup first.';

function script({ changes, steps, enumSteps }: ReturnType<typeof planChanges>, d: Dialect) {
    if (!changes.length) return [];
    const block = (list: string[]) => (list.length ? ['BEGIN;', ...list, 'COMMIT;'] : []);
    if (d === 'mysql') return [NO_GROUP, ...steps];
    if (d === 'postgres')
        return [...(enumSteps.length ? [ENUMS_FIRST] : []), ...block(enumSteps), ...block(steps)];
    const copies = steps.some((step) => step.startsWith('INSERT INTO '));
    return [
        ...(copies ? [STOP_FIRST] : []),
        'PRAGMA foreign_keys = OFF;',
        ...block([...steps, 'PRAGMA foreign_key_check;']),
        'PRAGMA foreign_keys = ON;',
    ];
}

const options = z.object({
    dialect: z
        .enum(DIALECTS)
        .default('postgres')
        .describe('The database both schemas are for: the migration is written for it'),
    renames: z
        .boolean()
        .default(true)
        .describe(
            'Read a removed and an added column or table that match as a rename, which keeps the data',
        ),
});

function compareSchemas(
    input: ComparePair,
    { dialect: d, renames }: z.infer<typeof options>,
): SchemaComparison {
    const a = readSchema(input.a, d, 0);
    const b = readSchema(input.b, d, 1);
    const uncompared = new Map([...a.skipped, ...b.skipped]);
    for (const [name] of uncompared) {
        a.tables.delete(name);
        b.tables.delete(name);
    }
    const { there, back } = renames
        ? findRenames(a, b, d)
        : { there: noRenames(), back: noRenames() };
    const plan = planChanges(a, b, d, there, back);
    const { changes } = plan;
    const migration = script(plan, d).join('\n');
    const losesData = changes.some(({ risk }) => risk === 'Deletes data');
    const undo = script(planChanges(b, a, d, back, there), d);
    const lines = changes.map(({ line }) => line).join('\n');
    const notes = [
        ...new Set([
            ...plan.notes,
            ...(losesData
                ? ['The way back restores the structure. Deleted data doesn’t come back.']
                : []),
            ...[...uncompared.values()]
                .filter(Boolean)
                .map(
                    (name) =>
                        `The table ${name} wasn’t compared, because its columns aren’t written out in the script.`,
                ),
            ...a.notes,
            ...b.notes,
        ]),
    ];
    return {
        identical: !changes.length,
        count: changes.length,
        changes,
        migration,
        rollback: [...(losesData ? [NO_WAY_BACK] : []), ...undo].join('\n'),
        notes,
        report: changes.length
            ? `${lines}\n\n${migration}`
            : [
                  notes.length ? 'No differences found.' : 'The two schemas are the same.',
                  ...notes,
              ].join('\n'),
    };
}

export const schemaCompare = defineTool<typeof options, ComparePair, SchemaComparison>({
    id: 'schema-compare',
    description:
        'Compare two database schemas written as CREATE TABLE scripts (a is the schema you have, b the one you want): every added, removed and changed table, column, key, check, index, enum and view, how risky each change is, and the SQL that turns a into b and back.',
    input: 'json',
    output: 'json',
    options,
    run: (input, chosen) => {
        if (!isPair(input))
            throw new ToolError(
                'Two schemas needed',
                'Send "input" as an object with "a" (the schema you have) and "b" (the schema you want).',
            );
        if (!input.a.trim() && !input.b.trim())
            throw new ToolError(
                'Nothing to compare',
                'Paste the CREATE TABLE statements you have and the ones you want.',
            );
        return compareSchemas(input, chosen);
    },
    summary: ({ count, changes }) => {
        if (!count) return ['No differences'];
        const risky = changes.filter(({ risk }) => risk !== 'Safe').length;
        return [countOf(count, 'change'), ...(risky ? [countOf(risky, 'risky change')] : [])];
    },
    downloads: ['SQL'],
    emailText: ({ report }) => report,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'sql', slug: 'compare' },
    examples: [
        {
            input: {
                a: 'CREATE TABLE orders (\n    id serial PRIMARY KEY,\n    total numeric(8,2) NOT NULL,\n    note text\n);',
                b: 'CREATE TABLE orders (\n    id serial PRIMARY KEY,\n    total numeric(12,2) NOT NULL,\n    paid boolean NOT NULL DEFAULT false\n);\nCREATE INDEX orders_paid_idx ON orders (paid);',
            },
            options: {},
            result: {
                identical: false,
                count: 4,
                changes: [
                    {
                        kind: 'removed',
                        what: 'Column',
                        table: 'orders',
                        name: 'note',
                        from: 'text',
                        risk: 'Deletes data',
                        note: 'The column orders.note and its values are deleted.',
                        line: '− orders.note: text',
                    },
                    {
                        kind: 'changed',
                        what: 'Column',
                        table: 'orders',
                        name: 'total',
                        from: 'numeric(8,2)',
                        to: 'numeric(12,2)',
                        risk: 'Safe',
                        line: '~ orders.total: numeric(8,2) → numeric(12,2)',
                    },
                    {
                        kind: 'added',
                        what: 'Column',
                        table: 'orders',
                        name: 'paid',
                        to: 'boolean NOT NULL DEFAULT false',
                        risk: 'Safe',
                        line: '+ orders.paid: boolean NOT NULL DEFAULT false',
                    },
                    {
                        kind: 'added',
                        what: 'Index',
                        table: 'orders',
                        name: 'orders_paid_idx',
                        to: '(paid)',
                        risk: 'Safe',
                        line: '+ Index orders_paid_idx on orders: (paid)',
                    },
                ],
                migration:
                    'BEGIN;\n-- Deletes data: The column orders.note and its values are deleted.\nALTER TABLE orders DROP COLUMN note;\nALTER TABLE orders ALTER COLUMN total TYPE numeric(12,2);\nALTER TABLE orders ADD COLUMN paid boolean NOT NULL DEFAULT false;\nCREATE INDEX orders_paid_idx ON orders (paid);\nCOMMIT;',
                rollback:
                    '-- Deleted data doesn’t come back: this restores only the structure.\nBEGIN;\nDROP INDEX orders_paid_idx;\n-- Deletes data: The column orders.paid and its values are deleted.\nALTER TABLE orders DROP COLUMN paid;\n-- May fail: A value in orders.total that doesn’t fit numeric(8,2) stops the change.\nALTER TABLE orders ALTER COLUMN total TYPE numeric(8,2);\nALTER TABLE orders ADD COLUMN note text;\nCOMMIT;',
                notes: ['The way back restores the structure. Deleted data doesn’t come back.'],
                report: '− orders.note: text\n~ orders.total: numeric(8,2) → numeric(12,2)\n+ orders.paid: boolean NOT NULL DEFAULT false\n+ Index orders_paid_idx on orders: (paid)\n\nBEGIN;\n-- Deletes data: The column orders.note and its values are deleted.\nALTER TABLE orders DROP COLUMN note;\nALTER TABLE orders ALTER COLUMN total TYPE numeric(12,2);\nALTER TABLE orders ADD COLUMN paid boolean NOT NULL DEFAULT false;\nCREATE INDEX orders_paid_idx ON orders (paid);\nCOMMIT;',
            },
        },
        {
            input: {
                a: 'CREATE TABLE users (id integer PRIMARY KEY, name text);',
                b: 'CREATE TABLE users (id integer PRIMARY KEY, full_name text);',
            },
            options: {
                dialect: 'sqlite',
            },
            result: {
                identical: false,
                count: 1,
                changes: [
                    {
                        kind: 'changed',
                        what: 'Column',
                        table: 'users',
                        name: 'full_name',
                        from: 'name',
                        to: 'full_name',
                        risk: 'Safe',
                        note: 'Read as a rename of users.name. If it is something new, turn off Find renames.',
                        line: '~ users.name → users.full_name',
                    },
                ],
                migration:
                    'PRAGMA foreign_keys = OFF;\nBEGIN;\nALTER TABLE users RENAME COLUMN name TO full_name;\nPRAGMA foreign_key_check;\nCOMMIT;\nPRAGMA foreign_keys = ON;',
                rollback:
                    'PRAGMA foreign_keys = OFF;\nBEGIN;\nALTER TABLE users RENAME COLUMN full_name TO name;\nPRAGMA foreign_key_check;\nCOMMIT;\nPRAGMA foreign_keys = ON;',
                notes: [],
                report: '~ users.name → users.full_name\n\nPRAGMA foreign_keys = OFF;\nBEGIN;\nALTER TABLE users RENAME COLUMN name TO full_name;\nPRAGMA foreign_key_check;\nCOMMIT;\nPRAGMA foreign_keys = ON;',
            },
        },
    ],
});
