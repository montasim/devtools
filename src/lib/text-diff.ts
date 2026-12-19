export type DiffOp = { t: ' ' | '-' | '+'; line: string; a: number; b: number };

export type LineChange = {
    kind: 'added' | 'removed' | 'changed';
    path: string;
    from?: string;
    to?: string;
};

export type DiffIgnoring = { ignoreSpace?: boolean; ignoreCase?: boolean };

export const DIFF_LIMIT = 4_000_000;

const sortKeys = (value: unknown): unknown =>
    Array.isArray(value)
        ? value.map(sortKeys)
        : value && typeof value === 'object'
          ? Object.fromEntries(
                Object.keys(value)
                    .sort()
                    .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
            )
          : value;

export function canonicalJson(text: string) {
    try {
        return JSON.stringify(sortKeys(JSON.parse(text)), null, 2);
    } catch {
        return undefined;
    }
}

export const lineKey =
    ({ ignoreSpace = false, ignoreCase = false }: DiffIgnoring) =>
    (line: string) => {
        const spaced = ignoreSpace ? line.trim().replace(/\s+/g, ' ') : line;
        return ignoreCase ? spaced.toLowerCase() : spaced;
    };

export function lineOps(
    left: string[],
    right: string[],
    key: (line: string) => string = (line) => line,
): DiffOp[] | null {
    if (left.length * right.length > DIFF_LIMIT) return null;
    const keysA = left.map(key);
    const keysB = right.map(key);
    const width = right.length + 1;
    const table = new Uint32Array((left.length + 1) * width);
    const at = (x: number, y: number) => table[x * width + y] ?? 0;
    for (let x = left.length - 1; x >= 0; x--)
        for (let y = right.length - 1; y >= 0; y--)
            table[x * width + y] =
                keysA[x] === keysB[y] ? at(x + 1, y + 1) + 1 : Math.max(at(x + 1, y), at(x, y + 1));
    const ops: DiffOp[] = [];
    let x = 0;
    let y = 0;
    while (x < left.length || y < right.length) {
        if (x < left.length && y < right.length && keysA[x] === keysB[y]) {
            ops.push({ t: ' ', line: left[x] ?? '', a: x + 1, b: y + 1 });
            x++;
            y++;
        } else if (x < left.length && (y >= right.length || at(x + 1, y) >= at(x, y + 1))) {
            ops.push({ t: '-', line: left[x] ?? '', a: x + 1, b: y });
            x++;
        } else {
            ops.push({ t: '+', line: right[y] ?? '', a: x, b: y + 1 });
            y++;
        }
    }
    return ops;
}

export function unifiedPatch(ops: DiffOp[], names: [string, string]) {
    const out = [`--- a/${names[0]}`, `+++ b/${names[1]}`];
    const kind = (index: number) => ops[index]?.t ?? ' ';
    let k = 0;
    while (k < ops.length) {
        if (kind(k) === ' ') {
            k++;
            continue;
        }
        const start = Math.max(0, k - 3);
        let end = k;
        while (end < ops.length) {
            if (kind(end) !== ' ') {
                end++;
                continue;
            }
            let run = 0;
            while (end + run < ops.length && kind(end + run) === ' ') run++;
            if (run > 6 || end + run >= ops.length) {
                end = Math.min(ops.length, end + 3);
                break;
            }
            end += run;
        }
        const hunk = ops.slice(start, end);
        const before = ops.slice(0, start);
        const count = (list: DiffOp[], skip: string) => list.filter((op) => op.t !== skip).length;
        out.push(
            `@@ -${count(before, '+') + 1},${count(hunk, '+')} +${count(before, '-') + 1},${count(hunk, '-')} @@`,
        );
        for (const op of hunk) out.push(op.t + op.line);
        k = end;
    }
    return `${out.join('\n')}\n`;
}

export function lineChanges(ops: DiffOp[]): LineChange[] {
    const changes: LineChange[] = [];
    let k = 0;
    while (k < ops.length) {
        if (ops[k]?.t === ' ') {
            k++;
            continue;
        }
        const gone: DiffOp[] = [];
        const added: DiffOp[] = [];
        while (ops[k]?.t === '-') gone.push(ops[k++] as DiffOp);
        while (ops[k]?.t === '+') added.push(ops[k++] as DiffOp);
        for (let i = 0; i < Math.max(gone.length, added.length); i++) {
            const was = gone[i];
            const now = added[i];
            if (was && now)
                changes.push({
                    kind: 'changed',
                    path: was.a === now.b ? `Line ${was.a}` : `Line ${was.a} → ${now.b}`,
                    from: was.line,
                    to: now.line,
                });
            else if (was) changes.push({ kind: 'removed', path: `Line ${was.a}`, from: was.line });
            else if (now)
                changes.push({ kind: 'added', path: `Line ${now.b} (new)`, to: now.line });
        }
    }
    return changes;
}

export type TextComparison = {
    identical: boolean;
    count: number;
    changes: LineChange[];
    diff: string;
};

export function compareTexts(
    a: string,
    b: string,
    ignoring: DiffIgnoring,
    names: [string, string],
): TextComparison | null {
    const all = lineOps(a.split('\n'), b.split('\n'), lineKey(ignoring));
    if (!all) return null;
    const ops = ignoring.ignoreSpace ? all.filter((op) => op.t === ' ' || op.line.trim()) : all;
    const changes = lineChanges(ops);
    return {
        identical: changes.length === 0,
        count: changes.length,
        changes,
        diff: changes.length ? unifiedPatch(ops, names) : '',
    };
}

const SAMPLE = compareTexts('milk\neggs\nbread', 'milk\nbread\nbutter', {}, ['a.txt', 'b.txt']);
console.assert(
    SAMPLE?.diff === '--- a/a.txt\n+++ b/b.txt\n@@ -1,3 +1,3 @@\n milk\n-eggs\n bread\n+butter\n' &&
        SAMPLE.changes.map((change) => change.kind).join() === 'removed,added',
    'text comparison',
);
console.assert(
    compareTexts('Ship  in 3 days', 'ship in 3 days', { ignoreSpace: true, ignoreCase: true }, [
        'a',
        'b',
    ])?.identical === true,
    'ignoring space and case',
);
console.assert(
    canonicalJson('{"b":1,"a":{"d":2,"c":[3]}}') ===
        canonicalJson('{ "a": {"c":[3],"d":2}, "b":1 }') && canonicalJson('{bad') === undefined,
    'JSON compares by meaning, not key order or spacing',
);
