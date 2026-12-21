import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { CSSProperties, ReactNode, Ref } from 'react';

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

function ToolPageScroll({ children }: Children) {
    return (
        <div
            data-slot="tool-page-scroll"
            className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
        >
            {children}
        </div>
    );
}

function ToolPageFill({ children }: Children) {
    return <div className="flex h-full min-h-[560px] flex-none flex-col">{children}</div>;
}

function AboutColumn({ label, children }: { label: string } & Children) {
    return (
        <section
            aria-label={label}
            className="grid flex-none gap-5 border-t border-border bg-card px-5 pb-12 text-foreground"
        >
            {children}
        </section>
    );
}

function AboutBlock({ children }: Children) {
    return <div className="grid min-w-0 gap-3.5">{children}</div>;
}

function AboutLead({ children }: Children) {
    return (
        <p className="m-0 max-w-[72ch] text-[14px] leading-[1.6] text-muted-foreground">
            {children}
        </p>
    );
}

function AboutStepper({
    art,
    ref,
    children,
}: { art: ReactNode; ref?: Ref<HTMLDivElement> } & Children) {
    return (
        <div
            ref={ref}
            className="grid gap-2 rounded-2xl border border-border bg-secondary p-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
        >
            <div role="tablist" aria-orientation="vertical" className="grid content-start gap-1">
                {children}
            </div>
            <div className="max-lg:-order-1">{art}</div>
        </div>
    );
}

function AboutStepTab({
    number,
    title,
    text,
    active,
    playing,
    seconds,
    controls,
    onSelect,
}: {
    number: number;
    title: string;
    text: string;
    active: boolean;
    playing: boolean;
    seconds: number;
    controls: string;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={controls}
            onClick={onSelect}
            className={cn(
                'relative grid cursor-pointer grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 overflow-hidden rounded-xl border px-3.5 py-3 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[background-color,border-color,box-shadow] motion-safe:duration-200',
                active
                    ? 'border-border bg-card shadow-[0_10px_24px_-18px_rgb(0_0_0/.45)]'
                    : 'border-transparent hover:bg-card/60',
            )}
        >
            <span
                className={cn(
                    'row-span-2 mt-px inline-flex size-[26px] items-center justify-center rounded-full text-label font-semibold motion-safe:transition-colors',
                    active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-primary-soft text-primary-text',
                )}
            >
                {number}
            </span>
            <span className="text-[13.5px] font-semibold">{title}</span>
            <span className="text-xs leading-[1.5] text-muted-foreground">{text}</span>
            {active && playing ? (
                <span
                    data-about-progress
                    style={{ '--about-seconds': `${seconds}s` } as CSSProperties}
                    className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
                />
            ) : null}
        </button>
    );
}

function AboutArtPanel({
    id,
    label,
    hue,
    panel,
    children,
}: { id: string; label: string; hue: string; panel?: boolean } & Children) {
    return (
        <div
            id={id}
            role={panel ? 'tabpanel' : 'img'}
            aria-label={label}
            data-art-play
            style={{ '--h': hue } as CSSProperties}
            className={cn(
                "relative isolate grid place-items-center overflow-hidden rounded-xl border border-border bg-[image:radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--h)_16%,var(--card)),color-mix(in_oklab,var(--h)_5%,var(--card))_70%)] px-4 [--art-edge:color-mix(in_oklab,var(--h)_22%,var(--border))] [--art-ink:color-mix(in_oklab,var(--h)_70%,var(--foreground))] [--art-line:color-mix(in_oklab,var(--h)_28%,light-dark(#d6dde5,#3b4842))] [--art-mute:light-dark(#e9eef3,#27312c)] [--art-sheet:light-dark(#ffffff,#1b2420)] [--art-soft:color-mix(in_oklab,var(--h)_16%,var(--card))] before:absolute before:inset-0 before:-z-1 before:bg-[radial-gradient(color-mix(in_oklab,var(--h)_30%,transparent)_0.8px,transparent_0.8px)] before:[mask-image:radial-gradient(70%_80%_at_50%_45%,#000,transparent)] before:bg-size-[12px_12px] before:content-['']",
                panel ? 'h-[230px] sm:h-[280px] lg:h-full lg:min-h-[300px]' : 'h-[200px]',
            )}
        >
            {children}
        </div>
    );
}

function AboutFacts({
    facts,
}: {
    facts: { term: string; detail: string; icon: IconSvgElement }[];
}) {
    return (
        <dl className="m-0 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {facts.map((fact) => (
                <div
                    key={fact.term}
                    className="group flex gap-3 rounded-2xl border border-border px-4 py-3.5"
                >
                    <span className="grid size-9 flex-none place-items-center rounded-xl bg-primary-soft text-primary-text motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6">
                        <HugeiconsIcon icon={fact.icon} className="size-[18px]" />
                    </span>
                    <span className="grid content-start gap-1">
                        <dt className="text-[13.5px] font-semibold">{fact.term}</dt>
                        <dd className="m-0 text-xs leading-[1.5] text-muted-foreground">
                            {fact.detail}
                        </dd>
                    </span>
                </div>
            ))}
        </dl>
    );
}

function AboutMore({ label, children }: { label: string } & Children) {
    return (
        <Collapsible className="group/more">
            <CollapsibleTrigger className="inline-flex cursor-pointer items-center gap-1.5 rounded-md text-[13px] font-medium text-primary-text outline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                {label}
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="size-4 group-data-[state=open]/more:rotate-180 motion-safe:transition-transform"
                />
            </CollapsibleTrigger>
            <CollapsibleContent data-about-answer className="overflow-hidden">
                <div className="grid max-w-[80ch] gap-2.5 pt-3.5 text-[13.5px] leading-[1.55]">
                    {children}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}

function AboutFaqLayout({ aside, children }: { aside: ReactNode } & Children) {
    return (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8">
            <div className="lg:sticky lg:top-5">{aside}</div>
            <div className="grid gap-2">{children}</div>
        </div>
    );
}

function AboutFaqAside({ art, title, text }: { art: ReactNode; title: string; text: string }) {
    return (
        <div className="grid gap-3 rounded-2xl border border-border bg-secondary p-2 pb-4">
            {art}
            <span className="grid gap-1 px-2">
                <span className="text-[13.5px] font-semibold">{title}</span>
                <span className="text-xs leading-[1.5] text-muted-foreground">{text}</span>
            </span>
        </div>
    );
}

function AboutFaqItem({
    icon,
    question,
    open,
    onOpenChange,
    children,
}: {
    icon: IconSvgElement;
    question: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
} & Children) {
    return (
        <Collapsible
            open={open}
            onOpenChange={onOpenChange}
            className="group/faq rounded-2xl border border-border bg-card data-[state=open]:border-border-strong data-[state=open]:bg-secondary data-[state=open]:shadow-[0_12px_28px_-22px_rgb(0_0_0/.5)] motion-safe:transition-[background-color,box-shadow,border-color] motion-safe:duration-200"
        >
            <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[13.5px] font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">
                <span className="grid size-8 flex-none place-items-center rounded-lg bg-primary-soft text-primary-text group-data-[state=open]/faq:scale-110 motion-safe:transition-transform motion-safe:duration-300">
                    <HugeiconsIcon icon={icon} className="size-4" />
                </span>
                <span className="min-w-0 flex-1">{question}</span>
                <span className="grid size-7 flex-none place-items-center rounded-full text-muted-foreground group-hover/faq:bg-card group-data-[state=open]/faq:rotate-180 motion-safe:transition-transform motion-safe:duration-300">
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-4" />
                </span>
            </CollapsibleTrigger>
            <CollapsibleContent data-about-answer className="overflow-hidden">
                <p className="m-0 pr-4 pb-4 pl-[58px] text-[13px] leading-[1.65] text-muted-foreground">
                    {children}
                </p>
            </CollapsibleContent>
        </Collapsible>
    );
}

export {
    AboutArtPanel,
    AboutBlock,
    AboutColumn,
    AboutFacts,
    AboutFaqAside,
    AboutFaqItem,
    AboutFaqLayout,
    AboutLead,
    AboutMore,
    AboutStepTab,
    AboutStepper,
    ToolPageFill,
    ToolPageScroll,
};
