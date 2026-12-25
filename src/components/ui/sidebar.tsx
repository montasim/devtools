import { Link, useRouterState } from '@tanstack/react-router';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
    useEffect,
    useRef,
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
    type Ref,
} from 'react';

import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ToolGlyph } from '@/components/ui/tool-glyph';
import { useRecentChange } from '@/hooks/use-recent-change';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

type SidebarMode = 'open' | 'rail' | 'drawer';

const logoMarkVariants = cva('flex-none', {
    variants: {
        size: {
            nav: 'size-[30px] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover/logo:scale-[1.04] motion-safe:group-hover/logo:-rotate-4',
            start: 'size-18 rounded-[22%] shadow-[0_0_0_6px_color-mix(in_oklab,var(--primary)_16%,transparent),0_12px_32px_color-mix(in_oklab,var(--primary)_23%,transparent)]',
            hero: 'size-[52px] text-primary drop-shadow-[0_6px_10px_color-mix(in_oklab,var(--primary)_35%,transparent)]',
        },
    },
    defaultVariants: { size: 'nav' },
});

function LogoMark({ size }: VariantProps<typeof logoMarkVariants>) {
    return (
        <svg viewBox="0 0 32 32" aria-hidden className={logoMarkVariants({ size })}>
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <path
                d="m9 10.5 5.5 5.5L9 21.5"
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                d="M17.5 21.5H23"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                className="motion-safe:animate-logo-blink"
            />
        </svg>
    );
}

function Logo({ showName, onClick }: { showName?: boolean; onClick?: () => void }) {
    return (
        <Link
            to="/"
            onClick={onClick}
            aria-label={t('DevTools home')}
            className="group/logo inline-flex min-w-0 items-center gap-2 rounded-lg text-primary outline-none focus-visible:ring-3 focus-visible:ring-primary-soft"
        >
            <LogoMark size="nav" />
            {showName && (
                <span className="truncate bg-[image:linear-gradient(to_right,var(--primary),color-mix(in_oklch,var(--primary)_70%,transparent),var(--primary))] bg-size-[200%_auto] bg-clip-text text-[16px] font-semibold text-transparent motion-safe:animate-logo-shimmer">
                    {t('DevTools')}
                </span>
            )}
        </Link>
    );
}

const sidebarVariants = cva('flex h-full flex-none flex-col text-base', {
    variants: {
        mode: {
            open: 'w-[248px] @max-5xl/app:hidden border-e border-border-strong bg-background [--side-bg:var(--color-background)]',
            rail: 'w-16 @max-5xl/app:hidden border-e border-border-strong bg-background [--side-bg:var(--color-background)]',
            drawer: 'w-full bg-card [--side-bg:var(--color-card)]',
        },
    },
});

function Sidebar({
    label,
    mode,
    animate,
    children,
}: { label: string; mode: SidebarMode; animate?: boolean } & Children) {
    return (
        <nav
            aria-label={t(label)}
            className={cn(
                sidebarVariants({ mode }),
                animate &&
                    'overflow-hidden ease-out motion-safe:transition-[width] motion-safe:duration-200',
            )}
        >
            {t(children)}
        </nav>
    );
}

const sidebarHeaderVariants = cva('flex flex-none items-center', {
    variants: {
        mode: {
            open: 'h-12 gap-2 px-3',
            drawer: 'h-12 gap-2 px-3',
            rail: 'flex-col gap-1.5 pt-2.5 pb-1.5',
        },
    },
});

function SidebarHeader({ mode, children }: { mode: SidebarMode } & Children) {
    return <div className={cn(sidebarHeaderVariants({ mode }))}>{t(children)}</div>;
}

function SidebarSearchRow({ children }: Children) {
    return <div className="mb-[3px] flex h-[42px] flex-none items-center px-3">{t(children)}</div>;
}

function SidebarBody({
    scroll = true,
    slide,
    memory,
    level,
    children,
}: { scroll?: boolean; slide: 'next' | 'prev'; memory: string; level: string } & Children) {
    const already = useRecentChange(memory, level);
    return (
        <div
            data-slide={already === null ? undefined : slide}
            style={already ? ({ '--already': `-${already}ms` } as CSSProperties) : undefined}
            className={cn(
                'flex min-h-0 flex-1 flex-col gap-px px-3 py-0.5',
                scroll && '[scrollbar-width:none] overflow-y-auto',
            )}
        >
            {t(children)}
        </div>
    );
}

function SidebarScroll({ label, children }: { label: string } & Children) {
    return (
        <div
            role="region"
            aria-label={t(label)}
            className="-mx-3 flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-3 pb-2"
        >
            {t(children)}
        </div>
    );
}

const sidebarItemVariants = cva(
    'flex min-h-8 phone:min-h-10 w-full flex-none cursor-pointer items-center gap-[9px] rounded-lg px-2.5 text-start whitespace-nowrap text-foreground outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary [&>svg:first-child]:size-[17px] [&>svg:first-child]:flex-none [&>svg:first-child]:text-muted-foreground',
    {
        variants: {
            state: {
                default: '',
                current:
                    'bg-primary-soft font-semibold text-primary-text hover:bg-primary-soft [&>svg:first-child]:text-primary-text',
                inside: 'font-semibold [&>svg:first-child]:text-primary',
            },
            tone: { default: '', muted: 'text-muted-foreground' },
            card: {
                true: 'min-h-[46px] rounded-2xl border border-border bg-card px-4 shadow-[0_1px_2px_rgb(0_0_0/.04)] hover:border-border-strong',
            },
            compact: { true: 'justify-center px-0', false: '' },
            indent: { true: 'ps-5', false: '' },
        },
        compoundVariants: [
            {
                compact: true,
                state: 'inside',
                class: 'bg-primary-soft [&>svg:first-child]:text-primary-text',
            },
        ],
        defaultVariants: { state: 'default', tone: 'default', compact: false, indent: false },
    },
);

function SidebarItem({
    icon,
    label,
    count,
    chevron,
    open,
    state,
    tone,
    card,
    compact,
    indent,
    toolId,
    browseId,
    hue,
    ai,
    onClick,
}: {
    icon?: IconSvgElement;
    hue?: string;
    toolId?: string;
    browseId?: string;
    ai?: boolean;
    label: string;
    count?: number;
    chevron?: boolean;
    open?: boolean;
    onClick?: () => void;
} & VariantProps<typeof sidebarItemVariants>) {
    const className = cn(sidebarItemVariants({ state, tone, card, compact, indent }));
    const content = (
        <>
            {icon && hue ? (
                <ToolGlyph icon={icon} hue={hue} />
            ) : icon ? (
                <HugeiconsIcon icon={icon} />
            ) : null}
            {compact ? null : <span className="truncate">{t(label)}</span>}
            {!compact && ai ? (
                <Badge tone="ai" size="sm" className="ms-auto" aria-label={t('Uses on-device AI')}>
                    {t('AI')}
                </Badge>
            ) : null}
            {!compact && count !== undefined ? (
                <span className="ms-auto text-label font-normal text-muted-foreground">
                    {count}
                </span>
            ) : null}
            {!compact && chevron ? (
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    className={cn(
                        'size-[13px] flex-none text-muted-foreground',
                        count === undefined && 'ms-auto',
                        open && 'rotate-90',
                        'motion-safe:transition-transform motion-safe:duration-200',
                    )}
                />
            ) : null}
        </>
    );
    if (browseId) {
        return (
            <Link to="/browse/$groupId" params={{ groupId: browseId }} className={className}>
                {content}
            </Link>
        );
    }
    const button = (
        <button
            type="button"
            aria-label={compact ? t(label) : undefined}
            aria-current={state === 'current' ? 'page' : undefined}
            data-tool-id={toolId}
            onClick={onClick}
            className={className}
        >
            {content}
        </button>
    );
    if (!compact) return button;
    return (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side="right">{t(label)}</TooltipContent>
        </Tooltip>
    );
}

function SidebarSection({ children }: Children) {
    return (
        <div className="flex flex-none flex-col gap-px not-first:mt-1.5 not-first:border-t not-first:border-border not-first:pt-1">
            {t(children)}
        </div>
    );
}

function SidebarLabel({ count, children }: { count?: number } & Children) {
    return (
        <span className="sticky -top-px z-10 flex flex-none items-center bg-(--side-bg) pt-2.5 pb-1 text-2xs font-semibold tracking-[0.05em] text-muted-foreground uppercase">
            {t(children)}
            {count === undefined ? null : (
                <span className="ms-auto pe-[22px] tracking-normal tabular-nums">{count}</span>
            )}
        </span>
    );
}

function SidebarDivider() {
    return <span aria-hidden className="my-1.5 h-px flex-none bg-border" />;
}

function SidebarGroupHeading({
    icon,
    label,
    count,
    hue,
}: {
    icon: IconSvgElement;
    label: string;
    count: number;
    hue?: string;
}) {
    return (
        <span className="flex flex-none items-center gap-[9px] px-2.5 pt-1.5 pb-0.5 text-lg font-semibold">
            {hue ? (
                <ToolGlyph icon={icon} hue={hue} />
            ) : (
                <HugeiconsIcon icon={icon} className="size-[19px] text-primary" />
            )}
            {t(label)}
            <span className="ms-auto text-label font-normal text-muted-foreground">
                {t('{{a}} tools', { a: count ?? 0 })}
            </span>
        </span>
    );
}

const sidebarFooterVariants = cva('flex flex-none gap-1 border-t border-border', {
    variants: {
        mode: {
            open: 'h-[33px] items-center px-3',
            drawer: 'h-[33px] items-center px-3',
            rail: 'flex-col items-center p-2',
        },
    },
});

function SidebarFooter({ mode, children }: { mode: SidebarMode } & Children) {
    return <div className={cn(sidebarFooterVariants({ mode }))}>{t(children)}</div>;
}

function AppBar({ children }: Children) {
    return (
        <header className="flex h-[52px] flex-none items-center gap-2 border-b border-border bg-card px-3 phone:px-5">
            {t(children)}
        </header>
    );
}

function Breadcrumb({ parent, current }: { parent?: string; current: string }) {
    return (
        <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-muted-foreground">
            {parent ? (
                <>
                    <span className="truncate">{parent}</span>
                    <HugeiconsIcon icon={ArrowRight01Icon} className="size-3.5 flex-none" />
                </>
            ) : null}
            <span title={current} className="truncate font-semibold text-foreground">
                {current}
            </span>
        </span>
    );
}

function AppFrame({
    ref,
    onContextMenu,
    measured = true,
    children,
}: {
    ref?: Ref<HTMLDivElement>;
    onContextMenu?: (event: MouseEvent) => void;
    measured?: boolean;
} & Children) {
    return (
        <div
            ref={ref}
            onContextMenu={onContextMenu}
            className={cn(
                '@container/app relative flex h-(--screen-height) min-h-0 overflow-hidden bg-background text-base text-foreground',
                !measured && 'max-sm:invisible',
            )}
        >
            {t(children)}
        </div>
    );
}

function AppColumn({ children }: Children) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{t(children)}</div>;
}

function AppMain({ children }: Children) {
    const main = useRef<HTMLElement>(null);
    const address = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
    const last = useRef(address);
    useEffect(() => {
        const element = main.current;
        if (!element || last.current === address) return;
        const first = last.current === undefined;
        last.current = address;
        if (first) return;
        element.style.animation = 'none';
        void element.offsetWidth;
        element.style.animation = '';
    }, [address]);
    return (
        <main ref={main} data-slot="app-main" className="flex min-h-0 min-w-0 flex-1 flex-col">
            {t(children)}
        </main>
    );
}

export {
    LogoMark,
    AppBar,
    AppColumn,
    AppMain,
    AppFrame,
    Breadcrumb,
    Logo,
    Sidebar,
    SidebarBody,
    SidebarDivider,
    SidebarFooter,
    SidebarSearchRow,
    SidebarGroupHeading,
    SidebarHeader,
    SidebarItem,
    SidebarLabel,
    SidebarScroll,
    SidebarSection,
};
