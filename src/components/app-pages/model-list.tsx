import {
    Cancel01Icon,
    ChartColumnIcon,
    Delete02Icon,
    Download04Icon,
    RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';

import { AI_MODELS, type ModelStatus, type Settings } from '@/components/app-pages/settings-data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { ConnText } from '@/components/ui/conn';
import { PrefsLayout, PrefsModelCard } from '@/components/ui/prefs';
import { LiveWork } from '@/components/ui/work-card';

const STATUS = {
    ok: (
        <Badge size="xs" tone="success">
            Downloaded
        </Badge>
    ),
    dl: (
        <Badge size="xs" tone="warning">
            Downloading
        </Badge>
    ),
    err: (
        <Badge size="xs" tone="danger">
            Download stopped
        </Badge>
    ),
    '': <Badge size="xs">Not downloaded</Badge>,
};

const NEXT: Record<ModelStatus, ModelStatus> = { ok: '', dl: '', err: 'dl', '': 'dl' };

export function ModelList({ settings }: { settings: Settings }) {
    const navigate = useNavigate();
    return (
        <PrefsLayout kind="cards">
            {AI_MODELS.map((item) => {
                const model = { ...item, status: settings.modelStatus(item.name, item.status) };
                const main =
                    model.status === 'ok'
                        ? { icon: Delete02Icon, label: 'Remove' }
                        : model.status === 'dl'
                          ? { icon: Cancel01Icon, label: 'Cancel' }
                          : model.status === 'err'
                            ? { icon: RefreshIcon, label: 'Try again' }
                            : { icon: Download04Icon, label: 'Download' };
                const primary = model.status === 'err' || model.status === '';
                return (
                    <PrefsModelCard
                        key={model.name}
                        icon={model.icon}
                        hue={model.hue}
                        name={model.name}
                        status={STATUS[model.status]}
                        size={`${model.size} MB`}
                        faded={model.status !== 'ok'}
                        detail={`${model.detail}${model.size >= 100 ? '. Asks before downloading.' : ''}`}
                        actions={
                            <>
                                {model.status === 'ok' ? (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => void navigate({ to: '/settings/usage' })}
                                    >
                                        <HugeiconsIcon icon={ChartColumnIcon} />
                                        Stats
                                    </Button>
                                ) : null}
                                <ConfirmButton
                                    confirmation={
                                        model.status === 'ok'
                                            ? {
                                                  title: `Remove ${model.name} from this device?`,
                                                  action: 'Remove',
                                                  description: 'You can download this model again.',
                                              }
                                            : undefined
                                    }
                                    size="sm"
                                    variant={
                                        model.status === 'ok'
                                            ? 'outline-danger'
                                            : primary
                                              ? 'primary'
                                              : 'outline'
                                    }
                                    onClick={() =>
                                        settings.setModelStatus(model.name, NEXT[model.status])
                                    }
                                >
                                    <HugeiconsIcon icon={main.icon} />
                                    {main.label}
                                </ConfirmButton>
                            </>
                        }
                    >
                        {model.status === 'dl' ? (
                            <LiveWork
                                plan={{
                                    title: `Downloading ${model.name}`,
                                    at: item.status === 'dl' ? 0.6 : 0,
                                    steps: [
                                        {
                                            label: 'Download',
                                            seconds: model.size / 4,
                                            total: model.size,
                                            unit: 'MB',
                                        },
                                    ],
                                }}
                                actions={['pause']}
                                onDone={() => settings.setModelStatus(model.name, 'ok')}
                            />
                        ) : null}
                        {model.usage && model.status === 'ok' ? (
                            <ConnText kind="note">{model.usage}</ConnText>
                        ) : null}
                    </PrefsModelCard>
                );
            })}
        </PrefsLayout>
    );
}
