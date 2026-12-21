import { Text } from '@/components/ui/typography';
import { BarSpacer } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';
import type { BatchPlan } from '@/lib/batch-look';

export function BatchSummary({ selected, plan: given }: { selected: number; plan?: BatchPlan }) {
    const live = useBatchPlan();
    const plan = given ?? live;
    return (
        <>
            <Text size="inherit" tone="muted">
                {plan.left ??
                    `${plan.count} ${plan.count === 1 ? 'file' : 'files'} · ${selected} selected`}
            </Text>
            <BarSpacer />
            <Text size="inherit" tone="muted">
                {plan.summary}
            </Text>
        </>
    );
}
