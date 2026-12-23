import { InspectorSettings, KeyValue } from '@/components/ui/workspace';

export function CodeFacts({ facts }: { facts: [string, string][] }) {
    return (
        <InspectorSettings>
            {facts.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSettings>
    );
}
