import {
    Alert02Icon,
    AlertCircleIcon,
    ArrowDown01Icon,
    ArrowUp01Icon,
    CloudUploadIcon,
    Link01Icon,
    MoreHorizontalIcon,
    PanelRightIcon,
    Cancel01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { type ReactNode, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/feedback';
import { usePhone, useTablet } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

/**
 * The spec's workspace modes are built from these regions (§3 of the plan): a tool rail, an options
 * strip, the canvas, an inspector and a status bar. On phones the rail moves to the bottom and the
 * options and inspector to a sheet above it; on tablets the inspector slides over the canvas.
 */

export type RailItem = {
    id: string;
    label: string;
    icon: IconSvgElement;
    /** A dot: this tool has changes. */
    changed?: boolean;
    /** Shown in the tooltip ("Crop · C"). */
    shortcut?: string;
};

function RailButton({
    item,
    on,
    phone,
    onPick,
}: {
    item: RailItem;
    on: boolean;
    phone?: boolean;
    onPick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={on}
            title={item.shortcut ? `${item.label} · ${item.shortcut}` : item.label}
            aria-label={phone ? undefined : item.label}
            onClick={onPick}
            className={cn(
                'relative flex shrink-0 items-center justify-center rounded-[9px] text-subtle transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-[19px]',
                phone
                    ? 'h-[50px] min-w-[46px] flex-col gap-[3px] px-1 text-[10.5px]'
                    : 'size-[38px]',
                on && 'bg-brand-soft text-brand-ink hover:bg-brand-soft hover:text-brand-ink',
            )}
        >
            <HugeiconsIcon icon={item.icon} />
            {phone && <span>{item.label}</span>}
            {item.changed && (
                <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand" />
            )}
        </button>
    );
}

/** The 52 px tool column (`.rail`); on phones the bottom bar (`.brail`), six tools and More. */
function Rail({
    items,
    value,
    onPick,
    phone,
}: {
    items: RailItem[];
    value: string;
    onPick: (id: string) => void;
    phone?: boolean;
}) {
    const [more, setMore] = useState(false);
    if (!phone)
        return (
            <nav
                aria-label="Tools"
                className="no-scrollbar flex w-[52px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-line py-2"
            >
                {items.map((item) => (
                    <RailButton
                        key={item.id}
                        item={item}
                        on={item.id === value}
                        onPick={() => onPick(item.id)}
                    />
                ))}
            </nav>
        );
    const shown = more || items.length <= 6 ? items : items.slice(0, 5);
    return (
        <nav
            aria-label="Tools"
            className={cn(
                'flex shrink-0 items-center justify-around border-t border-line bg-surface px-1',
                more ? 'flex-wrap py-1' : 'h-[60px]',
            )}
        >
            {shown.map((item) => (
                <RailButton
                    key={item.id}
                    phone
                    item={item}
                    on={item.id === value}
                    onPick={() => {
                        setMore(false);
                        onPick(item.id);
                    }}
                />
            ))}
            {items.length > 6 && !more && (
                <RailButton
                    phone
                    item={{ id: 'more', label: 'More', icon: MoreHorizontalIcon }}
                    on={false}
                    onPick={() => setMore(true)}
                />
            )}
        </nav>
    );
}

/** The selected tool's settings, one strip above the canvas that wraps rather than scrolls (`.opt`). */
export function OptionsStrip({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div
            data-slot="options-strip"
            className={cn(
                'flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-line px-3 py-[7px] text-[12.5px] text-subtle [&_b]:text-[13px] [&_b]:text-ink',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** A labelled control in a strip (`.f`): the label, then the control. */
export function StripField({ label, children }: { label: ReactNode; children: ReactNode }) {
    return (
        <label className="inline-flex items-center gap-1.5">
            {label}
            {children}
        </label>
    );
}

/** A labelled control in the inspector (`.fl`): the label above. */
export function InspectorField({ label, children }: { label: ReactNode; children: ReactNode }) {
    return (
        <label className="grid gap-1">
            <span className="text-xs text-subtle">{label}</span>
            {children}
        </label>
    );
}

/** The canvas (`.cvs`): the picture, page or video on the spec's canvas colour. */
export function Canvas({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div
            data-slot="canvas"
            className={cn(
                'relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-canvas',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** The 30 px status line under the canvas (`.st`); `StatusSpacer` pushes the rest right. */
export function StatusBar({ children }: { children: ReactNode }) {
    return (
        <div
            data-slot="status-bar"
            className="flex h-[30px] shrink-0 items-center gap-2.5 overflow-hidden border-t border-line px-3 text-xs whitespace-nowrap text-subtle"
        >
            {children}
        </div>
    );
}
export const StatusSpacer = () => <span className="flex-1" />;

/** A folding section of the inspector (`.sec`): a 38 px title row and its content. */
export function InspectorSection({
    title,
    children,
    open: initial = true,
}: {
    title: ReactNode;
    children: ReactNode;
    open?: boolean;
}) {
    const [open, setOpen] = useState(initial);
    return (
        <section className="border-b border-line">
            <h4 className="m-0">
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className="flex h-[38px] w-full items-center justify-between px-3.5 text-[12.5px] font-semibold text-ink [&>svg]:size-3.5 [&>svg]:text-subtle"
                >
                    {title}
                    <HugeiconsIcon icon={open ? ArrowUp01Icon : ArrowDown01Icon} />
                </button>
            </h4>
            {open && (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-2 px-3.5 pb-3 text-[12.5px]">
                    {children}
                </div>
            )}
        </section>
    );
}

/** A name and its value, value on the right (`.kv`). */
export function KeyValue({ name, children }: { name: ReactNode; children: ReactNode }) {
    return (
        <div className="flex justify-between gap-2.5 text-subtle">
            <span>{name}</span>
            <span className="min-w-0 text-right break-words text-ink tabular-nums">{children}</span>
        </div>
    );
}

export type HistoryStep = { label: string; icon?: IconSvgElement };

/** The steps taken so far (`.hist`); picking one goes back to it. The last is the current one. */
export function History({
    steps,
    current = steps.length - 1,
    onPick,
}: {
    steps: HistoryStep[];
    current?: number;
    onPick?: (index: number) => void;
}) {
    return (
        <ol className="grid">
            {steps.map((step, index) => (
                <li key={index}>
                    <button
                        type="button"
                        disabled={!onPick}
                        aria-current={index === current ? 'step' : undefined}
                        onClick={() => onPick?.(index)}
                        className={cn(
                            'flex h-[26px] w-full items-center gap-1.5 rounded-md px-2 text-left text-subtle enabled:hover:bg-surface-2 [&>svg]:size-[13px] [&>svg]:shrink-0',
                            index === current && 'bg-surface-2 font-semibold text-ink',
                            index > current && 'opacity-50',
                        )}
                    >
                        {step.icon && <HugeiconsIcon icon={step.icon} />}
                        <span className="truncate">{step.label}</span>
                    </button>
                </li>
            ))}
        </ol>
    );
}

/** A note over the canvas (`.ban`): error, warning or information, with one action. */
export function Banner({
    tone,
    title,
    children,
    action,
    onClose,
}: {
    tone: 'error' | 'warn' | 'info';
    title: ReactNode;
    children?: ReactNode;
    action?: ReactNode;
    onClose?: () => void;
}) {
    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={cn(
                'mx-3 mt-2.5 flex shrink-0 items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-[12.5px] [&>svg]:mt-px [&>svg]:size-[18px] [&>svg]:shrink-0',
                tone === 'error' && 'border-danger/30 bg-danger-soft text-danger',
                tone === 'warn' && 'border-warn/30 bg-warn-soft text-warn',
                tone === 'info' && 'border-line bg-surface-2 text-subtle',
            )}
        >
            <HugeiconsIcon
                icon={
                    tone === 'error' ? AlertCircleIcon : tone === 'warn' ? Alert02Icon : Link01Icon
                }
            />
            <div className="grid flex-1 gap-0.5">
                <b className="font-semibold">{title}</b>
                {children && <span>{children}</span>}
            </div>
            {action}
            {onClose && (
                <button type="button" aria-label="Dismiss" onClick={onClose}>
                    <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                </button>
            )}
        </div>
    );
}

/** Slow work over the canvas (`.skl` + `.prog`): what is happening, how far, and Cancel. */
export function WorkCard({
    title,
    detail,
    done,
    onCancel,
}: {
    title: ReactNode;
    detail?: ReactNode;
    /** 0 to 1; without it the bar runs on its own. */
    done?: number;
    onCancel?: () => void;
}) {
    return (
        <div className="absolute inset-0 z-[2] flex items-center justify-center bg-canvas/80">
            <div
                role="status"
                className="grid w-[min(300px,80%)] gap-2 rounded-xl border border-line bg-surface px-4 py-3.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/.3)]"
            >
                <b className="font-semibold">{title}</b>
                <Progress value={done ?? 0.5} className={cn(done == null && 'animate-pulse')} />
                {detail && <span className="text-xs text-subtle">{detail}</span>}
                {onCancel && (
                    <span>
                        <Button size="sm" onClick={onCancel}>
                            Cancel
                        </Button>
                    </span>
                )}
            </div>
        </div>
    );
}

/** Before a file (`.drop`): what to drop, the limits, Choose, and that paste works too. */
export function DropArea({
    icon = CloudUploadIcon,
    title,
    hint,
    button,
    accept,
    multiple,
    onFiles,
    paste = true,
}: {
    icon?: IconSvgElement;
    title: ReactNode;
    hint: ReactNode;
    button: string;
    accept?: string;
    multiple?: boolean;
    onFiles: (files: File[]) => void;
    /** Shows "or paste with Ctrl+V" (the page handles the paste). */
    paste?: boolean;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    return (
        <Canvas>
            <div
                onDragOver={(event) => {
                    if (!event.dataTransfer.types.includes('Files')) return;
                    event.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setOver(false);
                    onFiles([...event.dataTransfer.files]);
                }}
                className={cn(
                    'm-auto grid w-[min(460px,86%)] justify-items-center gap-2 rounded-2xl border-2 border-dashed border-line-strong bg-surface px-[22px] py-[30px] text-center transition-colors',
                    over && 'border-brand bg-brand-soft',
                )}
            >
                <HugeiconsIcon icon={icon} className="size-[30px] text-brand" />
                <span className="text-[15px] font-semibold text-ink">{title}</span>
                <p className="m-0 text-[12.5px] text-subtle">{hint}</p>
                <Button variant="solid" onClick={() => input.current?.click()}>
                    <HugeiconsIcon icon={CloudUploadIcon} />
                    {button}
                </Button>
                {paste && <p className="m-0 text-[12.5px] text-subtle">or paste with Ctrl+V</p>}
                <input
                    ref={input}
                    type="file"
                    hidden
                    accept={accept}
                    multiple={multiple}
                    onChange={(event) => {
                        onFiles([...(event.target.files ?? [])]);
                        event.target.value = '';
                    }}
                />
            </div>
        </Canvas>
    );
}

/**
 * A workspace mode: rail | (options, canvas, status) | inspector. Leave a region out and it is not
 * drawn. `sheet` names the phone sheet that holds the options and the inspector.
 */
export function ModeLayout({
    rail,
    railValue = '',
    onRail,
    options,
    inspector,
    status,
    sheet = 'Settings',
    children,
}: {
    rail?: RailItem[];
    railValue?: string;
    onRail?: (id: string) => void;
    options?: ReactNode;
    inspector?: ReactNode;
    status?: ReactNode;
    sheet?: string;
    children: ReactNode;
}) {
    const phone = usePhone();
    const tablet = useTablet();
    const [inspectorOpen, setInspectorOpen] = useState(false);
    // Phone sheet: 0 closed (title only), 1 the options, 2 options and inspector
    const [height, setHeight] = useState(1);
    const pick = (id: string) => {
        // Tapping the selected tool again closes the sheet to show the whole canvas
        if (phone && id === railValue) setHeight(height ? 0 : 1);
        else {
            setHeight(1);
            onRail?.(id);
        }
    };
    const tabletToggle = tablet && inspector && (
        <Button
            variant={inspectorOpen ? 'selected' : 'ghost'}
            size="icon-sm"
            aria-label="Show the inspector"
            aria-pressed={inspectorOpen}
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className="ml-auto"
        >
            <HugeiconsIcon icon={PanelRightIcon} />
        </Button>
    );

    if (phone)
        return (
            <div data-mode className="flex min-h-0 flex-1 flex-col bg-surface">
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
                {(options || inspector) && (
                    <div className="flex max-h-[70%] shrink-0 flex-col rounded-t-[14px] border-t border-line bg-surface shadow-[0_-10px_24px_-14px_rgb(0_0_0/.3)]">
                        <button
                            type="button"
                            aria-label="Resize the settings sheet"
                            onClick={() => setHeight((height + 1) % 3)}
                            className="relative mx-auto mt-1.5 mb-0.5 block h-4 w-11 after:absolute after:inset-x-1 after:top-1.5 after:h-[5px] after:rounded-[3px] after:bg-line-strong"
                        />
                        <button
                            type="button"
                            onClick={() => setHeight(height ? 0 : 1)}
                            className={cn(
                                'flex items-center justify-between px-3.5 pb-1.5 font-semibold',
                                !height && 'font-medium text-subtle',
                            )}
                        >
                            {sheet}
                            <HugeiconsIcon
                                icon={height === 2 ? ArrowDown01Icon : ArrowUp01Icon}
                                className="size-4"
                            />
                        </button>
                        {height > 0 && (
                            <div className="min-h-0 overflow-y-auto">
                                {options && (
                                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-3.5 pb-2.5 text-[12.5px] text-subtle [&_b]:text-ink">
                                        {options}
                                    </div>
                                )}
                                {height === 2 && inspector && (
                                    <div className="border-t border-line">{inspector}</div>
                                )}
                            </div>
                        )}
                    </div>
                )}
                {rail && <Rail phone items={rail} value={railValue} onPick={pick} />}
            </div>
        );

    return (
        <div data-mode className="relative flex min-h-0 flex-1 bg-surface">
            {rail && <Rail items={rail} value={railValue} onPick={pick} />}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {(options || tabletToggle) && (
                    <OptionsStrip>
                        {options}
                        {tabletToggle}
                    </OptionsStrip>
                )}
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
                {status && <StatusBar>{status}</StatusBar>}
            </div>
            {inspector && (!tablet || inspectorOpen) && (
                <aside
                    aria-label="Inspector"
                    className={cn(
                        'flex w-[300px] shrink-0 flex-col overflow-y-auto border-l border-line bg-surface',
                        tablet &&
                            'absolute inset-y-0 right-0 z-[5] shadow-[-12px_0_32px_-12px_rgb(0_0_0/.25)]',
                    )}
                >
                    {inspector}
                </aside>
            )}
        </div>
    );
}
