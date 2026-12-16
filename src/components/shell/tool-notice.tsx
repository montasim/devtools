import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { Toast, ToastStack } from '@/components/ui/overlays';

export function ToolNotice({
    title,
    detail,
    phone,
    onDismiss,
}: {
    title: string;
    detail?: string;
    phone: boolean;
    onDismiss: () => void;
}) {
    return (
        <ToastStack placement={phone ? 'top' : 'corner'}>
            <Toast
                icon={CheckmarkCircle02Icon}
                hue="var(--primary)"
                title={title}
                detail={detail}
                onDismiss={onDismiss}
            />
        </ToastStack>
    );
}
