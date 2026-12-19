import { diffRows } from '@/lib/diff-rows';
import { lineDiff } from '@/lib/md-diff';

type Tone = 'added' | 'removed' | undefined;

export function compareLines(
    left: string[],
    right: string[],
    { space, fold }: { space: boolean; fold: boolean },
) {
    const key = (line: string) => {
        const spaced = space ? line.replace(/\s+/g, ' ').trim() : line;
        return fold ? spaced.toLowerCase() : spaced;
    };
    const ops = lineDiff(left, right, key);
    const mark = (kind: string, text: string) =>
        kind === 'added' ? `+ ${text}` : kind === 'removed' ? `− ${text}` : text;
    const side = (skip: string) => {
        const shown = ops.filter((op) => op.kind !== skip);
        return {
            lines: shown.map((op) =>
                mark(op.kind, skip === 'added' ? (op.before ?? op.text) : op.text),
            ),
            tones: shown.map((op): Tone => (op.kind === 'same' ? undefined : op.kind)),
        };
    };
    const removed = ops.filter((op) => op.kind === 'removed').length;
    const added = ops.filter((op) => op.kind === 'added').length;
    return {
        left: side('added'),
        right: side('removed'),
        unified: {
            lines: ops.map((op) => mark(op.kind, op.text)),
            tones: ops.map((op): Tone => (op.kind === 'same' ? undefined : op.kind)),
        },
        rows: diffRows(ops),
        removed,
        added,
    };
}

const A = ['Ship in 3 days.', 'Email us.'];
const B = ['Ship in 3 Days.', 'Email  us.'];
console.assert(compareLines(A, B, { space: true, fold: true }).added === 0, 'both ignored');
console.assert(compareLines(A, B, { space: true, fold: false }).added === 1, 'case counts');
console.assert(compareLines(A, B, { space: false, fold: false }).removed === 2, 'all count');
console.assert(
    compareLines(A, B, { space: false, fold: true }).unified.lines.join('|') ===
        'Ship in 3 Days.|− Email us.|+ Email  us.',
    'unified marks removed then added',
);
