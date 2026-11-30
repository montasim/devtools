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

/** Unified diff of the two formatted versions (Git / code review compatible). Null when too large. */
export function unifiedDiff(a: Json, b: Json): string | null {
    const A = formatJson(a, 2).split('\n');
    const B = formatJson(b, 2).split('\n');
    if (A.length * B.length > 4e6) return null;
    const L = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
    for (let x = A.length - 1; x >= 0; x--)
        for (let y = B.length - 1; y >= 0; y--)
            L[x][y] = A[x] === B[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
    const ops: [' ' | '-' | '+', string][] = [];
    let x = 0;
    let y = 0;
    while (x < A.length || y < B.length) {
        if (x < A.length && y < B.length && A[x] === B[y]) {
            ops.push([' ', A[x]]);
            x++;
            y++;
        } else if (x < A.length && (y >= B.length || L[x + 1][y] >= L[x][y + 1])) {
            ops.push(['-', A[x]]);
            x++;
        } // removals first, as in git
        else {
            ops.push(['+', B[y]]);
            y++;
        }
    }
    const out = ['--- a/original.json', '+++ b/changed.json'];
    let k = 0;
    while (k < ops.length) {
        if (ops[k][0] === ' ') {
            k++;
            continue;
        }
        const start = Math.max(0, k - 3);
        let end = k;
        while (end < ops.length) {
            if (ops[end][0] !== ' ') {
                end++;
                continue;
            }
            let run = 0;
            while (end + run < ops.length && ops[end + run][0] === ' ') run++;
            if (run > 6 || end + run >= ops.length) {
                end = Math.min(ops.length, end + 3);
                break;
            }
            end += run;
        }
        const hunk = ops.slice(start, end);
        const before = ops.slice(0, start);
        out.push(
            `@@ -${before.filter((o) => o[0] !== '+').length + 1},${hunk.filter((o) => o[0] !== '+').length} +${before.filter((o) => o[0] !== '-').length + 1},${hunk.filter((o) => o[0] !== '-').length} @@`,
        );
        hunk.forEach(([t, l]) => out.push(t + l));
        k = end;
    }
    return `${out.join('\n')}\n`;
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
