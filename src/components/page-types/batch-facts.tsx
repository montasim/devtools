import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';

export function BatchFacts() {
    const plan = useBatchPlan();
    return (
        <InspectorSection title="Result">
            {plan.facts.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSection>
    );
}
