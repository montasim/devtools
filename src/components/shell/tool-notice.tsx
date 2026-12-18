import { Alert02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { Toast, ToastStack } from '@/components/ui/overlays';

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
    return (
        <ToastStack placement={phone ? 'top' : 'corner'}>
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
