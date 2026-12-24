import { readJson, sortNode, valueOf, type JsonNode } from '@/lib/json-tree';

type Json = string | number | boolean | null;
type Step = string | number;

type Selector =
    | { kind: 'name'; name: string }
    | { kind: 'index'; index: number }
    | { kind: 'wild' }
    | { kind: 'slice'; start?: number; end?: number; step?: number }
    | { kind: 'filter'; expr: Expr };
type Segment = {
    deep: boolean;
    selectors: Selector[];
};
type Expr =
    | { kind: 'or' | 'and'; left: Expr; right: Expr }
    | { kind: 'not'; expr: Expr }
    | { kind: 'cmp'; op: string; left: Expr; right: Expr }
    | { kind: 'path'; root: '$' | '@'; segments: Segment[] }
    | { kind: 'literal'; value: Json };

export type PathMatch = { path: Step[]; node: JsonNode };

export class JsonPathError extends Error {
    constructor(
        readonly reason: string,
        readonly at: number,
    ) {
        super(`Character ${at + 1}: ${reason}`);
    }
}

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

function children(match: PathMatch): PathMatch[] {
    const { node, path } = match;
    if (node.kind === 'array')
        return node.items.map((item, index) => ({ path: [...path, index], node: item }));
    if (node.kind === 'object')
        return node.entries.map(([key, item]) => ({ path: [...path, key], node: item }));
    return [];
}

function descendants(match: PathMatch, into: PathMatch[] = []) {
    into.push(match);
    for (const child of children(match)) descendants(child, into);
    return into;
}

function select(match: PathMatch, selector: Selector, root: PathMatch): PathMatch[] {
    const { node, path } = match;
    if (selector.kind === 'wild') return children(match);
    if (selector.kind === 'filter')
        return children(match).filter((child) => holds(selector.expr, child, root));
    if (selector.kind === 'name') {
        if (node.kind !== 'object') return [];
        const found = node.entries.findLast(([key]) => key === selector.name);
        return found ? [{ path: [...path, selector.name], node: found[1] }] : [];
    }
    if (node.kind !== 'array') return [];
    const { items } = node;
    const at = (index: number): PathMatch[] => {
        const item = items[index];
        return item ? [{ path: [...path, index], node: item }] : [];
    };
    if (selector.kind === 'index')
        return at(selector.index < 0 ? items.length + selector.index : selector.index);
    const step = selector.step ?? 1;
    const place = (index: number) =>
        index < 0
            ? Math.max(items.length + index, step > 0 ? 0 : -1)
            : Math.min(index, step > 0 ? items.length : items.length - 1);
    const start =
        selector.start === undefined ? (step > 0 ? 0 : items.length - 1) : place(selector.start);
    const end = selector.end === undefined ? (step > 0 ? items.length : -1) : place(selector.end);
    const out: PathMatch[] = [];
    for (let index = start; step > 0 ? index < end : index > end; index += step)
        out.push(...at(index));
    return out;
}

function follow(segments: Segment[], start: PathMatch, root: PathMatch) {
    let matches = [start];
    for (const segment of segments) {
        const next: PathMatch[] = [];
        for (const match of matches)
            for (const target of segment.deep ? descendants(match) : [match])
                for (const selector of segment.selectors)
                    for (const found of select(target, selector, root)) next.push(found);
        matches = next;
    }
    return matches;
}

type Value = { value?: Json | JsonNode };

const plain = (node: JsonNode): Json | JsonNode =>
    node.kind === 'number'
        ? Number(node.raw)
        : node.kind === 'string' || node.kind === 'literal'
          ? node.value
          : node;

function evaluate(expr: Expr, current: PathMatch, root: PathMatch): Value {
    if (expr.kind === 'literal') return { value: expr.value };
    if (expr.kind === 'path') {
        const [first] = follow(expr.segments, expr.root === '@' ? current : root, root);
        return first ? { value: plain(first.node) } : {};
    }
    if (expr.kind === 'not') return { value: !holds(expr.expr, current, root) };
    if (expr.kind === 'and')
        return { value: holds(expr.left, current, root) && holds(expr.right, current, root) };
    if (expr.kind !== 'cmp')
        return { value: holds(expr.left, current, root) || holds(expr.right, current, root) };
    return {
        value: compare(
            expr.op,
            evaluate(expr.left, current, root),
            evaluate(expr.right, current, root),
        ),
    };
}

const truthy = (found: Value) => found.value !== undefined;
const holds = (expr: Expr, current: PathMatch, root: PathMatch): boolean => {
    const found = evaluate(expr, current, root);
    return expr.kind === 'path' ? truthy(found) : found.value === true;
};

const exact = (value: Json | JsonNode | undefined) =>
    value !== null && typeof value === 'object' ? JSON.stringify(valueOf(sortNode(value))) : value;

function compare(op: string, left: Value, right: Value) {
    const same = exact(left.value) === exact(right.value);
    if (op === '==') return same;
    if (op === '!=') return !same;
    const a = left.value;
    const b = right.value;
    const ordered =
        (typeof a === 'number' && typeof b === 'number') ||
        (typeof a === 'string' && typeof b === 'string');
    if (!ordered) return op.endsWith('=') && a !== undefined && same;
    if (op === '<') return a < b;
    if (op === '<=') return a <= b;
    return op === '>' ? a > b : a >= b;
}

export function queryJsonPath(node: JsonNode, query: string): PathMatch[] {
    const root: PathMatch = { path: [], node };
    return follow(new Parser(query.trim()).query(), root, root);
}

export const pathOf = (path: Step[]) =>
    `$${path
        .map((step) =>
            typeof step === 'number'
                ? `[${step}]`
                : /^[A-Za-z_][\w]*$/.test(step)
                  ? `.${step}`
                  : `['${step.replace(/[\\']/g, '\\$&')}']`,
        )
        .join('')}`;

const DOC = readJson('{"a":[{"b":1,"c d":"x"},{"b":3},{"n":null}],"e":2}').node;
const paths = (query: string) =>
    queryJsonPath(DOC, query)
        .map((match) => pathOf(match.path))
        .join(' ');
console.assert(paths('$.a[?@.b > $.e].b') === '$.a[1].b', 'filters compare with the root');
console.assert(paths('$.a[?(@.n)]') === '$.a[2]', 'a null value exists');
console.assert(paths("$..['c d']") === "$.a[0]['c d']", 'names in quotes at any depth');
console.assert(paths('$.a[::-1].b') === '$.a[1].b $.a[0].b', 'slices go backwards');
