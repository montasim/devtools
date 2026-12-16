import { CodeBlock, CodeSurface, CopyButton, Pane } from '@/components/ui/code';

export function DevBuildResult({ lines }: { lines: string[] }) {
    return (
        <Pane title="Result" titleSize="xs" actions={<CopyButton />}>
            <CodeSurface>
                <CodeBlock lines={lines} wrap />
            </CodeSurface>
        </Pane>
    );
}
