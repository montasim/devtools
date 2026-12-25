import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { CSSProperties, ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { KeepTileIcon } from '@/components/ui/keep';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children?: ReactNode };

const prefsLayoutVariants = cva('', {
    variants: {
        kind: {
            column: 'grid w-full max-w-[880px] content-start gap-7 px-5 pt-5 pb-12 max-sm:gap-6',
            block: 'grid min-w-0 gap-2 motion-safe:animate-in motion-safe:fill-mode-backwards motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300',
            stack: 'grid min-w-0 gap-3',
            cards: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3',
            heading: 'flex items-center justify-between gap-2',
            title: 'flex min-w-0 items-center gap-3',
            'title-text': 'flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5',
            toolbar: 'flex flex-wrap items-center gap-2 px-3 py-2.5',
            actions: 'flex flex-wrap items-center gap-2',
            pair: 'grid grid-cols-[1fr_1.3fr] gap-3 max-lg:grid-cols-1',
            meters: 'grid gap-3.5',
            'nav-group': 'grid gap-px',
        },
    },
});

function PrefsLayout({
    kind,
    order,
    children,
}: VariantProps<typeof prefsLayoutVariants> & { order?: number } & Children) {
    return (
        <div
            className={prefsLayoutVariants({ kind })}
            style={order ? { animationDelay: `${Math.min(order, 8) * 45}ms` } : undefined}
        >
            {t(children)}
        </div>
    );
}

function PrefsCard({ children }: Children) {
    return (
        <div className="grid min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgb(15_23_42/0.04)] [&>*+*]:border-t [&>*+*]:border-border">
            {t(children)}
        </div>
    );
}

function PrefsPreview({ input, result }: { input: ReactNode; result: ReactNode }) {
    return (
        <div className="grid min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgb(15_23_42/0.04)] sm:grid-cols-2 [&>*+*]:border-border max-sm:[&>*+*]:border-t sm:[&>*+*]:border-s">
            {[
                { label: 'Type here', body: input },
                { label: 'Result', body: result },
            ].map(({ label, body }) => (
                <div key={label} className="grid min-w-0 content-start gap-2 px-4 py-3">
                    <span className="text-xs text-muted-foreground">{t(label)}</span>
                    <div className="h-44 min-w-0 overflow-auto">{body}</div>
                </div>
            ))}
        </div>
    );
}

function PrefsModifiedTag() {
    return (
        <span className="inline-flex h-[18px] items-center gap-1 rounded-full bg-primary-soft px-1.5 text-2xs font-semibold text-primary-text">
            <span className="size-1.5 rounded-full bg-primary" />
            {t('Modified')}
        </span>
    );
}

function PrefsRow({
    title,
    modified,
    onRestore,
    description,
    leading,
    wide,
    children,
}: {
    title: ReactNode;
    onRestore?: () => void;
    wide?: boolean;
    modified?: boolean;
    description?: ReactNode;
    leading?: ReactNode;
} & Children) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2.5 px-4 py-3.5 motion-safe:transition-colors motion-safe:duration-200 max-sm:px-3.5',
                modified
                    ? 'bg-[color-mix(in_srgb,var(--primary-soft)_55%,transparent)] shadow-[inset_2px_0_0_var(--primary)]'
                    : 'hover:bg-[color-mix(in_srgb,var(--secondary)_55%,transparent)]',
            )}
        >
            {leading}
            <span className="grid min-w-[min(100%,220px)] flex-1 basis-[260px] gap-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                    <b className="font-medium tracking-[-.005em]">{t(title)}</b>
                    {modified ? <PrefsModifiedTag /> : null}
                    {modified && onRestore ? (
                        <Button
                            variant="link"
                            size="sm"
                            aria-label={t('Restore default for {{a}}', { a: String(title) })}
                            onClick={onRestore}
                        >
                            {t('Restore default')}
                        </Button>
                    ) : null}
                </span>
                {description ? (
                    <span className="text-xs leading-normal text-muted-foreground">
                        {t(description)}
                    </span>
                ) : null}
            </span>
            {children ? (
                <span
                    className={cn(
                        'flex max-w-full min-w-0 flex-wrap items-center gap-2',
                        wide ? 'w-full' : 'flex-none justify-end max-sm:justify-start',
                    )}
                >
                    {t(children)}
                </span>
            ) : null}
        </div>
    );
}

function PrefsLinkRow({
    icon,
    hue,
    label,
    detail,
    href,
}: {
    icon: IconSvgElement;
    hue?: string;
    label: string;
    detail?: string;
    href: string;
}) {
    const external = /^(?:https?:)?\/\//i.test(href);
    return (
        <a
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="group flex min-w-0 items-center gap-3 px-4 py-3 text-start outline-none hover:bg-secondary focus-visible:bg-secondary max-sm:px-3.5"
        >
            <KeepTileIcon icon={icon} hue={hue} tone={hue ? undefined : 'grey'} />
            <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate font-medium">{t(label)}</span>
                {detail ? (
                    <span className="truncate text-xs text-muted-foreground">{t(detail)}</span>
                ) : null}
            </span>
            <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                className="size-[17px] flex-none text-muted-foreground group-hover:text-foreground motion-safe:transition-transform group-hover:motion-safe:translate-x-0.5 group-hover:motion-safe:-translate-y-0.5"
            />
        </a>
    );
}

function PrefsInfoRow({
    icon,
    title,
    detail,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
}) {
    return (
        <div className="flex min-w-0 items-start gap-3 px-4 py-3 max-sm:px-3.5">
            <KeepTileIcon icon={icon} />
            <span className="grid min-w-0 gap-0.5">
                <b className="font-medium">{t(title)}</b>
                <span className="text-xs text-muted-foreground">{t(detail)}</span>
            </span>
        </div>
    );
}

function PrefsModelCard({
    icon,
    hue,
    name,
    model,
    status,
    size,
    detail,
    actions,
    faded,
    children,
}: {
    icon: IconSvgElement;
    hue: string;
    name: string;
    model?: string;
    status?: ReactNode;
    size: string;
    detail: string;
    actions: ReactNode;
    faded?: boolean;
} & Children) {
    return (
        <div className="group flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] hover:border-border-strong hover:shadow-[0_8px_24px_-16px_rgb(15_23_42/0.35)] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200">
            <span className="flex min-w-0 items-start gap-3">
                <span className={cn('flex flex-none', faded && 'opacity-60 grayscale')}>
                    <KeepTileIcon size="lg" icon={icon} hue={hue} />
                </span>
                <span className="grid min-w-0 flex-1 gap-1">
                    <span className="flex min-w-0 items-center gap-2">
                        <b className="truncate font-medium tracking-[-.005em]">{t(name)}</b>
                        <span className="ms-auto flex-none text-xs text-muted-foreground tabular-nums">
                            {size}
                        </span>
                    </span>
                    {model ? (
                        <span className="truncate font-mono text-xs text-muted-foreground">
                            {model}
                        </span>
                    ) : null}
                    {status ? <span className="flex">{status}</span> : null}
                </span>
            </span>
            <span className="line-clamp-2 text-xs leading-normal text-muted-foreground">
                {t(detail)}
            </span>
            {t(children)}
            <span className="mt-auto flex flex-wrap items-center justify-end gap-2">{actions}</span>
        </div>
    );
}

function PrefsMeter({
    label,
    value,
    detail,
    colour,
}: {
    label: string;
    value: number;
    detail: string;
    colour: string;
}) {
    return (
        <span className="grid gap-1.5">
            <span className="flex items-baseline gap-2 text-sm">
                <span
                    className="size-2 flex-none self-center rounded-full"
                    style={{ background: colour }}
                />
                <span className="min-w-0 flex-1 truncate">{t(label)}</span>
                <b className="font-semibold tabular-nums">{t(detail)}</b>
            </span>
            <span
                role="meter"
                aria-label={t(label)}
                aria-valuenow={value}
                aria-valuemin={0}
                aria-valuemax={100}
                className="block h-2 overflow-hidden rounded-full bg-secondary"
            >
                <span
                    className="block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500"
                    style={{ width: `${value}%`, background: colour }}
                />
            </span>
        </span>
    );
}

function PrefsStorage({
    title,
    detail,
    segments,
}: {
    title: string;
    detail: string;
    segments: { label: string; value: number; colour: string }[];
}) {
    return (
        <div className="grid gap-3 rounded-xl border border-border bg-[linear-gradient(160deg,color-mix(in_oklab,var(--primary)_7%,var(--card)),var(--card)_60%)] px-4 py-3.5 shadow-[0_1px_2px_rgb(15_23_42/0.04)]">
            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <b className="text-lg font-semibold tracking-[-.01em]">{t(title)}</b>
                <span className="text-xs text-muted-foreground">{t(detail)}</span>
            </span>
            <span className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-secondary">
                {segments.map((segment) => (
                    <span
                        key={segment.label}
                        className="block h-full min-w-1 first:rounded-s-full motion-safe:transition-[width] motion-safe:duration-500"
                        style={{ width: `${segment.value}%`, background: segment.colour }}
                    />
                ))}
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                {segments.map((segment) => (
                    <span key={segment.label} className="inline-flex items-center gap-1.5">
                        <span
                            className="size-2 rounded-full"
                            style={{ background: segment.colour }}
                        />
                        {t(segment.label)}
                    </span>
                ))}
            </span>
        </div>
    );
}

function PrefsHero({
    icon,
    hue,
    name,
    detail,
    children,
}: { icon: ReactNode; hue: string; name: string; detail: string } & Children) {
    return (
        <div
            className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-[radial-gradient(120%_140%_at_0%_0%,color-mix(in_oklab,var(--h)_16%,var(--card)),var(--card)_62%)] p-5 max-sm:p-4"
            style={{ '--h': hue } as CSSProperties}
        >
            {icon}
            <span className="grid min-w-0 flex-1 gap-1">
                <b className="text-[19px] font-semibold tracking-[-.01em]">{name}</b>
                <span className="text-sm text-muted-foreground">{t(detail)}</span>
            </span>
            {t(children)}
        </div>
    );
}

function PrefsKeyCap({ children }: Children) {
    return (
        <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border-strong bg-card px-1.5 font-sans text-xs font-medium text-foreground shadow-[0_1px_0_var(--border-strong)]">
            {t(children)}
        </kbd>
    );
}

export {
    PrefsCard,
    PrefsHero,
    PrefsInfoRow,
    PrefsKeyCap,
    PrefsLayout,
    PrefsLinkRow,
    PrefsMeter,
    PrefsModelCard,
    PrefsPreview,
    PrefsRow,
    PrefsStorage,
};
