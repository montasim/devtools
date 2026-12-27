import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

function RowPager({
    start,
    shown,
    total,
    page,
    onGo,
}: {
    start: number;
    shown: number;
    total: number;
    page: number;
    onGo: (start: number) => void;
}) {
    const end = start + shown;
    if (total <= page) return null;
    return (
        <>
            <Button
                size="sm"
                variant="ghost"
                disabled={start === 0}
                onClick={() => onGo(Math.max(0, start - page))}
            >
                <HugeiconsIcon icon={ArrowLeft01Icon} />
                {t('Previous')}
            </Button>
            <StatusNote>
                {`${(start + 1).toLocaleString('en')}–${end.toLocaleString('en')} of ${total.toLocaleString('en')}`}
            </StatusNote>
            <Button size="sm" variant="ghost" disabled={end >= total} onClick={() => onGo(end)}>
                {t('Next')}
                <HugeiconsIcon icon={ArrowRight01Icon} />
            </Button>
        </>
    );
}

export { RowPager };
