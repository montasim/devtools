import { CopyButton } from '@/components/ui/code';
import { DiffView } from '@/components/ui/diff-view';
import { useCompareView } from '@/hooks/use-compare-view';
import { wordParts, type DiffRow } from '@/lib/diff-rows';

const columns = (line: string) => line.trim().split(/\s{2,}/);

export function FileCompareMain({ title, lines }: { title: string; lines: string[] }) {
    const view = useCompareView();
    const [, first = 'First file', second = 'Second file'] = columns(lines[0] ?? '');
    const ranges = lines.slice(1).map(columns);
    const rows = ranges.map(([offset = '', a = '', b = ''], index): DiffRow => {
        const left = `${offset}  ${a}`;
        const right = `${offset}  ${b}`;
        const parts = wordParts(left, right);
        return {
            kind: 'changed',
            left: { no: index + 1, text: left, parts: parts?.left },
            right: { no: index + 1, text: right, parts: parts?.right },
        };
    });
    return (
        <DiffView
            title={title}
            actions={<CopyButton text={lines.join('\n')} />}
            names={[first, second]}
            layout={view.layout}
            onLayout={view.setLayout}
            rows={rows}
            unified={{
                lines: ranges.flatMap(([offset, a, b]) => [
                    `− ${offset}  ${a}`,
                    `+ ${offset}  ${b}`,
                ]),
                tones: ranges.flatMap(() => ['removed' as const, 'added' as const]),
                starts: ranges.map((_, index) => index * 2),
            }}
        />
    );
}
