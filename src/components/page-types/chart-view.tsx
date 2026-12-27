import { ChartStage } from '@/components/ui/chart-stage';
import { chartTable, chartTitle, type ChartConfig } from '@/tools/data/chart-generator';

export function ChartView({ result, inPage }: { result: unknown; inPage?: boolean }) {
    const config = result as ChartConfig;
    return (
        <ChartStage
            config={config}
            title={chartTitle(config)}
            table={chartTable(config)}
            inPage={inPage}
        />
    );
}
