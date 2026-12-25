import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { comparePage } from '@/lib/pdf-compare';
import { changedText } from '@/lib/pdf-view';
import { t } from '@/lib/language';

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
                <StatusNote>{t('Choose the other PDF to compare')}</StatusNote>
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
                {t('Page')} {page} {t('of')} {total}
                {summary ? ` · ${summary}` : ''}
                {mode === 'Blink' ? t(' · switches every 0.7 s') : ''}
            </StatusNote>
            <BarSpacer />
            {shares ? (
                <StatusNote>
                    {shares.filter((share) => share > 0).length} {t('of')} {total}{' '}
                    {t('pages changed')}
                </StatusNote>
            ) : null}
            <BarSpacer />
            <StatusNote tone="success">
                {t('Choose Download to save the comparison CSV')}
            </StatusNote>
        </>
    );
}
