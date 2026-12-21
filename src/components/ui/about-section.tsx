import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowDown01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { CSSProperties, ReactNode, Ref } from 'react';

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

type WithChildren = { children: ReactNode };

function ToolPageScroll({ children }: WithChildren) {
    return (
        <div
            data-slot="tool-page-scroll"
            className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
        >
            {children}
        </div>
    );
}

function ToolPageFill({ children }: WithChildren) {
    return <div className="flex h-full min-h-[560px] flex-none flex-col">{children}</div>;
}

function AboutColumn({ label, children }: { label: string } & WithChildren) {
    return (
        <section
            aria-label={label}
            className="grid flex-none gap-5 border-t border-border bg-card px-5 pb-12 text-foreground"
        >
            {children}
        </section>
    );
}

function AboutBlock({ children }: WithChildren) {
    return <div className="grid min-w-0 gap-3.5">{children}</div>;
}

function AboutLead({ children }: WithChildren) {
    return (
        <p className="m-0 max-w-[72ch] text-[14px] leading-[1.6] text-muted-foreground">
            {children}
        </p>
    );
}

const cardsVariants = cva('grid gap-3 sm:grid-cols-2', {
    variants: {
        columns: {
            three: 'xl:grid-cols-3',
            four: 'lg:grid-cols-4 lg:gap-4',
        },
    },
    defaultVariants: { columns: 'three' },
});

function AboutCards({
    columns,
    ref,
    children,
}: VariantProps<typeof cardsVariants> & { ref?: Ref<HTMLDivElement> } & WithChildren) {
    return (
        <div ref={ref} className={cardsVariants({ columns })}>
            {children}
        </div>
    );
}

const cardVariants = cva(
    'group relative grid rounded-2xl border border-border bg-card aria-[current=step]:border-[color-mix(in_oklab,var(--primary)_45%,var(--border))] aria-[current=step]:shadow-[0_18px_36px_-28px_color-mix(in_oklab,var(--primary)_80%,transparent)] hover:border-border-strong hover:shadow-[0_18px_36px_-28px_rgb(0_0_0/.45)] motion-safe:transition-[border-color,box-shadow,translate] motion-safe:duration-300 motion-safe:hover:-translate-y-0.5',
    {
        variants: {
            span: {
                one: 'grid-rows-[auto_1fr]',
                feature:
                    'grid-rows-[auto_1fr] sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:grid-rows-1 sm:[&>div:last-child]:justify-center sm:[&>div:last-child]:px-7',
                fill: 'grid-rows-[auto_1fr] xl:col-span-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-rows-1 xl:[&>div:last-child]:justify-center xl:[&>div:last-child]:px-7',
            },
        },
        defaultVariants: { span: 'one' },
    },
);

const cardArtVariants = cva(
    "relative isolate grid h-[176px] place-items-center overflow-hidden rounded-t-2xl border-b border-border bg-[image:radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--h)_16%,var(--card)),color-mix(in_oklab,var(--h)_5%,var(--card))_70%)] px-5 py-4 [--art-edge:color-mix(in_oklab,var(--h)_22%,var(--border))] [--art-ink:color-mix(in_oklab,var(--h)_70%,var(--foreground))] [--art-line:color-mix(in_oklab,var(--h)_28%,light-dark(#d6dde5,#3b4842))] [--art-mute:light-dark(#e9eef3,#27312c)] [--art-sheet:light-dark(#ffffff,#1b2420)] [--art-soft:color-mix(in_oklab,var(--h)_16%,var(--card))] before:absolute before:inset-0 before:-z-1 before:bg-[radial-gradient(color-mix(in_oklab,var(--h)_30%,transparent)_0.8px,transparent_0.8px)] before:[mask-image:radial-gradient(70%_80%_at_50%_45%,#000,transparent)] before:bg-size-[12px_12px] before:content-['']",
    {
        variants: {
            span: {
                one: '',
                feature:
                    'sm:h-full sm:min-h-[230px] sm:[&>svg]:h-[200px] sm:rounded-r-none sm:rounded-bl-2xl sm:border-r sm:border-b-0',
                fill: 'xl:h-full xl:min-h-[210px] xl:rounded-r-none xl:rounded-bl-2xl xl:border-r xl:border-b-0',
            },
        },
        defaultVariants: { span: 'one' },
    },
);

function AboutCard({
    art,
    hue,
    badge,
    title,
    span,
    next,
    playing,
    seconds,
    children,
}: {
    art: ReactNode;
    hue: string;
    badge: ReactNode;
    title: string;
    next?: boolean;
    playing?: boolean;
    seconds?: number;
} & VariantProps<typeof cardVariants> &
    WithChildren) {
    return (
        <article
            aria-label={title}
            aria-current={playing ? 'step' : undefined}
            className={cardVariants({ span })}
        >
            <div
                aria-hidden="true"
                data-art-play={playing || undefined}
                style={{ '--h': hue } as CSSProperties}
                className={cardArtVariants({ span })}
            >
                {art}
            </div>
            <div className="flex flex-col gap-2 px-5 pt-4 pb-5">
                {badge}
                <h3 className="m-0 text-[16px] leading-[1.35] font-semibold tracking-[-.01em]">
                    {title}
                </h3>
                <p className="m-0 text-[13.5px] leading-[1.65] text-muted-foreground">{children}</p>
            </div>
            {playing ? (
                <span
                    aria-hidden="true"
                    data-about-progress
                    style={{ '--about-seconds': `${seconds ?? 4}s` } as CSSProperties}
                    className="absolute inset-x-5 bottom-0 h-0.5 origin-left rounded-full bg-primary"
                />
            ) : null}
            {next ? (
                <span
                    aria-hidden="true"
                    className="absolute top-[88px] -right-[22px] z-1 hidden size-7 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-primary-text shadow-[0_6px_14px_-8px_rgb(0_0_0/.4)] lg:grid"
                >
                    <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
                </span>
            ) : null}
        </article>
    );
}

function AboutCardBadge({
    icon,
    number,
    label,
}: {
    icon?: IconSvgElement;
    number: number;
    label: string;
}) {
    return (
        <span className="flex items-center gap-2 text-[11.5px] font-medium text-muted-foreground tabular-nums">
            <span className="grid size-6 place-items-center rounded-md bg-primary-soft text-[11.5px] font-semibold text-primary-text">
                {icon ? <HugeiconsIcon icon={icon} className="size-3.5" /> : number}
            </span>
            {label}
        </span>
    );
}

function AboutFacts({
    facts,
}: {
    facts: { term: string; detail: string; icon: IconSvgElement }[];
}) {
    return (
        <dl className="m-0 grid overflow-hidden rounded-2xl border border-border bg-secondary sm:grid-cols-2 sm:gap-x-3 lg:grid-cols-4 lg:gap-x-4">
            {facts.map((fact) => (
                <div
                    key={fact.term}
                    className="relative flex items-start gap-3 p-4 before:absolute before:-inset-x-1.5 before:bottom-0 before:h-px before:bg-border after:absolute after:inset-y-0 after:-right-[6.5px] after:w-px after:bg-border max-sm:after:hidden max-sm:last:before:hidden sm:max-lg:even:after:hidden sm:max-lg:nth-[n+3]:before:hidden lg:before:hidden lg:after:-right-[8.5px] lg:last:after:hidden"
                >
                    <span className="grid size-8 flex-none place-items-center rounded-lg bg-card text-primary-text">
                        <HugeiconsIcon icon={fact.icon} className="size-4" />
                    </span>
                    <span className="grid content-start gap-0.5">
                        <dt className="text-[13.5px] font-semibold">{fact.term}</dt>
                        <dd className="m-0 text-xs leading-[1.55] text-muted-foreground">
                            {fact.detail}
                        </dd>
                    </span>
                </div>
            ))}
        </dl>
    );
}

function AboutMore({
    icon,
    title,
    detail,
    children,
}: { icon: IconSvgElement; title: string; detail: string } & WithChildren) {
    return (
        <Collapsible className="group/more rounded-2xl border border-border bg-secondary">
            <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 pr-4 text-left outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ring">
                <span className="grid size-9 flex-none place-items-center rounded-xl bg-card text-primary-text shadow-[0_4px_12px_-8px_rgb(0_0_0/.35)]">
                    <HugeiconsIcon icon={icon} className="size-[18px]" />
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="text-[14.5px] font-semibold">{title}</span>
                    <span className="text-xs text-muted-foreground">{detail}</span>
                </span>
                <span className="inline-flex flex-none items-center gap-1 text-[13px] font-medium text-primary-text">
                    <span className="group-data-[state=open]/more:hidden max-sm:hidden">Show</span>
                    <span className="hidden group-data-[state=open]/more:inline max-sm:hidden">
                        Hide
                    </span>
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        className="size-4 group-data-[state=open]/more:rotate-180 motion-safe:transition-transform motion-safe:duration-300"
                    />
                </span>
            </CollapsibleTrigger>
            <CollapsibleContent data-about-answer className="overflow-hidden">
                <div className="gap-3 px-3 pb-3 lg:columns-2 xl:columns-3">{children}</div>
            </CollapsibleContent>
        </Collapsible>
    );
}

function AboutSettingGroup({
    icon,
    title,
    count,
    children,
}: { icon: IconSvgElement; title: string; count: number } & WithChildren) {
    return (
        <section
            aria-label={title}
            className="mb-3 break-inside-avoid overflow-hidden rounded-xl border border-border bg-card"
        >
            <header className="flex items-center gap-2.5 border-b border-border px-4 py-3">
                <span className="grid size-7 flex-none place-items-center rounded-lg bg-primary-soft text-primary-text">
                    <HugeiconsIcon icon={icon} className="size-4" />
                </span>
                <h4 className="m-0 flex-1 text-[13.5px] font-semibold">{title}</h4>
                <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
            </header>
            <dl className="m-0 grid divide-y divide-border">{children}</dl>
        </section>
    );
}

function AboutSetting({ label, when, children }: { label: string; when: string } & WithChildren) {
    return (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3 px-4 py-2.5">
            <dt className="text-[13px] font-medium">{label}</dt>
            <dd className="m-0 grid gap-1 text-[12.5px] leading-[1.5] text-muted-foreground">
                <span className="flex flex-wrap items-center gap-1">{children}</span>
                {when ? <span className="text-[11.5px]">Shows when {when}</span> : null}
            </dd>
        </div>
    );
}

function AboutChip({ first, children }: { first?: boolean } & WithChildren) {
    return (
        <span
            title={first ? 'Where it starts' : undefined}
            className={
                first
                    ? 'rounded-md border border-[color-mix(in_oklab,var(--primary)_35%,var(--border))] bg-primary-soft px-1.5 py-px text-[11.5px] font-medium text-primary-text'
                    : 'rounded-md border border-border bg-secondary px-1.5 py-px text-[11.5px] text-foreground'
            }
        >
            {children}
        </span>
    );
}

function AboutSwatch({ color }: { color: string }) {
    return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-foreground">
            <span
                style={{ background: color }}
                className="size-3.5 rounded-[4px] border border-border-strong"
            />
            {color}
        </span>
    );
}

export {
    AboutBlock,
    AboutCard,
    AboutCardBadge,
    AboutCards,
    AboutChip,
    AboutColumn,
    AboutFacts,
    AboutLead,
    AboutMore,
    AboutSetting,
    AboutSettingGroup,
    AboutSwatch,
    ToolPageFill,
    ToolPageScroll,
};
