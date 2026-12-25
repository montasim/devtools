import { useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

function PageNav({
    page,
    total,
    onPage,
}: {
    page: number;
    total: number;
    onPage: (page: number) => void;
}) {
    const [typed, setTyped] = useState<string>();
    const go = (target: number) => {
        setTyped(undefined);
        if (Number.isFinite(target) && total > 0)
            onPage(Math.min(total, Math.max(1, Math.round(target))));
    };
    return (
        <span role="group" aria-label={t('Pages')} className="inline-flex items-center gap-1">
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('Previous page')}
                disabled={page <= 1}
                onClick={() => go(page - 1)}
            >
                <HugeiconsIcon icon={ArrowLeft01Icon} />
            </Button>
            <Input
                width="fit"
                aria-label={t('Page')}
                inputMode="numeric"
                value={typed ?? `${page} of ${total}`}
                onChange={(event) => setTyped(event.target.value)}
                onFocus={(event) => event.target.select()}
                onBlur={() => (typed === undefined ? undefined : go(Number.parseInt(typed, 10)))}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') go(Number.parseInt(typed ?? String(page), 10));
                    if (event.key === 'Escape') setTyped(undefined);
                }}
            />
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('Next page')}
                disabled={page >= total}
                onClick={() => go(page + 1)}
            >
                <HugeiconsIcon icon={ArrowRight01Icon} />
            </Button>
        </span>
    );
}

export { PageNav };
