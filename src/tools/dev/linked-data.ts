import { z } from 'zod';

import { csvLine } from '@/lib/csv-table';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { sqlName, sqlText } from '@/tools/dev/sql-data';
import { DIALECTS, readSchema, sourceKind, toSql, type Dialect } from '@/tools/diagram/schema';

const MOST_ROWS = 50_000;
const MOST_CELLS = 1_500_000;
const BATCH = 500;
const TRIES = 200;

type Token = {
    kind: 'word' | 'name' | 'text' | 'number' | 'mark';
    text: string;
    at: number;
    end: number;
};
type Single = string | number | boolean;
type Value = Single | null | Single[];
type Random = () => number;

const ESCAPED = String.raw`'[^'\\]*(?:(?:\\[\s\S]|'')[^'\\]*)*'`;
const tokenPattern = (isMysql: boolean) =>
    new RegExp(
        [
            String.raw`\s+|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`,
            ...(isMysql ? [String.raw`#[^\n]*`] : [String.raw`\$(?:\w*)\$[\s\S]*?\$\w*\$`]),
            `(${isMysql ? '[nN]?' : '[eE]'}${ESCAPED})`,
            `(${isMysql ? '(?!)' : "[nN]?'[^']*(?:''[^']*)*'"})`,
            '`([^`]*)`|"((?:[^"]|"")*)"',
            String.raw`\[(?![\d\s,]*\])([^[\]\n'"]{1,128})\]`,
            String.raw`([\p{L}_@#][\p{L}\p{N}_$#@]*)`,
            String.raw`(\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|\.\d+)`,
            String.raw`(::|<=>|<>|!=|<=|>=|\|\||!?~{1,2}\*?|[^\s])`,
        ].join('|'),
        'gu',
    );

function tokensOf(source: string, isMysql: boolean) {
    const list: Token[] = [];
    for (const match of source.matchAll(tokenPattern(isMysql))) {
        const [all, escaped, text, tick, quoted, square, word, number, mark] = match;
        const at = match.index;
        const add = (kind: Token['kind'], value: string) =>
            list.push({ kind, text: value, at, end: at + all.length });
        const inside = (value: string) => value.slice(value.indexOf("'") + 1, -1);
        if (escaped)
            add(
                'text',
                inside(escaped).replace(/''|\\([^%_])/g, (_all, one) => one ?? "'"),
            );
        else if (text) add('text', inside(text).replace(/''/g, "'"));
        else if (tick ?? square) add('name', (tick ?? square).trim());
        else if (quoted) add('name', quoted.replace(/""/g, '"'));
        else if (word) add('word', word);
        else if (number) add('number', number);
        else if (mark) add('mark', mark);
    }
    return list;
}

const isWord = (token: Token | undefined, ...words: string[]) =>
    token?.kind === 'word' && words.includes(token.text.toUpperCase());
const isMark = (token: Token | undefined, text: string) =>
    token?.kind === 'mark' && token.text === text;
const isName = (token: Token | undefined) => token?.kind === 'word' || token?.kind === 'name';

function closing(list: Token[], open: number) {
    if (!isMark(list[open], '(')) return -1;
    let depth = 0;
    for (let at = open; at < list.length; at++) {
        if (isMark(list[at], '(')) depth += 1;
        if (isMark(list[at], ')') && --depth === 0) return at;
    }
    return list.length;
}

function splitParts(list: Token[]) {
    const parts: Token[][] = [[]];
    let depth = 0;
    for (const token of list) {
        if (isMark(token, '(') || isMark(token, '[')) depth += 1;
        if (isMark(token, ')') || isMark(token, ']')) depth -= 1;
        if (!depth && isMark(token, ',')) parts.push([]);
        else parts.at(-1)?.push(token);
    }
    return parts;
}

type Node = { op: string; args: Node[]; value?: Value; name?: string };

const UNKNOWN = new Error('This part of the rule isn’t known');
const TODAY = '2026-12-31';
const COMPARE = new Set(['=', '<>', '!=', '<', '<=', '>', '>=', '<=>']);
const FLIPPED: Record<string, string> = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' };
const NOW = /^(?:now|current_timestamp|getdate|sysdatetime|sysdate|systimestamp|localtimestamp)$/i;
const LENGTH = /^(?:length|char_length|character_length|len|octet_length|lengthb)$/;

const constantOf = (value: Value): Node => ({ op: 'value', args: [], value });

function readRule(list: Token[], self?: string): Node {
    let at = 0;
    let depth = 0;
    const word = (...words: string[]) => isWord(list[at], ...words) && Boolean(++at);
    const mark = (text: string) => isMark(list[at], text) && Boolean(++at);
    const need = (found: boolean) => {
        if (!found) throw UNKNOWN;
    };
    const several = (end: string) => {
        const args: Node[] = [];
        if (mark(end)) return args;
        do args.push(either());
        while (mark(','));
        need(mark(end));
        return args;
    };
    const chain = (op: string, next: () => Node, joint: string): Node => {
        const args = [next()];
        while (word(joint)) args.push(next());
        return args.length === 1 ? args[0] : { op, args };
    };
    function either(): Node {
        need(++depth < 100);
        const node = chain('or', () => chain('and', negated, 'AND'), 'OR');
        depth -= 1;
        return node;
    }
    function negated(): Node {
        let isNot = false;
        while (word('NOT')) isNot = !isNot;
        return isNot ? { op: 'not', args: [compared()] } : compared();
    }
    function compared(): Node {
        const left = sum();
        const sign = list[at]?.kind === 'mark' ? list[at].text : '';
        const denied = (isNot: boolean, node: Node): Node =>
            isNot ? { op: 'not', args: [node] } : node;
        if (COMPARE.has(sign)) {
            at += 1;
            if (word('ANY')) {
                need(mark('('));
                const right = either();
                need(mark(')') && right.op === 'list' && sign === '=');
                return { op: 'in', args: [left, ...right.args] };
            }
            return { op: sign === '!=' ? '<>' : sign === '<=>' ? '=' : sign, args: [left, sum()] };
        }
        if (/^!?~{1,2}\*?$/.test(sign)) {
            at += 1;
            const kind = sign.includes('~~') ? 'like' : 'match';
            const op = sign.endsWith('*') ? `i${kind}` : kind;
            return denied(sign.startsWith('!'), { op, args: [left, sum()] });
        }
        if (word('IS')) {
            const isNot = word('NOT');
            const op = word('NULL')
                ? 'isnull'
                : word('TRUE')
                  ? 'istrue'
                  : word('JSON')
                    ? 'json_valid'
                    : '';
            need(op !== '');
            return denied(isNot, { op, args: [left] });
        }
        const isNot = word('NOT');
        if (word('IN')) {
            need(mark('('));
            return denied(isNot, { op: 'in', args: [left, ...several(')')] });
        }
        if (word('BETWEEN')) {
            const low = sum();
            need(word('AND'));
            return denied(isNot, {
                op: 'and',
                args: [
                    { op: '>=', args: [left, low] },
                    { op: '<=', args: [left, sum()] },
                ],
            });
        }
        if (word('LIKE')) return denied(isNot, { op: 'like', args: [left, sum()] });
        if (word('ILIKE')) return denied(isNot, { op: 'ilike', args: [left, sum()] });
        if (word('REGEXP', 'RLIKE')) return denied(isNot, { op: 'imatch', args: [left, sum()] });
        need(!isNot);
        return left;
    }
    function joined(next: () => Node, signs: string[]) {
        let node = next();
        for (let count = 0; signs.some((sign) => isMark(list[at], sign)); count++) {
            need(count < 100);
            const op = list[at++].text;
            node = { op, args: [node, next()] };
        }
        return node;
    }
    function sum() {
        return joined(() => joined(cast, ['*', '/', '%']), ['+', '-', '||']);
    }
    function cast(): Node {
        const node = single();
        while (mark('::') || word('COLLATE')) {
            at += 1;
            while (word('VARYING', 'PRECISION', 'WITH', 'WITHOUT', 'TIME', 'ZONE'));
            if (isMark(list[at], '(')) at = closing(list, at) + 1;
            while (mark('[')) need(mark(']'));
        }
        return node;
    }
    function single(): Node {
        const token = list[at++] as Token | undefined;
        if (!token) throw UNKNOWN;
        if (isMark(token, '-')) {
            need(++depth < 100);
            const node: Node = { op: 'minus', args: [cast()] };
            depth -= 1;
            return node;
        }
        if (isMark(token, '(')) {
            const node = either();
            if (mark(',')) return { op: 'list', args: [node, ...several(')')] };
            need(mark(')'));
            return node;
        }
        if (token.kind === 'text') return constantOf(token.text);
        if (token.kind === 'number') return constantOf(Number(token.text));
        if (!isName(token)) throw UNKNOWN;
        if (token.kind === 'word') {
            if (isWord(token, 'NULL')) return constantOf(null);
            if (isWord(token, 'TRUE', 'FALSE')) return constantOf(token.text.length === 4);
            if (isWord(token, 'ARRAY')) {
                need(mark('['));
                return { op: 'list', args: several(']') };
            }
            if (isWord(token, 'DATE', 'TIMESTAMP') && list[at]?.kind === 'text') return cast();
            const isDay = isWord(token, 'CURRENT_DATE', 'CURDATE');
            if (isDay || NOW.test(token.text)) {
                if (mark('(')) need(mark(')'));
                return constantOf(isDay ? TODAY : `${TODAY} 00:00:00`);
            }
            need(!isWord(token, 'CASE', 'INTERVAL', 'EXISTS', 'SELECT', 'CAST', 'EXTRACT'));
        }
        if (mark('(')) return { op: token.text.toLowerCase(), args: several(')') };
        let name = token.text;
        while (mark('.')) name = list[at++]?.text ?? '';
        name = name.toLowerCase();
        return { op: 'column', args: [], name: self && name === 'value' ? self : name };
    }
    const node = either();
    need(at >= list.length);
    return node;
}

const BRANCHED = /\((?:([-_., ])|\\([-_.]))([^()]*)\)[*+]/g;

function matches(text: string, source: string, flags: string) {
    const flat = source
        .replaceAll('(?:', '(')
        .replace(
            BRANCHED,
            (all, plain: string | undefined, escaped: string | undefined, rest: string) =>
                rest.replace(/(?<=\w)-(?=\w)/g, '').includes(plain ?? escaped ?? '') ? all : '',
        );
    if (/\([^)]*[*+{][^)]*\)[*+{]/.test(flat)) throw UNKNOWN;
    if ((flat.match(/[*+]|,\}/g)?.length ?? 0) > 5 || text.length > 200) throw UNKNOWN;
    try {
        return new RegExp(source, flags).test(text);
    } catch {
        throw UNKNOWN;
    }
}

const likePattern = (pattern: string) =>
    `^${pattern
        .replace(/[.*+?^${}()|\\]/g, '\\$&')
        .replace(/%+/g, '[^]*')
        .replace(/_/g, '[^]')}$`;

const numeric = (value: Value) => (value === null || Array.isArray(value) ? NaN : Number(value));

function order(left: Value, right: Value) {
    if (typeof left === 'string' && typeof right === 'string')
        return left < right ? -1 : left > right ? 1 : 0;
    const gap = numeric(left) - numeric(right);
    if (Number.isNaN(gap)) throw UNKNOWN;
    return gap;
}

const isJson = (value: Value) => {
    try {
        JSON.parse(String(value));
        return true;
    } catch {
        return false;
    }
};

const isDay = (value: Value): value is string => /^\d{4}-\d\d-\d\d$/.test(String(value));
const daysTo = (value: string) => Date.parse(value) / 86_400_000;
const sizeOf = (value: Value) => (Array.isArray(value) ? value.length : NaN);
const jsonType = (value: Value) => {
    if (!isJson(value)) return null;
    const read: unknown = JSON.parse(String(value));
    return Array.isArray(read) ? 'array' : typeof read;
};

const FUNCTIONS: Record<string, (...values: Value[]) => Value> = {
    minus: (value) => -numeric(value),
    '+': (a, b) => numeric(a) + numeric(b),
    '-': (a, b) => (isDay(a) && isDay(b) ? daysTo(a) - daysTo(b) : numeric(a) - numeric(b)),
    '*': (a, b) => numeric(a) * numeric(b),
    '/': (a, b) => numeric(a) / numeric(b),
    '%': (a, b) => numeric(a) % numeric(b),
    mod: (a, b) => numeric(a) % numeric(b),
    '||': (a, b) => `${String(a)}${String(b)}`,
    abs: (value) => Math.abs(numeric(value)),
    floor: (value) => Math.floor(numeric(value)),
    ceil: (value) => Math.ceil(numeric(value)),
    round: (value, places = 0) => Number(numeric(value).toFixed(numeric(places))),
    lower: (value) => String(value).toLowerCase(),
    upper: (value) => String(value).toUpperCase(),
    trim: (value) => String(value).trim(),
    btrim: (value) => String(value).trim(),
    array_length: sizeOf,
    cardinality: sizeOf,
    json_typeof: jsonType,
    jsonb_typeof: jsonType,
    json_valid: isJson,
    isjson: isJson,
    like: (value, pattern) => matches(String(value), likePattern(String(pattern)), ''),
    ilike: (value, pattern) => matches(String(value), likePattern(String(pattern)), 'i'),
    match: (value, pattern) => matches(String(value), String(pattern), ''),
    imatch: (value, pattern) => matches(String(value), String(pattern), 'i'),
    regexp_like: (value, pattern) => matches(String(value), String(pattern), ''),
};

type Read = (name: string) => Value;

function valueOf(node: Node, read: Read): Value {
    const { op, args } = node;
    if (op === 'value') return node.value ?? null;
    if (op === 'column') return read(node.name ?? '');
    if (op === 'and' || op === 'or') {
        const stop = op === 'or';
        let result: Value = !stop;
        for (const arg of args) {
            const value = valueOf(arg, read);
            if (value === null) result = null;
            else if (Boolean(numeric(value)) === stop) return stop;
        }
        return result;
    }
    if (op === 'in') {
        const wanted = valueOf(args[0], read);
        const isSame = (arg: Node) => {
            const value = valueOf(arg, read);
            return value !== null && wanted !== null && !order(wanted, value);
        };
        return wanted === null ? null : args.some((arg, at) => at > 0 && isSame(arg));
    }
    const values = args.map((arg) => valueOf(arg, read));
    if (op === 'isnull') return values[0] === null;
    if (op === 'num_nulls') return values.filter((value) => value === null).length;
    if (op === 'num_nonnulls') return values.filter((value) => value !== null).length;
    if (op === 'coalesce') return values.find((value) => value !== null) ?? null;
    if (op === 'istrue') return values[0] === true || values[0] === 1;
    if (values.some((value) => value === null)) return null;
    if (op === 'not') return !numeric(values[0]);
    if (COMPARE.has(op)) {
        const gap = order(values[0], values[1]);
        if (op === '=') return gap === 0;
        if (op === '<>') return gap !== 0;
        return (op.startsWith('<') ? gap < 0 : gap > 0) || (op.endsWith('=') && gap === 0);
    }
    if (LENGTH.test(op)) return Array.from(String(values[0])).length;
    if (!Object.hasOwn(FUNCTIONS, op)) throw UNKNOWN;
    return FUNCTIONS[op](...values);
}

const columnsIn = (node: Node): string[] =>
    node.op === 'column' ? [node.name ?? ''] : node.args.flatMap(columnsIn);
const conjuncts = (node: Node): Node[] =>
    node.op === 'and' ? node.args.flatMap(conjuncts) : [node];

type Kind =
    | 'int'
    | 'decimal'
    | 'bool'
    | 'text'
    | 'date'
    | 'datetime'
    | 'time'
    | 'year'
    | 'interval'
    | 'json'
    | 'uuid'
    | 'bytes'
    | 'fixed'
    | 'unknown';

type Column = {
    name: string;
    isQuoted: boolean;
    type: Token[];
    kind: Kind;
    base: string;
    most: number;
    least: number;
    low?: number | string;
    high?: number | string;
    limit: number;
    scale: number;
    isArray: boolean;
    values?: Single[];
    mentioned: Single[];
    isRequired: boolean;
    isOmitted: boolean;
    isTarget?: boolean;
    madeFrom?: string[];
    identity?: 'ALWAYS' | 'BY DEFAULT' | 'BY DEFAULT ON NULL';
    sequence?: string;
    fallback?: Token[];
    alias?: string;
    pattern?: string;
};
type Key = { names: string[]; columns: number[]; isStrict?: boolean; where?: Token[]; test?: Node };
type Link = {
    names: string[];
    toName: string;
    targetNames: string[];
    columns: number[];
    to: Table;
    targets: number[];
    isLater: boolean;
};
type Check = {
    tokens: Token[];
    self?: string;
    node?: Node;
    isSkipped: boolean;
    isMissed?: boolean;
};
type Row = { cells: Value[]; since: number; story: Story };
type Table = {
    name: string;
    path: Token[];
    columns: Column[];
    places: Map<string, number>;
    primary: string[];
    keys: Key[];
    links: Link[];
    checks: Check[];
    rows: Row[];
};
type Domain = { type: Token[]; checks: Token[][]; isRequired: boolean };

const nameOf = (path: Token[]) =>
    (path.length > 1 && /^(?:public|dbo)$/i.test(path.at(-2)?.text ?? '') ? path.slice(-1) : path)
        .map(({ text }) => text)
        .join('.');

function pathAt(list: Token[], start: number): [Token[], number] {
    const path: Token[] = [];
    let at = start;
    while (isName(list[at])) {
        path.push(list[at++]);
        if (!isMark(list[at], '.')) break;
        at += 1;
    }
    return [path, at];
}

const AFTER_TYPE = new Set(
    'CONSTRAINT PRIMARY UNIQUE NOT NULL DEFAULT REFERENCES CHECK GENERATED AUTO_INCREMENT AUTOINCREMENT IDENTITY COMMENT COLLATE ON AS KEY ENCODE COMPRESSION STORAGE ROWGUIDCOL SPARSE PERSISTED STORED VIRTUAL VISIBLE INVISIBLE ENABLE DISABLE'.split(
        ' ',
    ),
);
const endsType = (token: Token) =>
    token.kind === 'word' && AFTER_TYPE.has(token.text.toUpperCase());

const lowerNames = (list: Token[]) => list.filter(isName).map(({ text }) => text.toLowerCase());

const isStrict = (list: Token[]) =>
    list.some((token, at) => isWord(token, 'NOT') && isWord(list[at + 1], 'DISTINCT'));

const namesIn = (list: Token[]) =>
    splitParts(list).flatMap((part) => (isName(part[0]) ? [part[0].text.toLowerCase()] : []));

const newColumn = (name: Token, type: Token[]): Column => ({
    name: name.text,
    isQuoted: name.kind === 'name',
    type,
    kind: 'unknown',
    base: '',
    most: Infinity,
    least: 0,
    limit: Infinity,
    scale: 0,
    isArray: false,
    mentioned: [],
    isRequired: false,
    isOmitted: false,
});

function addLink(table: Table, names: string[], list: Token[], from: number) {
    const [path, next] = pathAt(list, from);
    const close = isMark(list[next], '(') ? closing(list, next) : next - 1;
    table.links.push({
        names,
        toName: nameOf(path),
        targetNames: namesIn(list.slice(next + 1, close)),
        columns: [],
        to: table,
        targets: [],
        isLater: false,
    });
    return close + 1;
}

function readParts(table: Table, column: Column, list: Token[]) {
    const own = [column.name.toLowerCase()];
    for (let at = 0; at < list.length;) {
        const token = list[at++];
        if (isMark(token, '(')) at = closing(list, at - 1) + 1;
        else if (isWord(token, 'CONSTRAINT', 'COMMENT')) at += 1;
        else if (isWord(token, 'PRIMARY')) table.primary = own;
        else if (isWord(token, 'UNIQUE'))
            table.keys.push({ names: own, columns: [], isStrict: isStrict(list) });
        else if (isWord(token, 'NOT') && isWord(list[at], 'NULL')) {
            column.isRequired = true;
            at += 1;
        } else if (isWord(token, 'AUTO_INCREMENT', 'AUTOINCREMENT', 'IDENTITY'))
            column.identity ??= 'BY DEFAULT';
        else if (isWord(token, 'REFERENCES')) at = addLink(table, own, list, at);
        else if (isWord(token, 'CHECK') && isMark(list[at], '(')) {
            const end = closing(list, at);
            table.checks.push({ tokens: list.slice(at + 1, end), isSkipped: false });
            at = end + 1;
        } else if (isWord(token, 'DEFAULT')) {
            const start = at++;
            while (at < list.length && !endsType(list[at]))
                at = isMark(list[at], '(') ? closing(list, at) + 1 : at + 1;
            column.fallback = list.slice(start, at);
        } else if (isWord(token, 'GENERATED')) {
            const always = isWord(list[at], 'ALWAYS');
            while (at < list.length && !isWord(list[at], 'AS')) at += 1;
            const usual = isWord(list[at - 1], 'NULL') ? 'BY DEFAULT ON NULL' : 'BY DEFAULT';
            if (isWord(list[at + 1], 'IDENTITY')) column.identity = always ? 'ALWAYS' : usual;
            else {
                column.isOmitted = true;
                column.madeFrom = lowerNames(list.slice(at));
            }
            at += 2;
        } else if (isWord(token, 'AS')) {
            column.isOmitted = true;
            column.madeFrom = lowerNames(list.slice(at));
        }
    }
}

function readItem(table: Table, whole: Token[]) {
    let list = whole;
    const drop = (count: number) => {
        list = list.slice(count);
    };
    if (isWord(list[0], 'WITH')) drop(2);
    if (isWord(list[0], 'ADD')) drop(1);
    if (isWord(list[0], 'CONSTRAINT')) drop(2);
    const open = list.findIndex((token) => isMark(token, '('));
    const group = open > 0 ? list.slice(open + 1, closing(list, open)) : [];
    const takesColumns = open > 0 && open < 5 && group[0]?.kind !== 'number';
    const [first] = list;
    if (isWord(first, 'PRIMARY')) table.primary = namesIn(group);
    else if (isWord(first, 'UNIQUE')) {
        if (takesColumns)
            table.keys.push({ names: namesIn(group), columns: [], isStrict: isStrict(list) });
    } else if (isWord(first, 'FOREIGN')) {
        const at = list.findIndex((token) => isWord(token, 'REFERENCES'));
        if (at > 0) addLink(table, namesIn(group), list, at + 1);
    } else if (isWord(first, 'CHECK', 'EXCLUDE'))
        table.checks.push({ tokens: isWord(first, 'CHECK') ? group : list, isSkipped: false });
    else if (
        isWord(first, 'LIKE', 'PERIOD', 'DEFAULT') ||
        (isWord(first, 'KEY', 'INDEX', 'FULLTEXT', 'SPATIAL') && takesColumns)
    )
        return;
    else {
        if (isWord(first, 'COLUMN')) drop(1);
        if (isWord(list[0], 'IF') && isWord(list[1], 'NOT')) drop(3);
        if (!isName(list[0])) return;
        let end = 1;
        while (end < list.length && !endsType(list[end]))
            end = isMark(list[end], '(') ? closing(list, end) + 1 : end + 1;
        const made = newColumn(list[0], list.slice(1, end));
        const name = made.name.toLowerCase();
        const known = table.places.get(name);
        table.places.set(name, known ?? table.columns.length);
        table.columns[known ?? table.columns.length] = made;
        readParts(table, made, list.slice(end));
    }
}

const NOT_COLUMN = ['CONSTRAINT', 'PRIMARY', 'FOREIGN', 'INDEX', 'KEY', 'CHECK', 'PARTITION'];

function copyColumns(from: Table, table: Table, isWhole: boolean) {
    for (const column of from.columns) {
        const name = column.name.toLowerCase();
        if (table.places.has(name)) continue;
        table.places.set(name, table.columns.length);
        table.columns.push({
            ...column,
            mentioned: [],
            isRequired: column.isRequired || from.primary.includes(name),
        });
    }
    if (isWhole) table.checks.push(...from.checks.map((check) => ({ ...check })));
}

const placeColumns = (table: Table) => {
    table.places = new Map(table.columns.map((column, at) => [column.name.toLowerCase(), at]));
};

function dropColumn(table: Table, name: string) {
    const place = table.places.get(name);
    if (place === undefined) return;
    table.columns.splice(place, 1);
    placeColumns(table);
    if (table.primary.includes(name)) table.primary = [];
    table.keys = table.keys.filter(({ names }) => !names.includes(name));
    table.links = table.links.filter(({ names }) => !names.includes(name));
    table.checks = table.checks.filter(
        ({ tokens }) => !tokens.some((token) => isName(token) && token.text.toLowerCase() === name),
    );
}

function renameColumn(tables: Table[], table: Table, name: string, to: Token) {
    const place = table.places.get(name);
    if (place === undefined) return;
    const next = to.text.toLowerCase();
    const swap = (names: string[]) => names.map((one) => (one === name ? next : one));
    Object.assign(table.columns[place], { name: to.text, isQuoted: to.kind === 'name' });
    placeColumns(table);
    table.primary = swap(table.primary);
    for (const key of table.keys) key.names = swap(key.names);
    for (const link of table.links) link.names = swap(link.names);
    for (const check of table.checks)
        check.tokens = check.tokens.map((token) =>
            isName(token) && token.text.toLowerCase() === name ? { ...token, text: next } : token,
        );
    for (const { links } of tables)
        for (const link of links)
            if (link.toName.toLowerCase() === table.name.toLowerCase())
                link.targetNames = swap(link.targetNames);
}

function alterColumn(table: Table, column: Column, list: Token[]) {
    const from = list.findIndex((token) => isWord(token, 'TYPE'));
    if (isWord(list[0], 'DROP')) {
        if (isWord(list[1], 'NOT')) column.isRequired = false;
        if (isWord(list[1], 'DEFAULT')) column.fallback = undefined;
    } else if (from < 0 && isWord(list[0], 'SET', 'ADD')) readParts(table, column, list.slice(1));
    else if (list.length > from + 1 && !isWord(list[0], 'RESTART')) {
        const type = list.slice(from + 1);
        const end = type.findIndex((token) => endsType(token) || isWord(token, 'USING', 'NULL'));
        column.type = end < 0 ? type : type.slice(0, end);
        if (end > 0 && !isWord(type[end], 'USING')) readParts(table, column, type.slice(end));
    }
}

function alterTable(tables: Table[], table: Table, list: Token[]) {
    let isDropping = false;
    for (const part of splitParts(list)) {
        const at = isWord(part[1], 'COLUMN') ? 2 : 1;
        const name = part.at(at)?.text.toLowerCase() ?? '';
        const isDropped: boolean = isDropping && part.length === 1;
        isDropping = isDropped || (isWord(part[0], 'DROP') && at === 2);
        if (isDropped) dropColumn(table, part[0].text.toLowerCase());
        else if (isWord(part[0], 'DROP')) {
            const own = isWord(part[at], 'IF') ? at + 2 : at;
            if (at === 2 || !isWord(part[1], ...NOT_COLUMN))
                dropColumn(table, part.at(own)?.text.toLowerCase() ?? '');
        } else if (isWord(part[0], 'RENAME')) {
            if (isWord(part[at + 1], 'TO') && isName(part[at + 2]))
                renameColumn(tables, table, name, part[at + 2]);
        } else if (isWord(part[0], 'CHANGE')) {
            if (isName(part[at + 1])) renameColumn(tables, table, name, part[at + 1]);
            readItem(table, part.slice(at + 1));
        } else if (isWord(part[0], 'ALTER')) {
            const place = table.places.get(name);
            if (place !== undefined) alterColumn(table, table.columns[place], part.slice(at + 1));
        } else if (isWord(part[0], 'ADD') && isMark(part[1], '('))
            for (const item of splitParts(part.slice(2, closing(part, 1)))) readItem(table, item);
        else if (isWord(part[0], 'MODIFY')) readItem(table, part.slice(1));
        else if (isWord(part[0], 'ADD', 'WITH')) readItem(table, part);
    }
}

const noTables = () =>
    new ToolError(
        'No tables found',
        'Paste CREATE TABLE statements, DBML, or a Mermaid ER diagram.',
    );
const BEFORE_TABLE = 'OR REPLACE GLOBAL LOCAL TEMPORARY TEMP UNLOGGED PRIVATE'.split(' ');

function readTables(source: string, dialect: Dialect) {
    const list = tokensOf(source, dialect === 'mysql');
    const tables: Table[] = [];
    const byName = new Map<string, Table>();
    const enums = new Map<string, string[]>();
    const domains = new Map<string, Domain>();
    const skip = (from: number, ...words: string[]) => {
        let at = from;
        while (isWord(list[at], ...words)) at += 1;
        return at;
    };
    const statementEnd = (from: number) => {
        let at = from;
        for (let depth = 0; at < list.length; at++) {
            if (isMark(list[at], '(')) depth += 1;
            if (isMark(list[at], ')')) depth -= 1;
            if (depth > 0) continue;
            if (isMark(list[at], ';') || isWord(list[at], 'GO', 'CREATE')) break;
            if (isWord(list[at], 'ALTER') && isWord(list[at + 1], 'TABLE')) break;
        }
        return at;
    };
    const readIndex = (statement: Token[]) => {
        const on = statement.findIndex((token) => isWord(token, 'ON'));
        const [path, next] = pathAt(statement, on + (isWord(statement[on + 1], 'ONLY') ? 2 : 1));
        const open = isWord(statement[next], 'USING') ? next + 2 : next;
        const close = closing(statement, open);
        const table = byName.get(nameOf(path).toLowerCase());
        if (!table || close < 0) return;
        const from = statement.findIndex((token, at) => at > close && isWord(token, 'WHERE'));
        table.keys.push({
            isStrict: isStrict(statement),
            names: statement
                .slice(open, close)
                .map(({ text }) => text.toLowerCase())
                .filter((name) => table.places.has(name)),
            columns: [],
            ...(from < 0 ? {} : { where: statement.slice(from + 1) }),
        });
    };
    const readType = (statement: Token[]) => {
        const [path, next] = pathAt(statement, 1);
        const rest = statement.slice(isWord(statement[next], 'AS') ? next + 1 : next);
        const name = nameOf(path.filter((one) => !isWord(one, 'AS'))).toLowerCase();
        if (isWord(rest[0], 'ENUM'))
            enums.set(
                name,
                rest.filter(({ kind }) => kind === 'text').map(({ text }) => text),
            );
        else if (isWord(statement[0], 'DOMAIN')) {
            const stop = rest.findIndex(endsType);
            domains.set(name, {
                type: stop < 0 ? rest : rest.slice(0, stop),
                isRequired: rest.some(
                    (token, index) => isWord(token, 'NOT') && isWord(rest[index + 1], 'NULL'),
                ),
                checks: rest.flatMap((token, index) =>
                    isWord(token, 'CHECK') && isMark(rest[index + 1], '(')
                        ? [rest.slice(index + 2, closing(rest, index + 1))]
                        : [],
                ),
            });
        }
    };
    const readTable = (at: number) => {
        const [path, open] = pathAt(list, skip(at, 'IF', 'NOT', 'EXISTS'));
        if (!path.length || !isMark(list[open], '(')) return at;
        const name = nameOf(path);
        const close = closing(list, open);
        if (close === list.length)
            throw new ToolError(
                `Table ${name} has no closing bracket`,
                'Add the missing “)” after its last column.',
            );
        if (byName.has(name.toLowerCase()))
            throw new ToolError(`Table ${name} is there twice`, 'Rename one.');
        const table: Table = {
            name,
            path,
            columns: [],
            places: new Map(),
            primary: [],
            keys: [],
            links: [],
            checks: [],
            rows: [],
        };
        if (isWord(list[close + 1], 'INHERITS') && closing(list, close + 2) > 0)
            for (const part of splitParts(list.slice(close + 3, closing(list, close + 2)))) {
                const from = byName.get(nameOf(pathAt(part, 0)[0]).toLowerCase());
                if (from) copyColumns(from, table, true);
            }
        for (const part of splitParts(list.slice(open + 1, close))) {
            const from = isWord(part[0], 'LIKE')
                ? byName.get(nameOf(pathAt(part, 1)[0]).toLowerCase())
                : undefined;
            if (from) {
                const isWhole = part.length > 2;
                copyColumns(from, table, isWhole);
                if (isWhole) table.primary = [...from.primary];
                if (isWhole) table.keys.push(...from.keys.map((key) => ({ ...key })));
            } else if (part.length) readItem(table, part);
        }
        tables.push(table);
        byName.set(name.toLowerCase(), table);
        return close;
    };
    const renameTable = (table: Table, to: Token[]) => {
        const old = table.name.toLowerCase();
        table.path = to.length > 1 ? to : [...table.path.slice(0, -1), ...to];
        table.name = nameOf(table.path);
        byName.delete(old);
        byName.set(table.name.toLowerCase(), table);
        for (const { links } of tables)
            for (const link of links)
                if (link.toName.toLowerCase() === old) link.toName = table.name;
    };
    for (let at = 0; at < list.length; at++) {
        if (isWord(list[at], 'ALTER') && isWord(list[at + 1], 'TABLE')) {
            const [path, next] = pathAt(list, skip(at + 2, 'ONLY', 'IF', 'EXISTS'));
            const end = statementEnd(next);
            const table = byName.get(nameOf(path).toLowerCase());
            const [to] = pathAt(list, next + 2);
            if (table && isWord(list[next], 'RENAME') && isWord(list[next + 1], 'TO') && to.length)
                renameTable(table, to);
            else if (table) alterTable(tables, table, list.slice(next, end));
            at = end - 1;
        } else if (isWord(list[at], 'DROP') && isWord(list[at + 1], 'TABLE')) {
            const end = statementEnd(at + 2);
            for (const part of splitParts(list.slice(skip(at + 2, 'IF', 'EXISTS'), end))) {
                const table = byName.get(nameOf(pathAt(part, 0)[0]).toLowerCase());
                if (!table) continue;
                byName.delete(table.name.toLowerCase());
                tables.splice(tables.indexOf(table), 1);
            }
            at = end - 1;
        } else if (isWord(list[at], 'CREATE')) {
            const what = skip(at + 1, ...BEFORE_TABLE);
            if (isWord(list[what], 'TABLE')) at = readTable(what + 1);
            else if (isWord(list[what], 'UNIQUE', 'TYPE', 'DOMAIN')) {
                const end = statementEnd(what);
                const statement = list.slice(what, end);
                if (isWord(list[what], 'UNIQUE')) readIndex(statement);
                else readType(statement);
                at = end - 1;
            }
        }
    }
    if (!tables.length) throw noTables();
    return { tables, byName, enums, domains };
}

const FIXED: Record<string, string> = {
    inet: '192.0.2.10',
    cidr: '10.1.0.0/16',
    macaddr: '08:00:2b:01:02:03',
    macaddr8: '08:00:2b:01:02:03:04:05',
    point: '(12.5,41.9)',
    tsvector: 'quiet garden',
    hstore: '"color"=>"blue"',
    ltree: 'top.books.travel',
    int4range: '[1,10)',
    int8range: '[1,10)',
    numrange: '[1.5,9.5)',
    daterange: '[2026-03-01,2026-03-08)',
    tsrange: '[2026-03-01 09:00,2026-03-01 11:00)',
    tstzrange: '[2026-03-01 09:00+00,2026-03-01 11:00+00)',
    xml: '<item>1</item>',
};
const INT_LIMITS: [RegExp, number][] = [
    [/^tiny/, 127],
    [/^(?:small|int2)/, 32_767],
    [/^medium/, 8_388_607],
    [/^(?:big|int8|serial8)/, Number.MAX_SAFE_INTEGER],
];
const INTEGERS =
    /^(?:(?:big|small|medium|tiny)?int(?:eger)?\d?|(?:big|small)?serial\d?|(?:pls|binary)_integer)\b/;
const FLAG = /^(?:is|has|can|allow|allows|enable|enabled|active|in_stock|verified|deleted)(?:_|$)/;

const snake = (name: string) =>
    name
        .replace(/([a-z\d])([A-Z])/g, '$1_$2')
        .replace(/[^\p{L}\p{N}]+/gu, '_')
        .toLowerCase();

type Guess = { low: number; high: number; isWhole?: boolean };

const GUESSES: [RegExp, number, number, boolean?][] = [
    [/population/, 20_000, 9_000_000, true],
    [/stock|inventory|on_hand|available|seats|capacity|attendees/, 10, 200, true],
    [/quantity|qty|^units?$/, 1, 5, true],
    [/salary|income|budget|revenue/, 30_000, 120_000],
    [/rate$|percent|pct|commission/, 1, 25],
    [/rating|score$|stars|priority|level|grade|difficulty/, 1, 5],
    [/discount/, 0, 5],
    [/(?:^|_)(?:tax|vat|shipping|fee|tip)(?:_|$)/, 1, 12],
    [/price|cost/, 5, 90],
    [/total|amount|balance|sum$|paid|credit|debit|payment/, 10, 500],
    [/(?:^|_)age$/, 18, 80, true],
    [/year/, 1990, 2026, true],
    [/month/, 1, 12, true],
    [/week/, 1, 52, true],
    [/(?:^|_)days?(?:_|$)/, 1, 28, true],
    [/hour/, 1, 12],
    [/minute|duration|runtime/, 5, 120, true],
    [/views|likes|clicks|visits|downloads|points|followers/, 0, 5000, true],
    [/(?:^|_)(?:count|num|attempts|pages)(?:_|$)/, 0, 200, true],
    [/weight|height|width|length|depth|distance|size/, 1, 60],
    [/temperature/, 5, 35],
    [/version|floor|position|sort|rank|sequence|line_no|ordinal|step/, 1, 9, true],
    [/(?:_ms|_seconds)$/, 5, 900, true],
    [/bytes/, 2_000, 900_000, true],
    [/employees|staff/, 10, 900, true],
];

function numberGuess(name: string): Guess | undefined {
    const found = GUESSES.find(([pattern]) => pattern.test(name));
    if (!found) return undefined;
    const [, low, high, isWhole] = found;
    const times = /cents|minor/.test(name) ? 100 : 1;
    return { low: low * times, high: high * times, isWhole };
}

function setKind(column: Column, dialect: Dialect, enums: Map<string, string[]>) {
    const { type } = column;
    const open = type.findIndex((token) => isMark(token, '('));
    const wordsOf = (list: Token[]) => list.filter(isName).map(({ text }) => text.toLowerCase());
    const inner = open < 0 ? [] : type.slice(open + 1, closing(type, open));
    const sizes = inner.filter(({ kind }) => kind === 'number').map(({ text }) => Number(text));
    const words = wordsOf(open < 0 ? type : type.slice(0, open));
    const base = words.join(' ');
    const name = snake(column.name);
    const isId = /(?:^|_)id$/.test(name);
    column.base = wordsOf(type).join(' ');
    column.isArray = type.some((token) => isMark(token, '[')) || /\barray$/.test(column.base);
    const labels = enums.get(words.join('.')) ?? enums.get(words.at(-1) ?? '');
    if (labels ?? /^(?:enum|set)$/.test(base)) {
        column.kind = 'text';
        column.values =
            labels ?? inner.filter(({ kind }) => kind === 'text').map(({ text }) => text);
        return;
    }
    const scaled = (digits: number, scale: number) => {
        column.scale = Math.max(0, scale);
        column.kind = scale > 0 ? 'decimal' : 'int';
        column.limit = Math.min(
            Number.MAX_SAFE_INTEGER,
            Number((10 ** (digits - scale) - 10 ** -scale).toFixed(column.scale)),
        );
    };
    const free = (guess = numberGuess(name)) => {
        column.kind = isId || guess?.isWhole ? 'int' : 'decimal';
        column.scale = column.kind === 'int' ? 0 : 2;
        column.limit = 1e9;
    };
    if (!base) {
        if (isId || numberGuess(name)) free();
        else column.kind = 'text';
    } else if (/^bool/.test(base) || (base === 'bit' && dialect !== 'postgres'))
        column.kind = 'bool';
    else if (/^(?:var)?bit/.test(base)) {
        column.kind = 'fixed';
        column.most = column.least = sizes[0] ?? 1;
    } else if (/^(?:timestamp|rowversion)$/.test(base) && dialect === 'mssql')
        column.isOmitted = true;
    else if (base === 'tinyint' && sizes[0] === 1) column.kind = 'bool';
    else if (INTEGERS.test(base)) {
        column.kind = 'int';
        column.limit = INT_LIMITS.find(([pattern]) => pattern.test(base))?.[1] ?? 2_147_483_647;
        if (/serial/.test(base)) column.identity ??= 'BY DEFAULT';
    } else if (/^(?:numeric|decimal|dec|number|fixed)\b/.test(base)) {
        if (sizes.length) scaled(sizes[0], sizes[1] ?? 0);
        else if (dialect === 'mysql' || dialect === 'mssql')
            scaled(dialect === 'mysql' ? 10 : 18, 0);
        else free();
        if (sizes[0] === 1 && FLAG.test(name)) column.kind = 'bool';
    } else if (/^(?:small)?money/.test(base)) scaled(base.startsWith('small') ? 7 : 12, 2);
    else if (/^(?:float|real|double|binary_(?:float|double))/.test(base)) {
        column.kind = 'decimal';
        column.scale = 2;
        column.limit = 100_000;
    } else if (/^(?:bytea|\w*blob|binary|varbinary|raw|long raw|image)/.test(base)) {
        column.kind = 'bytes';
        column.most = sizes[0] ?? 16;
        column.least = /^(?:binary|raw)/.test(base) ? column.most : 0;
    } else if (/char|text|clob|^(?:string|name|sysname|long)$/.test(base)) {
        column.kind = 'text';
        const isOne =
            /^(?:n?char|character)$/.test(base) ||
            (dialect === 'mssql' && !inner.length && /char/.test(base));
        column.most =
            sizes[0] ??
            (isOne
                ? 1
                : base === 'tinytext'
                  ? 255
                  : /^(?:name|sysname)$/.test(base)
                    ? 63
                    : Infinity);
    } else if (base === 'date') column.kind = 'date';
    else if (/^(?:datetime|timestamp|smalldatetime)/.test(base)) column.kind = 'datetime';
    else if (/^time/.test(base)) column.kind = 'time';
    else if (base === 'year') column.kind = 'year';
    else if (/^interval/.test(base)) column.kind = 'interval';
    else if (/^jsonb?$/.test(base)) column.kind = 'json';
    else if (/^(?:uuid|uniqueidentifier)$/.test(base)) column.kind = 'uuid';
    else if (Object.hasOwn(FIXED, base) && (base === 'xml' || dialect === 'postgres'))
        column.kind = 'fixed';
    else if (dialect === 'sqlite') column.kind = 'text';
    if (column.kind === 'int' && FLAG.test(name)) column.limit = 1;
}

function applyRule(table: Table, whole: Node, isSure: boolean) {
    const columnOf = (node: Node | undefined) =>
        node?.op === 'column'
            ? (table.columns[table.places.get(node.name ?? '') ?? -1] as Column | undefined)
            : undefined;
    const constant = (node: Node): Value | undefined =>
        columnsIn(node).length || node.op === 'list' ? undefined : valueOf(node, () => null);
    const limitLength = (column: Column, op: string, size: number) => {
        if (/^(?:>=?|=)$/.test(op))
            column.least = Math.max(column.least, size + (op === '>' ? 1 : 0));
        if (/^(?:<=?|=)$/.test(op))
            column.most = Math.min(column.most, size - (op === '<' ? 1 : 0));
    };
    const limitValue = (column: Column, op: string, value: number | string) => {
        const step = op.endsWith('=') ? 0 : 10 ** -column.scale;
        const edge = (away: number) =>
            typeof value === 'number' ? Number((value + away).toFixed(column.scale)) : value;
        if (op.startsWith('>')) {
            const low = edge(step);
            if (column.low === undefined || order(low, column.low) > 0) column.low = low;
        } else if (/^<=?$/.test(op)) {
            const high = edge(-step);
            if (column.high === undefined || order(high, column.high) < 0) column.high = high;
        }
    };
    const applyEither = (node: Node) => {
        const rest = node.args.filter((arg) => arg.op !== 'isnull');
        const names = new Set(rest.flatMap(columnsIn));
        const isList =
            rest.length > 1 &&
            names.size === 1 &&
            rest.every((arg) => /^(?:=|in)$/.test(arg.op) && columnOf(arg.args[0]));
        if (isList) {
            const args = [rest[0].args[0], ...rest.flatMap((arg) => arg.args.slice(1))];
            applyRule(table, { op: 'in', args }, isSure);
        } else
            for (const arg of rest)
                applyRule(table, arg, isSure && rest.length === 1 && names.size === 1);
    };
    for (const node of conjuncts(whole)) {
        const [left, right] = node.args as (Node | undefined)[];
        if (node.op === 'or') applyEither(node);
        else if (/^(?:i?match|regexp_like|i?like)$/.test(node.op) && right) {
            const column = columnOf(left);
            const value = constant(right);
            if (column && isSure && typeof value === 'string')
                column.pattern =
                    node.op.endsWith('ike') && node.op !== 'regexp_like'
                        ? likePattern(value)
                        : value;
        } else if (/^(?:json_valid|isjson)$/.test(node.op)) {
            const column = columnOf(left);
            if (column) column.kind = 'json';
        } else if (node.op === 'in') {
            const column = columnOf(left);
            const values = node.args
                .slice(1)
                .map(constant)
                .filter((value) => value !== undefined && value !== null) as Single[];
            if (!column) continue;
            if (isSure)
                column.values = column.values?.filter((one) => values.includes(one)) ?? values;
            else column.mentioned.push(...values);
        } else if (COMPARE.has(node.op) && left && right) {
            const isTurned = constant(left) !== undefined;
            const [side, other] = isTurned ? [right, left] : [left, right];
            const op = isTurned ? (FLIPPED[node.op] ?? node.op) : node.op;
            const value = constant(other);
            if (value === undefined || value === null || Array.isArray(value)) continue;
            if (/^(?:json_valid|isjson)$/.test(side.op)) applyRule(table, side, isSure);
            const measured = LENGTH.test(side.op) ? columnOf(side.args[0]) : undefined;
            const column = columnOf(side);
            if (measured && isSure) limitLength(measured, op, numeric(value));
            else if (column && op === '=') {
                if (isSure) column.values = [value];
                else column.mentioned.push(value);
            } else if (column && isSure && typeof value !== 'boolean')
                limitValue(column, op, value);
        }
    }
}

function placesOf(table: Table, names: string[]) {
    return names.map((name) => {
        const at = table.places.get(name);
        if (at === undefined)
            throw new ToolError(
                `${table.name} has no column ${name}`,
                'A key or reference uses it. Add the column, or correct the name.',
            );
        return at;
    });
}

function ruleText(check: Check, source: string) {
    const from = check.tokens[0]?.at ?? 0;
    const whole = source.slice(from, check.tokens.at(-1)?.end ?? from).replace(/\s+/g, ' ');
    return whole.length > 80 ? `${whole.slice(0, 80)}…` : whole;
}

function skipCheck(table: Table, check: Check, source: string, notes: string[]) {
    check.isSkipped = true;
    notes.push(
        `Some rows of ${table.name} may break its rule “${ruleText(check, source)}”: it is too complex to follow here.`,
    );
}

function noteEmptied(table: Table, source: string, notes: string[]) {
    for (const check of table.checks) {
        if (!check.isMissed || check.isSkipped || !check.node) continue;
        for (const index of placesOf(table, columnsIn(check.node)))
            if (table.rows.length && table.rows.every(({ cells }) => cells[index] === null))
                notes.push(
                    `${table.name}.${table.columns[index].name} stays empty in every row: no value was found that fits its rule “${ruleText(check, source)}”.`,
                );
    }
}

function resolve(source: string, dialect: Dialect, notes: string[]) {
    const { tables, byName, enums, domains } = readTables(source, dialect);
    const readColumn = (table: Table, column: Column) => {
        const words = column.type.filter(isName).map(({ text }) => text.toLowerCase());
        const domain = domains.get(words.join('.')) ?? domains.get(words.at(-1) ?? '');
        if (domain) {
            column.type = domain.type;
            column.alias = snake(words.at(-1) ?? '');
            const self = column.name.toLowerCase();
            column.isRequired ||= domain.isRequired;
            for (const tokens of domain.checks)
                table.checks.push({ tokens, self, isSkipped: false });
        }
        setKind(column, dialect, enums);
        if (isWord(column.fallback?.[0], 'NEXTVAL')) {
            column.identity ??= 'BY DEFAULT';
            column.sequence = column.fallback?.find(({ kind }) => kind === 'text')?.text;
        }
        if (column.kind !== 'unknown' || column.isOmitted) return;
        const type = column.type.map(({ text }) => text).join(' ');
        const where = `${table.name}.${column.name}`;
        if (column.isRequired && !column.fallback) {
            column.kind = 'text';
            notes.push(
                `The type ${type} of ${where} isn’t known here, so it is filled with text: check it before you use the rows.`,
            );
        } else {
            column.isOmitted = true;
            notes.push(`The type ${type} of ${where} isn’t known here, so it is left out.`);
        }
    };
    const readLink = (table: Table, link: Link) => {
        const to = byName.get(link.toName.toLowerCase());
        if (!link.toName)
            throw new ToolError(
                `A reference in ${table.name} names no table`,
                'Write the name of the table after REFERENCES.',
            );
        if (!to)
            throw new ToolError(
                `Table ${link.toName} isn’t defined`,
                'A reference points to it. Add the table, or correct the name.',
            );
        link.to = to;
        link.columns = placesOf(table, link.names);
        link.targets = placesOf(to, link.targetNames.length ? link.targetNames : to.primary);
        if (link.targets.length !== link.columns.length || !link.targets.length)
            throw new ToolError(
                `The reference from ${table.name} to ${to.name} doesn’t match`,
                `Name as many columns of ${to.name} as the reference has, or give ${to.name} a primary key.`,
            );
    };
    for (const table of tables) {
        for (const column of table.columns) readColumn(table, column);
        if (table.primary.length) table.keys.unshift({ names: table.primary, columns: [] });
        for (const key of table.keys) {
            const own = placesOf(table, key.names).flatMap((index) => {
                const { madeFrom = [] } = table.columns[index];
                const from = madeFrom.flatMap((name) => table.places.get(name) ?? []);
                return from.length ? from : [index];
            });
            key.columns = [...new Set(own)];
            if (key.where)
                try {
                    key.test = readRule(key.where);
                } catch {
                    key.test = undefined;
                }
        }
        table.keys = table.keys.filter(
            ({ columns }) =>
                columns.length && columns.every((index) => !table.columns[index].isOmitted),
        );
        for (const index of placesOf(table, table.primary)) table.columns[index].isRequired = true;
        for (const link of table.links) readLink(table, link);
        table.links.sort((a, b) => b.columns.length - a.columns.length);
        for (const check of table.checks) {
            try {
                check.node = readRule(check.tokens, check.self);
                placesOf(table, columnsIn(check.node));
                applyRule(table, check.node, true);
            } catch (error) {
                if (error !== UNKNOWN && !(error instanceof ToolError)) throw error;
                skipCheck(table, check, source, notes);
            }
        }
        for (const column of table.columns) {
            if (column.kind === 'bool') column.values = column.values?.map(Boolean);
            if (!column.values && column.mentioned.length && column.kind === 'text')
                column.values = [...new Set(column.mentioned)];
        }
    }
    for (const { columns, links } of tables)
        for (const link of links)
            link.columns.forEach((index, place) => {
                const target = link.to.columns[link.targets[place]];
                const { kind, scale } = target;
                target.isTarget = true;
                if (columns[index].kind === 'decimal')
                    Object.assign(columns[index], { kind, scale });
            });
    return tables;
}

function sortTables(tables: Table[], dialect: Dialect) {
    const canWait = (table: Table, link: Link) =>
        link.columns.some(
            (index) =>
                !table.columns[index].isRequired &&
                !(dialect === 'mssql' && table.keys.some(({ columns }) => columns.includes(index))),
        );
    const sorted: Table[] = [];
    const placed = new Set<Table>();
    const children = new Map<Table, Table[]>(tables.map((table) => [table, []]));
    for (const table of tables) for (const { to } of table.links) children.get(to)?.push(table);
    const blocking = (table: Table) =>
        table.links.filter((link) => !link.isLater && link.to !== table && !placed.has(link.to));
    const reaches = (from: Table, goal: Table) => {
        const seen = new Set([from]);
        for (const table of seen) {
            if (table === goal) return true;
            for (const link of blocking(table)) seen.add(link.to);
        }
        return false;
    };
    while (sorted.length < tables.length) {
        const ready = new Set(
            tables.filter((table) => !placed.has(table) && !blocking(table).length),
        );
        for (const table of ready) {
            sorted.push(table);
            placed.add(table);
            for (const child of children.get(table) ?? [])
                if (!placed.has(child) && !blocking(child).length) ready.add(child);
        }
        const waiting = tables.filter((table) => !placed.has(table));
        if (!waiting.length) break;
        const loops = waiting
            .map((table) => ({ table, links: blocking(table) }))
            .sort((a, b) => a.links.length - b.links.length)
            .flatMap(({ table, links }) => links.map((link) => ({ table, link })));
        const inLoop = ({ table, link }: (typeof loops)[number]) => reaches(link.to, table);
        const free = loops.find((one) => canWait(one.table, one.link) && inLoop(one));
        if (free) {
            for (const one of loops)
                if (one.table === free.table && canWait(one.table, one.link) && inLoop(one))
                    one.link.isLater = true;
        } else {
            const { table, link } = loops.find(inLoop) ?? loops[0];
            const empty = link.columns.find((index) => !table.columns[index].isRequired);
            throw new ToolError(
                `${table.name} and ${link.to.name} each need a row of the other first`,
                empty === undefined
                    ? `Let one reference between them be empty: remove NOT NULL from ${table.name}.${link.names[0]}, for example.`
                    : `SQL Server lets only one row be empty in the unique column ${table.name}.${table.columns[empty].name}: remove UNIQUE from it, for example.`,
            );
        }
    }
    return sorted;
}

const FIRST =
    'Ada Lena Kofi Mei Ravi Ana Ola Sun Omar Ines Yuki Tariq Nora Hugo Zara Ivan Leila Tomas Priya Emil Grace Mateo Aisha Finn'.split(
        ' ',
    );
const LAST =
    'Rahman Vogel Mensah Chen Iyer Silva Berg Li Haddad Costa Sato Aziz Novak Keller Okafor Moreau Rossi Walsh Patel Lind Ortega Kaya Dahl Mbeki'.split(
        ' ',
    );
type Place = [string, string, string, string, number, number, string, string, string];
const PLACES: Place[] = [
    [
        'Dhaka',
        'Bangladesh',
        'BD',
        'Dhaka Division',
        23.81,
        90.41,
        'Asia/Dhaka',
        'BDT',
        'Gazipur 24 90.42,Narayanganj 23.62 90.5',
    ],
    [
        'Munich',
        'Germany',
        'DE',
        'Bavaria',
        48.14,
        11.58,
        'Europe/Berlin',
        'EUR',
        'Nuremberg 49.45 11.08,Augsburg 48.37 10.9',
    ],
    [
        'Accra',
        'Ghana',
        'GH',
        'Greater Accra',
        5.6,
        -0.19,
        'Africa/Accra',
        'GHS',
        'Tema 5.67 -0.02,Ashaiman 5.69 -0.03',
    ],
    [
        'Osaka',
        'Japan',
        'JP',
        'Osaka',
        34.69,
        135.5,
        'Asia/Tokyo',
        'JPY',
        'Sakai 34.57 135.48,Toyonaka 34.78 135.47',
    ],
    [
        'Lisbon',
        'Portugal',
        'PT',
        'Lisbon',
        38.72,
        -9.14,
        'Europe/Lisbon',
        'EUR',
        'Sintra 38.8 -9.38,Cascais 38.7 -9.42',
    ],
    [
        'Stavanger',
        'Norway',
        'NO',
        'Rogaland',
        58.97,
        5.73,
        'Europe/Oslo',
        'NOK',
        'Sandnes 58.85 5.74,Haugesund 59.41 5.27',
    ],
    [
        'Chicago',
        'United States',
        'US',
        'Illinois',
        41.88,
        -87.63,
        'America/Chicago',
        'USD',
        'Springfield 39.78 -89.65,Peoria 40.69 -89.59',
    ],
    [
        'Toronto',
        'Canada',
        'CA',
        'Ontario',
        43.65,
        -79.38,
        'America/Toronto',
        'CAD',
        'Ottawa 45.42 -75.7,Hamilton 43.26 -79.87',
    ],
    [
        'Leeds',
        'United Kingdom',
        'GB',
        'England',
        53.8,
        -1.55,
        'Europe/London',
        'GBP',
        'Bristol 51.45 -2.59,York 53.96 -1.08',
    ],
    [
        'Lyon',
        'France',
        'FR',
        'Rhone',
        45.76,
        4.84,
        'Europe/Paris',
        'EUR',
        'Villeurbanne 45.77 4.88,Givors 45.59 4.77',
    ],
    [
        'Milan',
        'Italy',
        'IT',
        'Lombardy',
        45.46,
        9.19,
        'Europe/Rome',
        'EUR',
        'Bergamo 45.7 9.67,Brescia 45.54 10.21',
    ],
    [
        'Seville',
        'Spain',
        'ES',
        'Andalusia',
        37.39,
        -5.98,
        'Europe/Madrid',
        'EUR',
        'Malaga 36.72 -4.42,Granada 37.18 -3.6',
    ],
    [
        'Pune',
        'India',
        'IN',
        'Maharashtra',
        18.52,
        73.86,
        'Asia/Kolkata',
        'INR',
        'Mumbai 19.08 72.88,Nagpur 21.15 79.09',
    ],
    [
        'Perth',
        'Australia',
        'AU',
        'Western Australia',
        -31.95,
        115.86,
        'Australia/Perth',
        'AUD',
        'Albany -35.02 117.88,Broome -17.96 122.24',
    ],
    [
        'Lagos',
        'Nigeria',
        'NG',
        'Lagos State',
        6.52,
        3.38,
        'Africa/Lagos',
        'NGN',
        'Ikeja 6.6 3.35,Badagry 6.42 2.88',
    ],
    [
        'Thika',
        'Kenya',
        'KE',
        'Kiambu County',
        -1.03,
        37.07,
        'Africa/Nairobi',
        'KES',
        'Kiambu -1.17 36.84,Ruiru -1.15 36.96',
    ],
    [
        'Recife',
        'Brazil',
        'BR',
        'Pernambuco',
        -8.05,
        -34.88,
        'America/Recife',
        'BRL',
        'Olinda -8.01 -34.86,Caruaru -8.28 -35.98',
    ],
    [
        'Puebla',
        'Mexico',
        'MX',
        'Puebla',
        19.04,
        -98.21,
        'America/Mexico_City',
        'MXN',
        'Cholula 19.06 -98.3,Atlixco 18.91 -98.44',
    ],
    [
        'Busan',
        'South Korea',
        'KR',
        'Yeongnam',
        35.18,
        129.08,
        'Asia/Seoul',
        'KRW',
        'Daegu 35.87 128.6,Ulsan 35.54 129.31',
    ],
    [
        'Izmir',
        'Turkey',
        'TR',
        'Aegean',
        38.42,
        27.14,
        'Europe/Istanbul',
        'TRY',
        'Manisa 38.61 27.43,Aydin 37.85 27.84',
    ],
];
const FIRMS =
    'Northwind,Bluebird Labs,Kestrel Partners,Riverstone,Brightpath,Lumen Works,Oak and Field,Harbor Foods,Silverline,Meadow Press,Copper Mill,Tidewater'.split(
        ',',
    );
const PRODUCTS =
    'Desk lamp,Notebook,Water bottle,Backpack,Headphones,Mug,Wool scarf,Table clock,Garden gloves,Travel pillow,Phone stand,Picnic basket,Bike light,Tea kettle,Wall map,Canvas bag,Rain jacket,Chess set,Desk fan,Lunch box'.split(
        ',',
    );
const GROUPS =
    'Home,Travel,Books,Kitchen,Garden,Music,Sports,Office,Toys,Health,Outdoors,Art,Science,Games,Pets,Beauty,Shoes,Tools,Film,Food'.split(
        ',',
    );
const TEAMS =
    'Engineering,Sales,Support,Finance,Marketing,Design,Operations,Legal,Research,People'.split(
        ',',
    );
const ROLES = 'admin,editor,viewer,manager,owner,guest'.split(',');
const TITLES =
    'A walk by the river,The quiet garden,First steps,Notes from the road,Spring launch,City guide,Harbor review,The long summer,Small wins,A better morning,Winter plan,Open house,The paper boat,Fresh start,Night train,Two bridges'.split(
        ',',
    );
const JOBS = 'Engineer,Designer,Analyst,Nurse,Teacher,Chef,Accountant,Librarian'.split(',');
const STREETS = 'Mill Road,Lake Street,Station Lane,Park Avenue,Hill View,Garden Row'.split(',');
const SENTENCES = [
    'Works well and arrived on time.',
    'Please call before noon.',
    'Everything matched the plan.',
    'A few small details still need work.',
    'Simple to use and easy to clean.',
    'The team met again on Friday.',
    'Left with the front desk.',
    'It took less time than expected.',
];
const STATES: [RegExp, string][] = [
    [/order|purchase|cart/, 'pending,paid,shipped,delivered'],
    [/payment|invoice|refund|transaction/, 'paid,pending,failed'],
    [/task|ticket|issue|todo/, 'open,in progress,done'],
    [/post|article|page|book|course/, 'draft,published,archived'],
    [/shipment|delivery/, 'packed,in transit,delivered'],
    [/booking|reservation|appointment/, 'confirmed,pending,completed'],
    [/./, 'active,pending,archived'],
];
const PEOPLE =
    /^(?:user|customer|client|employee|person|people|member|author|student|teacher|doctor|patient|contact|staff|driver|guest|player|subscriber|lead|candidate|manager|agent|artist|instructor|owner|actor|director|account|profile|worker|buyer|seller|tenant)$/;
const FIRMLIKE =
    /^(?:company|organi[sz]ation|firm|supplier|vendor|brand|publisher|manufacturer|store|shop|partner|employer|carrier)$/;
const AREAS = /^(?:country|nation|state|region|province|city|town)$/;
const TOWN = /^(?:city|town)$/;
const GOODS = /^(?:product|item|good|part|equipment|variant)$/;

const statesOf = (subject: string) =>
    (STATES.find(([pattern]) => pattern.test(subject))?.[1] ?? '').split(',');
const singular = (word: string) =>
    word
        .replace(/ies$/, 'y')
        .replace(/(x|z|ch|sh|ss)es$/, '$1')
        .replace(/([^su])s$/, '$1');
const slugOf = (text: string) => text.toLowerCase().replace(/[^a-z\d]+/g, '-');

const subjectOf = (table: Table) =>
    singular(
        snake(table.name.split('.').at(-1) ?? '')
            .split('_')
            .at(-1) ?? '',
    );

type Story = {
    first: string;
    last: string;
    place: Place;
    firm: string;
    title: string;
    subject: string;
    index: number;
};

function townOf(place: Place, turn: number): Place {
    const towns = [`${place[0]} ${place[4]} ${place[5]}`, ...place[8].split(',')];
    const [name, ...point] = towns[turn % 3].split(' ');
    const town: Place = [...place];
    town[0] = `${['', 'New ', 'North ', 'South ', 'East ', 'West '][Math.floor(turn / 3) % 6]}${name}`;
    [town[4], town[5]] = point.map(Number);
    return town;
}

function storyOf(subject: string, index: number, offset: number, near?: Place, turn = 0): Story {
    const at = index + offset;
    const take = <T>(list: T[]) => list[at % list.length];
    const first = take(FIRST);
    const last = LAST[(at * 5 + Math.floor(at / 24)) % 24];
    const place = near ? (TOWN.test(subject) ? townOf(near, (at % 3) + turn) : near) : take(PLACES);
    const titles: [RegExp, string][] = [
        [PEOPLE, `${first} ${last}`],
        [FIRMLIKE, take(FIRMS)],
        [GOODS, take(PRODUCTS)],
        [/^(?:category|tag|genre|topic|collection)$/, take(GROUPS)],
        [/^(?:department|team|division)$/, take(TEAMS)],
        [/^(?:role|permission)$/, take(ROLES)],
        [TOWN, place[0]],
        [/^(?:country|nation)$/, place[1]],
        [/^(?:state|region|province)$/, place[3]],
        [/^currency$/, place[7]],
        [/^(?:warehouse|branch|office)$/, `${place[0]} ${subject}`],
        [/^/, take(TITLES)],
    ];
    const title = titles.find(([pattern]) => pattern.test(subject))?.[1] ?? '';
    return { first, last, place, firm: take(FIRMS), title, subject, index };
}

const DIGITS = '0123456789';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pickFrom = <T>(random: Random, list: readonly T[]) =>
    list[Math.floor(random() * list.length)];
const between = (random: Random, low: number, high: number) =>
    low + Math.floor(random() * (high - low + 1));
const drawn = (random: Random, letters: string, size: number) =>
    Array.from({ length: size }, () => letters[Math.floor(random() * letters.length)]).join('');
const hex = (random: Random, size: number) => drawn(random, `${DIGITS}abcdef`, size);
const uuid = (random: Random) =>
    `${hex(random, 8)}-${hex(random, 4)}-4${hex(random, 3)}-${drawn(random, '89ab', 1)}${hex(random, 3)}-${hex(random, 12)}`;

const PARTS =
    /\^|\$|(?:\[([^\]^][^\]]*)\]|\\([dw])|\\([^\w\s])|(\[\^\]|\.)|([^\\[\](){}*+?|.]))(?:\{(\d+)(?:,(\d*))?\}|([*+?]))?|([^])/g;

function sampleOf(pattern: string, random: Random) {
    let text = '';
    for (const match of pattern.matchAll(PARTS)) {
        const [, group, short, escaped, any, plain, least, most, sign, other] = match;
        if (other) return undefined;
        const letters = group
            ? group
                  .replace(/\\d/g, '0-9')
                  .replace(/\\(.)/g, '$1')
                  .replace(/(\w)-(\w)/g, (_all, from: string, to: string) => {
                      const first = from.charCodeAt(0);
                      const size = Math.max(0, to.charCodeAt(0) - first) + 1;
                      return Array.from({ length: size }, (_, step) =>
                          String.fromCharCode(first + step),
                      ).join('');
                  })
            : short === 'd'
              ? DIGITS
              : (escaped ?? plain ?? (any || short ? 'abcdefghjkmnpqrstuvwxyz' : ''));
        const low = least ? Number(least) : sign === '*' || sign === '?' ? 0 : 1;
        const high = least
            ? Number((most ?? least) || low + 4)
            : sign && sign !== '?'
              ? low + 4
              : 1;
        text += drawn(
            random,
            letters,
            letters ? between(random, low, Math.min(high, low + 20)) : 0,
        );
    }
    return text;
}

type Maker = (story: Story, random: Random, column: Column) => string;

const oneOf =
    (...list: string[]): Maker =>
    (_story, random) =>
        pickFrom(random, list);

const MAKERS: [RegExp, Maker][] = [
    [/^(?:first|given|fore)_?name$/, ({ first }) => first],
    [/^(?:last|family|sur)_?name$/, ({ last }) => last],
    [/^middle/, (_story, random) => drawn(random, LETTERS, 1)],
    [/e_?mail|^mail$/, ({ first, last }) => `${first}.${last}@example.com`.toLowerCase()],
    [/user_?name|^login$|handle|nick/, ({ first, last }) => `${first}.${last}`.toLowerCase()],
    [
        /phone|mobile|^tel|fax/,
        ({ index }, _random, { most }) => {
            const spread = (index * 7919 + 4217) % 78_900;
            const area = 201 + Math.floor(spread / 100);
            const end = String(spread % 100).padStart(2, '0');
            return most < 15 ? `${area}55501${end}` : `+1 ${area}-555-01${end}`;
        },
    ],
    [
        /^(?:full|display|contact|customer|recipient|holder)_?name$/,
        ({ first, last }) => `${first} ${last}`,
    ],
    [/(?:^|_)(?:city|town)(?:_|$)/, ({ place }) => place[0]],
    [
        /country|nationality/,
        ({ place }, _random, { most, least, name }) =>
            most < 4 || least === 2 || /code|iso/i.test(name) ? place[2] : place[1],
    ],
    [/time_?zone/, ({ place }) => place[6]],
    [/currency/, ({ place }) => place[7]],
    [/province|region|^state_name$/, ({ place }) => place[3]],
    [/zip|postal|postcode/, (_story, random) => String(between(random, 10_000, 99_999))],
    [/(?:address|line)_?(?:line_?)?2$/, (_story, random) => `Apt ${between(random, 1, 60)}`],
    [/mac_?address/, (_story, random) => `02:00:5e:00:53:${hex(random, 2)}`],
    [/(?:^|_)ip(?:_|$)/, (_story, random) => `192.0.2.${between(random, 1, 254)}`],
    [
        /street|address|^line_?1?$/,
        (_story, random) => `${between(random, 1, 200)} ${pickFrom(random, STREETS)}`,
    ],
    [
        /image|photo|avatar|logo|picture|thumb/,
        ({ title }) => `https://example.com/images/${slugOf(title)}.jpg`,
    ],
    [/url|website|link|homepage|^uri$/, ({ title }) => `https://example.com/${slugOf(title)}`],
    [/domain|host/, ({ title }) => `${slugOf(title)}.example.com`],
    [/slug|permalink/, ({ title }) => slugOf(title)],
    [/file_?name/, ({ title }) => `${slugOf(title)}.pdf`],
    [/path|(?:^|_)file(?:_|$)/, ({ title }) => `/files/${slugOf(title)}.pdf`],
    [/mime|content_type/, oneOf('image/png', 'application/pdf', 'text/plain')],
    [/user_?agent/, () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'],
    [/^key$|(?:setting|config|option)_key$/, ({ title }) => slugOf(title)],
    [
        /password|hash|digest|token|secret|api_?key|checksum|salt|signature/,
        (_story, random, { most }) => hex(random, Math.min(most, 64)),
    ],
    [/sku/, ({ index }) => `SKU-${String((index * 7919 + 30_211) % 100_000).padStart(5, '0')}`],
    [/barcode|^ean|^upc|isbn/, (_story, random) => `978${drawn(random, DIGITS, 10)}`],
    [/last_?(?:four|4)/, (_story, random) => String(between(random, 1000, 9999))],
    [/locale/, oneOf('en-US', 'en-GB', 'de-DE', 'fr-FR')],
    [/lang/, oneOf('en', 'de', 'fr', 'es')],
    [
        /gender|^sex$/,
        (_story, random, { most }) => pickFrom(random, most < 6 ? ['F', 'M'] : ['female', 'male']),
    ],
    [/colou?r/, oneOf('blue', 'green', 'red', 'black', 'white')],
    [/^size$/, oneOf('S', 'M', 'L', 'XL')],
    [/priority|severity/, oneOf('low', 'medium', 'high')],
    [/method|provider/, oneOf('card', 'cash', 'bank transfer')],
    [/^unit|_unit$/, oneOf('piece', 'box', 'kg')],
    [/version/, (_story, random) => `${between(random, 1, 4)}.${between(random, 0, 9)}.0`],
    [/grade/, oneOf('A', 'B', 'C')],
    [/status|^state$|stage/, ({ subject }, random) => pickFrom(random, statesOf(subject))],
    [/role/, oneOf(...ROLES)],
    [/department|team/, oneOf(...TEAMS)],
    [/job|position|occupation|profession/, oneOf(...JOBS)],
    [/company|organi[sz]ation|employer|vendor|supplier|brand|manufacturer/, ({ firm }) => firm],
    [/category|genre|topic|^tags?$/, oneOf(...GROUPS)],
    [/^(?:type|kind)$|_(?:type|kind)$/, oneOf('standard', 'basic', 'premium')],
    [/product|item/, oneOf(...PRODUCTS)],
    [
        /code|number|(?:^|_)(?:no|num|ref|reference|id)$|serial/,
        ({ subject, index, place }) =>
            subject === 'country'
                ? place[2]
                : subject === 'currency'
                  ? place[7]
                  : `${subject.slice(0, 3).toUpperCase()}-${1001 + index}`,
    ],
    [
        /body|content|article|biography|transcript/,
        (_story, random) => `${pickFrom(random, SENTENCES)} ${pickFrom(random, SENTENCES)}`,
    ],
    [
        /desc|summary|bio|about|note|comment|message|text|review|reason|feedback|remark|details/,
        oneOf(...SENTENCES),
    ],
    [
        /_by$|author|(?:sender|recipient|manager|teacher|driver|doctor|patient|instructor|artist)(?:_name)?$/,
        ({ first, last }) => `${first} ${last}`,
    ],
    [
        /title/,
        ({ subject, title }, random) => (PEOPLE.test(subject) ? pickFrom(random, JOBS) : title),
    ],
    [/name|label|subject|headline|caption/, ({ title }) => title],
    [/^/, oneOf(...TITLES)],
];

const ANYTHING = MAKERS.at(-1)?.[1];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.UTC(2026, 0, 5, 8);
const stamp = (time: number) => new Date(time).toISOString().slice(0, 19).replace('T', ' ');
const BORN = /birth|(?:^|_)dob$|born/;
const RARE = /delet|cancel|archiv|revok|refund|bann|suspend|terminat|reject|fail/;
const RANKS: [RegExp, number][] = [
    [/creat|register|join|signed_up|insert|placed|order(?:ed)?_|hire/, 0],
    [/start|from|begin|open|check_?in|depart/, 1],
    [/updat|modif|chang/, 3],
    [/end|until|_to$|due|expir|finish|clos|complet|check_?out|arriv|return|deliver/, 4],
    [RARE, 4],
];
const eventRank = (name: string) => RANKS.find(([pattern]) => pattern.test(name))?.[1] ?? 2;

const isTimed = (column: Column, name: string) =>
    !column.values &&
    !column.isArray &&
    !column.isOmitted &&
    !BORN.test(name) &&
    (column.kind === 'date' ||
        column.kind === 'datetime' ||
        (/(?:_at|_on|_date)$|^(?:date|timestamp)$/.test(name) &&
            ((column.kind === 'text' && column.most >= 10) ||
                (column.kind === 'int' && column.limit > 2e9))));

function domainOf(column: Column): Single[] | undefined {
    if (column.isArray) return undefined;
    if (column.values) return column.values;
    if (column.kind === 'bool') return [true, false];
    if (column.kind !== 'int') return undefined;
    const from = typeof column.low === 'number' ? column.low : 0;
    const to = Math.min(typeof column.high === 'number' ? column.high : Infinity, column.limit);
    const isListed = column.limit === 1 || typeof column.high === 'number';
    return isListed && to - from < 1000 && to >= from
        ? Array.from({ length: to - from + 1 }, (_, index) => from + index)
        : undefined;
}

type Combo = { parts: Link[]; lists: number[]; radices: number[]; size: number; step: number };

function comboOf(
    table: Table,
    key: Key,
    domains: (Single[] | undefined)[],
    countRows: (link: Link) => number,
): Combo | undefined {
    const parts = table.links
        .filter(
            (link) =>
                !link.isLater &&
                link.to !== table &&
                link.columns.every((index) => key.columns.includes(index)),
        )
        .sort((a, b) => countRows(b) - countRows(a));
    const covered = parts.flatMap((link) => link.columns);
    if (key.where ?? new Set(covered).size !== covered.length) return undefined;
    const lists = key.columns.filter((index) => !covered.includes(index));
    if (lists.some((index) => !domains[index])) return undefined;
    if (!parts.length && !key.isStrict && lists.some((index) => !table.columns[index].isRequired))
        return undefined;
    const radices = [...parts.map(countRows), ...lists.map((index) => domains[index]?.length ?? 0)];
    return { parts, lists, radices, size: radices.reduce((all, one) => all * one, 1), step: 1 };
}

const sharedFactor = (a: number, b: number): number => (b ? sharedFactor(b, a % b) : a);

const SPREAD = [0.618, 0.414, 0.732, 0.236];

type Plan = {
    table: Table;
    names: string[];
    subject: string;
    events: number[];
    status: number;
    stages: { index: number; place: number }[];
    states: Single[];
    makers: (Maker | undefined)[];
    guesses: (Guess | undefined)[];
    keyed: Set<number>;
    alone: Set<number>;
    domains: (Single[] | undefined)[];
    rules: { target: number; node: Node }[];
    pairs: { left: number; right: number; op: string }[];
    counters: number[];
    primaryId: number;
    used: Set<string>[];
    combo?: Combo;
    combos: number;
};

function planOf(table: Table): Plan {
    const names = table.columns.map(({ name }) => snake(name));
    const domains = table.columns.map(domainOf);
    const linked = new Set(table.links.flatMap(({ columns }) => columns));
    const at = (node: Node) => table.places.get(node.name ?? '') ?? -1;
    const rules: Plan['rules'] = [];
    const pairs: Plan['pairs'] = [];
    for (const check of table.checks) {
        if (check.isSkipped || !check.node) continue;
        for (const node of conjuncts(check.node)) {
            const [left, right] = node.args as (Node | undefined)[];
            if (left?.op !== 'column' || !right || linked.has(at(left))) continue;
            if (node.op === '=' && columnsIn(right).length)
                rules.push({ target: at(left), node: right });
            if (/^[<>]=?$/.test(node.op) && right.op === 'column' && !linked.has(at(right)))
                pairs.push({ left: at(left), right: at(right), op: node.op });
        }
    }
    const combo = table.keys
        .flatMap((key) => comboOf(table, key, domains, (link) => link.to.rows.length) ?? [])
        .filter(({ size }) => size <= Number.MAX_SAFE_INTEGER / 2)
        .sort((a, b) => a.size - b.size)
        .at(0);
    if (combo && combo.radices.length > 1) {
        combo.step = combo.radices.reduceRight(
            (step, radix, place) =>
                step * radix + Math.floor(radix * SPREAD[place % SPREAD.length]),
            0,
        );
        while (sharedFactor(combo.step, combo.size) !== 1) combo.step += 1;
    }
    const subject = subjectOf(table);
    const status = names.findIndex((name) => /^(?:\w+_)?(?:status|state)$/.test(name));
    const states = table.columns[status]?.values ?? statesOf(subject);
    const single = table.primary.length === 1 ? (table.places.get(table.primary[0]) ?? -1) : -1;
    return {
        table,
        names,
        subject,
        status,
        states,
        stages: names.flatMap((name, index) => {
            const place = states.indexOf(name.replace(/_(?:at|on|date)$/, ''));
            return status < 0 || place < 0 || table.columns[index].isRequired
                ? []
                : [{ index, place }];
        }),
        events: names
            .map((_, index) => index)
            .filter((index) => isTimed(table.columns[index], names[index]))
            .sort((a, b) => eventRank(names[a]) - eventRank(names[b]) || a - b),
        makers: names.map((name, index) =>
            [name, table.columns[index].alias ?? '']
                .map((one) => MAKERS.find(([pattern]) => pattern.test(one))?.[1])
                .find((maker, place, all) => place === all.length - 1 || maker !== ANYTHING),
        ),
        guesses: names.map(numberGuess),
        keyed: new Set(table.keys.flatMap(({ columns }) => columns)),
        alone: new Set(table.keys.flatMap(({ columns }) => (columns.length === 1 ? columns : []))),
        domains,
        rules,
        pairs,
        counters: names.map(() => 0),
        primaryId: linked.has(single) ? -1 : single,
        used: table.keys.map(() => new Set<string>()),
        combo,
        combos: 0,
    };
}

function jsonFor(name: string, random: Random) {
    const made = /setting|preference|config|option/.test(name)
        ? { theme: pickFrom(random, ['light', 'dark']), newsletter: random() < 0.5 }
        : /address/.test(name)
          ? {
                street: `${between(random, 1, 200)} ${pickFrom(random, STREETS)}`,
                city: pickFrom(random, PLACES)[0],
            }
          : /tags|list|items/.test(name)
            ? [pickFrom(random, GROUPS), pickFrom(random, GROUPS)]
            : {
                  source: pickFrom(random, ['web', 'app', 'import']),
                  revision: between(random, 1, 9),
              };
    return JSON.stringify(made);
}

const fallbackText = ({ fallback, isArray }: Column) =>
    !isArray && fallback?.[0]?.kind === 'text' ? fallback[0].text : undefined;

const ENDING = /(?:@.+|\.example\.com|\.jpg|\.pdf)$/;

function withTail(text: string, tail: string, most: number) {
    const end = ENDING.exec(text)?.[0] ?? '';
    const head = text.slice(0, text.length - end.length);
    const gap = end.startsWith('@') ? '' : head.includes(' ') ? ' ' : '-';
    const room = most - tail.length - gap.length - end.length;
    return room > 0 ? `${head.slice(0, room)}${gap}${tail}${end}` : tail.slice(-most);
}

function shaped(text: string, pattern: string, random: Random) {
    const forms = [
        text,
        text.replace(/[\s()-]+/g, ''),
        ...['_', '-', ''].map((gap) => text.replace(/[^a-z\d]+/gi, gap)),
    ];
    const fit = forms.find((form) => {
        try {
            return matches(form, pattern, '');
        } catch {
            return true;
        }
    });
    return fit ?? sampleOf(pattern, random) ?? text;
}

function clipped(text: string, least: number, most: number) {
    if (text.length <= most) return text;
    const cut = text.slice(0, most);
    const sentence = cut.slice(0, cut.lastIndexOf('. ') + 1);
    const words = cut.replace(/\s+\S*$/, '');
    return [sentence, words].find((one) => one.length >= Math.max(1, least)) ?? cut;
}

function textFor(plan: Plan, index: number, story: Story, random: Random, tries: number) {
    const column = plan.table.columns[index];
    const name = plan.names[index];
    const most = Math.min(column.most, Math.max(4000, Math.min(column.least, 100_000)));
    const least = Math.min(column.least, most);
    const isKey = plan.keyed.has(index);
    if (most >= 36 && (/uuid|guid/.test(name) || (index === plan.primaryId && /id$/.test(name))))
        return uuid(random);
    if (isKey && most < 4 && tries > 3)
        return (plan.counters[index]++ % 36 ** most)
            .toString(36)
            .toUpperCase()
            .padStart(Math.max(1, least), '0');
    const base = isKey || /country|name|title/.test(name) ? undefined : fallbackText(column);
    const isState = /status|state|role/.test(name);
    let text = '';
    if (base && (!isState || random() < 0.4)) text = base;
    else if (name === 'state' && plan.names.includes('city'))
        text = most < 4 ? story.place[3].slice(0, 2).toUpperCase() : story.place[3];
    else text = plan.makers[index]?.(story, random, column) ?? '';
    if (text.length > most || (least === most && text.length !== most)) {
        if (/mail/.test(name))
            text = `${story.first.charAt(0)}${story.last}@example.com`.toLowerCase().slice(-most);
        else if (
            /code|number|(?:^|_)(?:no|ref|id)$/.test(name) ||
            (most < 8 && !/name|title/.test(name))
        )
            text = drawn(random, most > 5 ? DIGITS + LETTERS : LETTERS, most);
        else text = clipped(text, least, most);
    }
    if (isKey && tries > (TOWN.test(plan.subject) ? 24 : 3))
        text = withTail(text, String(++plan.counters[index]), most);
    while (text.length < least)
        text = text.includes(' ')
            ? clipped(`${text} ${SENTENCES[text.length % SENTENCES.length]}`, least, most)
            : text + drawn(random, 'abcdefghjkmnpqrstuvwxyz', least - text.length);
    return column.pattern ? shaped(text, column.pattern, random) : text;
}

function numberFor(plan: Plan, index: number, story: Story, random: Random, tries: number) {
    const column = plan.table.columns[index];
    const name = plan.names[index];
    const { limit, scale } = column;
    const bottom = typeof column.low === 'number' ? column.low : -Infinity;
    const top = Math.min(typeof column.high === 'number' ? column.high : Infinity, limit);
    const isKey = plan.alone.has(index);
    if (column.identity || index === plan.primaryId || (isKey && tries > 3)) {
        const first = Math.max(Math.min(1, top), bottom);
        const room = Math.floor((top - first) * 10 ** scale + 0.001) + 1;
        const value = first + (plan.counters[index]++ % room) * 10 ** -scale;
        return value > top ? null : Number(value.toFixed(scale));
    }
    if (limit === 1) return Number(random() < 0.6);
    if (/(?:^|_)lat(?:itude)?$/.test(name) && top >= 90) return story.place[4];
    if (/(?:^|_)(?:lng|lon|long|longitude)$/.test(name) && top >= 180) return story.place[5];
    const guess = plan.guesses[index] ?? { low: 1, high: /_id$/.test(name) ? 20 : 100 };
    let low = Math.max(bottom, Math.min(top, guess.low));
    let high = Math.min(top, guess.high);
    if (high < low) high = Math.min(top, low + 100);
    if (top <= guess.low) low = Math.max(bottom, top > 0 ? 0 : top - 100);
    const value = low + random() * (high - low);
    const isPrice = /price/.test(name) && scale === 2 && high - low > 2;
    const made = isPrice
        ? Math.floor(value) + (random() < 0.5 ? 0.99 : 0.5)
        : guess.isWhole
          ? Math.round(value)
          : value;
    high = Math.max(low, high);
    return Math.max(
        low,
        Math.min(high, Number(made.toFixed(top < 1 ? scale : Math.min(scale, 2)))),
    );
}

function singleFor(plan: Plan, index: number, story: Story, random: Random, tries: number) {
    const column = plan.table.columns[index];
    const name = plan.names[index];
    if (column.values) {
        const base = fallbackText(column);
        return base && random() < 0.3 && column.values.includes(base)
            ? base
            : pickFrom(random, column.values);
    }
    const born = () => {
        const [year, month, day] = [
            [1950, 2006],
            [0, 11],
            [1, 28],
        ].map(([from, to]) => between(random, from, to));
        return stamp(timeFor(column, Date.UTC(year, month, day), random)[1]);
    };
    switch (column.kind) {
        case 'bool':
            return random() < (/active|enabled|verified/.test(name) ? 0.8 : 0.3);
        case 'int':
        case 'decimal':
            return numberFor(plan, index, story, random, tries);
        case 'uuid':
            return uuid(random);
        case 'json':
            return jsonFor(name, random);
        case 'bytes':
            return hex(random, 2 * Math.max(column.least, Math.min(16, column.most)));
        case 'year':
            return between(random, 1990, 2026);
        case 'interval':
            return `${between(random, 2, 72)} hours`;
        case 'time': {
            const [from, to] = { 1: [7, 11], 4: [14, 20] }[eventRank(name)] ?? [8, 18];
            const hour = String(between(random, from, to)).padStart(2, '0');
            return `${hour}:${pickFrom(random, ['00', '15', '30', '45'])}:00`;
        }
        case 'date':
            return born().slice(0, 10);
        case 'datetime':
            return born();
        case 'fixed':
            if (column.base === 'inet') return `192.0.2.${between(random, 1, 254)}`;
            return /bit/.test(column.base) ? drawn(random, '01', column.most) : FIXED[column.base];
        default:
            return BORN.test(name) && column.most >= 10
                ? born().slice(0, 10)
                : textFor(plan, index, story, random, tries);
    }
}

function timeFor(column: Column, time: number, random: Random): [Value, number] {
    const edge = (value: number | string) =>
        typeof value === 'number' ? value * 1000 : Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
    const [low, high] = [column.low, column.high].map((one) =>
        one === undefined ? NaN : edge(one),
    );
    const room = Math.max(0, high - low - 2 * DAY) || 200 * DAY;
    let at = time;
    if (column.low !== undefined && at < edge(column.low))
        at = edge(column.low) + DAY + random() * Math.min(20 * DAY, room);
    if (column.high !== undefined && at > edge(column.high))
        at = edge(column.high) - DAY - random() * Math.min(200 * DAY, room);
    const isDay = column.kind === 'date' || (column.kind === 'text' && column.most < 19);
    at = isDay ? Math.ceil(at / DAY) * DAY : Math.floor(at / 1000) * 1000;
    return [column.kind === 'int' ? at / 1000 : stamp(at).slice(0, isDay ? 10 : 19), at];
}

class Pool {
    private readonly lists = new Map<string, number[]>();
    private read = 0;

    constructor(
        private readonly rows: Row[],
        private readonly targets: number[],
        private readonly shared: number[],
    ) {}

    find(values: Value[]) {
        for (; this.read < this.rows.length; this.read++) {
            const { cells } = this.rows[this.read];
            if (this.targets.some((index) => cells[index] === null)) continue;
            const key = JSON.stringify(this.shared.map((place) => cells[this.targets[place]]));
            const list = this.lists.get(key);
            if (list) list.push(this.read);
            else this.lists.set(key, [this.read]);
        }
        return this.lists.get(JSON.stringify(values)) ?? [];
    }
}

const keyText = (value: Value) =>
    typeof value === 'string' ? value.toLowerCase().trimEnd() : value;

const readerOf =
    (table: Table, cells: Value[]): Read =>
    (name) =>
        cells[table.places.get(name) ?? -1] ?? null;

function brokenCheck(table: Table, cells: Value[]) {
    const read = readerOf(table, cells);
    return table.checks.find((check) => {
        if (check.isSkipped || !check.node) return false;
        try {
            const value = valueOf(check.node, read);
            if (value === null || numeric(value)) return false;
            check.isMissed = true;
            return true;
        } catch (error) {
            if (error !== UNKNOWN) throw error;
            check.isMissed = true;
            return true;
        }
    });
}

const QUANTITY = /quantity|qty|(?:^|_)units?$/;
const PRICE = /(?:^|_)(?:price|unit_cost|unit_amount)(?:_|$)/;
const TOTAL = /^(?:\w+_)?(?:total|amount|subtotal)(?:_(?:price|amount|cents|minor|cost|due))?$/;
const ASIDE = /tax|vat|shipping|delivery|discount|fee|paid|refund|rate|percent|pct|count|unit/;

function moneyColumns(table: Table) {
    const linked = new Set(table.links.flatMap(({ columns }) => columns));
    const usable = table.columns.map(
        (column, index) =>
            (column.kind === 'int' || column.kind === 'decimal') &&
            !column.isArray &&
            !column.isOmitted &&
            !column.values &&
            !linked.has(index) &&
            !table.keys.some(({ columns }) => columns.includes(index)),
    );
    const names = table.columns.map(({ name }) => snake(name));
    const find = (wanted: RegExp, unwanted: RegExp) =>
        names.findIndex(
            (name, index) => usable[index] && wanted.test(name) && !unwanted.test(name),
        );
    return {
        quantity: find(QUANTITY, /price|cost|stock|hand|reserved|available|min|max|total/),
        price: find(PRICE, /total|old|compare|list/),
        total: find(TOTAL, new RegExp(`sub|${ASIDE.source}`)),
        subtotal: find(/sub_?total/, /^$/),
        added: names.flatMap((name, index) => {
            if (!usable[index] || /rate|percent|pct|total/.test(name)) return [];
            if (/^discount/.test(name)) return [{ index, sign: -1 }];
            return /^(?:tax|vat|shipping|delivery_fee|fee)/.test(name) ? [{ index, sign: 1 }] : [];
        }),
    };
}
type Money = ReturnType<typeof moneyColumns>;

const rounded = (value: number) => Math.round(value * 100) / 100;
const fits = (column: Column, value: number) =>
    value <= column.limit && Number(value.toFixed(column.scale)) === value;

function addUp(cells: Value[], money: Money, sum: number, columns: Column[]) {
    const { total, subtotal, added } = money;
    if (subtotal >= 0) cells[subtotal] = sum;
    if (total < 0) return fits(columns[subtotal], sum);
    const extra =
        subtotal < 0
            ? 0
            : added.reduce((all, { index, sign }) => all + sign * (numeric(cells[index]) || 0), 0);
    const value = rounded(sum + extra);
    cells[total] = value;
    return fits(columns[total], value) && (subtotal < 0 || fits(columns[subtotal], sum));
}

type Setting = { empty: number; dialect: Dialect; source: string; notes: string[] };

const lessRows = (table: Table, wanted: number) =>
    `${table.name} has ${table.rows.length} of ${wanted} rows: its keys and rules leave no room for more.`;

function fillTable(table: Table, wanted: number, random: Random, setting: Setting) {
    const plan = planOf(table);
    const { columns, links } = table;
    const { empty, dialect } = setting;
    const pools = new Map<string, Pool>();
    const offset = between(random, 0, 23);
    const early = links.filter((link) => !link.isLater && link.to !== table);
    const selfLinks = links.filter((link) => !link.isLater && link.to === table);
    const later = new Set(links.filter((link) => link.isLater).flatMap((link) => link.columns));
    const kin = early
        .filter((link) => !PEOPLE.test(subjectOf(link.to)))
        .flatMap((link) => link.columns);
    const selfColumns = new Set(
        selfLinks
            .flatMap((link) => link.columns)
            .filter((index) => !table.primary.includes(columns[index].name.toLowerCase())),
    );
    const [largest] = [...early].sort((a, b) => b.to.rows.length - a.to.rows.length);
    const cursors = links.map(() => 0);
    const prices = new Map(early.map((link) => [link, moneyColumns(link.to).price]));
    const money = moneyColumns(table);
    const isLine = money.quantity >= 0 && money.price >= 0;
    const lineTotal = money.total >= 0 ? money.total : money.subtotal;
    const kept = new Set([lineTotal, ...(isLine ? [money.quantity, money.price] : [])]);
    const checked = new Set(
        table.checks.flatMap(({ node }) => (node ? placesOf(table, columnsIn(node)) : [])),
    );
    const groups = new Map<string, number>();
    const ordinals = columns.map((column, index) =>
        column.kind !== 'int' || plan.domains[index]
            ? undefined
            : table.keys
                  .find(
                      (one) => one.columns.length > 1 && one.columns.includes(index) && !one.where,
                  )
                  ?.columns.filter((other) => other !== index),
    );
    const isLoose = (cells: Value[]) =>
        dialect === 'oracle'
            ? cells.every((cell) => cell === null)
            : dialect !== 'mssql' && cells.includes(null);
    const nullable = (index: number) => !columns[index].isRequired;
    const isLinked = (name: string) => links.some(({ names }) => names.includes(name));

    let skipped = 0;
    const make = (at: number, count: number) => {
        const tries = count + skipped;
        const cells = new Array<Value | undefined>(columns.length).fill(undefined);
        const claims: [string, number][] = [];
        const parents: { link: Link; row: Row }[] = [];
        const isEmpty = (index: number) =>
            random() * 100 < (count > 2 && checked.has(index) ? 50 : empty);
        const isOpen = (index: number) => cells[index] === undefined;
        const take = (link: Link, row: Row) => {
            link.columns.forEach((index, place) => {
                cells[index] ??= row.cells[link.targets[place]];
            });
            parents.push({ link, row });
        };
        const choose = (link: Link) => {
            const shared = link.columns.flatMap((index, place) => (isOpen(index) ? [] : [place]));
            const values = shared.map((place) => cells[link.columns[place]] ?? null);
            const slot = links.indexOf(link);
            const same = link.to === table ? kin.filter((index) => !isOpen(index)) : [];
            const findRows = (others: number[]) => {
                const id = `${slot}:${shared.join()}:${others.join()}`;
                const places = others.map((_, place) => link.targets.length + place);
                const pool =
                    pools.get(id) ??
                    new Pool(link.to.rows, [...link.targets, ...others], [...shared, ...places]);
                pools.set(id, pool);
                const wantedCells = [...values, ...others.map((index) => cells[index] ?? null)];
                return wantedCells.includes(null) ? [] : pool.find(wantedCells);
            };
            const alike = findRows(same);
            const canSkip = link.columns.some((index) => isOpen(index) && nullable(index));
            const found = alike.length || canSkip || !same.length ? alike : findRows([]);
            const isFirst =
                link === largest &&
                !shared.length &&
                wanted >= found.length &&
                at < found.length &&
                !count;
            const free = link.columns.filter((index) => isOpen(index) && nullable(index));
            if (free.length && (!found.length || (!isFirst && isEmpty(free[0]))))
                for (const index of free) cells[index] = null;
            else if (found.length) {
                const place = isFirst
                    ? at
                    : tries > 3
                      ? cursors[slot]++ % found.length
                      : Math.floor(random() * found.length);
                take(link, link.to.rows[found[place]]);
            } else if (link.to === table)
                link.columns.forEach((index, place) => {
                    cells[index] ??= cells[link.targets[place]];
                });
        };
        const { combo } = plan;
        if (combo) {
            if (count % 8 === 0) plan.combos += 1;
            let rest = ((plan.combos - 1) * combo.step) % combo.size;
            const digits = combo.radices.map((radix) => {
                const digit = rest % radix;
                rest = Math.floor(rest / radix);
                return digit;
            });
            combo.parts.forEach((link, place) => take(link, link.to.rows[digits[place]]));
            combo.lists.forEach((index, place) => {
                cells[index] = plan.domains[index]?.[digits[combo.parts.length + place]];
            });
        }
        for (const link of early) if (link.columns.some(isOpen)) choose(link);
        for (const index of early.flatMap((link) => link.columns)) cells[index] ??= null;
        for (const link of selfLinks) choose(link);
        const area = parents.find(({ row }) => AREAS.test(row.story.subject))?.row.story.place;
        let story = storyOf(plan.subject, at, offset, area, count);
        if (combo?.radices.length === 1 && parents.length) {
            const { first, last, place } = parents[0].row.story;
            const title = PEOPLE.test(plan.subject) ? `${first} ${last}` : story.title;
            story = { ...story, first, last, place, title };
        }
        for (const index of later) if (nullable(index) && isOpen(index)) cells[index] = null;

        const since = Math.max(START, ...parents.map(({ row }) => row.since));
        let time = since + random() * (parents.length ? 20 : 150) * DAY;
        let created = since;
        plan.events.forEach((index, place) => {
            if (!isOpen(index)) return;
            const name = plan.names[index];
            if (place) time += HOUR + random() * (/due|expir|until/.test(name) ? 30 : 8) * DAY;
            const chance = RARE.test(name) && empty ? 90 : empty;
            if (nullable(index) && random() * 100 < chance) {
                cells[index] = null;
                return;
            }
            const [value, next] = timeFor(columns[index], time, random);
            cells[index] = value;
            time = Math.max(time, next);
            if (!place) created = next;
        });
        columns.forEach((column, index) => {
            if (!isOpen(index) || selfColumns.has(index)) return;
            const isBlank =
                nullable(index) && !kept.has(index) && !column.identity && !column.isTarget;
            if (column.isOmitted || (isBlank && isEmpty(index))) {
                cells[index] = null;
                return;
            }
            const group = ordinals[index];
            if (group && !group.some(isOpen)) {
                const key = JSON.stringify([index, ...group.map((other) => cells[other])]);
                const next = (groups.get(key) ?? 0) + 1;
                claims.push([key, next]);
                cells[index] = next;
                return;
            }
            if (index === money.price && isLine)
                for (const { row, link } of parents) {
                    const price = row.cells[prices.get(link) ?? -1];
                    if (typeof price === 'number' && fits(column, price)) cells[index] = price;
                }
            cells[index] ??= column.isArray
                ? Array.from(
                      { length: between(random, 1, 3) },
                      () => singleFor(plan, index, story, random, 0) ?? 1,
                  )
                : singleFor(plan, index, story, random, tries);
        });
        for (const link of selfLinks) if (link.columns.some(isOpen)) choose(link);
        const made = cells.map((cell) => cell ?? null);
        if (isLine && lineTotal >= 0) {
            const value = rounded(numeric(made[money.quantity]) * numeric(made[money.price]));
            if (fits(columns[lineTotal], value)) made[lineTotal] = value;
        } else if (money.subtotal >= 0) addUp(made, money, numeric(made[money.subtotal]), columns);
        const reached = plan.states.indexOf(made[plan.status] as Single);
        if (count < 3 && reached >= 0)
            for (const { index, place } of plan.stages) {
                const isRare = RARE.test(String(plan.states[place]));
                const isEnded = !isRare && RARE.test(String(plan.states[reached]));
                if (isRare ? reached !== place : isEnded || reached < place) made[index] = null;
            }
        const read = readerOf(table, made);
        for (const { target, node } of plan.rules)
            try {
                const value = valueOf(node, read);
                made[target] =
                    typeof value === 'number'
                        ? Number(value.toFixed(columns[target].scale))
                        : value;
            } catch (error) {
                if (error !== UNKNOWN) throw error;
            }
        for (const { left, right, op } of plan.pairs) {
            const [a, b] = [made[left], made[right]];
            if (a === null || b === null || typeof a !== typeof b) continue;
            if (op.startsWith('<') ? order(a, b) > 0 : order(a, b) < 0)
                [made[left], made[right]] = [b, a];
        }
        return { cells: made, since: created, story, claims };
    };

    const keysOf = (cells: Value[]) =>
        table.keys.map((key) => {
            const own = key.columns.map((index) => cells[index]);
            const isExempt =
                (!key.isStrict && isLoose(own)) ||
                (key.test && valueOf(key.test, readerOf(table, cells)) !== true);
            return isExempt ? undefined : JSON.stringify(own.map(keyText));
        });
    const addRow = (at: number) => {
        for (let tries = 0; ; tries++) {
            if (tries % 8 === 0 && plan.combo && plan.combos >= plan.combo.size) return false;
            const before = [...plan.counters];
            const { claims, ...row } = make(at, tries);
            const isShort = columns.some(
                (column, index) =>
                    column.isRequired && !column.isOmitted && row.cells[index] === null,
            );
            const keys = isShort ? [] : keysOf(row.cells);
            const isTaken = keys.some((key, slot) => key !== undefined && plan.used[slot].has(key));
            let broken = isShort || isTaken ? undefined : brokenCheck(table, row.cells);
            if (broken?.node && tries >= TRIES && columnsIn(broken.node).every(isLinked))
                return false;
            while (broken && tries >= TRIES) {
                skipCheck(table, broken, setting.source, setting.notes);
                broken = brokenCheck(table, row.cells);
            }
            if (!isShort && !isTaken && !broken) {
                keys.forEach((key, slot) => {
                    if (key !== undefined) plan.used[slot].add(key);
                });
                for (const [key, next] of claims) groups.set(key, next);
                table.rows.push(row);
                return true;
            }
            if (tries >= TRIES) return false;
            if (isTaken && tries === 3) skipped = 4;
            columns.forEach((column, index) => {
                const isId = column.identity ?? (index === plan.primaryId && column.kind === 'int');
                if (isId && tries < TRIES / 2) plan.counters[index] = before[index];
            });
        }
    };
    for (let at = 0; at < wanted && addRow(at);) at += 1;
    if (table.rows.length < wanted) setting.notes.push(lessRows(table, wanted));
}

function addTotals(tables: Table[], notes: string[]) {
    const moneys = new Map(tables.map((table) => [table, moneyColumns(table)]));
    const linesOf = new Map<Table, { lines: Table; link: Link; money: Money }>();
    for (const [lines, money] of moneys)
        if (money.quantity >= 0 && money.price >= 0)
            for (const link of lines.links)
                if (link.to !== lines && !linesOf.has(link.to))
                    linesOf.set(link.to, { lines, link, money });
    for (const [table, { lines, link, money }] of linesOf) {
        const own = moneys.get(table);
        if (!own || (own.total < 0 && own.subtotal < 0)) continue;
        if (own.quantity >= 0 && own.price >= 0) continue;
        const keyOf = (cells: Value[], places: number[]) =>
            JSON.stringify(places.map((index) => cells[index]));
        const sums = new Map<string, number>();
        for (const { cells } of lines.rows) {
            const key = keyOf(cells, link.columns);
            const line = numeric(cells[money.quantity]) * numeric(cells[money.price]);
            sums.set(key, rounded((sums.get(key) ?? 0) + line));
        }
        let missed = 0;
        for (const row of table.rows) {
            const sum = sums.get(keyOf(row.cells, link.targets));
            const cells = [...row.cells];
            const isRight = addUp(cells, own, sum ?? 0, table.columns);
            if (isRight && !brokenCheck(table, cells)) row.cells = cells;
            else if (sum !== undefined) missed += 1;
        }
        if (missed)
            notes.push(
                `In ${table.name} the total of ${missed} of ${table.rows.length} rows differs from the sum of ${lines.name}: the sum doesn’t fit the column or its rules.`,
            );
    }
}

type Change = { table: Table; row: Row; columns: number[]; key: Key };

function fillLater(tables: Table[], random: Random, empty: number, notes: string[]) {
    const changes: Change[] = [];
    for (const table of tables)
        for (const link of table.links.filter((one) => one.isLater)) {
            const required = (index: number) => table.columns[index].isRequired;
            const key = table.keys.find((one) => !one.where && one.columns.every(required));
            if (!key) {
                notes.push(
                    `${table.name}.${link.names[0]} stays empty: ${table.name} has no key to find a row by.`,
                );
                continue;
            }
            const back = link.to.links.find((one) => one.to === table);
            const owned = new Map<string, Row[]>();
            for (const row of back ? link.to.rows : []) {
                const mark = JSON.stringify(back?.columns.map((index) => row.cells[index]));
                const list = owned.get(mark);
                if (list) list.push(row);
                else owned.set(mark, [row]);
            }
            const free = link.columns.filter((index) => !required(index));
            const fixed = link.columns.flatMap((index, place) => (required(index) ? [place] : []));
            const pool = new Pool(link.to.rows, link.targets, fixed);
            const others = table.keys.filter(({ columns }) =>
                columns.some((index) => link.columns.includes(index)),
            );
            const used = new Set<string>();
            for (const row of table.rows) {
                if (random() * 100 < empty) continue;
                const own = back?.targets.map((index) => row.cells[index]);
                const target =
                    pickFrom(random, owned.get(JSON.stringify(own)) ?? []) ??
                    link.to.rows[
                        pickFrom(
                            random,
                            pool.find(fixed.map((place) => row.cells[link.columns[place]])),
                        )
                    ];
                if (!target) continue;
                const cells = [...row.cells];
                for (const [place, index] of link.columns.entries())
                    if (free.includes(index)) cells[index] = target.cells[link.targets[place]];
                const isMatch = link.columns.every(
                    (index, place) => cells[index] === target.cells[link.targets[place]],
                );
                const marks = others.map(({ columns }, slot) =>
                    JSON.stringify([slot, ...columns.map((index) => keyText(cells[index]))]),
                );
                if (!isMatch || marks.some((one) => used.has(one)) || brokenCheck(table, cells))
                    continue;
                for (const one of marks) used.add(one);
                row.cells = cells;
                changes.push({ table, row, columns: free, key });
            }
        }
    return changes;
}

const FAMILY = {
    postgres: 'PostgreSQL',
    oracle: 'PostgreSQL',
    mysql: 'MySQL',
    mssql: 'SQL Server',
    sqlite: 'SQLite',
} as const;

const arrayText = (list: Single[]) =>
    `{${list.map((one) => (typeof one === 'string' ? `"${one.replace(/["\\]/g, '\\$&')}"` : String(one))).join(',')}}`;

function shown(value: Value, column: Column) {
    if (value === null) return '';
    if (Array.isArray(value)) return arrayText(value);
    if (typeof value === 'number' && column.kind === 'decimal') return value.toFixed(column.scale);
    return column.kind === 'bytes' ? `\\x${String(value)}` : String(value);
}

function literalFor(value: Value, column: Column, dialect: Dialect) {
    if (value === null) return 'NULL';
    if (typeof value === 'number') return shown(value, column);
    if (Array.isArray(value)) return sqlText(arrayText(value), FAMILY[dialect]);
    if (typeof value === 'boolean')
        return dialect === 'postgres' || dialect === 'mysql'
            ? String(value).toUpperCase()
            : String(Number(value));
    if (column.kind === 'bytes') {
        if (dialect === 'postgres') return `'\\x${value}'`;
        if (dialect === 'mssql') return `0x${value}`;
        return dialect === 'oracle' ? `HEXTORAW('${value}')` : `X'${value}'`;
    }
    if (dialect === 'oracle') {
        if (column.kind === 'interval')
            return `INTERVAL '${parseInt(value, 10)}' ${/year/.test(column.base) ? 'MONTH' : 'HOUR'}`;
        if (column.kind === 'date') return `DATE '${value}'`;
        if (column.kind === 'datetime') return `TIMESTAMP '${value}'`;
    }
    if (column.kind === 'datetime' && dialect === 'mssql') return `'${value.replace(' ', 'T')}'`;
    if (
        column.kind === 'datetime' &&
        dialect === 'postgres' &&
        /tz$|with time zone/.test(column.base)
    )
        return `'${value}+00'`;
    return sqlText(value, FAMILY[dialect]);
}

function writeSql(tables: Table[], changes: Change[], dialect: Dialect) {
    const nameIn = (text: string, isQuoted: boolean) =>
        isQuoted ? sqlName(text, FAMILY[dialect]) : text;
    const labelOf = ({ name, isQuoted }: Column) => nameIn(name, isQuoted);
    const pathOf = ({ path }: Table) =>
        path.map((one) => nameIn(one.text, one.kind === 'name')).join('.');
    const blocks: string[] = [];
    const ends: string[] = [];
    const later = new Map<Row, number[]>();
    for (const { row, columns } of changes) later.set(row, [...(later.get(row) ?? []), ...columns]);
    for (const table of tables) {
        if (!table.rows.length) continue;
        const name = pathOf(table);
        const places = table.columns.flatMap((column, index) => (column.isOmitted ? [] : [index]));
        const counted = table.columns.filter((column) => column.identity && !column.isOmitted);
        const locked = counted.find((column) => column.identity === 'ALWAYS');
        const oracleId = (column: Column, how = 'BY DEFAULT') =>
            `ALTER TABLE ${name} MODIFY (${labelOf(column)} GENERATED ${how} AS IDENTITY`;
        const isSwitched = dialect === 'mssql' && counted.length > 0;
        const lines: string[] = [];
        if (isSwitched) lines.push(`SET IDENTITY_INSERT ${name} ON;`);
        if (dialect === 'oracle' && locked) lines.push(`${oracleId(locked)});`);
        const labels = places.map((index) => labelOf(table.columns[index])).join(', ');
        const over = dialect === 'postgres' && locked ? ' OVERRIDING SYSTEM VALUE' : '';
        for (let at = 0; at < table.rows.length; at += BATCH) {
            const rows = table.rows
                .slice(at, at + BATCH)
                .map((row) =>
                    places
                        .map((index) =>
                            literalFor(
                                later.get(row)?.includes(index) ? null : row.cells[index],
                                table.columns[index],
                                dialect,
                            ),
                        )
                        .join(', '),
                );
            lines.push(
                dialect === 'oracle'
                    ? `INSERT INTO ${name} (${labels})\n${rows.map((row) => `  SELECT ${row} FROM dual`).join(' UNION ALL\n')};`
                    : `INSERT INTO ${name} (${labels})${over} VALUES\n${rows.map((row) => `  (${row})`).join(',\n')};`,
            );
        }
        if (isSwitched) lines.push(`SET IDENTITY_INSERT ${name} OFF;`);
        blocks.push(lines.join('\n'));
        for (const column of counted) {
            const plain = column.isQuoted ? column.name : column.name.toLowerCase();
            const sequence = column.sequence
                ? sqlText(column.sequence, 'PostgreSQL')
                : `pg_get_serial_sequence(${sqlText(name, 'PostgreSQL')}, ${sqlText(plain, 'PostgreSQL')})`;
            if (dialect === 'postgres')
                ends.push(
                    `SELECT setval(${sequence}, (SELECT MAX(${labelOf(column)}) FROM ${name}));`,
                );
            if (dialect === 'oracle')
                ends.push(`${oracleId(column, column.identity)} (START WITH LIMIT VALUE));`);
        }
    }
    const updates = changes.map(({ table, row, columns, key }) => {
        const equal = (index: number) =>
            `${labelOf(table.columns[index])} = ${literalFor(row.cells[index], table.columns[index], dialect)}`;
        return `UPDATE ${pathOf(table)} SET ${columns.map(equal).join(', ')} WHERE ${key.columns.map(equal).join(' AND ')};`;
    });
    const isTimed = tables.some(({ columns }) =>
        columns.some(({ base }) => base.startsWith('timestamp')),
    );
    if (dialect === 'mysql' && isTimed) blocks.unshift("SET time_zone = '+00:00';");
    return [...blocks, updates.join('\n'), ends.join('\n')].filter(Boolean).join('\n\n');
}

function writeJson(tables: Table[]) {
    const plain = (value: Value, column: Column): unknown =>
        Array.isArray(value)
            ? value.map((one) => plain(one, column))
            : column.kind === 'json' && typeof value === 'string'
              ? JSON.parse(value)
              : column.kind === 'bytes' && value !== null
                ? shown(value, column)
                : value;
    const blocks = tables.map((table) => {
        const rows = table.rows.map(({ cells }) => {
            const entries = table.columns.flatMap((column, index) =>
                column.isOmitted ? [] : [[column.name, plain(cells[index], column)] as const],
            );
            return `    ${JSON.stringify(Object.fromEntries(entries))}`;
        });
        const body = rows.length ? `\n${rows.join(',\n')}\n  ` : '';
        return `  ${JSON.stringify(table.name)}: [${body}]`;
    });
    return `{\n${blocks.join(',\n')}\n}`;
}

function sourceOf(input: string, dialect: Dialect) {
    const kind = sourceKind(input);
    if (kind === 'sql') return input;
    if (kind === 'dbml' && !/^\s*table(?:partial)?\s/im.test(input)) throw noTables();
    const schema = readSchema(input, kind);
    if (dialect === 'mssql')
        for (const one of schema.tables.flatMap(({ columns }) => columns))
            one.type = one.type
                .replace(/^timestamp\b.*/i, 'datetimeoffset')
                .replace(/^(?:n?varchar|string|character varying)$/i, 'varchar(255)');
    const tableOf = (name: string) => schema.tables.find((table) => table.name === name);
    for (const ref of schema.refs) {
        const isKey = ({ table, columns }: typeof ref.from) =>
            columns.length > 0 &&
            columns.every((name) =>
                tableOf(table)?.columns.some((one) => one.name === name && one.pk),
            );
        const isSingle = !ref.from.many && !ref.to.many;
        if (isSingle && isKey(ref.from) && !isKey(ref.to)) [ref.from, ref.to] = [ref.to, ref.from];
        const child = tableOf(ref.from.table);
        const keys = tableOf(ref.to.table)?.columns.filter((one) => one.pk) ?? [];
        if (!ref.from.columns.length && !ref.to.many && keys.length === 1) {
            const key = snake(keys[0].name);
            const parent = snake(ref.to.table);
            const names = [`${singular(parent)}_${key}`, `${parent}_${key}`];
            if (key !== 'id') names.push(key);
            const own = child?.columns.find((one) => names.includes(snake(one.name)));
            if (own) {
                ref.from.columns = [own.name];
                ref.to.columns = [keys[0].name];
            }
        }
        const own = child?.columns.filter((one) => ref.from.columns.includes(one.name)) ?? [];
        if (kind === 'mermaid' && !ref.to.optional) for (const one of own) one.notNull = true;
        if (isSingle && own.length === 1 && !own[0].pk) own[0].unique = true;
    }
    return toSql(schema, 'postgres');
}

function readCounts(text: string, tables: Table[]) {
    const counts = new Map<Table, number>();
    for (const line of text.split(/[\n,;]/)) {
        if (!line.trim()) continue;
        const match = /^(.+?)[:=]\s*(\d{1,9})$/.exec(line.trim());
        if (!match)
            throw new ToolError(
                `“${line.trim()}” isn’t a row count`,
                'Write a table name and a number on each line, like orders: 50',
            );
        const name = match[1].trim();
        const wanted = name.toLowerCase();
        const table = tables.find((one) => {
            const own = one.name.toLowerCase();
            return own === wanted || own.endsWith(`.${wanted}`) || `public.${own}` === wanted;
        });
        if (!table)
            throw new ToolError(
                `Table ${name} isn’t in your input`,
                'Correct its name in the row counts, or remove that line.',
            );
        counts.set(table, Number(match[2]));
    }
    return counts;
}

function countRows(
    tables: Table[],
    setting: { rows: number; children: number },
    own: Map<Table, number>,
) {
    const counts = new Map<Table, number>();
    const lowered = new Map<Table, number>();
    const rowsOf = (link: Link) => counts.get(link.to) ?? 0;
    for (const table of tables) {
        const parents = table.links.filter((link) => !link.isLater && link.to !== table);
        const isStuck = parents.some(
            (link) =>
                !rowsOf(link) && link.columns.every((index) => table.columns[index].isRequired),
        );
        const most = parents.reduce((all, link) => Math.max(all, rowsOf(link)), 0);
        const single = parents
            .filter((link) =>
                table.keys.some(
                    (key) =>
                        !key.where && key.columns.every((index) => link.columns.includes(index)),
                ),
            )
            .map(rowsOf);
        const usual = most ? most * setting.children : setting.rows;
        const wanted = own.get(table) ?? (single.length ? Math.min(...single) : usual);
        const domains = table.columns.map(domainOf);
        const rooms = table.keys.flatMap((key) => comboOf(table, key, domains, rowsOf)?.size ?? []);
        const count = isStuck ? 0 : Math.min(wanted, ...rooms);
        counts.set(table, count);
        if (count < wanted) lowered.set(table, wanted);
    }
    const total = [...counts.values()].reduce((all, one) => all + one, 0);
    if (total > MOST_ROWS)
        throw new ToolError(
            total > 1e9
                ? 'These settings make more than a billion rows'
                : `These settings make ${total.toLocaleString('en')} rows`,
            `The most is ${MOST_ROWS.toLocaleString('en')}. Lower Rows per table or Rows per parent, or give the biggest tables their own count.`,
        );
    const cells = tables.reduce((all, one) => all + (counts.get(one) ?? 0) * one.columns.length, 0);
    if (cells > MOST_CELLS)
        throw new ToolError(
            `These settings make ${cells.toLocaleString('en')} values`,
            `The most is ${MOST_CELLS.toLocaleString('en')}. Lower the number of rows, or paste fewer tables.`,
        );
    return { counts, lowered };
}

function randomFrom(seed: number): Random {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}

const options = z.object({
    rows: z
        .number()
        .int()
        .min(1)
        .max(1000)
        .default(20)
        .describe('Rows for each table that doesn’t reference another one'),
    children: z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(3)
        .describe('Average rows in a child table for each row of its parent'),
    counts: z
        .string()
        .default('')
        .describe('Own row counts, one per line or separated by commas, like orders: 50'),
    format: z.enum(['SQL', 'CSV', 'JSON']).default('SQL').describe('How the rows are written'),
    dialect: z
        .enum(DIALECTS)
        .default('postgres')
        .describe('The database the rows are for: it decides how SQL writes names and values'),
    seed: z
        .number()
        .int()
        .default(1)
        .describe('The same number gives the same rows; change it for others'),
    empty: z
        .number()
        .int()
        .min(0)
        .max(50)
        .default(10)
        .describe('Percent of the optional values left empty (NULL)'),
});

export type LinkedDataTable = {
    name: string;
    columns: string[];
    count: number;
    sample: string[][];
};
export type LinkedData = { output: string; tables: LinkedDataTable[]; notes: string[] };

export function makeLinkedData(input: string, setting: z.infer<typeof options>): LinkedData {
    const { dialect, empty, format } = setting;
    const notes: string[] = [];
    const source = sourceOf(input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), dialect);
    const tables = sortTables(resolve(source, dialect, notes), dialect).filter((table) => {
        const isFilled = table.columns.some((column) => !column.isOmitted);
        if (!isFilled) notes.push(`${table.name} is left out: it has no columns to fill.`);
        return isFilled;
    });
    const { counts, lowered } = countRows(tables, setting, readCounts(setting.counts, tables));
    const random = randomFrom(setting.seed);
    for (const table of tables) {
        const count = counts.get(table) ?? 0;
        fillTable(table, count, random, { empty, dialect, source, notes });
        const wanted = lowered.get(table);
        if (wanted && table.rows.length === count) notes.push(lessRows(table, wanted));
    }
    addTotals(tables, notes);
    const changes = fillLater(tables, random, empty, notes);
    for (const table of tables) noteEmptied(table, source, notes);
    const results = tables.map((table) => {
        const places = table.columns.flatMap((column, index) => (column.isOmitted ? [] : [index]));
        return {
            name: table.name,
            columns: places.map((index) => table.columns[index].name),
            count: table.rows.length,
            rows: (most: number) =>
                table.rows
                    .slice(0, most)
                    .map(({ cells }) =>
                        places.map((index) => shown(cells[index], table.columns[index])),
                    ),
        };
    });
    const writeCsv = () =>
        results
            .map(({ name, columns, rows }) =>
                [`# ${name}`, ...[columns, ...rows(Infinity)].map((row) => csvLine(row, ','))].join(
                    '\n',
                ),
            )
            .join('\n\n');
    return {
        output:
            format === 'SQL'
                ? writeSql(tables, changes, dialect)
                : format === 'JSON'
                  ? writeJson(tables)
                  : writeCsv(),
        tables: results.map(({ rows, ...table }) => ({ ...table, sample: rows(100) })),
        notes,
    };
}

export const linkedTestData = defineTool<typeof options, string, LinkedData>({
    id: 'linked-test-data',
    description:
        'Fill the tables of a database with believable test rows that fit together: references point at rows that exist, keys and rules are kept, dates follow each other and totals add up. Reads CREATE TABLE statements, DBML and Mermaid ER diagrams, and writes SQL, CSV or JSON.',
    input: 'text',
    output: 'text',
    options,
    run: makeLinkedData,
    summary: ({ tables }) => [
        countOf(tables.length, 'table'),
        countOf(
            tables.reduce((all, { count }) => all + count, 0),
            'row',
        ),
    ],
    downloads: ['SQL', 'CSV', 'JSON'],
    emailText: ({ output }) => output,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'sql', slug: 'test-data' },
    examples: [
        {
            input: [
                'CREATE TABLE customers (',
                '  id serial PRIMARY KEY,',
                '  name varchar(60) NOT NULL,',
                '  email varchar(120) NOT NULL UNIQUE,',
                '  city text',
                ');',
                'CREATE TABLE orders (',
                '  id serial PRIMARY KEY,',
                '  customer_id integer NOT NULL REFERENCES customers (id),',
                '  total numeric(10,2) NOT NULL CHECK (total >= 0),',
                '  created_at timestamp NOT NULL',
                ');',
                'CREATE TABLE order_lines (',
                '  order_id integer REFERENCES orders (id),',
                '  line_no integer,',
                '  product varchar(40) NOT NULL,',
                '  quantity integer NOT NULL CHECK (quantity > 0),',
                '  unit_price numeric(8,2) NOT NULL,',
                '  PRIMARY KEY (order_id, line_no)',
                ');',
            ].join('\n'),
            options: { rows: 2, children: 2 },
            result: {
                output: [
                    'INSERT INTO customers (id, name, email, city) VALUES',
                    "  (1, 'Ivan Chen', 'ivan.chen@example.com', 'Thika'),",
                    "  (2, 'Leila Haddad', 'leila.haddad@example.com', 'Recife');",
                    '',
                    'INSERT INTO orders (id, customer_id, total, created_at) VALUES',
                    "  (1, 1, 119.96, '2026-01-17 14:09:45'),",
                    "  (2, 2, 218.97, '2026-01-13 20:22:57'),",
                    "  (3, 1, 562.97, '2026-01-15 02:37:06'),",
                    "  (4, 1, 600.89, '2026-01-10 06:48:41');",
                    '',
                    'INSERT INTO order_lines (order_id, line_no, product, quantity, unit_price) VALUES',
                    "  (1, 1, 'Table clock', 4, 29.99),",
                    "  (2, 1, 'Garden gloves', 3, 72.99),",
                    "  (3, 1, 'Tea kettle', 3, 69.99),",
                    "  (4, 1, 'Travel pillow', 4, 89.99),",
                    "  (4, 2, 'Wool scarf', 3, 26.99),",
                    "  (3, 2, 'Water bottle', 2, 9.50),",
                    "  (4, 3, 'Lunch box', 4, 39.99),",
                    "  (3, 3, 'Desk fan', 4, 83.50);",
                    '',
                    "SELECT setval(pg_get_serial_sequence('customers', 'id'), (SELECT MAX(id) FROM customers));",
                    "SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT MAX(id) FROM orders));",
                ].join('\n'),
                tables: [
                    {
                        name: 'customers',
                        columns: ['id', 'name', 'email', 'city'],
                        count: 2,
                        sample: [
                            ['1', 'Ivan Chen', 'ivan.chen@example.com', 'Thika'],
                            ['2', 'Leila Haddad', 'leila.haddad@example.com', 'Recife'],
                        ],
                    },
                    {
                        name: 'orders',
                        columns: ['id', 'customer_id', 'total', 'created_at'],
                        count: 4,
                        sample: [
                            ['1', '1', '119.96', '2026-01-17 14:09:45'],
                            ['2', '2', '218.97', '2026-01-13 20:22:57'],
                            ['3', '1', '562.97', '2026-01-15 02:37:06'],
                            ['4', '1', '600.89', '2026-01-10 06:48:41'],
                        ],
                    },
                    {
                        name: 'order_lines',
                        columns: ['order_id', 'line_no', 'product', 'quantity', 'unit_price'],
                        count: 8,
                        sample: [
                            ['1', '1', 'Table clock', '4', '29.99'],
                            ['2', '1', 'Garden gloves', '3', '72.99'],
                            ['3', '1', 'Tea kettle', '3', '69.99'],
                            ['4', '1', 'Travel pillow', '4', '89.99'],
                            ['4', '2', 'Wool scarf', '3', '26.99'],
                            ['3', '2', 'Water bottle', '2', '9.50'],
                            ['4', '3', 'Lunch box', '4', '39.99'],
                            ['3', '3', 'Desk fan', '4', '83.50'],
                        ],
                    },
                ],
                notes: [],
            },
        },
        {
            input: [
                'Table authors {',
                '  id integer [pk]',
                '  name varchar [not null]',
                '}',
                'Table books {',
                '  id integer [pk]',
                '  author_id integer [not null, ref: > authors.id]',
                '  title varchar [not null]',
                '  published date',
                '}',
            ].join('\n'),
            options: { rows: 2, children: 1, format: 'JSON' },
            result: {
                output: [
                    '{',
                    '  "authors": [',
                    '    {"id":1,"name":"Ivan Chen"},',
                    '    {"id":2,"name":"Leila Haddad"}',
                    '  ],',
                    '  "books": [',
                    '    {"id":1,"author_id":1,"title":"The long summer","published":"2026-01-25"},',
                    '    {"id":2,"author_id":2,"title":"Small wins","published":"2026-01-18"}',
                    '  ]',
                    '}',
                ].join('\n'),
                tables: [
                    {
                        name: 'authors',
                        columns: ['id', 'name'],
                        count: 2,
                        sample: [
                            ['1', 'Ivan Chen'],
                            ['2', 'Leila Haddad'],
                        ],
                    },
                    {
                        name: 'books',
                        columns: ['id', 'author_id', 'title', 'published'],
                        count: 2,
                        sample: [
                            ['1', '1', 'The long summer', '2026-01-25'],
                            ['2', '2', 'Small wins', '2026-01-18'],
                        ],
                    },
                ],
                notes: [],
            },
        },
    ],
});
