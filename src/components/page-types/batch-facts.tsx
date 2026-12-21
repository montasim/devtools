import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';
import type { BatchPlan } from '@/lib/batch-look';

export function BatchFacts({ plan: given }: { plan?: BatchPlan }) {
    const live = useBatchPlan();
    const plan = given ?? live;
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
