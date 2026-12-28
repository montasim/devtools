import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { cva, type VariantProps } from 'class-variance-authority';
import { ArtStage } from '@/components/ui/art-stage';
import { SidebarItem } from '@/components/ui/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DiffText } from '@/components/ui/diff-lines';
import { diffTones } from '@/lib/diff-look';
import { cn } from '@/lib/utils';
import { Command as CommandPrimitive } from 'cmdk';
import { useState, type CSSProperties, type ReactNode, type Ref } from 'react';

import { Badge } from '@/components/ui/badge';
import { Command } from '@/components/ui/command';
import { t } from '@/lib/language';

type Children = { children: ReactNode };
type Press = { onClick?: () => void };

const hueStyle = (hue: string) => ({ '--h': hue }) as CSSProperties;

function LauncherBody({
    children,
    scrollable,
    ref,
}: Children & { scrollable?: boolean; ref?: Ref<HTMLDivElement> }) {
    return (
        <div
            ref={ref}
            data-slot="launcher-body"
            className={cn(
                'flex min-h-0 flex-1 flex-col bg-card text-base text-foreground',
                scrollable ? 'overflow-x-hidden overflow-y-auto' : 'overflow-hidden',
            )}
        >
            {t(children)}
        </div>
    );
}

const homeColumnVariants = cva(
    'mx-auto flex w-full flex-none flex-col gap-3.5 pb-6 [&>*]:flex-none',
    {
        variants: {
            large: {
                false: 'max-w-[1180px] px-5',
                true: 'max-w-[1560px] px-5',
            },
        },
        defaultVariants: { large: false },
    },
);

function HomeColumn({ large, children }: VariantProps<typeof homeColumnVariants> & Children) {
    return (
        <div data-slot="home-column" className={homeColumnVariants({ large })}>
            {t(children)}
        </div>
    );
}

function HomeHero({ children }: Children) {
    return (
        <div className="relative isolate z-10 -mx-5 grid justify-items-center gap-4 overflow-x-clip px-5 pt-10 pb-7 text-center before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-[image:radial-gradient(60%_90%_at_50%_0%,light-dark(color-mix(in_srgb,var(--primary)_16%,transparent),color-mix(in_srgb,var(--primary)_13%,transparent)),transparent_70%)] before:content-[''] after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:bg-[image:radial-gradient(var(--border-strong)_1px,transparent_1.25px)] after:[mask-image:radial-gradient(55%_80%_at_50%_25%,#000,transparent)] after:bg-size-[20px_20px] after:opacity-70 after:content-['']">
            {t(children)}
        </div>
    );
}

function HeroBadge({ icon, children }: { icon: IconSvgElement } & Children) {
    return (
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[color:color-mix(in_oklab,var(--primary)_30%,transparent)] bg-[color:color-mix(in_oklab,var(--primary-soft)_85%,transparent)] px-3 text-xs font-medium text-primary-text backdrop-blur-[6px]">
            <HugeiconsIcon icon={icon} className="size-[15px] flex-none text-primary" />
            {t(children)}
        </span>
    );
}

const heroTitleVariants = cva(
    'bg-[image:linear-gradient(180deg,var(--foreground),light-dark(#3b4a42,#b9c7bf))] bg-clip-text leading-[1.1] tracking-[-.035em] [html:not(:lang(en))_&]:leading-[1.4] [html:not(:lang(en))_&]:tracking-normal text-transparent',
    {
        variants: {
            size: {
                default: 'mb-2 text-[40px] font-bold text-balance',
                compact: '-mx-1.5 mb-1 text-[27px] font-semibold text-balance',
            },
        },
        defaultVariants: { size: 'default' },
    },
);

function HeroTitle({ size, children }: VariantProps<typeof heroTitleVariants> & Children) {
    return <h1 className={heroTitleVariants({ size })}>{t(children)}</h1>;
}

function CommandBar({
    icon,
    placeholder,
    value,
    onValueChange,
    microphone,
    shortcut,
    inputRef,
    results,
    chip,
    onClear,
}: {
    icon: IconSvgElement;
    placeholder: string;
    value: string;
    onValueChange: (value: string) => void;
    microphone?: ReactNode;
    shortcut?: string;
    inputRef?: Ref<HTMLInputElement>;
    results: ReactNode;
    chip?: ReactNode;
    onClear?: () => void;
}) {
    const [closedAt, setClosedAt] = useState<string | null>(null);
    const open = (value.trim().length > 0 || Boolean(chip)) && closedAt !== value;
    return (
        <Command
            shouldFilter={false}
            loop
            vimBindings={false}
            label={t('Search tools')}
            className="relative z-20 w-[min(680px,100%)] gap-0"
        >
            <div className="flex h-14 items-center gap-1.5 rounded-2xl border border-border-strong bg-card ps-[18px] pe-3.5 text-start text-[15px] shadow-[0_1px_2px_rgb(0_0_0/.05),0_18px_40px_-22px_light-dark(rgb(16_40_28/.45),rgb(0_0_0/.8))] hover:border-[color:color-mix(in_oklab,var(--primary)_45%,var(--border-strong))] has-[input:focus-visible]:border-primary has-[input:focus-visible]:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_22%,transparent),0_18px_40px_-22px_light-dark(rgb(16_40_28/.45),rgb(0_0_0/.8))] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200">
                <HugeiconsIcon icon={icon} className="me-1.5 size-5 flex-none text-primary" />
                {chip}
                <CommandPrimitive.Input
                    ref={inputRef}
                    data-slot="command-search"
                    value={value}
                    onValueChange={onValueChange}
                    placeholder={placeholder}
                    onFocus={() => setClosedAt(null)}
                    onBlur={({ relatedTarget }) => {
                        if (!relatedTarget?.closest('[role=alertdialog]')) setClosedAt(value);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Backspace' && !value && chip) onClear?.();
                        if (event.key !== 'Escape') return;
                        if (value) onValueChange('');
                        else if (chip && onClear) onClear();
                        else event.currentTarget.blur();
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-placeholder"
                />
                {microphone}
                {shortcut ? (
                    <kbd
                        aria-hidden
                        className="flex-none rounded-md border border-b-2 border-border-strong bg-secondary px-[7px] py-[2px] font-sans text-xs leading-[normal] text-muted-foreground"
                    >
                        {shortcut}
                    </kbd>
                ) : null}
            </div>
            {open ? (
                <div
                    data-slot="command-search-results"
                    onMouseDown={(event) => event.preventDefault()}
                    className="absolute inset-x-0 top-[calc(100%+6px)] rounded-2xl border border-border-strong bg-popover p-2 text-start text-popover-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1"
                >
                    {results}
                </div>
            ) : null}
        </Command>
    );
}

function SuggestionChip({
    icon,
    hue,
    onClick,
    children,
}: { icon: IconSvgElement; hue: string } & Press & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={hueStyle(hue)}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-card ps-2.5 pe-3 text-sm text-foreground shadow-[0_1px_2px_rgb(0_0_0/.04)] outline-offset-2 hover:border-[color:color-mix(in_oklab,var(--h)_50%,var(--border-strong))] hover:bg-[color:color-mix(in_oklab,var(--h)_8%,var(--card))] hover:shadow-[0_8px_18px_-10px_color-mix(in_oklab,var(--h)_60%,transparent)] focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[background-color,border-color,box-shadow,translate,scale] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[.97] motion-safe:active:duration-75 phone:h-9"
        >
            <HugeiconsIcon icon={icon} className="size-[15px] flex-none text-(--h)" />
            {t(children)}
        </button>
    );
}

function SearchFileChip({
    icon,
    onRemove,
    children,
}: { icon: IconSvgElement; onRemove: () => void } & Children) {
    return (
        <span className="me-1 inline-flex h-8 max-w-[55%] min-w-0 flex-none items-center gap-1.5 rounded-lg border border-[color:color-mix(in_oklab,var(--primary)_30%,transparent)] bg-primary-soft ps-2 pe-1 text-sm text-primary-text motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95">
            <HugeiconsIcon icon={icon} className="size-4 flex-none text-primary" />
            <span className="truncate">{t(children)}</span>
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        aria-label={t('Clear file')}
                        onClick={onRemove}
                        className="tap-area inline-flex size-6 flex-none cursor-pointer items-center justify-center rounded-md hover:bg-[color:color-mix(in_oklab,var(--primary)_18%,transparent)] focus-visible:outline-2 focus-visible:outline-ring [&>svg]:size-[15px]"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{t('Clear file')}</TooltipContent>
            </Tooltip>
        </span>
    );
}

const sectionAsideClass =
    'tap-area ms-auto inline-flex items-center gap-0.5 text-sm text-muted-foreground';

function HomeSection({
    title,
    aside,
    icon,
    onAside,
}: {
    title: ReactNode;
    aside?: ReactNode;
    icon?: IconSvgElement;
    onAside?: () => void;
}) {
    const content = (
        <>
            {t(aside)}
            {icon ? <HugeiconsIcon icon={icon} className="size-[17px] flex-none" /> : null}
        </>
    );
    return (
        <div className="mt-5 flex items-baseline gap-2">
            {t(title)}
            {onAside ? (
                <button
                    type="button"
                    onClick={onAside}
                    className={`${sectionAsideClass} cursor-pointer rounded-md outline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring`}
                >
                    {content}
                </button>
            ) : (
                <span className={sectionAsideClass}>{content}</span>
            )}
        </div>
    );
}

const sectionTitleVariants = cva('font-semibold', {
    variants: {
        size: {
            default: 'text-base tracking-[-.015em]',
            large: 'text-[22px] leading-[1.25] tracking-[-.02em]',
        },
    },
    defaultVariants: { size: 'default' },
});

function HomeSectionTitle({
    size,
    children,
}: VariantProps<typeof sectionTitleVariants> & Children) {
    return <h2 className={sectionTitleVariants({ size })}>{t(children)}</h2>;
}

const recentRowVariants = cva('grid gap-3.5', {
    variants: {
        layout: {
            grid: 'grid-cols-4',
            five: 'grid-cols-5',
            three: 'grid-cols-3',
            two: 'grid-cols-2',
            scroll: '-mx-1 auto-cols-[62%] grid-flow-col snap-x snap-mandatory scroll-px-1 overflow-x-auto px-1 pt-0.5 pb-1.5 [scrollbar-width:none] [&>*]:snap-start',
        },
    },
    defaultVariants: { layout: 'grid' },
});

function RecentRow({
    layout,
    children,
    ref,
}: VariantProps<typeof recentRowVariants> & Children & { ref?: Ref<HTMLDivElement> }) {
    return (
        <div ref={ref} className={recentRowVariants({ layout })}>
            {t(children)}
        </div>
    );
}

const liftCardClass =
    'group flex cursor-pointer flex-col rounded-2xl border border-border bg-card p-1.5 text-start shadow-[0_1px_2px_rgb(0_0_0/.04)] outline-offset-2 hover:border-border-strong hover:shadow-[0_16px_32px_-18px_rgb(0_0_0/.38)] focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[border-color,box-shadow,translate] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5';

const recentShellClass =
    'flex flex-col rounded-2xl border border-border bg-card p-1.5 shadow-[0_1px_2px_rgb(0_0_0/.04)]';

function CardText({ title, detail }: { title: string; detail: ReactNode }) {
    return (
        <span className="grid min-w-0 gap-0.5 px-2 pt-2.5 pb-1.5">
            <b className="truncate text-[13.5px] font-semibold tracking-[-.005em]">{t(title)}</b>
            <span className="truncate text-xs text-muted-foreground">{t(detail)}</span>
        </span>
    );
}

function RecentCard({
    preview,
    hue,
    title,
    detail,
    onClick,
}: {
    preview: ReactNode;
    hue: string;
    title: string;
    detail: string;
} & Press) {
    return (
        <button type="button" onClick={onClick} data-press className={liftCardClass}>
            <ArtStage hue={hue}>{preview}</ArtStage>
            <CardText title={title} detail={detail} />
        </button>
    );
}

function StarterCard({
    art,
    title,
    detail,
    action,
    icon,
    onClick,
}: {
    art: ReactNode;
    title: string;
    detail: string;
    action: string;
    icon: IconSvgElement;
} & Press) {
    return (
        <button type="button" onClick={onClick} data-press className={liftCardClass}>
            {art}
            <span className="grid min-w-0 gap-1 px-2 pt-2.5 pb-1.5">
                <b className="text-[13.5px] font-semibold tracking-[-.005em]">{t(title)}</b>
                <span className="text-xs leading-[1.45] text-muted-foreground">{t(detail)}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary-text">
                    {t(action)}
                    <HugeiconsIcon
                        icon={icon}
                        className="size-[17px] flex-none motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                    />
                </span>
            </span>
        </button>
    );
}

function RecentPhoto() {
    return (
        <span className="relative h-[76%] w-[72%] overflow-hidden rounded-md bg-[image:linear-gradient(90deg,#4a2c0a_0_22%,#58806f_22%_64%,#8a6a3c_64%)] shadow-[0_10px_20px_-10px_rgb(0_0_0/.45)] ring-1 ring-black/5 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5">
            <span className="absolute start-[28%] top-[18%] h-[64%] w-[44%] rounded-[3px] border-2 border-white bg-[image:linear-gradient(90deg,#99d9c4,#ffcf7a)] shadow-[0_0_0_999px_rgb(0_0_0/.28)]" />
        </span>
    );
}

function RecentCode({ lines, diff }: { lines: string[]; diff?: boolean }) {
    const tones = diff ? diffTones(lines) : [];
    return (
        <span className="grid h-[80%] w-[84%] content-start gap-0.5 overflow-hidden rounded-lg bg-(--art-sheet) px-3 py-2.5 font-mono text-[11px] leading-[1.5] whitespace-pre shadow-[0_10px_20px_-12px_color-mix(in_oklab,var(--h)_60%,transparent)] ring-1 ring-(--art-edge) motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5">
            {lines.map((line, index) => (
                <span
                    key={index}
                    className={cn(
                        tones[index] === 'added' && 'text-primary-text',
                        tones[index] === 'removed' && 'text-destructive',
                    )}
                >
                    <i className="inline-block w-3.5 text-muted-foreground not-italic">
                        {index + 1}
                    </i>{' '}
                    {diff ? <DiffText line={line} /> : line}
                </span>
            ))}
        </span>
    );
}

function PaperLine({ width }: { width: string }) {
    return <span className="block h-1 rounded-xs bg-[#e3e7ee]" style={{ width }} />;
}

function RecentInvoice({ title, total }: { title: string; total: string }) {
    return (
        <span className="absolute inset-x-0 top-3.5 bottom-0 grid justify-items-center motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5">
            <span className="grid h-full w-[58%] content-start gap-[5px] rounded-t-[4px] bg-white p-[9px] shadow-[0_6px_18px_-4px_rgb(0_0_0/.2)]">
                <b className="text-[9px] leading-[1.4] font-semibold text-[#172033]">{t(title)}</b>
                <PaperLine width="70%" />
                <PaperLine width="50%" />
                <span className="mt-1 block h-1 w-[85%] rounded-xs bg-[#e3e7ee]" />
                <PaperLine width="85%" />
                <b className="justify-self-end text-[8px] leading-[1.4] font-semibold text-[#172033]">
                    {total}
                </b>
            </span>
        </span>
    );
}

function RecentPalette({ colors }: { colors: string[] }) {
    return (
        <span className="grid h-[72%] w-[80%] grid-cols-5 overflow-hidden rounded-lg bg-(--art-sheet) shadow-[0_10px_20px_-12px_color-mix(in_oklab,var(--h)_60%,transparent)] ring-1 ring-(--art-edge) motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5">
            {colors.map((color) => (
                <span key={color} className="block h-full" style={{ background: color }} />
            ))}
        </span>
    );
}

const PAGE_POSES = [
    'translate(-16px,-4px) rotate(-6deg)',
    'translate(0px,0px) rotate(0deg)',
    'translate(16px,4px) rotate(6deg)',
];

function RecentPages() {
    return (
        <>
            {PAGE_POSES.map((pose) => (
                <span
                    key={pose}
                    className="absolute h-[74%] w-[36%] rounded-[3px] bg-white shadow-[0_6px_14px_-4px_rgb(0_0_0/.22)]"
                    style={{ transform: pose }}
                >
                    <span className="absolute start-[12%] end-[12%] top-[16%] block h-1 rounded-xs bg-[#e3e7ee]" />
                    <span className="absolute start-[12%] end-[30%] top-[28%] block h-1 rounded-xs bg-[#e3e7ee]" />
                    <span className="absolute end-[12%] bottom-[14%] block h-2 w-[40%] rounded-xs border-b-2 border-[#3e63dd]" />
                </span>
            ))}
        </>
    );
}

const homeSplitVariants = cva('grid gap-4', {
    variants: {
        columns: {
            two: 'grid-cols-1 @min-[1100px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]',
            one: 'grid-cols-1',
        },
    },
    defaultVariants: { columns: 'two' },
});

function HomeSplit({ columns, children }: VariantProps<typeof homeSplitVariants> & Children) {
    return (
        <div className="@container">
            <div className={homeSplitVariants({ columns })}>{t(children)}</div>
        </div>
    );
}

function HomeStack({ children }: Children) {
    return <div className="grid grid-rows-[auto_1fr] gap-2.5">{t(children)}</div>;
}

function HomeDock({ children }: Children) {
    return (
        <div className="box-border flex min-h-[72px] items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3">
            {t(children)}
        </div>
    );
}

function DockItem({ glyph, label, onClick }: { glyph: ReactNode; label: string } & Press) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="grid flex-none cursor-pointer justify-items-center gap-[5px] rounded-[14px] text-label text-muted-foreground outline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[color,translate] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
        >
            {glyph}
            <span className="max-w-[84px] truncate">{t(label)}</span>
        </button>
    );
}

const dockSlotVariants = cva(
    'grid flex-none place-items-center border-[1.5px] border-dashed border-border-strong text-muted-foreground [&>svg]:size-[17px]',
    {
        variants: {
            size: { default: 'size-11 rounded-[13px]', large: 'size-12 rounded-[13px]' },
        },
        defaultVariants: { size: 'default' },
    },
);

function DockSlot({
    icon,
    size,
}: { icon: IconSvgElement } & VariantProps<typeof dockSlotVariants>) {
    return (
        <span className={dockSlotVariants({ size })}>
            <HugeiconsIcon icon={icon} />
        </span>
    );
}

function DockHint({ children }: Children) {
    return <span className="text-sm text-muted-foreground">{t(children)}</span>;
}

function GroupGlyph({
    icon,
    hue,
    size,
    tone = 'light',
}: {
    icon: IconSvgElement;
    hue: string;
    size: number;
    tone?: 'light' | 'muted';
}) {
    return (
        <span
            style={{
                ...hueStyle(hue),
                width: size,
                height: size,
                borderRadius: Math.round(size * 0.28),
            }}
            className={`grid flex-none place-items-center bg-[image:linear-gradient(145deg,color-mix(in_srgb,var(--h)_78%,#fff),var(--h))] shadow-[0_6px_14px_-6px_var(--h),0_1px_0_rgb(255_255_255/.35)_inset] [&>svg]:size-[52%] ${tone === 'muted' ? 'text-muted-foreground' : 'text-white'}`}
        >
            <HugeiconsIcon icon={icon} />
        </span>
    );
}

function AskCard({
    glyph,
    title,
    detail,
    action,
}: {
    glyph: ReactNode;
    title: string;
    detail: string;
    action: ReactNode;
}) {
    return (
        <div className="box-border flex min-h-[72px] flex-wrap items-center gap-3 rounded-2xl border border-border bg-[image:linear-gradient(120deg,rgb(124_92_255/.1),rgb(33_128_79/.08))] px-4 py-3.5">
            {glyph}
            <div className="min-w-0 flex-[1_1_min(100%-48px,190px)]">
                <b className="block text-[13.5px] font-semibold">{t(title)}</b>
                <span className="text-sm text-muted-foreground">{t(detail)}</span>
            </div>
            {t(action)}
        </div>
    );
}

const bentoVariants = cva('grid gap-3.5', {
    variants: { columns: { five: 'grid-cols-5', four: 'grid-cols-4', two: 'grid-cols-2' } },
    defaultVariants: { columns: 'four' },
});

function Bento({ columns, children }: VariantProps<typeof bentoVariants> & Children) {
    return <div className={bentoVariants({ columns })}>{t(children)}</div>;
}

function ArtRow({ children }: Children) {
    return <span className="flex gap-1.5">{t(children)}</span>;
}

const groupCardVariants = cva(liftCardClass, {
    variants: { wide: { true: 'col-span-2', false: '' } },
    defaultVariants: { wide: false },
});

function GroupCard({
    art,
    glyph,
    title,
    count,
    examples,
    wide,
    onClick,
}: {
    art: ReactNode;
    glyph: ReactNode;
    title: string;
    count: string;
    examples: string;
} & VariantProps<typeof groupCardVariants> &
    Press) {
    return (
        <button type="button" onClick={onClick} data-press className={groupCardVariants({ wide })}>
            {art}
            <span className="flex min-w-0 items-center gap-2 px-2 pt-2.5">
                {glyph}
                <b className="min-w-0 truncate text-[14px] font-semibold tracking-[-.01em]">
                    {t(title)}
                </b>
                <span className="ms-auto flex-none rounded-full bg-secondary px-2 py-0.5 text-[11.5px] leading-4 text-muted-foreground tabular-nums">
                    {count}
                </span>
            </span>
            <span className="truncate px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
                {t(examples)}
            </span>
        </button>
    );
}

function Shimmer({ width, height = 12 }: { width: string; height?: number }) {
    return (
        <span
            aria-hidden
            className="block flex-none rounded-md bg-[image:linear-gradient(90deg,var(--border),color-mix(in_srgb,var(--border-strong)_70%,var(--border))_50%,var(--border))]"
            style={{ width, height }}
        />
    );
}

function LoadingSection({ children }: Children) {
    return <div className="mt-5 flex items-baseline gap-2 [&>*]:ms-auto">{t(children)}</div>;
}

function RecentCardLoading() {
    return (
        <div role="status" aria-label={t('Loading')} className={recentShellClass}>
            <Shimmer width="100%" height={124} />
            <div className="grid gap-1.5 px-2 pt-3 pb-2">
                <Shimmer width="70%" />
                <Shimmer width="45%" />
            </div>
        </div>
    );
}

const groupCardLoadingVariants = cva(recentShellClass, {
    variants: { wide: { true: 'col-span-2', false: '' } },
    defaultVariants: { wide: false },
});

function GroupCardLoading({
    wide,
    compact,
}: VariantProps<typeof groupCardLoadingVariants> & { compact?: boolean }) {
    return (
        <div aria-hidden className={groupCardLoadingVariants({ wide })}>
            <Shimmer width="100%" height={compact ? 96 : 124} />
            <div className="grid gap-2 px-2 pt-3 pb-2">
                <Shimmer width="55%" height={16} />
                <Shimmer width="85%" />
            </div>
        </div>
    );
}

function GroupHeader({
    glyph,
    back,
    title,
    detail,
    children,
}: {
    glyph: ReactNode;
    back?: ReactNode;
    title: string;
    detail: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-none flex-wrap items-center gap-3 border-b border-border px-5 py-3.5">
            {back ? <span className="-ms-[5.5px] -me-1 phone:-ms-[9.5px]">{back}</span> : null}
            {glyph}
            <div className="min-w-0 flex-[1_1_240px]">
                <h1 className="text-[18px] leading-[1.3] font-semibold">{t(title)}</h1>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t(detail)}</span>
            </div>
            {t(children)}
        </div>
    );
}

function FilterBox({ children }: Children) {
    return <span className="inline-flex w-[220px] phone:w-full">{t(children)}</span>;
}

function ChipBar({ children }: Children) {
    return (
        <div className="flex flex-none [scrollbar-width:none] gap-2 overflow-x-auto overflow-y-hidden border-b border-border px-5 py-2.5">
            {t(children)}
        </div>
    );
}

function FilterChip({ on, onClick, children }: { on?: boolean } & Press & Children) {
    return (
        <button
            type="button"
            aria-pressed={on}
            onClick={onClick}
            className={
                on
                    ? 'inline-flex h-7 flex-none cursor-pointer items-center gap-[5px] rounded-full border border-primary bg-primary-soft px-2.5 text-sm font-semibold whitespace-nowrap text-primary-text phone:h-9'
                    : 'inline-flex h-7 flex-none cursor-pointer items-center gap-[5px] rounded-full border border-border-strong bg-card px-2.5 text-sm whitespace-nowrap phone:h-9'
            }
        >
            {t(children)}
        </button>
    );
}

function ControlBar({ children, flushLeft }: Children & { flushLeft?: boolean }) {
    return (
        <div
            className={cn(
                'flex flex-wrap items-center gap-2 border-b border-border py-3',
                flushLeft ? 'ps-0 pe-5' : 'px-5',
            )}
        >
            {t(children)}
        </div>
    );
}

function CategoryLinks({
    items,
}: {
    items: {
        label: string;
        icon: IconSvgElement;
        hue: string;
        count: number;
        onClick: () => void;
    }[];
}) {
    return (
        <section className="grid gap-3">
            <h2 className="text-[15px] font-semibold tracking-[-.01em]">{t('Other categories')}</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
                {items.map((item) => (
                    <SidebarItem key={item.label} card {...item} />
                ))}
            </div>
        </section>
    );
}

const toolListVariants = cva('grid content-start gap-7 px-5 pt-4 pb-6', {
    variants: {
        scroll: { false: 'overflow-hidden', true: 'min-h-0 flex-1 overflow-y-auto' },
    },
    defaultVariants: { scroll: false },
});

function ToolList({ scroll, children }: VariantProps<typeof toolListVariants> & Children) {
    return <div className={toolListVariants({ scroll })}>{t(children)}</div>;
}

function ToolSection({
    title,
    detail,
    columns = 'auto',
    fewOnPhone,
    actions,
    children,
}: {
    title?: string;
    detail?: string;
    columns?: 'auto' | 'three' | 'two' | 'full';
    fewOnPhone?: boolean;
    actions?: ReactNode;
} & Children) {
    const grid =
        columns === 'three'
            ? 'grid-cols-3 max-md:grid-cols-2 max-sm:grid-cols-1'
            : columns === 'two'
              ? 'grid-cols-2 max-sm:grid-cols-1'
              : columns === 'full'
                ? '-mx-5 grid-cols-1'
                : 'grid-cols-[repeat(auto-fill,minmax(232px,1fr))]';
    return (
        <section className="grid gap-3">
            {title ? (
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
                    <div className="grid gap-1">
                        <h2 className="text-[15px] font-semibold tracking-[-.01em]">{t(title)}</h2>
                        {detail ? (
                            <p className="m-0 text-sm text-muted-foreground">{t(detail)}</p>
                        ) : null}
                    </div>
                    {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
                </div>
            ) : null}
            <div
                className={cn(
                    'grid gap-3.5',
                    grid,
                    fewOnPhone && 'max-sm:[&>*:nth-child(n+5)]:hidden',
                )}
            >
                {t(children)}
            </div>
        </section>
    );
}

function ToolCard({
    art,
    title,
    detail,
    ai,
    onClick,
}: {
    art: ReactNode;
    title: string;
    detail: string;
    ai?: boolean;
} & Press) {
    return (
        <button type="button" onClick={onClick} data-press className={liftCardClass}>
            {art}
            <span className="grid min-w-0 gap-1 px-2 pt-2.5 pb-1.5">
                <span className="flex min-w-0 items-center gap-1.5">
                    <b className="truncate text-[13.5px] font-semibold tracking-[-.005em]">
                        {t(title)}
                    </b>
                    {ai ? (
                        <Badge tone="ai" size="sm" aria-label={t('Uses on-device AI')}>
                            {t('AI')}
                        </Badge>
                    ) : null}
                </span>
                <span className="line-clamp-2 min-h-[2.9em] text-xs leading-[1.45] text-muted-foreground">
                    {t(detail)}
                </span>
            </span>
        </button>
    );
}

function NoMatch({
    icon,
    title,
    detail,
    children,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            <span className="text-[28px] leading-[1.4] text-primary">
                <HugeiconsIcon icon={icon} className="inline-block size-[17px] align-[-.15em]" />
            </span>
            <b className="text-[15px] font-semibold text-foreground">{t(title)}</b>
            <span className="max-w-[360px]">{t(detail)}</span>
            {t(children)}
        </div>
    );
}

export {
    ArtRow,
    AskCard,
    Bento,
    CategoryLinks,
    GroupCard,
    GroupCardLoading,
    ChipBar,
    CommandBar,
    ControlBar,
    DockHint,
    DockItem,
    DockSlot,
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    HeroBadge,
    HeroTitle,
    HomeColumn,
    HomeDock,
    HomeHero,
    HomeSection,
    HomeSectionTitle,
    HomeSplit,
    HomeStack,
    LauncherBody,
    LoadingSection,
    NoMatch,
    RecentCard,
    RecentCardLoading,
    RecentCode,
    RecentInvoice,
    RecentPages,
    RecentPalette,
    RecentPhoto,
    RecentRow,
    SearchFileChip,
    Shimmer,
    StarterCard,
    SuggestionChip,
    ToolCard,
    ToolList,
    ToolSection,
};
