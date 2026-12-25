import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { createLink } from '@tanstack/react-router';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { said, t } from '@/lib/language';

type Children = { children?: ReactNode };

function FooterFrame({ wordmark, children }: { wordmark: string } & Children) {
    return (
        <footer
            data-slot="site-footer"
            className="@container relative isolate mt-auto flex-none overflow-hidden border-t border-border bg-background text-foreground"
        >
            <span
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_50%_100%,color-mix(in_oklab,var(--primary)_20%,transparent),transparent_72%)]"
            />
            <div className="mx-auto grid w-full max-w-[1560px] gap-x-12 gap-y-8 px-5 pt-9 @5xl:grid-cols-[minmax(240px,1fr)_minmax(0,1.9fr)]">
                {t(children)}
            </div>
            <span
                aria-hidden
                className="pointer-events-none -mb-[.3em] block bg-linear-to-b from-primary/35 to-primary/0 bg-clip-text text-center text-[24cqw] leading-none font-bold tracking-[-.06em] text-transparent select-none @5xl:text-[17cqw]"
            >
                {wordmark}
            </span>
        </footer>
    );
}

function FooterLead({
    brand,
    title,
    detail,
    actions,
    credit,
}: {
    brand: ReactNode;
    title: string;
    detail: string;
    actions: ReactNode;
    credit: string;
}) {
    return (
        <div className="grid content-start justify-items-start gap-4">
            {brand}
            <div className="grid gap-1.5">
                <p className="m-0 text-[20px] leading-[1.25] font-semibold tracking-[-.02em] text-balance">
                    {t(title)}
                </p>
                <p className="m-0 max-w-[38ch] text-sm leading-[1.6] text-muted-foreground">
                    {t(detail)}
                </p>
            </div>
            <div className="flex flex-wrap gap-2">{actions}</div>
            <span className="text-sm text-muted-foreground">{t(credit)}</span>
        </div>
    );
}

function FooterColumns({ children }: Children) {
    return (
        <div className="grid grid-cols-2 gap-x-8 gap-y-7 @xl:grid-cols-[minmax(max-content,3fr)_minmax(max-content,1fr)_minmax(max-content,1fr)]">
            {t(children)}
        </div>
    );
}

function FooterColumn({ title, wide, children }: { title: string; wide?: boolean } & Children) {
    return (
        <nav
            aria-label={t(title)}
            className={cn('grid min-w-0 content-start gap-2', wide && 'col-span-2 @xl:col-span-1')}
        >
            <h2 className="m-0 text-sm font-semibold">{t(title)}</h2>
            <div
                className={cn(
                    'grid gap-x-6',
                    wide && 'grid-cols-2 @xl:grid-cols-[repeat(3,minmax(max-content,1fr))]',
                )}
            >
                {t(children)}
            </div>
        </nav>
    );
}

function FooterAnchor({ hue, children, ...props }: ComponentProps<'a'> & { hue?: string }) {
    return (
        <a
            {...said(props)}
            style={hue ? ({ '--h': hue } as CSSProperties) : undefined}
            className="group/link flex min-h-8 min-w-0 items-center gap-2.5 rounded-sm text-[13.5px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-colors"
        >
            {hue ? (
                <span
                    aria-hidden
                    className="size-1.5 flex-none rounded-full bg-(--h) motion-safe:transition-transform motion-safe:group-hover/link:scale-[1.8]"
                />
            ) : null}
            <span className="truncate">{t(children)}</span>
        </a>
    );
}

function FooterButton({
    href,
    icon,
    main,
    children,
}: { href: string; icon: IconSvgElement; main?: boolean } & Children) {
    return (
        <Button asChild variant={main ? 'primary' : 'outline'}>
            <a href={href} target="_blank" rel="noopener noreferrer">
                <HugeiconsIcon icon={icon} />
                {t(children)}
            </a>
        </Button>
    );
}

const FooterLink = createLink(FooterAnchor);

export {
    FooterAnchor,
    FooterButton,
    FooterColumn,
    FooterColumns,
    FooterFrame,
    FooterLead,
    FooterLink,
};
