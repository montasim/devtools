import { lineDiff, pairLines } from '@/lib/md-diff';

export type LineOp = { kind: 'same' | 'added' | 'removed'; text: string; before?: string };

export type DiffPart = { text: string; changed: boolean };

export type DiffSide = { no: number; text: string; op?: number; parts?: DiffPart[] };

export type DiffRow = {
    kind: 'same' | 'removed' | 'added' | 'changed';
    left?: DiffSide;
    right?: DiffSide;
};

const WORD_LIMIT = 300;

const tokens = (text: string) => text.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

function merge(parts: DiffPart[]) {
    return parts.reduce<DiffPart[]>((out, part) => {
        const last = out.at(-1);
        if (last && last.changed === part.changed) last.text += part.text;
        else out.push({ ...part });
        return out;
    }, []);
}

export function wordParts(before: string, after: string) {
    const a = tokens(before);
    const b = tokens(after);
    if (a.length > WORD_LIMIT || b.length > WORD_LIMIT) return undefined;
    const ops = lineDiff(a, b, (word) => word);
    return {
        left: merge(
            ops
                .filter((op) => op.kind !== 'added')
                .map((op) => ({ text: op.before ?? op.text, changed: op.kind === 'removed' })),
        ),
        right: merge(
            ops
                .filter((op) => op.kind !== 'removed')
                .map((op) => ({ text: op.text, changed: op.kind === 'added' })),
        ),
    };
}

function paired(left: DiffSide, right: DiffSide): DiffRow {
    const parts = wordParts(left.text, right.text);
    return {
        kind: 'changed',
        left: { ...left, parts: parts?.left },
        right: { ...right, parts: parts?.right },
    };
}

export function diffRows(ops: LineOp[], marked?: { left: boolean[]; right: boolean[] }): DiffRow[] {
    const rows: DiffRow[] = [];
    let a = 0;
    let b = 0;
    let at = 0;
    while (at < ops.length) {
        const op = ops[at] as LineOp;
        if (op.kind === 'same') {
            const left = { no: a + 1, text: op.before ?? op.text, op: at };
            const right = { no: b + 1, text: op.text, op: at };
            rows.push(
                marked?.left[a] || marked?.right[b]
                    ? paired(left, right)
                    : { kind: 'same', left, right },
            );
            a++;
            b++;
            at++;
            continue;
        }
        const removed: DiffSide[] = [];
        const added: DiffSide[] = [];
        for (; at < ops.length && ops[at]?.kind !== 'same'; at++) {
            const next = ops[at] as LineOp;
            if (next.kind === 'removed') removed.push({ no: ++a, text: next.text, op: at });
            else added.push({ no: ++b, text: next.text, op: at });
        }
        for (const [from, to] of pairLines(
            removed.map((side) => side.text),
            added.map((side) => side.text),
        )) {
            const left = from === undefined ? undefined : removed[from];
            const right = to === undefined ? undefined : added[to];
            if (left && right) rows.push(paired(left, right));
            else if (left) rows.push({ kind: 'removed', left });
            else if (right) rows.push({ kind: 'added', right });
        }
    }
    return rows;
}

export const changedRows = (rows: DiffRow[]) =>
    rows.flatMap((row, index) => (row.kind === 'same' ? [] : [index]));

export const changedOps = (rows: DiffRow[]) =>
    rows.flatMap((row) => (row.kind === 'same' ? [] : [row.left?.op ?? row.right?.op ?? 0]));

const sample = diffRows(
    lineDiff(['a', 'b x', 'c', 'gone'], ['a', 'b y', 'c', 'new', 'more'], (line) => line),
);
console.assert(
    sample.map((row) => row.kind).join(',') === 'same,changed,same,changed,added',
    'removed and added lines pair into changed rows',
);
console.assert(
    sample[1]?.left?.parts?.map((part) => `${part.changed ? '-' : ''}${part.text}`).join('|') ===
        'b |-x',
    'changed rows mark the changed words',
);
console.assert(
    sample[4]?.right?.no === 5 && sample[4]?.left === undefined,
    'added rows only have a right side',
);
console.assert(changedRows(sample).join() === '1,3,4', 'every changed row counts once');
console.assert(changedOps(sample).join() === '1,4,6', 'changes point at their unified lines');
