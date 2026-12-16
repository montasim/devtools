import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { CHANGED_PAGES, COMPARE_PAGES, comparePage, compareSummary } from '@/lib/pdf-compare';

export function PdfCompareStatus() {
    const values = useToolValues();
    const page = comparePage(settingOf(values, 'page'));
    const mode = String(settingOf(values, 'mode') ?? 'Side by side');
    return (
        <>
            <StatusNote>
                Page {page} of {COMPARE_PAGES.length} · {compareSummary(page)}
                {mode === 'Blink' ? ' · switches every 0.7 s' : ''}
            </StatusNote>
            <BarSpacer />
            <StatusNote>
                {CHANGED_PAGES} of {COMPARE_PAGES.length} pages changed
            </StatusNote>
        </>
    );
}
