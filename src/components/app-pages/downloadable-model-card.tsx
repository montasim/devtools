import { Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';

import { ModelStatsButton } from '@/components/app-pages/model-stats-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LanguageChips } from '@/components/ui/language-chips';
import type { ModelDownload } from '@/components/ui/model-consent-dialog';
import { ModelProgress } from '@/components/ui/model-progress';
import { PrefsModelCard } from '@/components/ui/prefs';
import { t } from '@/lib/language';

export function DownloadableModelCard({
    id,
    icon,
    hue,
    name,
    model,
    size,
    detail,
    languages,
    checking,
    progress,
    onDownload,
}: {
    id: string;
    icon: IconSvgElement;
    hue: string;
    name: string;
    model?: string;
    size: string;
    detail: string;
    languages?: string[];
    checking: boolean;
    progress: ModelDownload | null;
    onDownload: () => void;
}) {
    const busy = Boolean(progress && !progress.failed);
    return (
        <PrefsModelCard
            icon={icon}
            hue={hue}
            name={name}
            model={model}
            status={
                <Badge size="xs" tone={busy ? 'ai' : 'neutral'}>
                    {checking ? t('Checking') : busy ? t('Downloading') : t('Not downloaded')}
                </Badge>
            }
            size={size}
            faded={!busy}
            detail={detail}
            actions={
                <>
                    <ModelStatsButton model={id} name={name} />
                    {busy || checking ? null : (
                        <Button size="sm" onClick={onDownload}>
                            <HugeiconsIcon icon={Download04Icon} />
                            {progress?.failed ? t('Try again') : t('Download')}
                        </Button>
                    )}
                </>
            }
        >
            {languages ? <LanguageChips languages={languages} /> : null}
            {progress ? <ModelProgress progress={progress} /> : null}
        </PrefsModelCard>
    );
}
