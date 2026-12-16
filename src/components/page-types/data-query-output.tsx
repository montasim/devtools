import { CodeBlock, CodeSurface, Placeholder } from '@/components/ui/code';
import { useQueryRun } from '@/hooks/use-query-run';

export function DataQueryOutput({ view }: { view: string }) {
    const run = useQueryRun();
    if (run.error) return <Placeholder tone="muted">{run.error}</Placeholder>;
    return (
        <CodeSurface>
            <CodeBlock
                lines={view === 'values' ? run.result : run.matches.map((match) => match.detail)}
            />
        </CodeSurface>
    );
}
