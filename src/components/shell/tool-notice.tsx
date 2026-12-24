import { Alert02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { Toast, ToastStack } from '@/components/ui/overlays';
import { useSetting } from '@/stores/settings';

export function ToolNotice({
    title,
    detail,
    phone,
    failed = false,
    onDismiss,
}: {
    title: string;
    detail?: string;
    phone: boolean;
    failed?: boolean;
    onDismiss: () => void;
}) {
    const top = useSetting<string>('General: Notices', 'Bottom right') === 'Top right';
    return (
        <ToastStack placement={phone ? 'top' : top ? 'top-corner' : 'corner'}>
            <Toast
                icon={failed ? Alert02Icon : CheckmarkCircle02Icon}
                hue={failed ? 'var(--destructive)' : 'var(--primary)'}
                title={title}
                detail={detail}
                onDismiss={onDismiss}
            />
        </ToastStack>
    );
}
