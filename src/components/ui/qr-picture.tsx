import { t } from '@/lib/language';
import { qrShape } from '@/lib/qr';
import { cn } from '@/lib/utils';

const SIZES = { sm: 'size-16', md: 'size-[76px]', lg: 'size-[84px]' };

export function QrPicture({ href, size = 'md' }: { href: string; size?: keyof typeof SIZES }) {
    const { size: modules, path } = qrShape(href);
    return (
        <svg
            role="img"
            aria-label={t('QR code for {{a}}', { a: href })}
            viewBox={`-2 -2 ${modules + 4} ${modules + 4}`}
            shapeRendering="crispEdges"
            className={cn('flex-none rounded-lg border border-border bg-white', SIZES[size])}
        >
            <path d={path} fill="#0f172a" />
        </svg>
    );
}
