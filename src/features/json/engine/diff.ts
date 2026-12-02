import { formatJson } from './format';
import { type Json, isObject, typeOf } from './types';

export type ChangeKind = 'added' | 'removed' | 'changed' | 'moved';
export interface Change {
    kind: ChangeKind;
    /** `$.key.child[2]` */
    path: string;
    from?: Json | string[];
    to?: Json | string[];
}
export interface DiffOptions {
    ignoreOrder?: boolean;
    ignoreCase?: boolean;
}

/** Structural differences between two JSON values. */
export function diffJson(
    a: Json,
    b: Json,
    opts: DiffOptions = {},
    path = '$',
    out: Change[] = [],
): Change[] {
    if (typeOf(a) !== typeOf(b)) {
        out.push({ kind: 'changed', path, from: a, to: b });
        return out;
    }
    if (isObject(a) && isObject(b)) {
        if (!opts.ignoreOrder) {
            const ka = Object.keys(a).filter((k) => k in b);
            const kb = Object.keys(b).filter((k) => k in a);
            if (ka.join('\u0000') !== kb.join('\u0000'))
                out.push({ kind: 'moved', path, from: ka, to: kb });
        }
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
            const p = `${path}.${k}`;
            if (!(k in b)) out.push({ kind: 'removed', path: p, from: a[k] });
            else if (!(k in a)) out.push({ kind: 'added', path: p, to: b[k] });
            else diffJson(a[k], b[k], opts, p, out);
        }
        return out;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        for (let i = 0; i < Math.max(a.length, b.length); i++) {
            const p = `${path}[${i}]`;
            if (i >= b.length) out.push({ kind: 'removed', path: p, from: a[i] });
            else if (i >= a.length) out.push({ kind: 'added', path: p, to: b[i] });
            else diffJson(a[i], b[i], opts, p, out);
        }
        return out;
    }
    const norm = (x: Json) => (opts.ignoreCase && typeof x === 'string' ? x.toLowerCase() : x);
    if (norm(a) !== norm(b)) out.push({ kind: 'changed', path, from: a, to: b });
    return out;
}

/** Where each JSON path starts in the text (1-based line), so Compare can point at it. */
export function pathLines(text: string): Map<string, number> {
    const map = new Map<string, number>();
    type Frame = { t: 'o'; k: string | null } | { t: 'a'; i: number };
    const stack: Frame[] = [];
    let line = 1;
    let i = 0;
    const path = () => '$' + stack.map((f) => (f.t === 'a' ? `[${f.i}]` : `.${f.k}`)).join('');
    const valueStart = () => {
        const top = stack[stack.length - 1];
        if (!top || top.t === 'a' || top.k != null) {
            const p = path();
            if (!map.has(p)) map.set(p, line);
        }
    };
    while (i < text.length) {
        const c = text[i];
        if (c === '\n') {
            line++;
            i++;
            continue;
        }
        if (c === '"') {
            let j = i + 1;
            let str = '';
            while (j < text.length && text[j] !== '"') {
                if (text[j] === '\\') {
                    str += text[j + 1];
                    j += 2;
                } else {
                    if (text[j] === '\n') line++;
                    str += text[j++];
                }
            }
            const top = stack[stack.length - 1];
            let k = j + 1;
            while (/\s/.test(text[k] ?? '')) k++;
            if (top && top.t === 'o' && top.k == null && text[k] === ':') top.k = str;
            else valueStart();
            i = j + 1;
            continue;
        }
        if (c === '{' || c === '[') {
            valueStart();
            stack.push(c === '{' ? { t: 'o', k: null } : { t: 'a', i: 0 });
            i++;
            continue;
        }
        if (c === '}' || c === ']') {
            stack.pop();
            i++;
            continue;
        }
        if (c === ',') {
            const top = stack[stack.length - 1];
            if (top) {
                if (top.t === 'a') top.i++;
                else top.k = null;
            }
            i++;
            continue;
        }
        if (/[-0-9tfn]/.test(c)) {
            valueStart();
            while (i < text.length && /[^,\]}\s]/.test(text[i])) i++;
            continue;
        }
        i++;
    }
    return map;
}

type Op = { t: ' ' | '-' | '+'; line: string; a: number; b: number };

/**
 * Line-by-line edit script (longest common subsequence; removals before additions, as in Git).
 * `key` decides when two lines count as equal (e.g. ignoring case). Null when too large.
 */
function lineOps(A: string[], B: string[], key: (l: string) => string = (l) => l): Op[] | null {
    if (A.length * B.length > 4e6) return null;
    const KA = A.map(key);
    const KB = B.map(key);
    const L = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
    for (let x = A.length - 1; x >= 0; x--)
        for (let y = B.length - 1; y >= 0; y--)
            L[x][y] = KA[x] === KB[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
    const ops: Op[] = [];
    let x = 0;
    let y = 0;
    while (x < A.length || y < B.length) {
        if (x < A.length && y < B.length && KA[x] === KB[y]) {
            ops.push({ t: ' ', line: A[x], a: x + 1, b: y + 1 });
            x++;
            y++;
        } else if (x < A.length && (y >= B.length || L[x + 1][y] >= L[x][y + 1])) {
            ops.push({ t: '-', line: A[x], a: x + 1, b: y });
            x++;
        } else {
            ops.push({ t: '+', line: B[y], a: x, b: y + 1 });
            y++;
        }
    }
    return ops;
}

/** Unified diff of two texts (Git / code review compatible). Null when too large. */
export function unifiedTextDiff(
    a: string,
    b: string,
    names: [string, string] = ['original.txt', 'changed.txt'],
): string | null {
    const ops = lineOps(a.split('\n'), b.split('\n'));
    if (!ops) return null;
    const out = [`--- a/${names[0]}`, `+++ b/${names[1]}`];
    let k = 0;
    while (k < ops.length) {
        if (ops[k].t === ' ') {
            k++;
            continue;
        }
        const start = Math.max(0, k - 3);
        let end = k;
        while (end < ops.length) {
            if (ops[end].t !== ' ') {
                end++;
                continue;
            }
            let run = 0;
            while (end + run < ops.length && ops[end + run].t === ' ') run++;
            if (run > 6 || end + run >= ops.length) {
                end = Math.min(ops.length, end + 3);
                break;
            }
            end += run;
        }
        const hunk = ops.slice(start, end);
        const before = ops.slice(0, start);
        out.push(
            `@@ -${before.filter((o) => o.t !== '+').length + 1},${hunk.filter((o) => o.t !== '+').length} +${before.filter((o) => o.t !== '-').length + 1},${hunk.filter((o) => o.t !== '-').length} @@`,
        );
        hunk.forEach((o) => out.push(o.t + o.line));
        k = end;
    }
    return `${out.join('\n')}\n`;
}

/** Unified diff of the two formatted versions (Git / code review compatible). Null when too large. */
export const unifiedDiff = (a: Json, b: Json): string | null =>
    unifiedTextDiff(formatJson(a, 2), formatJson(b, 2), ['original.json', 'changed.json']);

export interface TextDiff {
    changes: Change[];
    /** The editor line of each change's path, in A and in B. */
    linesA: Map<string, number>;
    linesB: Map<string, number>;
}

/**
 * Compare two texts line by line (SQL, Markdown). Each difference is a Change whose path names the
 * line ("Line 4", "Line 4 → 5"): removed and added lines next to each other pair up as "changed".
 */
export function diffLines(
    a: string,
    b: string,
    {
        ignoreCase = false,
        ignoreSpace = false,
    }: { ignoreCase?: boolean; ignoreSpace?: boolean } = {},
): TextDiff {
    const key = (l: string) => {
        let k = ignoreSpace ? l.trim().replace(/\s+/g, ' ') : l;
        if (ignoreCase) k = k.toLowerCase();
        return k;
    };
    const A = a.split('\n');
    const B = b.split('\n');
    // Blank lines don't count as differences when spacing is ignored
    const ops = (lineOps(A, B, key) ?? []).filter(
        (o) => !(ignoreSpace && o.t !== ' ' && !o.line.trim()),
    );
    const changes: Change[] = [];
    const linesA = new Map<string, number>();
    const linesB = new Map<string, number>();
    let k = 0;
    while (k < ops.length) {
        if (ops[k].t === ' ') {
            k++;
            continue;
        }
        const del: Op[] = [];
        const add: Op[] = [];
        while (k < ops.length && ops[k].t === '-') del.push(ops[k++]);
        while (k < ops.length && ops[k].t === '+') add.push(ops[k++]);
        for (let i = 0; i < Math.max(del.length, add.length); i++) {
            const d = del[i];
            const n = add[i];
            if (d && n) {
                const path = d.a === n.b ? `Line ${d.a}` : `Line ${d.a} → ${n.b}`;
                changes.push({ kind: 'changed', path, from: d.line, to: n.line });
                linesA.set(path, d.a);
                linesB.set(path, n.b);
            } else if (d) {
                const path = `Line ${d.a}`;
                changes.push({ kind: 'removed', path, from: d.line });
                linesA.set(path, d.a);
            } else if (n) {
                const path = `Line ${n.b} (new)`;
                changes.push({ kind: 'added', path, to: n.line });
                linesB.set(path, n.b);
            }
        }
    }
    return { changes, linesA, linesB };
}

/** JSON Patch (RFC 6902) pointer from a `$.a.b[2]` path. */
export const toPointer = (path: string) =>
    '/' +
    path
        .replace(/^\$/, '')
        .replace(/\[(\d+)\]/g, '.$1')
        .split('.')
        .filter(Boolean)
        .map((k) => k.replace(/~/g, '~0').replace(/\//g, '~1'))
        .join('/');

export function toJsonPatch(changes: Change[]) {
    return changes
        .filter((c) => c.kind !== 'moved')
        .map((c) =>
            c.kind === 'added'
                ? { op: 'add', path: toPointer(c.path), value: c.to }
                : c.kind === 'removed'
                  ? { op: 'remove', path: toPointer(c.path) }
                  : { op: 'replace', path: toPointer(c.path), value: c.to },
        );
}
