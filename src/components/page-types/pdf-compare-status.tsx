import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { CHANGED_PAGES, COMPARE_PAGES, comparePage, compareSummary } from '@/lib/pdf-compare';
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
    if (waitingForSecond) {
        return (
            <>
                <StatusNote>Choose the other PDF to compare</StatusNote>
                <BarSpacer />
            </>
        );
    }
    const pages = total ?? COMPARE_PAGES.length;
    const page = comparePage(settingOf(values, 'page'), pages);
    const mode = String(settingOf(values, 'mode') ?? 'Side by side');
    const summary = total === undefined ? compareSummary(page) : changedText(shares?.[page - 1]);
    const changed = shares ? shares.filter((share) => share > 0).length : CHANGED_PAGES;
    return (
        <>
            <StatusNote>
                Page {page} of {pages}
                {summary ? ` · ${summary}` : ''}
                {mode === 'Blink' ? ' · switches every 0.7 s' : ''}
            </StatusNote>
            <BarSpacer />
            {total === undefined || shares ? (
                <StatusNote>
                    {changed} of {pages} pages changed
                </StatusNote>
            ) : null}
            <BarSpacer />
            <StatusNote tone="success">Choose Download to save the comparison CSV</StatusNote>
        </>
    );
}
