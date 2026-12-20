import { lineDiff, pairLines } from '@/lib/md-diff';

export type DiffOp = { t: ' ' | '-' | '+'; line: string; a: number; b: number };

export type LineChange = {
    kind: 'added' | 'removed' | 'changed';
    path: string;
    from?: string;
    to?: string;
};

export type DiffIgnoring = { ignoreSpace?: boolean; ignoreCase?: boolean };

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
): DiffOp[] {
    let a = 0;
    let b = 0;
    return lineDiff(left, right, key).map((op): DiffOp => {
        if (op.kind === 'same') return { t: ' ', line: op.before ?? op.text, a: ++a, b: ++b };
        if (op.kind === 'removed') return { t: '-', line: op.text, a: ++a, b };
        return { t: '+', line: op.text, a, b: ++b };
    });
}

export function blankOnly(changed: boolean[], texts: string[]) {
    const quiet = changed.map(() => false);
    let at = 0;
    while (at < changed.length) {
        if (!changed[at]) {
            at++;
            continue;
        }
        const from = at;
        while (at < changed.length && changed[at]) at++;
        if (texts.slice(from, at).every((text) => !text.trim())) quiet.fill(true, from, at);
    }
    return quiet;
}

const quietOf = (ops: DiffOp[], skipBlank: boolean) =>
    skipBlank
        ? blankOnly(
              ops.map((op) => op.t !== ' '),
              ops.map((op) => op.line),
          )
        : ops.map(() => false);

const NO_NEWLINE = '\\ No newline at end of file';

export function unifiedPatch(
    ops: DiffOp[],
    names: [string, string],
    quiet: boolean[] = [],
    open: [a: number, b: number] = [0, 0],
    raw?: [a: string[], b: string[]],
) {
    const out = [`--- a/${names[0]}`, `+++ b/${names[1]}`];
    const textA = (op: DiffOp) => raw?.[0][op.a - 1] ?? op.line;
    const textB = (op: DiffOp) => raw?.[1][op.b - 1] ?? op.line;
    const ends = (op: DiffOp) =>
        op.t === ' ' &&
        ((op.a === open[0]) !== (op.b === open[1]) ||
            (textA(op) !== textB(op) &&
                textA(op).replace(/\r$/, '') === textB(op).replace(/\r$/, '')));
    const kind = (index: number) => {
        const op = ops[index];
        if (!op) return ' ';
        if (ends(op)) return '!';
        return quiet[index] ? ' ' : op.t;
    };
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
        const range = (skip: string) => {
            const size = count(hunk, skip);
            return `${count(before, skip) + (size ? 1 : 0)},${size}`;
        };
        out.push(`@@ -${range('+')} +${range('-')} @@`);
        for (const op of hunk) {
            const endsA = op.t !== '+' && op.a === open[0];
            const endsB = op.t !== '-' && op.b === open[1];
            if (ends(op)) {
                out.push(`-${textA(op)}`, ...(endsA ? [NO_NEWLINE] : []), `+${textB(op)}`);
                if (endsB) out.push(NO_NEWLINE);
                continue;
            }
            out.push(op.t + (op.t === '+' ? textB(op) : textA(op)));
            if (endsA || endsB) out.push(NO_NEWLINE);
        }
        k = end;
    }
    return `${out.join('\n')}\n`;
}

export function lineChanges(ops: DiffOp[], quiet: boolean[] = []): LineChange[] {
    const changes: LineChange[] = [];
    let k = 0;
    while (k < ops.length) {
        if (ops[k]?.t === ' ' || quiet[k]) {
            k++;
            continue;
        }
        const gone: DiffOp[] = [];
        const added: DiffOp[] = [];
        while (ops[k]?.t === '-') gone.push(ops[k++] as DiffOp);
        while (ops[k]?.t === '+') added.push(ops[k++] as DiffOp);
        for (const [from, to] of pairLines(
            gone.map((op) => op.line),
            added.map((op) => op.line),
        )) {
            const was = from === undefined ? undefined : gone[from];
            const now = to === undefined ? undefined : added[to];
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

export const textLines = (text: string) => (text ? text.replace(/\r?\n$/, '').split(/\r?\n/) : []);

export function compareTexts(
    a: string,
    b: string,
    ignoring: DiffIgnoring,
    names: [string, string],
): TextComparison {
    const left = textLines(a);
    const right = textLines(b);
    const raw: [string[], string[]] = [
        a ? a.replace(/\n$/, '').split('\n') : [],
        b ? b.replace(/\n$/, '').split('\n') : [],
    ];
    const ops = lineOps(left, right, lineKey(ignoring));
    const quiet = quietOf(ops, ignoring.ignoreSpace === true);
    const changes = lineChanges(ops, quiet);
    const open: [number, number] = [
        /\n$/.test(a) ? 0 : left.length,
        /\n$/.test(b) ? 0 : right.length,
    ];
    const last = ops.at(-1);
    if (!changes.length && last?.t === ' ' && (last.a === open[0]) !== (last.b === open[1]))
        changes.push({
            kind: 'changed',
            path: `Line ${last.b} · ${last.b === open[1] ? 'no line break' : 'line break'} at the end`,
            from: last.line,
            to: last.line,
        });
    const patch = unifiedPatch(ops, names, quiet, open, raw);
    if (!changes.length && patch.includes('\n@@'))
        changes.push({
            kind: 'changed',
            path: 'Line endings',
            from: a.includes('\r\n') ? 'Windows (CRLF)' : 'Unix (LF)',
            to: b.includes('\r\n') ? 'Windows (CRLF)' : 'Unix (LF)',
        });
    return {
        identical: changes.length === 0,
        count: changes.length,
        changes,
        diff: changes.length ? patch : '',
    };
}

const SAMPLE = compareTexts('milk\neggs\nbread', 'milk\nbread\nbutter', {}, ['a.txt', 'b.txt']);
console.assert(
    SAMPLE?.diff ===
        '--- a/a.txt\n+++ b/b.txt\n@@ -1,3 +1,3 @@\n milk\n-eggs\n-bread\n\\ No newline at end of file\n+bread\n+butter\n\\ No newline at end of file\n' &&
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
    compareTexts('a\n\nb\nc', 'a\nb\nC', { ignoreSpace: true }, ['x', 'y']).diff ===
        '--- a/x\n+++ b/y\n@@ -1,4 +1,3 @@\n a\n-\n b\n-c\n\\ No newline at end of file\n+C\n\\ No newline at end of file\n',
    'blank-only changes are skipped, and the patch still counts them',
);
console.assert(
    compareTexts('a\nb\n', 'a\nc\n', {}, ['x', 'y']).diff ===
        '--- a/x\n+++ b/y\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n' &&
        compareTexts('', 'new\n', {}, ['x', 'y']).diff ===
            '--- a/x\n+++ b/y\n@@ -0,0 +1,1 @@\n+new\n',
    'a closing line break is not a line, and an empty side starts at 0',
);
console.assert(
    canonicalJson('{"b":1,"a":{"d":2,"c":[3]}}') ===
        canonicalJson('{ "a": {"c":[3],"d":2}, "b":1 }') && canonicalJson('{bad') === undefined,
    'JSON compares by meaning, not key order or spacing',
);
