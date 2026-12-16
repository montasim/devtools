import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useJsonDoc } from '@/hooks/use-json-doc';

export function DataJsonFacts({ tool }: { tool: DataJsonTool }) {
    const doc = useJsonDoc(tool);
    return (
        <InspectorSection title={doc.section}>
            {doc.facts.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSection>
    );
}
