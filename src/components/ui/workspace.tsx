import {
    Tick02Icon,
    Copy01Icon,
    ArrowDown01Icon,
    ArrowUp01Icon,
    Cancel01Icon,
    CodeIcon,
    File01Icon,
    Image01Icon,
    MusicNote01Icon,
    Note01Icon,
    Pdf01Icon,
    Table01Icon,
    Video01Icon,
    Zip01Icon,
} from '@hugeicons/core-free-icons';
import {
    Download04Icon,
    MinusSignIcon,
    MoreHorizontalIcon,
    PlusSignIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { useState, type ReactNode, type Ref } from 'react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Expand } from '@/components/ui/expand';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { splitFormat } from '@/lib/file-extension';
import { PanelRightIcon } from '@/lib/icons';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useZoom, zoomPercent, zoomStep } from '@/hooks/use-zoom';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

type MenuItem = {
    label: string;
    icon?: IconSvgElement;
    onSelect?: () => void;
    waiting?: boolean;
};

function WorkspaceFrame({
    ref,
    measured = true,
    restoring,
    children,
}: { ref?: Ref<HTMLDivElement>; measured?: boolean; restoring?: boolean } & Children) {
    return (
        <div
            ref={ref}
            data-slot="workspace-frame"
            data-restoring={restoring ? '' : undefined}
            aria-busy={restoring || undefined}
            className={cn(
                '@container flex h-full min-h-0 flex-col overflow-hidden bg-card text-base text-foreground',
                !measured && '@max-[739px]:*:invisible',
            )}
        >
            {t(children)}
        </div>
    );
}

function WorkspaceBody({ children }: Children) {
    return <div className="relative flex min-h-0 flex-1">{t(children)}</div>;
}

function WorkspaceStack({ children }: Children) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{t(children)}</div>;
}

function WorkspaceMain({ children }: Children) {
    return (
        <div
            data-slot="workspace-main"
            className="@container/main flex min-h-0 min-w-0 flex-1 flex-col"
        >
            {t(children)}
        </div>
    );
}

function TaskBar({ children, external = false }: { external?: boolean } & Children) {
    return (
        <header
            data-slot="task-bar"
            className={cn(
                'sticky top-0 z-30 flex h-12 flex-none items-center gap-2 border-b border-border bg-card px-5 whitespace-nowrap [&_[data-slot=toggle-group]]:h-8 phone:[&_[data-slot=toggle-group]]:h-9 [&_[data-variant]]:h-8 [&_[data-variant]]:min-w-8 phone:[&_[data-variant]]:h-9 [&_[data-variant][data-size=default]]:px-[9px] [&_[data-variant][data-size=icon-sm]]:w-[37px] [&_[data-variant][data-size=icon]]:w-8 [&>:not([data-slot=file-chip],[data-slot=task-title])]:shrink-0 [&>[data-variant=ghost][data-size=icon-sm]:first-child]:-ms-2.5 [&>[data-variant=ghost][data-size=sm]:first-child]:-ms-2',
                external && 'z-30',
            )}
        >
            {t(children)}
        </header>
    );
}

function WideOnly({ children }: Children) {
    return <span className="contents phone:hidden">{t(children)}</span>;
}

function BarSpacer() {
    return <span aria-hidden data-slot="bar-spacer" className="flex-1" />;
}

function WorkNote({ children }: Children) {
    return (
        <span data-slot="work-note" className="flex items-center gap-2.5 @max-[739px]:sr-only">
            <BarDivider />
            {t(children)}
        </span>
    );
}

function BarActions({ children }: Children) {
    return (
        <div
            data-slot="bar-actions"
            className="flex min-w-[311.5px] items-center gap-2 [&>:last-child]:flex-1 [&>:last-child>:first-child]:flex-1"
        >
            {t(children)}
        </div>
    );
}

function BarDivider() {
    return (
        <span
            aria-hidden
            data-slot="bar-divider"
            className="h-[22px] w-px flex-none bg-border [&:has(+:not([data-variant=ghost]))]:me-[7.5px] [:not([data-variant=ghost])+&]:ms-[7.5px]"
        />
    );
}

function TaskTitle({ title, items: given }: { title: string; items?: MenuItem[] }) {
    const items = given?.filter((item) => item.onSelect || item.label === title);
    if (!items || items.length < 2)
        return (
            <span
                data-slot="task-title"
                title={t(title)}
                className="min-w-12 truncate text-md font-semibold phone:line-clamp-2 phone:text-base phone:leading-tight phone:whitespace-normal"
            >
                {t(title)}
            </span>
        );
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    className="-mx-1 flex flex-none cursor-pointer items-center gap-1 rounded-md px-1 text-md font-semibold whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-primary phone:shrink phone:text-start phone:text-base phone:leading-tight phone:whitespace-normal"
                >
                    {t(title)}
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        className="size-3.5 flex-none text-muted-foreground"
                    />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
                {items.map((item) => (
                    <DropdownMenuItem key={item.label} onSelect={item.onSelect}>
                        {t(item.label)}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

const fileChipVariants = cva(
    'flex min-w-0 items-center gap-1.5 overflow-hidden text-muted-foreground',
    {
        variants: {
            placement: {
                bar: 'h-7 min-w-24 shrink-[4] rounded-md bg-secondary pe-1.5 ps-2',
                row: 'border-b border-border px-5 py-1.5 text-xs whitespace-nowrap [&_svg]:size-[17px] [&>button]:size-[17px]',
            },
        },
        defaultVariants: { placement: 'bar' },
    },
);

function FileChip({
    name,
    detail,
    icon = File01Icon,
    onRemove,
    placement,
}: {
    name: string;
    detail?: string;
    icon?: IconSvgElement;
    onRemove?: () => void;
} & VariantProps<typeof fileChipVariants>) {
    return (
        <div data-slot="file-chip" className={cn(fileChipVariants({ placement }))}>
            <HugeiconsIcon icon={icon} className="size-3.5 flex-none" />
            <span className="truncate font-medium text-foreground">{name}</span>
            {detail ? <span className="shrink-[3] truncate">{t(detail)}</span> : null}
            {placement === 'row' ? <span aria-hidden className="flex-1" /> : null}
            {onRemove ? (
                <button
                    type="button"
                    aria-label={t('Close {{a}}', { a: name })}
                    onClick={onRemove}
                    className="tap-area grid size-5 flex-none cursor-pointer place-items-center rounded-sm hover:bg-border hover:text-foreground"
                >
                    <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
                </button>
            ) : null}
        </div>
    );
}

const FORMAT_ICONS: [string[], IconSvgElement][] = [
    [['.png', '.jpg', '.webp', '.gif', '.svg'], Image01Icon],
    [['.pdf'], Pdf01Icon],
    [['.zip'], Zip01Icon],
    [['.mp3', '.wav', '.m4a'], MusicNote01Icon],
    [['.mp4', '.webm'], Video01Icon],
    [['.csv', '.tsv', '.xlsx'], Table01Icon],
    [['.json', '.js', '.css', '.html', '.swift', '.sh', '.mmd', '.timer'], CodeIcon],
    [['.txt', '.md', '.diff'], Note01Icon],
];

function formatIcon(extension?: string) {
    return FORMAT_ICONS.find(([list]) => extension && list.includes(extension))?.[1] ?? File01Icon;
}

function MenuButton({
    label,
    icon,
    items,
    disabled,
    variant = 'primary',
    compact,
    onClick,
    menuLabel,
}: {
    label: string;
    icon?: IconSvgElement;
    onClick?: () => void;
    items: MenuItem[];
    menuLabel?: string;
    disabled?: boolean;
    variant?: 'primary' | 'outline' | 'ghost';
    compact?: boolean;
}) {
    const formats = items.some((item) => splitFormat(item.label).extension);
    const menu = (
        <DropdownMenuContent align="end" className="w-auto">
            {items.map((item) => (
                <DropdownMenuItem
                    key={item.label}
                    onSelect={item.onSelect}
                    className="whitespace-nowrap"
                >
                    {item.icon || formats ? (
                        <HugeiconsIcon
                            icon={item.icon ?? formatIcon(splitFormat(item.label).extension)}
                        />
                    ) : null}
                    {splitFormat(item.label).name}
                    {splitFormat(item.label).extension ? (
                        <span className="ms-auto ps-5 font-mono text-xs text-muted-foreground">
                            {splitFormat(item.label).extension}
                        </span>
                    ) : null}
                </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
    );
    if (onClick) {
        return (
            <div className="inline-flex">
                <Button
                    variant={variant}
                    size={compact ? 'icon' : 'default'}
                    aria-label={compact ? t(label) : undefined}
                    disabled={disabled}
                    onClick={onClick}
                    className="rounded-e-none"
                >
                    {icon ? <HugeiconsIcon icon={icon} /> : null}
                    {compact ? null : t(label)}
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant={variant}
                            size="icon-sm"
                            aria-label={menuLabel ?? t('{{a}} options', { a: label })}
                            disabled={disabled}
                            className="rounded-s-none border-s-0"
                        >
                            <HugeiconsIcon icon={ArrowDown01Icon} />
                        </Button>
                    </DropdownMenuTrigger>
                    {menu}
                </DropdownMenu>
            </div>
        );
    }
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant={variant}
                    size={compact ? 'icon' : 'default'}
                    aria-label={compact ? t(label) : undefined}
                    disabled={disabled}
                >
                    {icon ? <HugeiconsIcon icon={icon} /> : null}
                    {compact ? null : t(label)}
                </Button>
            </DropdownMenuTrigger>
            {menu}
        </DropdownMenu>
    );
}

function OptionsStrip({ children }: Children) {
    return (
        <div
            data-copy="skip"
            data-slot="options-strip"
            className="flex min-h-[43px] flex-none flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-border px-5 py-[7px] text-sm text-muted-foreground [&>[data-slot=button]:not([data-size=field])+[data-slot=button]:not([data-size=field])]:-ms-1.5"
        >
            {t(children)}
        </div>
    );
}

function StripTitle({ children }: Children) {
    return (
        <span data-slot="strip-title" className="text-base font-semibold text-foreground">
            {t(children)}
        </span>
    );
}

function StripField({ label, children }: { label: string } & Children) {
    return (
        <label className="inline-flex items-center gap-1.5">
            {t(label)}
            {t(children)}
        </label>
    );
}

type RailItem = {
    label: string;
    icon: IconSvgElement;
    active?: boolean;
    marked?: boolean;
    onClick?: () => void;
};

type RailPlacement = 'side' | 'bottom';

const railButtonVariants = cva(
    'relative cursor-pointer rounded-[9px] text-muted-foreground outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-text',
    {
        variants: {
            placement: {
                side: 'grid size-[38px] place-items-center hover:bg-secondary',
                bottom: 'flex h-[50px] min-w-[46px] flex-col items-center justify-center gap-[3px] text-[10.5px]',
            },
        },
    },
);

function RailButton({
    label,
    icon,
    active,
    marked,
    onClick,
    placement,
}: RailItem & { placement: RailPlacement }) {
    const button = (
        <button
            type="button"
            aria-label={placement === 'side' ? t(label) : undefined}
            aria-pressed={active ?? false}
            onClick={onClick}
            className={cn(railButtonVariants({ placement }))}
        >
            <HugeiconsIcon icon={icon} className="size-[17px]" />
            {placement === 'bottom' ? t(label) : null}
            {marked ? (
                <span className="absolute end-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
            ) : null}
        </button>
    );
    if (placement === 'bottom') return button;
    return (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side="right">{t(label)}</TooltipContent>
        </Tooltip>
    );
}

const toolRailVariants = cva('flex flex-none', {
    variants: {
        placement: {
            side: 'w-[52px] flex-col items-center gap-1 border-e border-border pt-0.5 pb-2',
            bottom: 'h-[60px] snap-x items-center overflow-x-auto overscroll-x-contain border-t border-border bg-card px-1 [scrollbar-width:none] [&>*]:min-w-14 [&>*]:flex-1 [&>*]:snap-start',
        },
    },
});

const BOTTOM_MOST = 7;
const BESIDE_MORE = 5;

function RailMore({ items }: { items: RailItem[] }) {
    const active = items.some((item) => item.active);
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-pressed={active}
                    className={cn(railButtonVariants({ placement: 'bottom' }))}
                >
                    <HugeiconsIcon icon={MoreHorizontalIcon} className="size-[17px]" />
                    {t('More')}
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end">
                {items.map((item) => (
                    <DropdownMenuItem key={item.label} onSelect={item.onClick}>
                        <HugeiconsIcon icon={item.icon} />
                        {t(item.label)}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function ToolRail({
    label,
    items,
    placement,
}: {
    label: string;
    items: RailItem[];
    placement: RailPlacement;
}) {
    const overflow = placement === 'bottom' && items.length > BOTTOM_MOST;
    const shown = overflow ? items.slice(0, BESIDE_MORE) : items;
    return (
        <nav aria-label={t(label)} className={cn(toolRailVariants({ placement }))}>
            {shown.map((item) => (
                <RailButton key={item.label} placement={placement} {...item} />
            ))}
            {overflow ? <RailMore items={items.slice(BESIDE_MORE)} /> : null}
        </nav>
    );
}

const canvasVariants = cva('relative flex min-h-0 flex-1 [scrollbar-width:none]', {
    variants: {
        surface: {
            canvas: 'bg-canvas',
            card: 'bg-card',
        },
        align: {
            center: 'items-center-safe justify-center-safe overflow-auto p-5',
            top: 'items-start overflow-auto p-5',
            document: 'items-start justify-center overflow-auto p-5',
            sheet: 'items-start justify-center overflow-auto p-5',
            stack: 'flex-col items-stretch justify-center-safe gap-2.5 overflow-auto p-5',
            column: 'flex-col items-center justify-center-safe gap-3.5 overflow-auto p-5',
        },
        gap: { md: 'gap-4', lg: 'gap-[18px]' },
        pad: { lg: 'p-5' },
    },
    defaultVariants: { align: 'center', surface: 'canvas' },
});

function Canvas({
    align,
    gap,
    pad,
    surface,
    children,
}: VariantProps<typeof canvasVariants> & Children) {
    return (
        <div data-slot="canvas" className={cn(canvasVariants({ align, gap, pad, surface }))}>
            {children}
        </div>
    );
}

const THUMB_COLOURS = ['#9fe1cb', '#fac775', '#b5d4f4', '#f4c0d1', '#c0dd97', '#cecbf6'];

function ThumbGrid({
    columns,
    gap = 'sm',
    spacing,
    background,
    children,
}: { columns: number; gap?: 'sm' | 'md'; spacing?: number; background?: string } & Children) {
    return (
        <div
            className={cn(
                'grid w-full transition-[gap,background-color,padding] duration-200',
                gap === 'md' ? 'gap-3.5' : 'gap-2.5',
                background && 'rounded-md p-2',
            )}
            style={{
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                gap: spacing,
                backgroundColor: background,
            }}
        >
            {t(children)}
        </div>
    );
}

function ThumbSkeletons({ count }: { count: number }) {
    return Array.from({ length: count }, (_, index) => (
        <div key={index} data-slot="thumb-skeleton" className="grid gap-1">
            <div className="aspect-[4/3]">
                <Skeleton shape="block" />
            </div>
            <Skeleton width="60%" />
        </div>
    ));
}

type ThumbMark = { x: number; y: number; width: number; height: number; ratio: number };

type ThumbLook = {
    mark?: ThumbMark;
    transform?: string;
    aspect?: string;
    radius?: number;
    pad?: number;
    padColor?: string;
    border?: number;
    borderColor?: string;
    shadow?: number;
    image?: string;
};

const THUMB_RATIO = 4 / 3;

function markPlace({ x, y, width, height, ratio }: ThumbMark) {
    const wide = Math.min(1, ratio / THUMB_RATIO);
    const tall = Math.min(1, THUMB_RATIO / ratio);
    const share = (value: number) => `${value * 100}%`;
    return {
        left: share((1 - wide) / 2 + x * wide),
        top: share((1 - tall) / 2 + y * tall),
        width: share(width * wide),
        height: share(height * tall),
    };
}

console.assert(
    Object.values(markPlace({ x: 0, y: 0.5, width: 1, height: 0.5, ratio: 2 / 3 })).join() ===
        '25%,50%,50%,50%',
    'a mark lands on the picture, not on the space beside it',
);

function Thumb({
    index,
    caption,
    selected,
    onSelect,
    look,
    row,
}: {
    index: number;
    caption: string;
    selected?: boolean;
    onSelect: () => void;
    look?: ThumbLook;
    row?: boolean;
}) {
    return (
        <button
            type="button"
            data-slot="thumb"
            data-name={caption}
            aria-pressed={selected}
            onClick={onSelect}
            className={cn(
                'cursor-pointer text-start focus-visible:outline-primary',
                row ? 'flex items-center gap-3' : 'grid gap-1',
            )}
        >
            <div
                data-slot="thumb-picture"
                className={cn(
                    'relative aspect-[4/3] rounded-md transition-[aspect-ratio,padding,transform,box-shadow] duration-200',
                    row && 'w-16 shrink-0',
                )}
                style={{
                    background: look?.pad
                        ? look.padColor
                        : look?.image
                          ? `center / contain no-repeat url("${look.image}"), var(--muted)`
                          : THUMB_COLOURS[index % THUMB_COLOURS.length],
                    aspectRatio: look?.aspect,
                    padding: look?.pad,
                    transform: look?.transform,
                    borderRadius: look?.radius,
                    boxShadow: look?.shadow
                        ? `0 ${look.shadow / 6}px ${look.shadow / 2}px rgb(0 0 0 / 0.3)`
                        : undefined,
                }}
            >
                {look?.pad || look?.border ? (
                    <span
                        className="block size-full border-solid"
                        style={{
                            background: THUMB_COLOURS[index % THUMB_COLOURS.length],
                            borderWidth: look.border,
                            borderColor: look.borderColor,
                            borderRadius: look.radius,
                        }}
                    />
                ) : null}
                {look?.mark ? (
                    <span
                        data-slot="thumb-mark"
                        className="absolute rounded-xs border-2 border-primary shadow-[0_0_0_1px_var(--card)]"
                        style={markPlace(look.mark)}
                    />
                ) : null}
                {selected ? (
                    <span className="absolute start-[5px] top-[5px] flex size-[18px] items-center justify-center rounded-[5px] bg-primary text-primary-foreground">
                        <HugeiconsIcon icon={Tick02Icon} className="size-[17px]" />
                    </span>
                ) : null}
            </div>
            {caption ? (
                <span
                    title={t(caption)}
                    className={cn('truncate text-muted-foreground', row ? 'text-sm' : 'text-2xs')}
                >
                    {t(caption)}
                </span>
            ) : null}
        </button>
    );
}

function InspectorField({
    label,
    inline,
    children,
}: { label: string; inline?: boolean } & Children) {
    if (inline)
        return (
            <label className="flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground [&_[data-slot=input]]:w-44! [&_[data-slot=input]]:flex-none">
                <span>{t(label)}</span>
                {t(children)}
            </label>
        );
    return (
        <label className="grid gap-1 text-muted-foreground [&_*]:text-xs [&_[data-slot=input]]:text-muted-foreground [&_[data-slot=select-value]]:text-muted-foreground">
            <span>{t(label)}</span>
            {t(children)}
        </label>
    );
}

function Inspector({
    label,
    shown = true,
    animate = false,
    onToggle,
    toggleKeys,
    children,
}: {
    label: string;
    shown?: boolean;
    animate?: boolean;
    onToggle?: () => void;
    toggleKeys?: string;
} & Children) {
    const open = shown;
    const action = open ? 'Hide' : 'Show';
    return (
        <div
            data-slot="inspector-frame"
            data-state={open ? 'open' : 'closed'}
            className={cn(
                'flex flex-none flex-col overflow-hidden border-s border-border bg-card',
                open ? 'w-[348px]' : 'w-10',
                animate &&
                    'ease-out motion-safe:transition-[width] motion-safe:duration-200 motion-safe:starting:w-10',
            )}
        >
            {onToggle ? (
                <header
                    className={cn(
                        'flex h-[34px] flex-none items-center gap-2 border-b border-border phone:h-11',
                        open ? 'px-5' : 'justify-center',
                    )}
                >
                    {open ? (
                        <b className="min-w-0 flex-1 truncate text-base font-semibold">
                            {t(label)}
                        </b>
                    ) : null}
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('{{a}} the side panel', { a: action })}
                        title={
                            toggleKeys
                                ? t('{{a}} the side panel ({{b}})', { a: action, b: toggleKeys })
                                : undefined
                        }
                        aria-expanded={open}
                        onClick={onToggle}
                    >
                        <HugeiconsIcon icon={PanelRightIcon} />
                    </Button>
                </header>
            ) : null}
            {open ? (
                <aside
                    aria-label={t(label)}
                    data-slot="inspector"
                    className={cn(
                        'flex min-h-0 w-[348px] flex-1 [scrollbar-color:var(--border-strong)_transparent] flex-col overflow-x-hidden overflow-y-auto [&>*]:w-[348px]',
                        '[&>[data-slot=inspector-settings]+[data-slot=inspector-settings]]:pt-0',
                    )}
                >
                    {t(children)}
                </aside>
            ) : null}
        </div>
    );
}

function OwnText({ children }: { children: string }) {
    return <bdi dir="auto">{children}</bdi>;
}

function InspectorSection({
    title,
    action,
    children,
}: { title?: ReactNode; action?: ReactNode; defaultOpen?: boolean } & Children) {
    if (!title) return <InspectorSettings>{t(children)}</InspectorSettings>;
    return (
        <section className="group/section">
            <div className="flex h-[38px] items-center gap-2 ps-5 pe-3">
                <h3 className="min-w-0 flex-1 truncate text-sm font-bold">{t(title)}</h3>
                {t(action)}
            </div>
            <div className="grid gap-2 px-5 pb-3 text-sm [&_[data-slot=button]:not([data-size=sm])]:text-[length:inherit]">
                {t(children)}
            </div>
        </section>
    );
}

function InspectorSettings({ children }: Children) {
    return (
        <div
            data-slot="inspector-settings"
            className="grid gap-2 px-5 py-3 text-sm [&_[data-slot=bar-divider]]:hidden [&_[data-slot=button]:not([data-size=sm])]:text-[length:inherit]"
        >
            {t(children)}
        </div>
    );
}

function CopyValue({
    label,
    value,
    mono = true,
    asGiven,
}: {
    label: string;
    value: string;
    mono?: boolean;
    asGiven?: boolean;
}) {
    const [copied, setCopied] = useState(false);
    const shown = mono || asGiven ? value : t(value);
    return (
        <div className="flex items-center justify-between gap-2.5 text-muted-foreground">
            <span className="shrink-0 whitespace-nowrap">{asGiven ? label : t(label)}</span>
            <Tooltip>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        aria-label={
                            asGiven
                                ? `${t('Copy')} ${label}: ${shown}`
                                : t('Copy {{a}}: {{b}}', { a: label, b: shown })
                        }
                        onClick={() =>
                            navigator.clipboard.writeText(shown).then(
                                () => {
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 1400);
                                },
                                () => setCopied(false),
                            )
                        }
                        className={cn(
                            'group tap-area flex min-h-6 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1 text-foreground hover:bg-secondary [&_svg]:size-[13px] [&_svg]:flex-none',
                            mono && 'font-mono',
                        )}
                    >
                        <span className="truncate">{copied ? t('Copied') : shown}</span>
                        <HugeiconsIcon
                            icon={copied ? Tick02Icon : Copy01Icon}
                            className="text-muted-foreground opacity-60 group-hover:opacity-100"
                        />
                    </button>
                </TooltipTrigger>
                <TooltipContent
                    className={cn('max-w-80 [overflow-wrap:anywhere]', mono && 'font-mono')}
                >
                    <bdi>{copied ? t('Copied') : shown}</bdi>
                </TooltipContent>
            </Tooltip>
        </div>
    );
}

const copyable = (value: ReactNode): value is string =>
    typeof value === 'string' && value.length >= 16;

console.assert(
    copyable('9f2c3b7e5a1d4c8f0e6b2a9d') && copyable('A long sentence here') && !copyable('3.8 MB'),
    'long values are kept to one line with a copy button',
);

function KeyValue({ label, asGiven, children }: { label: string; asGiven?: boolean } & Children) {
    if (copyable(children))
        return (
            <CopyValue
                label={label}
                value={children}
                mono={!/\s/.test(children)}
                asGiven={asGiven}
            />
        );
    return (
        <div className="flex items-center justify-between gap-2.5 text-muted-foreground">
            <span className="shrink-0">{asGiven ? label : t(label)}</span>
            <span className="min-w-0 truncate text-end text-foreground">
                {asGiven ? children : t(children)}
            </span>
        </div>
    );
}

const historyItemVariants = cva(
    'flex h-[26px] items-center gap-1.5 rounded-md px-2 text-muted-foreground [&_svg]:size-[13px]',
    {
        variants: {
            current: { true: 'bg-secondary font-semibold text-foreground', false: '' },
            nested: { true: 'ps-5', false: '' },
        },
        defaultVariants: { current: false, nested: false },
    },
);

function HistoryList({ label, children }: { label: string } & Children) {
    return (
        <ol aria-label={t(label)} className="grid">
            {t(children)}
        </ol>
    );
}

function HistoryItem({
    icon,
    current,
    nested,
    action,
    onAction,
    onSelect,
    children,
}: {
    icon: IconSvgElement;
    action?: string;
    onAction?: () => void;
    onSelect?: () => void;
} & VariantProps<typeof historyItemVariants> &
    Children) {
    return (
        <li
            aria-current={current ? 'step' : undefined}
            className={cn(historyItemVariants({ current, nested }))}
        >
            {onSelect ? (
                <button
                    type="button"
                    onClick={onSelect}
                    className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-start outline-none hover:text-foreground focus-visible:text-foreground"
                >
                    <HugeiconsIcon icon={icon} />
                    <span className="min-w-0 flex-1 truncate">{t(children)}</span>
                </button>
            ) : (
                <>
                    <HugeiconsIcon icon={icon} />
                    <span className="min-w-0 flex-1 truncate">{t(children)}</span>
                </>
            )}
            {action ? (
                <Button variant="ghost" size="mini" aria-label={t(action)} onClick={onAction}>
                    <HugeiconsIcon icon={Download04Icon} />
                </Button>
            ) : null}
        </li>
    );
}

const zoomPart =
    'tap-area inline-flex h-full cursor-pointer items-center px-2 outline-none first:rounded-s-[7px] last:rounded-e-[7px] not-first:border-s not-first:border-border-strong hover:text-foreground focus-visible:bg-secondary disabled:cursor-default disabled:opacity-45 data-[on=true]:bg-primary-soft data-[on=true]:font-semibold data-[on=true]:text-primary-text [&>svg]:size-3.5';

function ZoomControl() {
    const ctx = useZoom();
    const [own, setOwn] = useState<number | 'fit'>('fit');
    const zoom = ctx?.zoom ?? own;
    const setZoom = ctx?.setZoom ?? setOwn;
    const fit = ctx?.fit;
    const percent = zoomPercent(zoom, fit);
    return (
        <div
            role="group"
            aria-label={t('Zoom')}
            className="inline-flex h-6 items-center rounded-lg border border-border-strong text-xs phone:h-[38px]"
        >
            <button
                type="button"
                data-on={zoom === 'fit'}
                onClick={() => setZoom('fit')}
                className={zoomPart}
            >
                {t('Fit')}
            </button>
            <button
                type="button"
                aria-label={t('Zoom out')}
                disabled={zoomStep(zoom, -1, fit) === percent}
                onClick={() => setZoom(zoomStep(zoom, -1, fit))}
                className={zoomPart}
            >
                <HugeiconsIcon icon={MinusSignIcon} />
            </button>
            <span
                aria-live="polite"
                className="inline-flex h-full w-12 items-center justify-center border-s border-border-strong text-foreground tabular-nums"
            >
                {percent ? `${percent}%` : <Skeleton width="3ch" />}
            </span>
            <button
                type="button"
                aria-label={t('Zoom in')}
                disabled={zoomStep(zoom, 1, fit) === percent}
                onClick={() => setZoom(zoomStep(zoom, 1, fit))}
                className={zoomPart}
            >
                <HugeiconsIcon icon={PlusSignIcon} />
            </button>
            <button
                type="button"
                data-on={zoom === 100}
                onClick={() => setZoom(100)}
                className={zoomPart}
            >
                100%
            </button>
        </div>
    );
}

function StatusBar({ split = false, children }: { split?: boolean } & Children) {
    return (
        <footer
            data-slot="status-bar"
            data-copy="skip"
            className={cn(
                'relative flex h-[33px] flex-none [scrollbar-width:none] items-center gap-2.5 overflow-x-auto border-t border-border px-5 text-xs whitespace-nowrap text-muted-foreground phone:h-auto phone:min-h-[33px] phone:flex-wrap phone:justify-between phone:gap-y-1 phone:py-2 phone:whitespace-normal [&_[data-slot=input]]:h-6 phone:[&_[data-slot=input]]:h-9 [&_[data-slot=select-trigger]]:h-6 phone:[&_[data-slot=select-trigger]]:h-9 [&_[data-slot=toggle-group-item]]:px-2 [&_[data-slot=toggle-group-item]]:text-xs [&_[data-slot=toggle-group]]:h-6 phone:[&_[data-slot=toggle-group]]:h-9 [&>*]:shrink-0 phone:[&>*]:max-w-full phone:[&>*]:shrink [&>[data-slot=bar-spacer]]:order-2 phone:[&>[data-slot=bar-spacer]]:hidden [&>[data-slot=bar-spacer]~:not([data-slot=work-note])]:order-2 [&>[data-slot=bar-spacer]~[data-slot=status-note]]:shrink-[99] [&>[data-slot=status-note]]:shrink',
                split &&
                    "after:pointer-events-none after:absolute after:inset-y-0 after:left-1/2 after:border-s after:border-border after:content-['']",
            )}
        >
            {t(children)}
        </footer>
    );
}

type SheetHeight = 'closed' | 'options' | 'full';

const NEXT_HEIGHT: Record<SheetHeight, SheetHeight> = {
    closed: 'options',
    options: 'full',
    full: 'closed',
};

function SettingsSheet({
    title = 'Settings',
    picked,
    options,
    details,
}: {
    title?: string;
    picked?: object;
    options?: ReactNode;
    details?: ReactNode;
}) {
    const [height, setHeight] = useState<SheetHeight>('options');
    const [seen, setSeen] = useState(picked);
    if (picked !== seen) {
        setSeen(picked);
        setHeight('full');
    }
    const grow = () => setHeight(NEXT_HEIGHT[height]);
    return (
        <section
            aria-label={t(title)}
            className="flex min-h-0 flex-none flex-col rounded-t-2xl border-t border-border bg-card shadow-[0_-10px_24px_-14px_rgb(0_0_0/0.3)]"
        >
            <button
                type="button"
                onClick={grow}
                aria-label={t('Resize the settings sheet')}
                className="tap-area mx-auto mt-1.5 mb-0.5 block h-4 w-11 cursor-pointer after:absolute after:inset-x-1 after:top-1.5 after:h-[5px] after:rounded-[3px] after:bg-border-strong"
            />
            <button
                type="button"
                onClick={grow}
                aria-expanded={height !== 'closed'}
                className="flex cursor-pointer items-center justify-between px-5 pb-1.5 font-semibold aria-[expanded=false]:font-medium aria-[expanded=false]:text-muted-foreground"
            >
                {t(title)}
                <HugeiconsIcon
                    icon={ArrowUp01Icon}
                    className={cn(
                        'size-[17px] motion-safe:transition-transform motion-safe:duration-200',
                        height === 'full' && 'rotate-180',
                    )}
                />
            </button>
            <Expand open={height !== 'closed'}>
                <div
                    className={cn(
                        '[scrollbar-width:none] overflow-y-auto px-5 pb-2.5 text-sm text-muted-foreground ease-out motion-safe:transition-[max-height] motion-safe:duration-250',
                        height === 'full' ? 'max-h-[360px]' : 'max-h-[120px]',
                    )}
                >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 pt-0.5 [&_[data-slot=form-heading]]:text-foreground [&>:has([data-slot=input],[data-slot=select-trigger],[data-slot=textarea])]:basis-full [&>[data-setting]]:basis-full [&>[data-slot=button]:not([data-size=field])+[data-slot=button]:not([data-size=field])]:-ms-2 [&>[data-slot=form-field]]:basis-full [&>[data-slot=form-group]]:basis-full [&>[data-slot=form-heading]]:basis-full [&>[data-slot=strip-title]]:hidden [&>label]:gap-2 [&>p]:basis-full [&>p]:text-xs">
                        {options}
                    </div>
                    {height === 'full' && details ? (
                        <div className="-mx-5 mt-2.5 border-t border-border">{details}</div>
                    ) : null}
                </div>
            </Expand>
        </section>
    );
}

export {
    CopyValue,
    InspectorField,
    Thumb,
    ThumbGrid,
    ThumbSkeletons,
    BarActions,
    BarDivider,
    SettingsSheet,
    BarSpacer,
    WideOnly,
    Canvas,
    WorkNote,
    FileChip,
    HistoryItem,
    HistoryList,
    Inspector,
    InspectorSection,
    InspectorSettings,
    KeyValue,
    OwnText,
    OptionsStrip,
    MenuButton,
    StatusBar,
    StripField,
    StripTitle,
    TaskBar,
    TaskTitle,
    ToolRail,
    WorkspaceBody,
    WorkspaceFrame,
    WorkspaceMain,
    WorkspaceStack,
    ZoomControl,
};

export type { ThumbLook };
