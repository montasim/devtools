import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useConversion } from '@/hooks/use-conversion';

export function DataXformStatus({ pasted }: { pasted: boolean }) {
    const result = useConversion();
    if (!result) return null;
    return (
        <>
            <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                {result.valid}
            </StatusNote>
            <StatusNote>
                {pasted ? `Pasted from the clipboard · ${result.from.length} lines` : result.detail}
            </StatusNote>
            <BarSpacer />
            <StatusNote>{result.size}</StatusNote>
        </>
    );
}
