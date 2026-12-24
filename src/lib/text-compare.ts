import { diffRows } from '@/lib/diff-rows';
import { lineDiff } from '@/lib/md-diff';
import { blankOnly, lineKey } from '@/lib/text-diff';

type Tone = 'added' | 'removed' | undefined;

export function compareLines(
    left: string[],
    right: string[],
    { space, fold }: { space: boolean; fold: boolean },
) {
    const found = lineDiff(left, right, lineKey({ ignoreSpace: space, ignoreCase: fold }));
    const quiet = space
        ? blankOnly(
              found.map((op) => op.kind !== 'same'),
              found.map((op) => op.text),
          )
        : [];
    const ops = found.map((op, at) => ({ ...op, quiet: quiet[at] === true }));
    const mark = (kind: string, text: string) =>
        kind === 'added' ? `+ ${text}` : kind === 'removed' ? `− ${text}` : text;
    const side = (skip: string) => {
        const shown = ops.filter((op) => op.kind !== skip);
        return {
            lines: shown.map((op) =>
                mark(op.kind, skip === 'added' ? (op.before ?? op.text) : op.text),
            ),
            tones: shown.map((op): Tone => (op.kind === 'same' || op.quiet ? undefined : op.kind)),
        };
    };
    const removed = ops.filter((op) => op.kind === 'removed' && !op.quiet).length;
    const added = ops.filter((op) => op.kind === 'added' && !op.quiet).length;
    return {
        left: side('added'),
        right: side('removed'),
        unified: {
            lines: ops.map((op) => mark(op.kind, op.text)),
            tones: ops.map((op): Tone => (op.kind === 'same' || op.quiet ? undefined : op.kind)),
        },
        rows: diffRows(ops).map((row) =>
            row.kind !== 'same' && ops[row.left?.op ?? row.right?.op ?? -1]?.quiet
                ? { ...row, kind: 'same' as const }
                : row,
        ),
        removed,
        added,
    };
}

const A = ['Ship in 3 days.', 'Email us.'];
const B = ['Ship in 3 Days.', 'Email  us.'];
console.assert(compareLines(A, B, { space: true, fold: true }).added === 0, 'both ignored');
console.assert(
    compareLines(['a', '', 'b'], ['a', 'b', ''], { space: true, fold: false }).added === 0,
    'blank-only changes are ignored with whitespace',
);
console.assert(compareLines(A, B, { space: true, fold: false }).added === 1, 'case counts');
console.assert(compareLines(A, B, { space: false, fold: false }).removed === 2, 'all count');
console.assert(
    compareLines(A, B, { space: false, fold: true }).unified.lines.join('|') ===
        'Ship in 3 Days.|− Email us.|+ Email  us.',
    'unified marks removed then added',
);
