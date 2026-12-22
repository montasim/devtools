import {
    gridPlan,
    gridStatus,
    type PdfOrganiseTool,
} from '@/components/page-types/pdf-organise-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { Text } from '@/components/ui/typography';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';

export function PdfGridStatus({
    tool,
    picks,
}: {
    tool: PdfOrganiseTool;
    picks: Record<string, number[]>;
}) {
    const values = useToolValues();
    const plan = gridPlan(tool, (key) => settingOf(values, key));
    const selected = picks[plan.key] ?? plan.pick;
    return (
        <>
            <Text size="inherit" tone="muted">
                {gridStatus(tool, plan, selected.length, (key) => settingOf(values, key))}
            </Text>
            <BarSpacer />
            <StatusNote tone="success">
                Adjust settings, then choose Download to create the result
            </StatusNote>
        </>
    );
}
