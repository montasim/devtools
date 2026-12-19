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

function middleDiff(left: string[], right: string[], a: string[], b: string[]) {
    const table = Array.from({ length: a.length + 1 }, () =>
        new Array<number>(b.length + 1).fill(0),
    );
    for (let i = a.length - 1; i >= 0; i--)
        for (let j = b.length - 1; j >= 0; j--)
            (table[i] as number[])[j] =
                a[i] === b[j]
                    ? ((table[i + 1] as number[])[j + 1] ?? 0) + 1
                    : Math.max(
                          (table[i + 1] as number[])[j] ?? 0,
                          (table[i] as number[])[j + 1] ?? 0,
                      );
    const ops: Op[] = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
        if (i < a.length && j < b.length && a[i] === b[j]) {
            ops.push({ kind: 'same', text: right[j] as string, before: left[i] });
            i++;
            j++;
        } else if (
            i < a.length &&
            (j >= b.length ||
                ((table[i + 1] as number[])[j] ?? 0) >= ((table[i] as number[])[j + 1] ?? 0))
        ) {
            ops.push({ kind: 'removed', text: left[i] as string });
            i++;
        } else {
            ops.push({ kind: 'added', text: right[j] as string });
            j++;
        }
    }
    return ops;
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
