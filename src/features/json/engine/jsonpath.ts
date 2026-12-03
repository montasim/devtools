/*
 * JSONPath (RFC 9535 subset), parsed by hand: no eval, so a query can never run code.
 *
 *   $  .key  ['key']  [0]  [-1]  [*]  .*  ..key  ..*  [0:5:2]  ['a','b']  [0,2]
 *   [?(@.price < 10 && @.tags)]  with == != < <= > >= && || ! ( ) and $ / @ paths
 */
import type { Json } from './types';

type Selector =
    | { kind: 'name'; name: string }
    | { kind: 'index'; index: number }
    | { kind: 'wild' }
    | { kind: 'slice'; start?: number; end?: number; step?: number }
    | { kind: 'filter'; expr: Expr };
interface Segment {
    deep: boolean;
    selectors: Selector[];
}
type Expr =
    | { kind: 'or' | 'and'; left: Expr; right: Expr }
    | { kind: 'not'; expr: Expr }
    | { kind: 'cmp'; op: string; left: Expr; right: Expr }
    | { kind: 'path'; root: '$' | '@'; segments: Segment[] }
    | { kind: 'literal'; value: Json };

export interface PathMatch {
    /** Where the value is, as a normalized path: $['store']['book'][0]. */
    path: string;
    value: Json;
}

export class JsonPathError extends Error {
    constructor(
        message: string,
        readonly at: number,
    ) {
        super(`${message} (at character ${at + 1})`);
    }
}

// ---------- Parser ----------

class Parser {
    i = 0;
    constructor(readonly s: string) {}

    fail(msg: string): never {
        throw new JsonPathError(msg, this.i);
    }
    space() {
        while (/\s/.test(this.s[this.i] ?? '')) this.i++;
    }
    eat(text: string) {
        this.space();
        if (this.s.startsWith(text, this.i)) {
            this.i += text.length;
            return true;
        }
        return false;
    }
    expect(text: string) {
        if (!this.eat(text)) this.fail(`Expected “${text}”`);
    }

    query(): Segment[] {
        this.space();
        if (!this.eat('$')) this.fail('A query starts with $');
        const segments = this.segments();
        this.space();
        if (this.i < this.s.length) this.fail(`Unexpected “${this.s[this.i]}”`);
        return segments;
    }

    segments(): Segment[] {
        const out: Segment[] = [];
        for (;;) {
            this.space();
            if (this.s.startsWith('..', this.i)) {
                this.i += 2;
                if (this.s[this.i] === '[') {
                    this.i++;
                    out.push({ deep: true, selectors: this.bracket() });
                } else out.push({ deep: true, selectors: [this.dotted()] });
            } else if (this.s[this.i] === '.') {
                this.i++;
                out.push({ deep: false, selectors: [this.dotted()] });
            } else if (this.s[this.i] === '[') {
                this.i++;
                out.push({ deep: false, selectors: this.bracket() });
            } else return out;
        }
    }

    /** After a dot: a name or *. */
    dotted(): Selector {
        if (this.s[this.i] === '*') {
            this.i++;
            return { kind: 'wild' };
        }
        const m = /^[A-Za-z_\u0080-￿$][\w\u0080-￿$-]*/.exec(this.s.slice(this.i));
        if (!m) this.fail('Expected a name or * after the dot');
        this.i += m[0].length;
        return { kind: 'name', name: m[0] };
    }

    /** Inside [ ]: selectors separated by commas. */
    bracket(): Selector[] {
        const out: Selector[] = [];
        do out.push(this.selector());
        while (this.eat(','));
        this.expect(']');
        return out;
    }

    selector(): Selector {
        this.space();
        const c = this.s[this.i];
        if (c === '*') {
            this.i++;
            return { kind: 'wild' };
        }
        if (c === "'" || c === '"') return { kind: 'name', name: this.string() };
        if (c === '?') {
            this.i++;
            this.space();
            // [?(expr)] and [?expr] are both accepted
            return { kind: 'filter', expr: this.or() };
        }
        const num = () => {
            this.space();
            const m = /^-?\d+/.exec(this.s.slice(this.i));
            if (!m) return undefined;
            this.i += m[0].length;
            return Number(m[0]);
        };
        const start = num();
        this.space();
        if (this.s[this.i] === ':') {
            this.i++;
            const end = num();
            let step: number | undefined;
            if (this.eat(':')) step = num();
            if (step === 0) this.fail('A slice step can’t be 0');
            return { kind: 'slice', start, end, step };
        }
        if (start === undefined)
            this.fail('Expected a name in quotes, a number, *, a slice or ?filter');
        return { kind: 'index', index: start };
    }

    string(): string {
        const q = this.s[this.i++];
        let out = '';
        while (this.i < this.s.length && this.s[this.i] !== q) {
            if (this.s[this.i] === '\\') {
                const e = this.s[++this.i];
                out += e === 'n' ? '\n' : e === 't' ? '\t' : e;
            } else out += this.s[this.i];
            this.i++;
        }
        if (this.s[this.i] !== q) this.fail('Unclosed quote');
        this.i++;
        return out;
    }

    // Filter expressions: or > and > not > comparison > primary
    or(): Expr {
        let left = this.and();
        while (this.eat('||')) left = { kind: 'or', left, right: this.and() };
        return left;
    }
    and(): Expr {
        let left = this.not();
        while (this.eat('&&')) left = { kind: 'and', left, right: this.not() };
        return left;
    }
    not(): Expr {
        this.space();
        if (this.s[this.i] === '!' && this.s[this.i + 1] !== '=') {
            this.i++;
            return { kind: 'not', expr: this.not() };
        }
        return this.comparison();
    }
    comparison(): Expr {
        const left = this.primary();
        this.space();
        const op = ['==', '!=', '<=', '>=', '<', '>'].find((o) => this.s.startsWith(o, this.i));
        if (!op) return left;
        this.i += op.length;
        return { kind: 'cmp', op, left, right: this.primary() };
    }
    primary(): Expr {
        this.space();
        const c = this.s[this.i];
        if (c === '(') {
            this.i++;
            const e = this.or();
            this.expect(')');
            return e;
        }
        if (c === '@' || c === '$') {
            this.i++;
            return { kind: 'path', root: c, segments: this.segments() };
        }
        if (c === "'" || c === '"') return { kind: 'literal', value: this.string() };
        const rest = this.s.slice(this.i);
        const n = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(rest);
        if (n) {
            this.i += n[0].length;
            return { kind: 'literal', value: Number(n[0]) };
        }
        for (const [word, value] of [
            ['true', true],
            ['false', false],
            ['null', null],
        ] as const)
            if (rest.startsWith(word)) {
                this.i += word.length;
                return { kind: 'literal', value };
            }
        this.fail('Expected @, $, a value or (');
    }
}

// ---------- Evaluation ----------

type Node = { path: string; value: Json };
const isObj = (v: Json): v is Record<string, Json> =>
    !!v && typeof v === 'object' && !Array.isArray(v);
const key = (k: string) => `['${k.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`;

function children(n: Node): Node[] {
    if (Array.isArray(n.value))
        return n.value.map((value, i) => ({ path: `${n.path}[${i}]`, value }));
    if (isObj(n.value))
        return Object.entries(n.value).map(([k, value]) => ({ path: n.path + key(k), value }));
    return [];
}
function descendants(n: Node): Node[] {
    const out: Node[] = [n];
    for (const c of children(n)) out.push(...descendants(c));
    return out;
}

function select(n: Node, s: Selector, root: Node): Node[] {
    const v = n.value;
    switch (s.kind) {
        case 'name':
            return isObj(v) && Object.hasOwn(v, s.name)
                ? [{ path: n.path + key(s.name), value: v[s.name] }]
                : [];
        case 'index': {
            if (!Array.isArray(v)) return [];
            const i = s.index < 0 ? v.length + s.index : s.index;
            return i >= 0 && i < v.length ? [{ path: `${n.path}[${i}]`, value: v[i] }] : [];
        }
        case 'wild':
            return children(n);
        case 'slice': {
            if (!Array.isArray(v)) return [];
            const len = v.length;
            const step = s.step ?? 1;
            const norm = (x: number) =>
                x < 0 ? Math.max(len + x, step > 0 ? 0 : -1) : Math.min(x, len);
            const start = s.start === undefined ? (step > 0 ? 0 : len - 1) : norm(s.start);
            const end = s.end === undefined ? (step > 0 ? len : -1) : norm(s.end);
            const out: Node[] = [];
            for (let i = start; step > 0 ? i < end : i > end; i += step)
                if (i >= 0 && i < len) out.push({ path: `${n.path}[${i}]`, value: v[i] });
            return out;
        }
        case 'filter':
            return children(n).filter((c) => truthy(evaluate(s.expr, c, root)));
    }
}

function run(segments: Segment[], start: Node, root: Node): Node[] {
    let nodes = [start];
    for (const seg of segments) {
        const next: Node[] = [];
        for (const n of nodes)
            for (const target of seg.deep ? descendants(n) : [n])
                for (const s of seg.selectors) next.push(...select(target, s, root));
        nodes = next;
    }
    return nodes;
}

/** A filter value: a path gives its first match (or nothing), a literal itself. */
type Val = { nothing: true } | { nothing: false; value: Json };
const NOTHING: Val = { nothing: true };

function evaluate(e: Expr, current: Node, root: Node): Val {
    switch (e.kind) {
        case 'literal':
            return { nothing: false, value: e.value };
        case 'path': {
            const found = run(e.segments, e.root === '@' ? current : root, root);
            return found.length ? { nothing: false, value: found[0].value } : NOTHING;
        }
        case 'not':
            return { nothing: false, value: !truthy(evaluate(e.expr, current, root)) };
        case 'and':
            return {
                nothing: false,
                value:
                    truthy(evaluate(e.left, current, root)) &&
                    truthy(evaluate(e.right, current, root)),
            };
        case 'or':
            return {
                nothing: false,
                value:
                    truthy(evaluate(e.left, current, root)) ||
                    truthy(evaluate(e.right, current, root)),
            };
        case 'cmp':
            return {
                nothing: false,
                value: compare(
                    e.op,
                    evaluate(e.left, current, root),
                    evaluate(e.right, current, root),
                ),
            };
    }
}

/** A bare path tests that it exists; a value tests true. */
const truthy = (v: Val) => !v.nothing && v.value !== false;

function equal(a: Json, b: Json): boolean {
    if (a === b) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => equal((a as never)[k], (b as never)[k]));
}

function compare(op: string, a: Val, b: Val): boolean {
    if (op === '==' || op === '!=') {
        const same = a.nothing || b.nothing ? a.nothing && b.nothing : equal(a.value, b.value);
        return op === '==' ? same : !same;
    }
    if (a.nothing || b.nothing) return false;
    const x = a.value;
    const y = b.value;
    // Only numbers with numbers and strings with strings can be ordered
    if (!(
        (typeof x === 'number' && typeof y === 'number') ||
        (typeof x === 'string' && typeof y === 'string')
    ))
        return op === '<=' || op === '>=' ? equal(x, y) : false;
    switch (op) {
        case '<':
            return x < y;
        case '<=':
            return x <= y;
        case '>':
            return x > y;
        default:
            return x >= y;
    }
}

/** Parse a query; throws JsonPathError saying where it went wrong. */
export function parseJsonPath(query: string) {
    return new Parser(query).query();
}

export const jsonPathError = (query: string) => {
    if (!query.trim()) return '';
    try {
        parseJsonPath(query);
        return '';
    } catch (e) {
        return (e as Error).message;
    }
};

/** Every match of `query` in `value`, with its path, in document order. */
export function queryJsonPath(value: Json, query: string): PathMatch[] {
    const root = { path: '$', value };
    return run(parseJsonPath(query), root, root).map(({ path, value }) => ({ path, value }));
}
