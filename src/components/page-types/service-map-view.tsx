import { CodeSurface } from '@/components/ui/code';
import { DiagramStage } from '@/components/ui/design';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useToolRun } from '@/hooks/use-tool-run';
import type { Diagram } from '@/lib/mermaid';
import { toolDefinition } from '@/tools/index';

const LOOK = { theme: 'default', direction: 'As written' };

export function ServiceMapView({
    source,
    empty,
    onFit,
}: {
    source: string;
    empty: { title: string; hint: string };
    onFit?: (percent: number) => void;
}) {
    const run = useToolRun(toolDefinition('mermaid-renderer'), source, LOOK);
    const diagram = (run.status === 'ready' ? run.result : source ? run.previous : undefined) as
        Diagram | undefined;
    if (diagram)
        return (
            <DiagramStage
                svg={diagram.svg}
                width={diagram.width}
                height={diagram.height}
                onFit={onFit}
            />
        );
    return (
        <CodeSurface>
            {run.error ? (
                <ResultEmpty title={run.error.title} hint={run.error.detail} />
            ) : source ? null : (
                <ResultEmpty {...empty} />
            )}
        </CodeSurface>
    );
}
