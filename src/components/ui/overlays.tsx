import {
    Cancel01Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    ViewIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Dialog as DialogPrimitive, DropdownMenu as MenuPrimitive, ToggleGroup } from 'radix-ui';

import { Switch } from '@/components/ui/switch';
import { useState, type CSSProperties, type ReactNode } from 'react';

import { Kbd } from '@/components/ui/kbd';
import { FieldProblem } from '@/components/ui/valid-input';
import { uiZoom } from '@/lib/appearance';
import { VoiceSearch } from '@/components/ui/voice-search';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children?: ReactNode };

const overlayScrimVariants = cva('fixed inset-0 z-50', {
    variants: {
        tone: {
            default: 'bg-[rgb(15_23_42/0.45)]',
            dark: 'bg-[rgb(15_23_42/0.55)]',
            light: 'bg-[rgb(15_23_42/0.4)]',
        },
    },
    defaultVariants: { tone: 'default' },
});

const overlayDialogVariants = cva(
    'fixed z-50 grid gap-3 border border-border-strong bg-card p-4 text-base text-foreground shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] outline-none',
    {
        variants: {
            placement: {
                center: 'top-[12%] left-1/2 max-h-[calc(var(--screen-height)*0.84)] max-w-[92%] -translate-x-1/2 overflow-y-auto rounded-2xl',
                sheet: 'inset-x-0 bottom-0 max-h-[calc(var(--screen-height)*0.92)] overflow-y-auto rounded-t-3xl',
                right: 'inset-y-0 end-0 w-[380px] content-start rounded-none',
                'right-sheet': 'inset-x-0 top-[60px] bottom-0 content-start rounded-none',
            },
        },
        defaultVariants: { placement: 'center' },
    },
);

function OverlayDialog({
    placement,
    width,
    title,
    action,
    open = true,
    onOpenChange,
    children,
}: VariantProps<typeof overlayDialogVariants> & {
    width?: number;
    title: string;
    action?: ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
} & Children) {
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay data-pop="scrim" className={overlayScrimVariants()} />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    data-pop={placement ?? 'center'}
                    className={overlayDialogVariants({ placement })}
                    style={placement === 'center' || !placement ? { width } : undefined}
                >
                    <div className="flex items-center gap-2">
                        <DialogPrimitive.Title className="text-[16px] font-semibold">
                            {t(title)}
                        </DialogPrimitive.Title>
                        <span className="flex-1" />
                        {t(action)}
                        <DialogPrimitive.Close
                            aria-label={t('Close')}
                            className="tap-area inline-flex cursor-pointer text-foreground [&>svg]:size-[17px]"
                        >
                            <HugeiconsIcon icon={Cancel01Icon} />
                        </DialogPrimitive.Close>
                    </div>
                    {t(children)}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

const overlayTextVariants = cva('min-w-0', {
    variants: {
        kind: {
            plain: '',
            muted: 'text-muted-foreground',
            'muted-xs': 'text-xs text-muted-foreground',
            strong: 'font-semibold',
            'strong-sm': 'text-sm font-semibold',
            'link-xs': 'text-xs text-primary-text',
            underline: 'underline',
            spacer: 'flex-1',
        },
    },
    defaultVariants: { kind: 'plain' },
});

function OverlayText({ kind, children }: VariantProps<typeof overlayTextVariants> & Children) {
    return <span className={overlayTextVariants({ kind })}>{t(children)}</span>;
}

const overlayLayoutVariants = cva('min-w-0', {
    variants: {
        kind: {
            row: 'flex items-center gap-2',
            'row-wrap': 'flex flex-wrap gap-1.5',
            grow: 'flex gap-2 [&>*]:flex-1',
            field: 'flex gap-2 [&>*:first-child]:flex-1',
            stack: 'grid gap-2.5',
            section: 'grid gap-2 border-t border-border pt-2.5',
        },
    },
    defaultVariants: { kind: 'row' },
});

function OverlayLayout({ kind, children }: VariantProps<typeof overlayLayoutVariants> & Children) {
    return <div className={overlayLayoutVariants({ kind })}>{t(children)}</div>;
}

function OverlayIconNote({ icon, children }: { icon: IconSvgElement } & Children) {
    return (
        <span className="text-xs text-muted-foreground [&>svg]:inline-block [&>svg]:size-[17px] [&>svg]:align-[-2.55px]">
            <HugeiconsIcon icon={icon} /> {t(children)}
        </span>
    );
}

function OverlaySegments({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: string[];
    value: string;
    onChange?: (value: string) => void;
}) {
    return (
        <ToggleGroup.Root
            type="single"
            aria-label={t(label)}
            defaultValue={value}
            onValueChange={(next) => {
                if (next) onChange?.(next);
            }}
            className="inline-flex h-7 w-full min-w-0 overflow-hidden rounded-lg border border-border-strong phone:h-9"
        >
            {options.map((option) => (
                <ToggleGroup.Item
                    key={option}
                    value={option}
                    className="inline-flex cursor-pointer items-center px-[9px] text-sm whitespace-nowrap text-muted-foreground outline-none not-first:border-s not-first:border-border-strong data-[state=on]:bg-primary-soft data-[state=on]:font-semibold data-[state=on]:text-primary-text phone:flex-1 phone:justify-center"
                >
                    {option}
                </ToggleGroup.Item>
            ))}
        </ToggleGroup.Root>
    );
}

function OverlayPills({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: string[];
    value: string;
    onChange?: (value: string) => void;
}) {
    return (
        <ToggleGroup.Root
            type="single"
            aria-label={t(label)}
            defaultValue={value}
            onValueChange={(next) => {
                if (next) onChange?.(next);
            }}
            className="flex flex-wrap gap-1.5"
        >
            {options.map((option) => (
                <ToggleGroup.Item
                    key={option}
                    value={option}
                    className="inline-flex h-7 cursor-pointer items-center rounded-full border border-border-strong bg-card px-2.5 text-sm whitespace-nowrap outline-none data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:font-semibold data-[state=on]:text-primary-text phone:h-9"
                >
                    {option}
                </ToggleGroup.Item>
            ))}
        </ToggleGroup.Root>
    );
}

function OverlayField({ label, children }: { label: string } & Children) {
    return (
        <label className="grid min-w-0 gap-1">
            <span className="text-xs text-muted-foreground">{t(label)}</span>
            {t(children)}
        </label>
    );
}

const overlayInputVariants = cva(
    'h-7 phone:h-9 w-full min-w-0 rounded-lg border border-border-strong bg-card px-2 text-sm text-foreground outline-none focus-visible:border-primary',
    {
        variants: {
            kind: {
                text: '',
                prompt: 'placeholder:text-foreground',
                search: 'ps-8 placeholder:text-foreground',
                area: 'h-16 resize-none py-2 leading-[1.4] placeholder:text-muted-foreground',
            },
        },
        defaultVariants: { kind: 'text' },
    },
);

function OverlayInput({
    label,
    value,
    placeholder,
    kind,
    icon,
    type,
    problem,
    onChange,
}: {
    label: string;
    value?: string;
    problem?: string;
    placeholder?: string;
    icon?: IconSvgElement;
    type?: 'text' | 'password' | 'email';
    onChange?: (value: string) => void;
} & VariantProps<typeof overlayInputVariants>) {
    const [shown, setShown] = useState(false);
    const [left, setLeft] = useState(false);
    const wrong = left && Boolean(problem);
    if (kind === 'area') {
        return (
            <textarea
                aria-label={t(label)}
                placeholder={placeholder}
                {...(onChange
                    ? { value: value ?? '', onChange: (event) => onChange(event.target.value) }
                    : { defaultValue: value })}
                className={overlayInputVariants({ kind })}
            />
        );
    }
    const field = (
        <input
            aria-label={t(label)}
            aria-invalid={wrong || undefined}
            onBlur={() => setLeft(true)}
            type={type === 'password' && shown ? 'text' : type}
            placeholder={placeholder}
            {...(onChange
                ? { value: value ?? '', onChange: (event) => onChange(event.target.value) }
                : { defaultValue: value })}
            className={cn(
                overlayInputVariants({ kind }),
                'aria-invalid:border-destructive',
                type === 'password' &&
                    'bg-[color-mix(in_srgb,var(--primary-text)_6%,var(--card))] pe-8 font-mono',
            )}
        />
    );
    const note = wrong ? <FieldProblem>{problem}</FieldProblem> : null;
    if (type === 'password')
        return (
            <>
                <span className="relative flex min-w-0">
                    {field}
                    <button
                        type="button"
                        aria-label={shown ? t('Hide the password') : t('Show the password')}
                        aria-pressed={shown}
                        onClick={() => setShown(!shown)}
                        className="tap-area absolute end-2 top-1/2 flex -translate-y-1/2 cursor-pointer items-center text-muted-foreground hover:text-foreground [&_svg]:size-[15px]"
                    >
                        <HugeiconsIcon icon={shown ? ViewOffIcon : ViewIcon} />
                    </button>
                </span>
                {t(note)}
            </>
        );
    if (!icon)
        return (
            <>
                {field}
                {t(note)}
            </>
        );
    return (
        <span className="relative flex min-w-0">
            <HugeiconsIcon
                icon={icon}
                className="pointer-events-none absolute start-[9px] top-1/2 size-[17px] -translate-y-1/2 text-foreground"
            />
            {field}
            {onChange ? (
                <span className="absolute end-0.5 top-1/2 flex -translate-y-1/2 items-center rounded-md bg-card">
                    <VoiceSearch value={value ?? ''} onValueChange={onChange} label={label} />
                </span>
            ) : null}
        </span>
    );
}

function OverlaySwitch({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked?: boolean;
    onChange?: (on: boolean) => void;
}) {
    return (
        <label className="inline-flex items-center gap-1.5">
            <Switch checked={checked} onCheckedChange={onChange} />
            {t(label)}
        </label>
    );
}

function ShareLinkPreview({
    url,
    note,
    change,
    qr,
    onCopy,
    onChange,
}: {
    url: string;
    note: string;
    change: string;
    qr?: string;
    onCopy?: () => void;
    onChange?: () => void;
}) {
    return (
        <div className="flex items-center gap-3">
            {qr ? (
                <img
                    src={qr}
                    alt={t('QR code for {{a}}', { a: url })}
                    className="size-[84px] flex-none rounded-lg border border-border bg-white p-1"
                />
            ) : (
                <span
                    role="img"
                    aria-label={t('QR code for {{a}}', { a: url })}
                    className="size-[84px] flex-none rounded-lg border-[6px] border-white bg-[repeating-conic-gradient(#0f172a_0_25%,#fff_0_50%)] bg-size-[16px_16px] outline outline-border"
                />
            )}
            <div className="grid min-w-0 flex-1 gap-1.5">
                <button
                    type="button"
                    onClick={onCopy}
                    aria-label={t('Copy {{a}}', { a: url })}
                    className="flex h-9 min-w-0 cursor-pointer items-center gap-2 rounded-lg bg-secondary px-2.5 text-start text-sm hover:bg-muted [&>svg]:size-[17px] [&>svg]:flex-none"
                >
                    <span className="min-w-0 flex-1 truncate">{url}</span>
                    <HugeiconsIcon icon={Copy01Icon} />
                </button>
                <span className="text-xs text-muted-foreground [&>svg]:inline-block [&>svg]:size-[17px] [&>svg]:align-[-2.55px]">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} /> {t(note)} ·{' '}
                    <button
                        type="button"
                        onClick={onChange}
                        className="cursor-pointer underline hover:text-foreground"
                    >
                        {change}
                    </button>
                </span>
            </div>
        </div>
    );
}

function GuideStep({ number, children }: { number: number } & Children) {
    return (
        <div className="flex gap-2">
            <span className="inline-flex h-[22px] flex-none items-center rounded-full bg-primary-soft px-2 text-label font-semibold text-primary-text">
                {number}
            </span>
            {t(children)}
        </div>
    );
}

function OverlayCallout({ icon, children }: { icon: IconSvgElement } & Children) {
    return (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-secondary px-3 py-2.5 [&>svg]:size-[17px] [&>svg]:flex-none">
            <HugeiconsIcon icon={icon} />
            <span>{t(children)}</span>
        </div>
    );
}

function ShortcutGroup({ label }: { label: string }) {
    return (
        <span className="pt-2 pb-0.5 text-2xs font-semibold tracking-[.05em] text-muted-foreground uppercase">
            {t(label)}
        </span>
    );
}

function ShortcutRow({ label, keys }: { label: string; keys: string }) {
    return (
        <div className="flex justify-between gap-2.5">
            <span>{t(label)}</span>
            <Kbd>{keys}</Kbd>
        </div>
    );
}

const tourCardVariants = cva(
    'fixed z-50 grid gap-2 rounded-xl bg-card p-3.5 text-base text-foreground shadow-[0_20px_40px_-10px_rgb(0_0_0/0.5)] outline-none',
    {
        variants: {
            placement: {
                anchored: 'top-[110px] start-[40%] w-80',
                spot: 'z-[61] w-80',
                phone: 'inset-x-4 bottom-4',
            },
        },
        defaultVariants: { placement: 'anchored' },
    },
);

type TourSpot = { top: number; left: number; width: number; height: number };

function tourCardPlace(spot: TourSpot) {
    const left = Math.max(16, Math.min(spot.left, window.innerWidth / uiZoom() - 336));
    const below = spot.top + spot.height + 12;
    const height = window.innerHeight / uiZoom();
    return below + 200 < height
        ? { top: below, left }
        : spot.top > 220
          ? { bottom: height - spot.top + 12, left }
          : { top: Math.max(16, height - 220), left };
}

function TourCard({
    step,
    title,
    children,
    placement,
    spot,
    onClose,
}: { step: string; title: string; spot?: TourSpot; onClose?: () => void } & VariantProps<
    typeof tourCardVariants
> &
    Children) {
    return (
        <DialogPrimitive.Root
            open
            onOpenChange={(next) => {
                if (!next) onClose?.();
            }}
        >
            <DialogPrimitive.Portal>
                {spot ? (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none fixed z-[60] rounded-lg shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] ring-2 ring-primary transition-all duration-200 motion-reduce:transition-none"
                        style={{
                            top: spot.top - 4,
                            left: spot.left - 4,
                            width: spot.width + 8,
                            height: spot.height + 8,
                        }}
                    />
                ) : (
                    <DialogPrimitive.Overlay
                        data-pop="scrim"
                        className={overlayScrimVariants({ tone: 'dark' })}
                    />
                )}
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    data-pop="card"
                    className={cn(
                        tourCardVariants({
                            placement: spot && placement !== 'phone' ? 'spot' : placement,
                        }),
                    )}
                    style={spot && placement !== 'phone' ? tourCardPlace(spot) : undefined}
                >
                    <span className="text-xs text-muted-foreground">{step}</span>
                    <DialogPrimitive.Title className="font-semibold">
                        {t(title)}
                    </DialogPrimitive.Title>
                    {t(children)}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function NoticeBar({
    icon,
    action,
    onClose,
    children,
}: {
    icon: IconSvgElement;
    action?: ReactNode;
    onClose: () => void;
} & Children) {
    return (
        <div
            role="status"
            className="flex flex-none items-center gap-2.5 bg-warning-soft px-3.5 py-2 text-sm text-warning [&>svg]:size-[17px] [&>svg]:flex-none"
        >
            <HugeiconsIcon icon={icon} />
            <span className="min-w-0">{t(children)}</span>
            <span className="flex-1" />
            {t(action)}
            <button
                type="button"
                aria-label={t('Dismiss')}
                onClick={onClose}
                className="inline-flex cursor-pointer [&>svg]:size-[17px]"
            >
                <HugeiconsIcon icon={Cancel01Icon} />
            </button>
        </div>
    );
}

const toastStackVariants = cva('fixed z-[45] isolate grid', {
    variants: {
        placement: {
            corner: 'right-4 bottom-4 w-[360px]',
            'top-corner': 'top-[60px] right-4 w-[360px]',
            top: 'inset-x-3 top-[60px]',
        },
        open: { true: 'gap-2', false: '' },
    },
    defaultVariants: { placement: 'corner', open: false },
});

function ToastStack({
    placement,
    open,
    more,
    children,
}: VariantProps<typeof toastStackVariants> & { more?: string } & Children) {
    return (
        <section
            aria-label={t('Notifications')}
            className={toastStackVariants({ placement, open })}
        >
            {t(children)}
            {more ? (
                <>
                    <span
                        aria-hidden
                        className="z-[-1] col-start-1 row-start-1 h-[58px] origin-top translate-y-[-9px] scale-95 self-start overflow-hidden rounded-2xl border border-border-strong bg-card opacity-90 shadow-[0_10px_24px_-14px_rgb(0_0_0/0.3)]"
                    />
                    <span
                        aria-hidden
                        className="z-[-2] col-start-1 row-start-1 h-[58px] origin-top translate-y-[-17px] scale-90 self-start overflow-hidden rounded-2xl border border-border-strong bg-card opacity-75 shadow-[0_10px_24px_-14px_rgb(0_0_0/0.3)]"
                    />
                    <span className="col-start-1 row-start-2 mt-1.5 justify-self-end text-label text-muted-foreground">
                        {t(more)}
                    </span>
                </>
            ) : null}
        </section>
    );
}

function Toast({
    icon,
    hue,
    title,
    detail,
    action,
    progress,
    stacked,
    onDismiss,
    children,
}: {
    onDismiss?: () => void;
    icon: IconSvgElement;
    hue: string;
    title: string;
    detail?: string;
    action?: string;
    progress?: number;
    stacked?: boolean;
} & Children) {
    return (
        <div
            role="status"
            data-pop="toast"
            style={{ '--hue': hue } as CSSProperties}
            className={cn(
                'relative flex items-start gap-3 overflow-hidden rounded-2xl border border-border-strong bg-card p-3 pb-3.5 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.35),0_2px_6px_rgb(0_0_0/0.05)]',
                stacked && 'z-[1] col-start-1 row-start-1 self-end',
            )}
        >
            <span className="grid size-7 flex-none place-items-center rounded-[9px] bg-[color-mix(in_srgb,var(--hue)_13%,transparent)] text-(--hue) [&>svg]:size-[17px]">
                <HugeiconsIcon icon={icon} />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
                <b className="font-semibold">{t(title)}</b>
                {detail ? <span className="text-sm text-muted-foreground">{t(detail)}</span> : null}
                {t(children)}
            </span>
            {action ? (
                <button
                    type="button"
                    className="inline-flex h-7 cursor-pointer items-center self-center rounded-lg border border-border-strong px-2.5 text-sm font-semibold phone:h-9"
                >
                    {t(action)}
                </button>
            ) : null}
            <button
                type="button"
                aria-label={t('Dismiss')}
                onClick={onDismiss}
                className="inline-flex cursor-pointer self-center text-muted-foreground opacity-70 [&>svg]:size-[17px]"
            >
                <HugeiconsIcon icon={Cancel01Icon} />
            </button>
            {progress === undefined ? null : (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[color-mix(in_srgb,var(--hue)_12%,transparent)]">
                    <span className="block h-full bg-(--hue)" style={{ width: `${progress}%` }} />
                </span>
            )}
        </div>
    );
}

export type ContextMenuEntry =
    | 'separator'
    | { heading: string }
    | { smart: string; detail: string; icon: IconSvgElement; onSelect?: () => void }
    | {
          icon: IconSvgElement;
          label: string;
          shortcut?: string;
          submenu?: boolean;
          active?: boolean;
          items?: ContextMenuEntry[];
          onSelect?: () => void;
      };

const CONTEXT_ROW =
    'flex h-8 phone:h-10 w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 text-start whitespace-nowrap outline-none data-[highlighted]:bg-secondary data-[state=open]:bg-secondary [&>svg]:size-[17px] [&>svg]:flex-none [&>svg:first-child]:text-muted-foreground';
const CONTEXT_SMART =
    'mb-1 flex w-full cursor-pointer items-center gap-2.5 rounded-lg bg-[color-mix(in_srgb,#3e63dd_9%,transparent)] px-2.5 py-2 text-start outline-none';

function contextRowBody(entry: Extract<ContextMenuEntry, { label: string }>) {
    return (
        <>
            <HugeiconsIcon icon={entry.icon} />
            <span className="flex-1">{t(entry.label)}</span>
            {entry.shortcut ? (
                <span className="font-mono text-xs text-muted-foreground">{entry.shortcut}</span>
            ) : null}
            {entry.submenu ? <HugeiconsIcon icon={ArrowRight01Icon} /> : null}
        </>
    );
}

function contextSmartBody(entry: Extract<ContextMenuEntry, { smart: string }>) {
    return (
        <>
            <span className="grid size-7 flex-none place-items-center rounded-[9px] bg-[color-mix(in_srgb,#3e63dd_13%,transparent)] text-[#3e63dd] [&>svg]:size-[17px]">
                <HugeiconsIcon icon={entry.icon} />
            </span>
            <span className="grid flex-1">
                <b className="font-semibold">{entry.smart}</b>
                <span className="text-xs text-muted-foreground">{t(entry.detail)}</span>
            </span>
            <Kbd>↵</Kbd>
        </>
    );
}

const SUBMENU_TOP = 150;
const SUBMENU_WIDTH = 244;

function rowHeight(entry: ContextMenuEntry) {
    if (entry === 'separator') return 9;
    if ('heading' in entry) return 27;
    if ('smart' in entry) return 54;
    return 32;
}

function submenuOffset(entries: ContextMenuEntry[]) {
    const index = entries.findIndex(
        (entry) => entry !== 'separator' && 'label' in entry && entry.active === true,
    );
    const above = entries
        .slice(0, Math.max(index, 0))
        .reduce((sum, entry) => sum + rowHeight(entry), 6);
    return SUBMENU_TOP - above;
}

type OpenSub = { current: number | null; set: (index: number | null) => void };

function menuRows(entries: ContextMenuEntry[], submenu?: ContextMenuEntry[], sub?: OpenSub) {
    return entries.map((entry, index) => {
        if (entry === 'separator')
            return <MenuPrimitive.Separator key={index} className="mx-1.5 my-1 h-px bg-border" />;
        if ('heading' in entry)
            return (
                <MenuPrimitive.Label
                    key={index}
                    className="px-2.5 pt-1.5 pb-1 text-label text-muted-foreground"
                >
                    {t(entry.heading)}
                </MenuPrimitive.Label>
            );
        if ('smart' in entry)
            return (
                <MenuPrimitive.Item key={index} className={CONTEXT_SMART} onSelect={entry.onSelect}>
                    {contextSmartBody(entry)}
                </MenuPrimitive.Item>
            );
        if (entry.items)
            return (
                <MenuPrimitive.Sub
                    key={index}
                    open={sub ? sub.current === index : undefined}
                    onOpenChange={sub ? (open) => sub.set(open ? index : null) : undefined}
                >
                    <MenuPrimitive.SubTrigger className={CONTEXT_ROW}>
                        {contextRowBody(entry)}
                    </MenuPrimitive.SubTrigger>
                    <MenuPrimitive.Portal>
                        <MenuPrimitive.SubContent
                            sideOffset={1}
                            alignOffset={-6}
                            data-slot="context-menu"
                            className={contextMenuVariants()}
                        >
                            {menuRows(entry.items)}
                        </MenuPrimitive.SubContent>
                    </MenuPrimitive.Portal>
                </MenuPrimitive.Sub>
            );
        if (entry.submenu && submenu)
            return (
                <MenuPrimitive.Sub
                    key={index}
                    open={sub ? sub.current === index : entry.active}
                    onOpenChange={sub ? (open) => open && sub.set(index) : undefined}
                >
                    <MenuPrimitive.SubTrigger className={CONTEXT_ROW}>
                        {contextRowBody(entry)}
                    </MenuPrimitive.SubTrigger>
                    <MenuPrimitive.Portal>
                        <MenuPrimitive.SubContent
                            sideOffset={1}
                            alignOffset={submenuOffset(entries)}
                            avoidCollisions={false}
                            className={contextMenuVariants()}
                        >
                            {menuRows(submenu)}
                        </MenuPrimitive.SubContent>
                    </MenuPrimitive.Portal>
                </MenuPrimitive.Sub>
            );
        return (
            <MenuPrimitive.Item key={index} className={CONTEXT_ROW} onSelect={entry.onSelect}>
                {contextRowBody(entry)}
            </MenuPrimitive.Item>
        );
    });
}

type SheetOpen = { key: string | null; set: (key: string | null) => void };

function sheetRows(entries: ContextMenuEntry[], open: SheetOpen, prefix = ''): ReactNode[] {
    return entries.flatMap((entry, index) => {
        const key = `${prefix}${index}`;
        if (entry !== 'separator' && 'items' in entry && entry.items) {
            const expanded = open.key === key;
            return [
                <button
                    key={key}
                    type="button"
                    aria-expanded={expanded}
                    className={CONTEXT_ROW}
                    data-state={expanded ? 'open' : 'closed'}
                    onClick={() => open.set(expanded ? null : key)}
                >
                    {contextRowBody(entry)}
                </button>,
                ...(expanded
                    ? [
                          <div
                              key={`${key}.items`}
                              role="group"
                              className="ms-4 grid border-s-2 border-border ps-2"
                          >
                              {sheetRows(entry.items, open, `${key}.`)}
                          </div>,
                      ]
                    : []),
            ];
        }
        if (entry === 'separator')
            return (
                <div
                    key={`${prefix}${index}`}
                    role="separator"
                    className="mx-1.5 my-1 h-px bg-border"
                />
            );
        if ('heading' in entry)
            return (
                <div
                    key={`${prefix}${index}`}
                    className="px-2.5 pt-1.5 pb-1 text-label text-muted-foreground"
                >
                    {t(entry.heading)}
                </div>
            );
        if ('smart' in entry)
            return (
                <button
                    key={`${prefix}${index}`}
                    type="button"
                    role="menuitem"
                    className={CONTEXT_SMART}
                    onClick={entry.onSelect}
                >
                    {contextSmartBody(entry)}
                </button>
            );
        return (
            <button
                key={`${prefix}${index}`}
                type="button"
                role="menuitem"
                className={CONTEXT_ROW}
                onClick={entry.onSelect}
            >
                {contextRowBody(entry)}
            </button>
        );
    });
}

const contextMenuVariants = cva(
    'z-[45] grid min-w-[250px] content-start rounded-xl border border-border bg-card p-[5px] text-base text-foreground shadow-[0_18px_50px_rgb(15_23_42/0.22),0_2px_6px_rgb(15_23_42/0.08)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 origin-(--radix-dropdown-menu-content-transform-origin)',
);

function ContextMenuPanel({
    label,
    entries,
    submenu,
    footer,
    at,
    onClose,
}: {
    label: string;
    entries: ContextMenuEntry[];
    submenu?: ContextMenuEntry[];
    footer?: string;
    at: { left?: string; right?: string; top: string };
    onClose?: () => void;
}) {
    const [openSub, setOpenSub] = useState<number | null>(() => {
        const index = entries.findIndex(
            (entry) => entry !== 'separator' && 'label' in entry && entry.active === true,
        );
        return index < 0 ? null : index;
    });
    return (
        <MenuPrimitive.Root
            open
            modal={onClose !== undefined}
            onOpenChange={(open) => {
                if (!open) onClose?.();
            }}
        >
            <MenuPrimitive.Trigger asChild>
                <span
                    aria-hidden
                    className="fixed size-0"
                    style={
                        at.right && submenu
                            ? { ...at, right: `calc(${at.right} + ${SUBMENU_WIDTH}px)` }
                            : at
                    }
                />
            </MenuPrimitive.Trigger>
            <MenuPrimitive.Portal>
                <MenuPrimitive.Content
                    aria-label={t(label)}
                    side="bottom"
                    align={at.right ? 'end' : 'start'}
                    sideOffset={0}
                    avoidCollisions={onClose !== undefined}
                    collisionPadding={8}
                    onCloseAutoFocus={(event) => event.preventDefault()}
                    data-slot="context-menu"
                    className={contextMenuVariants()}
                >
                    {menuRows(entries, submenu, { current: openSub, set: setOpenSub })}
                    {footer ? (
                        <div className="mt-1 border-t border-border px-2.5 pt-1.5 pb-[3px] text-2xs text-muted-foreground">
                            {t(footer)}
                        </div>
                    ) : null}
                </MenuPrimitive.Content>
            </MenuPrimitive.Portal>
        </MenuPrimitive.Root>
    );
}

function ContextMenuSheet({
    title,
    entries,
    onClose,
}: {
    title: string;
    entries: ContextMenuEntry[];
    onClose?: () => void;
}) {
    const [openRow, setOpenRow] = useState<string | null>(null);
    return (
        <DialogPrimitive.Root
            open
            onOpenChange={(open) => {
                if (!open) onClose?.();
            }}
        >
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay
                    data-pop="scrim"
                    className={overlayScrimVariants({ tone: 'light' })}
                />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    data-pop="sheet"
                    className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 rounded-t-[18px] border-t border-border bg-card px-2 pt-2 pb-3.5 text-base text-foreground shadow-[0_-10px_24px_-16px_rgb(0_0_0/0.3)] outline-none"
                >
                    <span className="h-1 w-9 flex-none rounded-xs bg-border-strong" />
                    <DialogPrimitive.Title className="px-3 pt-1 pb-2 text-label font-normal text-muted-foreground">
                        {t(title)}
                    </DialogPrimitive.Title>
                    <div role="menu" className="grid content-start p-[5px]">
                        {sheetRows(entries, { key: openRow, set: setOpenRow })}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function PhotoStage({ label }: { label: string }) {
    return (
        <div className="grid flex-1 place-items-center bg-[#1d2126]">
            <div
                role="img"
                aria-label={t(label)}
                className="aspect-[4/3] w-[52%] rounded-sm bg-[linear-gradient(135deg,#3a6f5c,#c9b37e_60%,#6b4f2f)] shadow-[0_8px_30px_rgb(0_0_0/0.4)] outline outline-offset-[-40px] outline-white outline-dashed"
            />
        </div>
    );
}

export {
    ContextMenuPanel,
    ContextMenuSheet,
    GuideStep,
    NoticeBar,
    OverlayCallout,
    OverlayDialog,
    OverlayField,
    OverlayIconNote,
    OverlayInput,
    OverlayLayout,
    OverlayPills,
    OverlaySegments,
    OverlaySwitch,
    OverlayText,
    PhotoStage,
    ShareLinkPreview,
    ShortcutGroup,
    ShortcutRow,
    Toast,
    ToastStack,
    TourCard,
};
