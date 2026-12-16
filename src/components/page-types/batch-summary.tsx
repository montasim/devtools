import { Text } from '@/components/ui/typography';
import { BarSpacer } from '@/components/ui/workspace';
import { useBatchPlan } from '@/hooks/use-batch-plan';

export function BatchSummary({ selected }: { selected: number }) {
    const plan = useBatchPlan();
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
