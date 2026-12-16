import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTextXform } from '@/hooks/use-text-xform';

export function TextXformStatus({
    tool,
    fallback,
    pasted,
}: {
    tool: TextXformTool;
    fallback: TextXformOutput;
    pasted: boolean;
}) {
    const shown = useTextXform(tool, fallback);
    return (
        <>
            <StatusNote>{shown.summary}</StatusNote>
            <BarSpacer />
            <StatusNote>
                {pasted ? 'Pasted from the clipboard' : (shown.note ?? 'Updates as you type')}
            </StatusNote>
        </>
    );
}
