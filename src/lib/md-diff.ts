import type { Get } from '@/lib/csv-table';
import type { DiffLine, JsonChange } from '@/lib/json-diff';

const LEFT = [
    '# Setup',
    '',
    'Install the CLI with `npm i -g notes-cli`.',
    '',
    '## Options',
    '- `--watch` rebuilds on change',
    '- `--quiet` hides the logs',
    '',
    'Questions? Read the FAQ.',
];
const RIGHT = [
    '# Setup',
    '',
    'Install the CLI with  `npm i -g notes-cli`.',
    '',
    '## options',
    '- `--watch` rebuilds on change',
    '- `--port` sets the port',
    '',
    'Questions? Read the FAQ.',
];

type Op = { kind: 'same' | 'added' | 'removed'; text: string; before?: string };

export function lineDiff(left: string[], right: string[], key: (line: string) => string) {
    const keysA = left.map(key);
    const keysB = right.map(key);
    let head = 0;
    while (head < keysA.length && head < keysB.length && keysA[head] === keysB[head]) head++;
    let tail = 0;
    while (
        tail < keysA.length - head &&
        tail < keysB.length - head &&
        keysA[keysA.length - 1 - tail] === keysB[keysB.length - 1 - tail]
    )
        tail++;
    const same = (from: number, to: number, shift: number): Op[] =>
        right
            .slice(from, to)
            .map((text, at) => ({ kind: 'same', text, before: left[from + shift + at] }));
    const middle = middleDiff(
        left.slice(head, left.length - tail),
        right.slice(head, right.length - tail),
        keysA.slice(head, keysA.length - tail),
        keysB.slice(head, keysB.length - tail),
    );
    return [
        ...same(0, head, 0),
        ...middle,
        ...same(right.length - tail, right.length, left.length - right.length),
    ];
}

const MAX_EDITS = 2000;

function blockDiff(left: string[], right: string[]): Op[] {
    return [
        ...left.map((text): Op => ({ kind: 'removed', text })),
        ...right.map((text): Op => ({ kind: 'added', text })),
    ];
}

function removedFirst(ops: Op[]) {
    const out: Op[] = [];
    let at = 0;
    while (at < ops.length) {
        if (ops[at]?.kind === 'same') {
            out.push(ops[at++] as Op);
            continue;
        }
        const run: Op[] = [];
        while (at < ops.length && ops[at]?.kind !== 'same') run.push(ops[at++] as Op);
        out.push(
            ...run.filter((op) => op.kind === 'removed'),
            ...run.filter((op) => op.kind === 'added'),
        );
    }
    return out;
}

function anchors(a: string[], b: string[]) {
    const count = new Map<string, [number, number, number]>();
    a.forEach((line, at) => {
        const seen = count.get(line) ?? [0, 0, at];
        count.set(line, [seen[0] + 1, seen[1], seen[2]]);
    });
    const pairs: [number, number][] = [];
    const inB = new Map<string, number>();
    b.forEach((line) => inB.set(line, (inB.get(line) ?? 0) + 1));
    b.forEach((line, at) => {
        const seen = count.get(line);
        if (seen?.[0] === 1 && inB.get(line) === 1) pairs.push([seen[2], at]);
    });
    const tails: number[] = [];
    const back: number[] = [];
    pairs.forEach(([x], index) => {
        let low = 0;
        let high = tails.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if ((pairs[tails[mid] as number] as [number, number])[0] < x) low = mid + 1;
            else high = mid;
        }
        back[index] = low ? (tails[low - 1] as number) : -1;
        tails[low] = index;
    });
    const chain: [number, number][] = [];
    for (let at = tails.at(-1) ?? -1; at >= 0; at = back[at] as number)
        chain.push(pairs[at] as [number, number]);
    return chain.reverse();
}

function anchoredDiff(left: string[], right: string[], a: string[], b: string[]): Op[] {
    const chain = anchors(a, b);
    if (!chain.length) return blockDiff(left, right);
    const ops: Op[] = [];
    let x = 0;
    let y = 0;
    for (const [ax, by] of [...chain, [a.length, b.length] as [number, number]]) {
        ops.push(
            ...middleDiff(left.slice(x, ax), right.slice(y, by), a.slice(x, ax), b.slice(y, by)),
        );
        if (ax < a.length) ops.push({ kind: 'same', text: right[by] as string, before: left[ax] });
        x = ax + 1;
        y = by + 1;
    }
    return ops;
}

function middleDiff(left: string[], right: string[], a: string[], b: string[]): Op[] {
    const n = a.length;
    const m = b.length;
    if (!n || !m) return blockDiff(left, right);
    const cap = Math.min(n + m, MAX_EDITS);
    const offset = cap + 1;
    const v = new Int32Array(2 * cap + 3);
    const trace: Int32Array[] = [];
    let found = -1;
    for (let d = 0; d <= cap && found < 0; d++) {
        trace.push(v.slice(offset - d, offset + d + 1));
        for (let k = -d; k <= d; k += 2) {
            let x =
                k === -d || (k !== d && (v[offset + k - 1] ?? 0) < (v[offset + k + 1] ?? 0))
                    ? (v[offset + k + 1] ?? 0)
                    : (v[offset + k - 1] ?? 0) + 1;
            let y = x - k;
            while (x < n && y < m && a[x] === b[y]) {
                x++;
                y++;
            }
            v[offset + k] = x;
            if (x >= n && y >= m) {
                found = d;
                break;
            }
        }
    }
    if (found < 0) return anchoredDiff(left, right, a, b);
    const ops: Op[] = [];
    let x = n;
    let y = m;
    for (let d = found; d > 0; d--) {
        const prev = trace[d] as Int32Array;
        const at = (k: number) => prev[k + d] ?? 0;
        const k = x - y;
        const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
        const prevK = down ? k + 1 : k - 1;
        const prevX = at(prevK);
        const prevY = prevX - prevK;
        while (x > prevX && y > prevY) {
            x--;
            y--;
            ops.push({ kind: 'same', text: right[y] as string, before: left[x] });
        }
        if (down) ops.push({ kind: 'added', text: right[--y] as string });
        else ops.push({ kind: 'removed', text: left[--x] as string });
    }
    while (x > 0 && y > 0) {
        x--;
        y--;
        ops.push({ kind: 'same', text: right[y] as string, before: left[x] });
    }
    return removedFirst(ops.reverse());
}

const bigrams = (text: string) => {
    const folded = text.toLowerCase().replace(/\s+/g, ' ').trim();
    const counts = new Map<string, number>();
    for (let at = 0; at < folded.length - 1; at++) {
        const pair = folded.slice(at, at + 2);
        counts.set(pair, (counts.get(pair) ?? 0) + 1);
    }
    return { counts, size: Math.max(0, folded.length - 1) };
};

export function likeness(a: string, b: string) {
    const left = bigrams(a);
    const right = bigrams(b);
    if (!left.size || !right.size) return a.trim() === b.trim() ? 1 : 0;
    let shared = 0;
    for (const [pair, count] of left.counts) shared += Math.min(count, right.counts.get(pair) ?? 0);
    return (2 * shared) / (left.size + right.size);
}

const ALIKE = 0.3;
const PAIR_LIMIT = 40_000;

export type LinePair = [removed: number | undefined, added: number | undefined];

export function pairLines(removed: string[], added: string[]): LinePair[] {
    const n = removed.length;
    const m = added.length;
    if ((n === 1 && m === 1) || n * m > PAIR_LIMIT)
        return Array.from({ length: Math.max(n, m) }, (_, at): LinePair => [
            at < n ? at : undefined,
            at < m ? at : undefined,
        ]);
    const score = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    const like = (i: number, j: number) => likeness(removed[i] as string, added[j] as string);
    for (let i = n - 1; i >= 0; i--)
        for (let j = m - 1; j >= 0; j--) {
            const near = like(i, j);
            (score[i] as number[])[j] = Math.max(
                (score[i + 1] as number[])[j] ?? 0,
                (score[i] as number[])[j + 1] ?? 0,
                near >= ALIKE ? ((score[i + 1] as number[])[j + 1] ?? 0) + near : 0,
            );
        }
    const out: LinePair[] = [];
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
        const here = i < n && j < m ? ((score[i] as number[])[j] ?? 0) : 0;
        const near = i < n && j < m ? like(i, j) : 0;
        if (
            i < n &&
            j < m &&
            near >= ALIKE &&
            Math.abs(here - (((score[i + 1] as number[])[j + 1] ?? 0) + near)) < 1e-9
        )
            out.push([i++, j++]);
        else if (i < n && (j >= m || ((score[i + 1] as number[])[j] ?? 0) >= here))
            out.push([i++, undefined]);
        else out.push([undefined, j++]);
    }
    return out;
}

export function mdDiff(get: Get) {
    const space = get('ignoreSpace') === true;
    const fold = get('ignoreCase') === true;
    const key = (line: string) => {
        const spaced = space ? line.replace(/\s+/g, ' ').trim() : line;
        return fold ? spaced.toLowerCase() : spaced;
    };
    const ops = lineDiff(LEFT, RIGHT, key);
    const changes: JsonChange[] = [];
    for (let at = 0; at < ops.length;) {
        const removed: Op[] = [];
        const added: Op[] = [];
        while (ops[at]?.kind === 'removed') removed.push(ops[at++] as Op);
        while (ops[at]?.kind === 'added') added.push(ops[at++] as Op);
        if (!removed.length && !added.length) {
            at++;
            continue;
        }
        const pairs = Math.min(removed.length, added.length);
        removed.forEach((op, index) =>
            changes.push({ path: op.text, kind: index < pairs ? 'changed' : 'removed' }),
        );
        added.slice(pairs).forEach((op) => changes.push({ path: op.text, kind: 'added' }));
    }
    const list: DiffLine[] = ops.some((op) => op.kind !== 'same')
        ? ops.map((op) =>
              op.kind === 'same'
                  ? { text: `  ${op.text}` }
                  : op.kind === 'added'
                    ? { text: `+ ${op.text}`, tone: 'added' }
                    : { text: `− ${op.text}`, tone: 'removed' },
          )
        : [{ text: 'No differences' }];
    return {
        left: ops
            .filter((op) => op.kind !== 'added')
            .map((op): DiffLine => ({
                text: op.before ?? op.text,
                tone: op.kind === 'removed' ? 'removed' : undefined,
            })),
        right: ops
            .filter((op) => op.kind !== 'removed')
            .map((op): DiffLine => ({
                text: op.text,
                tone: op.kind === 'added' ? 'added' : undefined,
            })),
        list,
        changes,
    };
}

console.assert(mdDiff(() => undefined).changes.length === 3, 'three changed lines');
console.assert(
    JSON.stringify(
        pairLines(
            ['Shipping costs are not refunded.', 'Contact support@shop.example for help.'],
            ['Contact  support@shop.example for help.', 'Gift cards cannot be returned.'],
        ),
    ) === '[[0,null],[1,0],[null,1]]',
    'removed and added lines pair by likeness, in order',
);
console.assert(
    lineDiff(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd', 'e'], (line) => line)
        .map((op) => op.kind[0] + op.text + (op.before ?? ''))
        .join(' ') === 'saa rb ax scc sdd ae',
    'trims the shared start and end',
);
console.assert(
    mdDiff((key) => (key === 'ignoreSpace' ? true : undefined)).changes.length === 2,
    'spacing ignored',
);
console.assert(
    mdDiff((key) => ({ ignoreSpace: true, ignoreCase: true })[key]).changes.length === 1,
    'spacing and case ignored',
);
