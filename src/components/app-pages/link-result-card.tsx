import {
    Copy01Icon,
    LinkSquare02Icon,
    Mail01Icon,
    MoreHorizontalIcon,
    QrCodeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { KeepLinkCard } from '@/components/ui/keep';
import { downloadQr } from '@/lib/qr';
import { openEmail } from '@/lib/share-actions';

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
            <Button size="icon-sm" aria-label="Download QR" onClick={() => void downloadQr(href)}>
                <HugeiconsIcon icon={QrCodeIcon} />
            </Button>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button size="icon-sm" aria-label="More">
                        <HugeiconsIcon icon={MoreHorizontalIcon} />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" fit>
                    <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(href)}>
                        <HugeiconsIcon icon={Copy01Icon} />
                        Copy link
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => window.open(href, '_blank', 'noopener')}>
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                        Open in a new tab
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => openEmail('', 'A link for you', href)}>
                        <HugeiconsIcon icon={Mail01Icon} />
                        Email the link
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </KeepLinkCard>
    );
}

export function newLinkId() {
    const letters = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(5)), (byte) =>
        letters.charAt(byte % letters.length),
    ).join('');
}
