import { Delete02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { Badge } from '@/components/ui/badge';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { PrefsModelCard } from '@/components/ui/prefs';
import { megabytes, removeModel, type StoredModel } from '@/lib/model-storage';
import { ART_HUES } from '@/lib/tool-art';

export function StoredModelCard({
    model,
    icon,
    hue,
}: {
    model: StoredModel;
    icon?: IconSvgElement;
    hue?: string;
}) {
    return (
        <PrefsModelCard
            icon={icon ?? Search01Icon}
            hue={hue ?? ART_HUES.green}
            name={model.name}
            status={
                <Badge size="xs" tone="success">
                    On this device
                </Badge>
            }
            size={megabytes(model.bytes)}
            detail={`Used by ${model.use}`}
            actions={
                <ConfirmButton
                    confirmation={{
                        title: `Remove the ${model.name} from this device?`,
                        action: 'Remove',
                        description:
                            'It frees the space. It can be downloaded again here, and the app asks before downloading it again.',
                    }}
                    size="sm"
                    variant="outline-danger"
                    onClick={() => void removeModel(model.id)}
                >
                    <HugeiconsIcon icon={Delete02Icon} />
                    Remove
                </ConfirmButton>
            }
        />
    );
}
