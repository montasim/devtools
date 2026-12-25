import { CheckmarkCircle02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { CSSProperties, ReactNode } from 'react';

import { Expand } from '@/components/ui/expand';
import { KeepTileIcon } from '@/components/ui/keep';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children?: ReactNode };

const hueStyle = (hue: string) => ({ '--h': hue }) as CSSProperties;

const rise =
    'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 motion-safe:fill-mode-backwards';

function McpScroll({ children }: Children) {
    return <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">{t(children)}</div>;
}

const mcpColumnVariants = cva('mx-auto grid w-full max-w-[1180px] content-start', {
    variants: {
        size: {
            wide: 'gap-5 px-5 pt-5 pb-10',
            phone: 'gap-3.5 px-5 pt-5 pb-8',
        },
    },
    defaultVariants: { size: 'wide' },
});

function McpColumn({ size, children }: VariantProps<typeof mcpColumnVariants> & Children) {
    return <div className={mcpColumnVariants({ size })}>{t(children)}</div>;
}

function McpSplit({ stack, children }: { stack?: boolean } & Children) {
    return (
        <div
            className={cn(
                'grid items-start gap-5',
                stack ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_minmax(300px,380px)]',
            )}
        >
            {t(children)}
        </div>
    );
}

const statusVariants = cva(
    'inline-flex h-7 flex-none items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap',
    {
        variants: {
            tone: {
                idle: 'border-border-strong bg-card text-muted-foreground [--dot:var(--muted-foreground)]',
                busy: 'border-border-strong bg-card text-foreground [--dot:var(--warning)]',
                ok: 'border-[color-mix(in_oklab,var(--primary)_35%,transparent)] bg-primary-soft text-primary-text [--dot:var(--primary)]',
                error: 'border-[color-mix(in_oklab,var(--destructive)_35%,transparent)] bg-destructive-soft text-destructive [--dot:var(--destructive)]',
            },
        },
        defaultVariants: { tone: 'idle' },
    },
);

function McpStatus({ tone, children }: VariantProps<typeof statusVariants> & Children) {
    return (
        <span role="status" className={statusVariants({ tone })}>
            <span className="relative flex size-2">
                {tone === 'ok' || tone === 'busy' ? (
                    <span className="absolute inset-0 rounded-full bg-(--dot) opacity-60 motion-safe:animate-ping" />
                ) : null}
                <span className="relative size-2 rounded-full bg-(--dot)" />
            </span>
            {t(children)}
        </span>
    );
}

function McpSteps({ children }: Children) {
    return (
        <ol className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/.04)]">
            {t(children)}
        </ol>
    );
}

function McpStep({
    number,
    title,
    detail,
    done,
    children,
}: { number: number; title: string; detail?: ReactNode; done?: boolean } & Children) {
    return (
        <li
            className={cn(
                'relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-3.5 gap-y-3 border-b border-border px-5 py-[18px] last:border-b-0 max-sm:px-3.5 max-sm:py-3.5',
                rise,
            )}
            style={{ animationDelay: `${number * 60}ms` }}
        >
            <span
                className={cn(
                    'grid size-7 place-items-center rounded-full text-sm font-semibold motion-safe:transition-colors motion-safe:duration-300',
                    done
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-muted-foreground shadow-[inset_0_0_0_1px_var(--border-strong)]',
                )}
            >
                {done ? (
                    <HugeiconsIcon
                        icon={Tick02Icon}
                        size={15}
                        strokeWidth={2.4}
                        className="motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-50"
                    />
                ) : (
                    number
                )}
            </span>
            <span className="grid min-w-0 content-center gap-0.5">
                <b className="text-[15px] leading-[1.3] font-semibold tracking-[-.01em]">
                    {t(title)}
                </b>
                {detail ? <span className="text-sm text-muted-foreground">{t(detail)}</span> : null}
            </span>
            <div className="col-start-2 grid min-w-0 gap-3 max-sm:col-span-2 max-sm:col-start-1">
                {t(children)}
            </div>
        </li>
    );
}

function McpRow({ children }: Children) {
    return <div className="flex min-w-0 flex-wrap items-center gap-2">{t(children)}</div>;
}

function McpClientGrid({ children }: Children) {
    return (
        <div
            role="radiogroup"
            aria-label={t('Your assistant')}
            className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2"
        >
            {t(children)}
        </div>
    );
}

function McpClientTile({
    icon,
    hue,
    name,
    detail,
    selected,
    onSelect,
}: {
    icon: IconSvgElement;
    hue: string;
    name: string;
    detail: string;
    selected?: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={onSelect}
            style={hueStyle(hue)}
            className={cn(
                'group relative grid cursor-pointer justify-items-start gap-2 rounded-xl border p-2.5 text-start outline-none focus-visible:ring-3 focus-visible:ring-primary-soft motion-safe:transition-[border-color,background-color,box-shadow,translate] motion-safe:duration-200',
                selected
                    ? 'border-[color-mix(in_oklab,var(--h)_55%,var(--border))] bg-[color-mix(in_oklab,var(--h)_7%,var(--card))] shadow-[0_0_0_3px_color-mix(in_oklab,var(--h)_16%,transparent)]'
                    : 'border-border bg-card hover:border-border-strong hover:shadow-[0_10px_22px_-16px_rgb(0_0_0/.4)] motion-safe:hover:-translate-y-px',
            )}
        >
            <KeepTileIcon icon={icon} hue={hue} />
            <span className="grid min-w-0 gap-px">
                <b className="truncate text-sm font-semibold">{t(name)}</b>
                <span className="truncate text-xs text-muted-foreground">{t(detail)}</span>
            </span>
            <span
                className={cn(
                    'absolute end-2 top-2 text-[color-mix(in_oklab,var(--h)_80%,var(--foreground))] motion-safe:transition-[opacity,scale] motion-safe:duration-200',
                    selected ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
                )}
            >
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={17} />
            </span>
        </button>
    );
}

function McpCodePanel({
    icon,
    label,
    lines,
    action,
}: {
    icon: IconSvgElement;
    label: string;
    lines: string[];
    action?: ReactNode;
}) {
    return (
        <div className="grid min-w-0 overflow-hidden rounded-xl border border-border bg-canvas">
            <div className="flex h-11 items-center gap-2 border-b border-border bg-card/60 ps-3 pe-1.5 text-xs text-muted-foreground">
                <HugeiconsIcon icon={icon} size={15} className="flex-none" />
                <span className="min-w-0 flex-1 truncate font-mono">{t(label)}</span>
                {t(action)}
            </div>
            <div dir="ltr" className="[scrollbar-width:thin] overflow-x-auto px-3 py-3">
                <div className="w-max min-w-full code-text whitespace-pre text-foreground">
                    {lines.map((line, index) => (
                        <div key={index}>
                            <span className="inline-block w-[2.4em] text-muted-foreground opacity-60 select-none">
                                {index + 1}
                            </span>
                            {line}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

const resultVariants = cva(
    'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200 [&>svg]:mt-px [&>svg]:size-[17px] [&>svg]:flex-none',
    {
        variants: {
            tone: {
                idle: 'border-border bg-secondary text-muted-foreground',
                busy: 'border-border bg-secondary text-foreground',
                ok: 'border-[color-mix(in_oklab,var(--primary)_30%,transparent)] bg-primary-soft text-primary-text',
                error: 'border-[color-mix(in_oklab,var(--destructive)_30%,transparent)] bg-destructive-soft text-destructive',
            },
        },
        defaultVariants: { tone: 'idle' },
    },
);

function McpResult({
    tone,
    icon,
    title,
    children,
}: VariantProps<typeof resultVariants> & { icon: IconSvgElement; title: string } & Children) {
    return (
        <div role="status" className={resultVariants({ tone })}>
            <HugeiconsIcon icon={icon} />
            <span className="grid min-w-0 gap-0.5">
                <b className="font-semibold">{t(title)}</b>
                {children ? <span className="text-foreground/80">{t(children)}</span> : null}
            </span>
        </div>
    );
}

function McpText({ tone = 'muted', children }: { tone?: 'muted' | 'plain' } & Children) {
    return (
        <span
            className={cn(
                'text-sm',
                tone === 'muted' ? 'text-muted-foreground' : 'text-foreground',
            )}
        >
            {t(children)}
        </span>
    );
}

function McpCard({
    title,
    detail,
    action,
    children,
}: { title: string; detail?: string; action?: ReactNode } & Children) {
    return (
        <section
            className={cn(
                'grid min-w-0 gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgb(0_0_0/.04)]',
                rise,
            )}
            style={{ animationDelay: '120ms' }}
        >
            <div className="flex min-h-7 items-center gap-2">
                <b className="text-[15px] font-semibold tracking-[-.01em]">{t(title)}</b>
                {detail ? <span className="text-xs text-muted-foreground">{t(detail)}</span> : null}
                <span className="flex-1" />
                {t(action)}
            </div>
            {t(children)}
        </section>
    );
}

function McpGroupList({ children }: Children) {
    return <div className="-mx-2 grid gap-px">{t(children)}</div>;
}

function McpGroupRow({
    icon,
    hue,
    name,
    count,
    detail,
    onSelect,
}: {
    icon: IconSvgElement;
    hue: string;
    name: string;
    count: number;
    detail: string;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className="group flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-start outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-primary-soft motion-safe:transition-colors"
        >
            <KeepTileIcon icon={icon} hue={hue} />
            <span className="grid min-w-0 flex-1 gap-px">
                <b className="truncate text-sm font-medium">{t(name)}</b>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {t(detail)}
                </span>
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
            <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={15}
                className="flex-none text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-[opacity,translate] motion-safe:group-hover:translate-x-0.5"
            />
        </button>
    );
}

function McpCatalog({ children }: Children) {
    return <div className="flex min-h-0 flex-1">{t(children)}</div>;
}

function McpNav({ children }: Children) {
    return (
        <nav
            aria-label={t('MCP tool groups')}
            className="flex w-[240px] flex-none [scrollbar-width:thin] flex-col gap-px overflow-y-auto border-e border-border bg-background py-2.5 max-[1320px]:w-[208px]"
        >
            {t(children)}
        </nav>
    );
}

function McpNavItem({
    hue,
    label,
    count,
    current,
    onSelect,
}: {
    hue?: string;
    label: string;
    count: number;
    current?: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-current={current ? 'true' : undefined}
            style={hue ? hueStyle(hue) : undefined}
            className={cn(
                'mx-1.5 flex min-h-8 flex-none cursor-pointer items-center gap-2.5 rounded-lg px-3 text-start text-sm outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-primary-soft',
                current && 'bg-primary-soft font-semibold text-primary-text hover:bg-primary-soft',
            )}
        >
            <span
                className={cn(
                    'size-2 flex-none rounded-full',
                    hue ? 'bg-(--h)' : 'bg-primary',
                    !current && 'opacity-80',
                )}
            />
            <span className="min-w-0 flex-1 truncate">{t(label)}</span>
            <span className="text-label font-normal text-muted-foreground tabular-nums">
                {count}
            </span>
        </button>
    );
}

const sectionsVariants = cva('min-w-0 flex-1 [column-gap:20px] px-5 pt-4 pb-10 max-sm:px-3', {
    variants: { columns: { 1: 'columns-1', 2: 'columns-2', 3: 'columns-3' } },
    defaultVariants: { columns: 1 },
});

function McpSections({ columns, children }: VariantProps<typeof sectionsVariants> & Children) {
    return (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className={sectionsVariants({ columns })}>{t(children)}</div>
        </div>
    );
}

function McpGroupSection({
    icon,
    hue,
    name,
    count,
    children,
}: { icon: IconSvgElement; hue: string; name: string; count: number } & Children) {
    return (
        <section
            className={cn(
                'mb-4 grid break-inside-avoid gap-1 rounded-2xl border border-border bg-card p-2 shadow-[0_1px_2px_rgb(0_0_0/.04)]',
                rise,
            )}
        >
            <div className="flex items-center gap-2.5 px-1.5 pt-0.5 pb-1">
                <KeepTileIcon icon={icon} hue={hue} />
                <b className="min-w-0 flex-1 truncate text-sm font-semibold">{t(name)}</b>
                <span className="rounded-full bg-secondary px-2 py-px text-label text-muted-foreground tabular-nums">
                    {count}
                </span>
            </div>
            {t(children)}
        </section>
    );
}

function McpToolRow({
    name,
    detail,
    expanded,
    onSelect,
    children,
}: {
    name: string;
    detail: string;
    expanded?: boolean;
    onSelect: () => void;
} & Children) {
    return (
        <div
            className={cn(
                'grid rounded-xl motion-safe:transition-colors',
                expanded &&
                    'bg-primary-soft/60 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_22%,transparent)]',
            )}
        >
            <button
                type="button"
                aria-expanded={expanded}
                onClick={onSelect}
                className={cn(
                    'group flex min-h-8 cursor-pointer items-baseline gap-2 rounded-xl px-2 py-1.5 text-start outline-none focus-visible:ring-3 focus-visible:ring-primary-soft',
                    !expanded && 'hover:bg-secondary',
                )}
            >
                <code className="min-w-0 truncate font-mono text-xs font-medium text-primary-text">
                    {t(name)}
                </code>
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {t(detail)}
                </span>
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={14}
                    className={cn(
                        'flex-none self-center text-muted-foreground motion-safe:transition-transform motion-safe:duration-200',
                        expanded ? 'rotate-90' : 'opacity-0 group-hover:opacity-100',
                    )}
                />
            </button>
            <Expand open={Boolean(expanded)}>
                <div className="grid gap-2.5 px-2 pt-0.5 pb-2.5">{t(children)}</div>
            </Expand>
        </div>
    );
}

function McpHint({ children }: Children) {
    return (
        <span className="rounded-lg border border-dashed border-border-strong bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
            {t(children)}
        </span>
    );
}

function McpEndpoint({ method, path }: { method: string; path: string }) {
    return (
        <span className="flex min-w-0 items-center gap-2 overflow-hidden rounded-lg border border-border bg-canvas px-2 py-1.5 font-mono text-[11px]">
            <b className="rounded bg-primary px-1.5 py-px text-primary-foreground">{method}</b>
            <span className="min-w-0 truncate">{path}</span>
        </span>
    );
}

export {
    McpCard,
    McpCatalog,
    McpClientGrid,
    McpClientTile,
    McpCodePanel,
    McpColumn,
    McpEndpoint,
    McpGroupList,
    McpGroupRow,
    McpGroupSection,
    McpHint,
    McpNav,
    McpNavItem,
    McpResult,
    McpRow,
    McpScroll,
    McpSections,
    McpSplit,
    McpStatus,
    McpStep,
    McpSteps,
    McpText,
    McpToolRow,
};
