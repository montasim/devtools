import { Delete02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { ModelStatsButton } from '@/components/app-pages/model-stats-button';
import { LanguageChips } from '@/components/ui/language-chips';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { PrefsModelCard } from '@/components/ui/prefs';
import { megabytes, removeModel, usedAgo, type StoredModel } from '@/lib/model-storage';
import { ART_HUES } from '@/lib/tool-art';
import { t } from '@/lib/language';

export function StoredModelCard({
    model,
    icon,
    hue,
    lastUsed,
    languages,
    label,
}: {
    model: StoredModel;
    label?: string;
    languages?: string[];
    lastUsed?: number;
    icon?: IconSvgElement;
    hue?: string;
}) {
    return (
        <PrefsModelCard
            icon={icon ?? Search01Icon}
            hue={hue ?? ART_HUES.green}
            name={model.name}
            model={label ?? model.id}
            size={megabytes(model.bytes)}
            detail={t('{{a}} · used by {{b}}', { a: usedAgo(lastUsed), b: model.use })}
            actions={
                <>
                    <ModelStatsButton model={model.id} name={model.name} />
                    <ConfirmButton
                        confirmation={{
                            title: t('Remove the {{a}} from this device?', { a: model.name }),
                            action: 'Remove',
                            description:
                                'It frees the space. It can be downloaded again here, and the app asks before downloading it again.',
                        }}
                        size="sm"
                        variant="outline-danger"
                        onClick={() => void removeModel(model.id)}
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                        {t('Remove')}
                    </ConfirmButton>
                </>
            }
        >
            {languages ? <LanguageChips languages={languages} /> : null}
        </PrefsModelCard>
    );
}
