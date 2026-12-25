import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTextXform } from '@/hooks/use-text-xform';
import { countsLabel } from '@/lib/text-counts';
import { t } from '@/lib/language';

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
            <StatusNote>{t(shown.summary)}</StatusNote>
            <BarSpacer />
            <StatusNote>
                {pasted
                    ? t('Pasted from the clipboard')
                    : (t(shown.note) ?? t('Updates as you type'))}
            </StatusNote>
        </>
    );
}
