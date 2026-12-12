import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

export interface SegmentedItem<T extends string> {
    value: T;
    label: ReactNode;
    icon?: ReactNode;
    title?: string;
    /** Small count bubble after the label (library tabs: Saved 3). */
    count?: number;
}

/**
 * The prototype's segmented controls, one look per place (`setupPill` + `data-pill` in the prototype):
 * - `spec`    — the design spec's segmented switch (`.seg`): 32px, outlined, divided, brand tint
 * - `options` — result-header switches: Indent 2 · 4 · Tab, Schema mode, List · Side by side
 * - `mode`    — toolbar Workspace · Compare switch
 * - `tabs`    — full-width tab strips: Input · Result (add `border border-slate-200 dark:border-white/10`),
 *               Import from (Your computer · From a URL)
 * - `chips`   — toolbar task chips (Format, Minify, …) with the brand highlight
 * - `library` — My library sections (Saved · Shared links · Recent)
 */
export type SegmentedVariant = 'spec' | 'options' | 'mode' | 'tabs' | 'chips' | 'library';

const LOOKS: Record<
    SegmentedVariant,
    { host: string; pill: string; item: string; idle: string; active: string; icon: string }
> = {
    spec: {
        host: 'inline-flex h-8 overflow-hidden rounded-lg border border-line-strong text-[13px] [&>button+button]:border-l [&>button+button]:border-line-strong',
        pill: 'bg-brand-soft',
        item: 'flex h-full items-center gap-1 px-[9px] text-[12.5px]',
        idle: 'text-subtle hover:text-ink',
        active: 'font-semibold text-brand-ink',
        icon: '[&_svg]:size-[17px]',
    },
    options: {
        host: 'inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-white/10 dark:bg-white/5',
        pill: 'rounded-md bg-white shadow-xs dark:bg-zinc-700',
        // 32px tall, like the action buttons beside it
        item: 'rounded-md px-2 py-[5px] font-medium',
        idle: 'text-slate-600 dark:text-slate-400',
        active: 'text-slate-900 dark:text-white',
        icon: '[&_svg]:size-3.5',
    },
    mode: {
        host: 'flex shrink-0 rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-white/5',
        pill: 'rounded-md bg-white shadow-xs dark:bg-zinc-800',
        item: 'flex items-center gap-1.5 rounded-md px-2.5 py-1.5',
        idle: 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
        active: 'font-medium text-slate-900 dark:text-white',
        icon: '[&_svg]:size-3.5',
    },
    tabs: {
        host: 'flex rounded-lg bg-slate-100 p-1 text-sm dark:bg-white/5',
        pill: 'rounded-md bg-white shadow-xs dark:bg-zinc-800',
        item: 'flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 font-medium',
        idle: 'text-slate-600 dark:text-slate-400',
        active: 'text-slate-900 dark:text-white',
        icon: '[&_svg]:size-3.5',
    },
    chips: {
        host: 'no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto',
        pill: 'rounded-lg bg-brand-50 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:ring-brand-500/30',
        item: 'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs',
        idle: 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white',
        active: 'font-semibold text-brand-700 dark:text-brand-300',
        icon: '[&_svg]:size-3.5',
    },
    library: {
        host: 'no-scrollbar flex overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 text-sm dark:border-white/10 dark:bg-zinc-900',
        pill: 'rounded-md bg-brand-50 dark:bg-brand-500/10',
        item: 'inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-medium whitespace-nowrap',
        idle: 'text-slate-600 dark:text-slate-400',
        active: 'text-brand-700 dark:text-brand-300',
        icon: '[&_svg]:size-3.5',
    },
};

interface SegmentedProps<T extends string> {
    items: SegmentedItem<T>[];
    value: T | null;
    onChange: (value: T) => void;
    ariaLabel: string;
    /** Which prototype control this is (see above). Defaults to `options` for `size="sm"`, else `mode`. */
    variant?: SegmentedVariant;
    /** @deprecated use `variant`; `sm` maps to `options`. */
    size?: 'sm' | 'md';
    className?: string;
    /** Extra classes for the sliding highlight. */
    pillClassName?: string;
    itemClassName?: string;
    activeItemClassName?: string;
}

/**
 * A row of options with one highlight that glides to the active option (prototype `setupPill`):
 * placed instantly on first paint and on resize, glides (380ms ease-out-quint) when the value changes.
 * Built on a radiogroup for keyboard and screen readers.
 */
export function Segmented<T extends string>({
    items,
    value,
    onChange,
    ariaLabel,
    variant,
    size,
    className,
    pillClassName,
    itemClassName,
    activeItemClassName,
}: SegmentedProps<T>) {
    const look = LOOKS[variant ?? (size === 'sm' ? 'options' : 'mode')];
    const hostRef = useRef<HTMLDivElement>(null);
    const pillRef = useRef<HTMLSpanElement>(null);
    const last = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
    const itemsKey = items.map((it) => `${it.value}:${it.count ?? ''}`).join('|');

    useLayoutEffect(() => {
        const host = hostRef.current;
        const pill = pillRef.current;
        if (!host || !pill) return;
        const place = (instant: boolean) => {
            const act = host.querySelector<HTMLElement>('[aria-checked="true"]');
            if (!act || act.offsetParent === null) {
                pill.style.opacity = '0';
                return;
            }
            const r = {
                x: act.offsetLeft,
                y: act.offsetTop,
                w: act.offsetWidth,
                h: act.offsetHeight,
            };
            const prev = last.current;
            if (
                prev &&
                prev.x === r.x &&
                prev.y === r.y &&
                prev.w === r.w &&
                prev.h === r.h &&
                pill.style.opacity === '1'
            )
                return;
            const snap = instant || !prev || pill.style.opacity !== '1';
            if (snap) pill.style.transition = 'none';
            pill.style.opacity = '1';
            pill.style.width = `${r.w}px`;
            pill.style.height = `${r.h}px`;
            pill.style.transform = `translate(${r.x}px, ${r.y}px)`;
            if (snap) {
                void pill.offsetWidth; // commit the jump before transitions come back
                pill.style.transition = '';
            }
            last.current = r;
        };
        place(false);
        const ro = new ResizeObserver(() => place(true));
        ro.observe(host);
        return () => ro.disconnect();
    }, [value, itemsKey]);

    const onKeyDown = (e: KeyboardEvent) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const i = items.findIndex((it) => it.value === value);
        const next = items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
        onChange(next.value);
        hostRef.current?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
    };

    return (
        <div
            ref={hostRef}
            role="radiogroup"
            aria-label={ariaLabel}
            onKeyDown={onKeyDown}
            className={cn('relative isolate', look.host, className)}
        >
            <span
                ref={pillRef}
                aria-hidden
                className={cn(
                    'pointer-events-none absolute top-0 left-0 -z-10 opacity-0 motion-safe:transition-[transform,width,height,opacity] motion-safe:duration-[380ms,380ms,380ms,200ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]',
                    look.pill,
                    pillClassName,
                )}
            />
            {items.map((it) => {
                const active = it.value === value;
                return (
                    <button
                        key={it.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-value={it.value}
                        tabIndex={active || (value === null && it === items[0]) ? 0 : -1}
                        title={it.title}
                        onClick={() => onChange(it.value)}
                        className={cn(
                            'focus-visible:outline-2 focus-visible:outline-brand-500',
                            look.item,
                            look.icon,
                            active ? cn(look.active, activeItemClassName) : look.idle,
                            itemClassName,
                        )}
                    >
                        {it.icon}
                        {it.label}
                        {it.count != null && (
                            <span className="rounded-full bg-slate-100 px-1.5 text-[11px] dark:bg-white/10">
                                {it.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
