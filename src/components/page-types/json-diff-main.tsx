import { CodeBlock, CodeSurface, Pane, PaneRow } from '@/components/ui/code';
import { useJsonDiff, type DiffIgnore } from '@/hooks/use-json-diff';
import type { DiffLine } from '@/lib/json-diff';

function block(lines: DiffLine[], wrap: boolean) {
    return (
        <CodeSurface>
            <CodeBlock
                lines={lines.map((line) => line.text)}
                tones={lines.map((line) => line.tone)}
                wrap={wrap}
            />
        </CodeSurface>
    );
}

export function JsonDiffMain({ phone, ignore }: { phone: boolean; ignore?: DiffIgnore }) {
    const diff = useJsonDiff(ignore);
    if (!diff.sideBySide || phone)
        return (
            <Pane title="Changes" titleSize="xs">
                {block(diff.list, diff.wrap)}
            </Pane>
        );
    return (
        <PaneRow>
            <Pane title="Original" titleSize="xs">
                {block(diff.left, diff.wrap)}
            </Pane>
            <Pane title="Changed" titleSize="xs">
                {block(diff.right, diff.wrap)}
            </Pane>
        </PaneRow>
    );
}
