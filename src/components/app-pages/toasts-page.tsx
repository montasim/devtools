import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    Link01Icon,
    RefreshIcon,
    WifiDisconnected01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { ToolBackdrop } from '@/components/app-pages/tool-backdrop';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { NoticeBar, Toast, ToastStack } from '@/components/ui/overlays';
import { LiveWork } from '@/components/ui/work-card';
import type { WorkPlan } from '@/hooks/use-work-progress';
import { t } from '@/lib/language';

const SAVED = {
    icon: CheckmarkCircle02Icon,
    hue: '#21804f',
    title: 'Saved to Library',
    detail: 'orders-api-response · JSON formatter',
    action: 'View',
    progress: 64,
};

const KINDS: {
    icon: IconSvgElement;
    hue: string;
    title: string;
    detail?: string;
    action?: string;
    progress?: number;
    work?: WorkPlan;
}[] = [
    SAVED,
    {
        icon: Link01Icon,
        hue: '#3e63dd',
        title: 'Link copied',
        detail: 'Anyone with it can view · expires in 7 days',
        action: 'Open',
        progress: 40,
    },
    {
        icon: Delete02Icon,
        hue: '#5b6b7c',
        title: 'Chat deleted',
        detail: 'It goes for good in 5 s',
        action: 'Undo',
        progress: 82,
    },
    {
        icon: RefreshIcon,
        hue: '#ab6400',
        title: 'Compressing 12 photos',
        work: {
            title: 'Compressing 12 photos',
            steps: [{ label: 'Compress', seconds: 9, total: 12, unit: 'photos' }],
        },
    },
    {
        icon: AlertCircleIcon,
        hue: '#e5484d',
        title: 'Couldn’t create the link',
        detail: 'You’re offline. It’s kept and will retry.',
        action: 'Retry',
    },
];

export default function ToastsPage({ state }: { state: string }) {
    const offline = state === 'err';
    return (
        <AppShell
            toolName="Notices and first run"
            page=""

            overlay={(size) => {
                const placement = size === 'phone' ? 'top' : 'corner';
                if (offline) return null;
                if (state === 'kinds') {
                    return (
                        <ToastStack placement={placement} open>
                            {KINDS.slice(0, size === 'phone' ? 3 : 5).map(({ work, ...toast }) => (
                                <Toast key={toast.title} {...toast}>
                                    {work ? <LiveWork plan={work} /> : null}
                                </Toast>
                            ))}
                        </ToastStack>
                    );
                }
                return (
                    <ToastStack placement={placement} more="2 more · hover to open">
                        <Toast {...SAVED} stacked />
                    </ToastStack>
                );
            }}
        >
            {(size) => (
                <>
                    <NoticeBar
                        icon={offline ? WifiDisconnected01Icon : RefreshIcon}
                        onClose={() => undefined}
                        action={
                            offline ? null : (
                                <Button size="sm" onClick={() => undefined}>
                                    {t('Reload')}
                                </Button>
                            )
                        }
                    >
                        {offline
                            ? t(
                                  'You’re offline. Tools that work on your device still work; saving, sharing and lookups wait for a connection.',
                              )
                            : t('A new version is ready.')}
                    </NoticeBar>
                    <ToolBackdrop size={size} />
                </>
            )}
        </AppShell>
    );
}
