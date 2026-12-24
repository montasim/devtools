import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { comparePage } from '@/lib/pdf-compare';
import { changedText } from '@/lib/pdf-view';

export function PdfCompareStatus({
    shares,
    total,
    waitingForSecond = false,
}: {
    shares?: number[];
    total?: number;
    waitingForSecond?: boolean;
}) {
    const values = useToolValues();
    if (waitingForSecond || total === undefined) {
        return (
            <>
                <StatusNote>Choose the other PDF to compare</StatusNote>
                <BarSpacer />
            </>
        );
    }
    const page = comparePage(settingOf(values, 'page'), total);
    const mode = String(settingOf(values, 'mode') ?? 'Side by side');
    const summary = changedText(shares?.[page - 1]);
    return (
        <>
            <StatusNote>
                Page {page} of {total}
                {summary ? ` · ${summary}` : ''}
                {mode === 'Blink' ? ' · switches every 0.7 s' : ''}
            </StatusNote>
            <BarSpacer />
            {shares ? (
                <StatusNote>
                    {shares.filter((share) => share > 0).length} of {total} pages changed
                </StatusNote>
            ) : null}
            <BarSpacer />
            <StatusNote tone="success">Choose Download to save the comparison CSV</StatusNote>
        </>
    );
}
