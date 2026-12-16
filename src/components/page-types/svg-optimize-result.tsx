import { DataXformCode } from '@/components/page-types/data-xform-code';
import { settingOf } from '@/components/page-types/pdf-run';
import { SvgStage } from '@/components/ui/design';
import { StackedPanels } from '@/components/ui/figures';
import { Canvas } from '@/components/ui/workspace';
import { useConversion } from '@/hooks/use-conversion';
import { useToolValues } from '@/hooks/use-tool-values';

export function SvgOptimizeResult() {
    const result = useConversion();
    const values = useToolValues();
    if (!result) return null;
    const before = settingOf(values, 'view') === 'Before';
    return (
        <StackedPanels>
            <Canvas>
                <SvgStage svg={(before ? result.from : result.to).join('\n')} />
            </Canvas>
            <DataXformCode side="to" />
        </StackedPanels>
    );
}
