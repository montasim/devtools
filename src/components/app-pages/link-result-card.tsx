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
import { t } from '@/lib/language';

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
                {t('Copy link')}
            </Button>
            <Button size="icon-sm" aria-label={t('Open')} onClick={onOpen}>
                <HugeiconsIcon icon={LinkSquare02Icon} />
            </Button>
            <Button
                size="icon-sm"
                aria-label={t('Download QR')}
                onClick={() => void downloadQr(href)}
            >
                <HugeiconsIcon icon={QrCodeIcon} />
            </Button>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button size="icon-sm" aria-label={t('More')}>
                        <HugeiconsIcon icon={MoreHorizontalIcon} />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" fit>
                    <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(href)}>
                        <HugeiconsIcon icon={Copy01Icon} />
                        {t('Copy link')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => window.open(href, '_blank', 'noopener')}>
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                        {t('Open in a new tab')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => openEmail('', 'A link for you', href)}>
                        <HugeiconsIcon icon={Mail01Icon} />
                        {t('Email the link')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </KeepLinkCard>
    );
}
