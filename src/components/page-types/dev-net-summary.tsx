import type { DevNetTool } from '@/components/page-types/dev-net-tools';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useNetTool } from '@/hooks/use-net-tool';

export function DevNetSummary({ tool: base }: { tool: DevNetTool }) {
    const tool = useNetTool(base);
    return (
        <InspectorSection title={tool.summaryTitle}>
            {tool.summary.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSection>
    );
}
