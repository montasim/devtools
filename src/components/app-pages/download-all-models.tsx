import { Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { KNOWN_MODELS } from '@/components/app-pages/known-models';
import type { Settings } from '@/components/app-pages/settings-data';
import { Button } from '@/components/ui/button';
import { useModelDownloads } from '@/stores/model-downloads';
import { t } from '@/lib/language';

export function DownloadAllModels({ settings }: { settings: Settings }) {
    const { models, loaded } = settings.modelsHere;
    const queue = useModelDownloads((state) => state.queue);
    const downloadAll = useModelDownloads((state) => state.downloadAll);
    const missing = KNOWN_MODELS.filter(({ id }) => !models.some((model) => model.id === id));
    if (!queue && (!loaded || !missing.length)) return null;
    const size = missing.reduce((sum, model) => sum + model.megabytes, 0);
    return (
        <Button
            size="sm"
            disabled={Boolean(queue)}
            onClick={() => void downloadAll(missing.map(({ id }) => id))}
        >
            <HugeiconsIcon icon={Download04Icon} />
            {queue
                ? t('Downloading {{a}} of {{b}}', { a: queue.at, b: queue.of })
                : t('Download all · {{a}} MB', { a: size })}
        </Button>
    );
}
