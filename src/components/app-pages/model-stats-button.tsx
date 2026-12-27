import { ChartLineData01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/language';

export function ModelStatsButton({ model, name }: { model: string; name: string }) {
    const navigate = useNavigate();
    return (
        <Button
            size="sm"
            aria-label={t('Stats for {{a}}', { a: t(name) })}
            onClick={() => void navigate({ to: '/settings/usage', search: { model } })}
        >
            <HugeiconsIcon icon={ChartLineData01Icon} />
            {t('Stats')}
        </Button>
    );
}
