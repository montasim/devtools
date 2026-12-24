import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTextXform } from '@/hooks/use-text-xform';
import { countsLabel } from '@/lib/text-counts';

export function TextXformStatus({
    tool,
    fallback,
    pasted,
    text = '',
}: {
    tool: TextXformTool;
    fallback: TextXformOutput;
    pasted: boolean;
    text?: string;
}) {
    const shown = useTextXform(tool, fallback);
    const counts = countsLabel(text);
    return (
        <>
            {counts ? <StatusNote>{counts}</StatusNote> : null}
            <StatusNote>{shown.summary}</StatusNote>
            <BarSpacer />
            <StatusNote>
                {pasted ? 'Pasted from the clipboard' : (shown.note ?? 'Updates as you type')}
            </StatusNote>
        </>
    );
}
