import {
    Copy01Icon,
    LinkSquare02Icon,
    MoreHorizontalIcon,
    QrCodeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { KeepLinkCard } from '@/components/ui/keep';

export function LinkResultCard({
    href,
    detail,
    phone,
    onOpen,
}: {
    href: string;
    detail: string;
    phone?: boolean;
    onOpen?: () => void;
}) {
    return (
        <KeepLinkCard url={href.replace(/^https?:\/\//, '')} detail={detail} phone={phone}>
            <Button variant="primary" onClick={() => void navigator.clipboard.writeText(href)}>
                <HugeiconsIcon icon={Copy01Icon} />
                Copy link
            </Button>
            <Button size="icon-sm" aria-label="Open" onClick={onOpen}>
                <HugeiconsIcon icon={LinkSquare02Icon} />
            </Button>
            <Button size="icon-sm" aria-label="Download QR">
                <HugeiconsIcon icon={QrCodeIcon} />
            </Button>
            <Button size="icon-sm" aria-label="More">
                <HugeiconsIcon icon={MoreHorizontalIcon} />
            </Button>
        </KeepLinkCard>
    );
}

export function newLinkId() {
    const letters = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(5)), (byte) =>
        letters.charAt(byte % letters.length),
    ).join('');
}
