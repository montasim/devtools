import { DiffView } from '@/components/ui/diff-view';
import { useCompareView } from '@/hooks/use-compare-view';
import { useJsonDiff, type DiffIgnore } from '@/hooks/use-json-diff';
import { diffRows } from '@/lib/diff-rows';
import { lineDiff } from '@/lib/md-diff';

const pathOf = (line: string) => /^\s*("(?:[^"\\]|\\.)*")\s*:/.exec(line)?.[1] ?? line.trim();

export function JsonDiffMain({ ignore }: { ignore?: DiffIgnore }) {
    const diff = useJsonDiff(ignore);
    const view = useCompareView();
    const left = diff.left.map((line) => line.text);
    const right = diff.right.map((line) => line.text);
    const rows = diffRows(lineDiff(left, right, pathOf), {
        left: diff.left.map((line) => Boolean(line.tone)),
        right: diff.right.map((line) => Boolean(line.tone)),
    });
    return (
        <DiffView
            layout={view.layout}
            onLayout={view.setLayout}
            rows={rows}
            wrap={diff.wrap}
            unified={{
                lines: diff.list.map((line) => line.text),
                tones: diff.list.map((line) => line.tone),
                starts: diff.changes.map((_, index) => index),
            }}
        />
    );
}
