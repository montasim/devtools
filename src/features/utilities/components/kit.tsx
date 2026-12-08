import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { type KeyboardEvent, useId, type ReactNode } from 'react';

import { BOX, FIELD } from '@/features/json/components/quick-input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { Report, ReportCard } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

/*
 * Small shared pieces of the generator, converter and reference pages. Everything else comes from
 * the security kit (Card, Bar, BarSelect, Panel, SPLIT, Empty, Motion…), so all pages match.
 */

export interface ValueRow {
    label: string;
    value: string;
    /** A note under the label (a unit's name, "Selected"…). */
    detail?: string;
    /** The row the input is in: tinted. */
    current?: boolean;
    /** Proportional font for words (relative time, descriptions); monospace otherwise. */
    plain?: boolean;
    /** Changes on its own ("10 seconds ago"): only the numbers that change move, and it isn't announced. */
    ticking?: boolean;
}

/** A ticking value: its words stay put, each number that changed rises in. */
function TickingValue({ value }: { value: string }) {
    return value.split(/(\d+)/).map((part, i) =>
        /^\d+$/.test(part) ? (
            <span key={`${i}:${part}`} className="sec-swap inline-block tabular-nums">
                {part}
            </span>
        ) : (
            part
        ),
    );
}

/** Converted or generated values, one per row: name on the left, the value, and its Copy. */
export function ValueRows({
    rows,
    className,
    narrow = false,
}: {
    rows: ValueRow[];
    className?: string;
    /** A side panel: a slimmer name column. */
    narrow?: boolean;
}) {
    return (
        <ul
            aria-live="polite"
            className={cn('sec-cascade divide-y divide-slate-200 dark:divide-white/10', className)}
        >
            {rows.map((r) => (
                <li
                    key={r.label}
                    className={cn(
                        'sec-row flex min-w-0 items-center gap-4 px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]',
                        r.current && 'bg-brand-50/60 dark:bg-brand-500/[0.06]',
                    )}
                >
                    <div className={narrow ? 'w-24 shrink-0' : 'w-36 shrink-0 sm:w-44'}>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                            {r.label}
                        </p>
                        {r.detail && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">{r.detail}</p>
                        )}
                    </div>
                    <p
                        // A new value rises in; a ticking one keeps its words and moves its numbers
                        key={r.ticking ? r.value.replace(/\d+/g, '#') : r.value}
                        aria-live={r.ticking ? 'off' : undefined}
                        className={cn(
                            'sec-swap min-w-0 flex-1 text-sm break-all text-slate-900 dark:text-white',
                            r.plain ? 'font-sans' : 'font-mono',
                        )}
                    >
                        {r.ticking ? <TickingValue value={r.value} /> : r.value}
                    </p>
                    <CopyChip text={r.value} what={r.label} iconOnly />
                </li>
            ))}
        </ul>
    );
}

/** What Save, Share, Download, Email and Work with AI get from a list of rows. */
export function rowsReport(rows: ValueRow[], heading?: string): Report {
    const cards: ReportCard[] = rows.map(({ label, value, detail }) => ({
        label,
        text: value,
        ...(detail && { detail }),
    }));
    return {
        cards,
        text: [
            ...(heading ? [heading, ''] : []),
            ...rows.map(({ label, value }) => `${label}: ${value}`),
        ].join('\n'),
    };
}

/** What is wrong with a field's input, in red right under it (nothing when it's fine). */
export function FieldError({
    id,
    message,
    className,
}: {
    id?: string;
    message?: string;
    className?: string;
}) {
    if (!message) return null;
    return (
        <p
            id={id}
            role="alert"
            className={cn('sec-swap px-0.5 text-xs text-rose-500 dark:text-rose-400', className)}
        >
            {message}
        </p>
    );
}

/** A typed field for a Bar: the same tinted box as search, with an icon. */
export function TextBox({
    label,
    value,
    onChange,
    placeholder,
    icon,
    className,
    mono = false,
    type = 'text',
    onEnter,
    invalid,
    multiline = false,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    icon: IconSvgElement;
    className?: string;
    mono?: boolean;
    type?: 'text' | 'url' | 'search' | 'datetime-local' | 'date';
    onEnter?: () => void;
    /** Shown in red at the end of the box (what is wrong with the input). */
    invalid?: string;
    /** A text area that wraps and grows (long links); Enter still submits, line breaks are dropped. */
    multiline?: boolean;
}) {
    const onKeyDown = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
        }
    };
    const errorId = useId();
    return (
        // The box, and under it what is wrong with the input; sizing classes go on the pair
        <div
            className={cn('flex min-w-0 flex-1 basis-full flex-col gap-1 sm:basis-auto', className)}
        >
            <label
                className={cn(
                    BOX,
                    'w-full flex-none basis-auto sm:basis-auto',
                    multiline ? 'items-start py-1.5' : 'items-center',
                    invalid && 'border-rose-300 dark:border-rose-500/40',
                )}
            >
                <HugeiconsIcon
                    icon={icon}
                    size={16}
                    className={cn('shrink-0 text-slate-400', multiline && 'mt-0.5')}
                />
                {multiline ? (
                    <textarea
                        aria-label={label}
                        aria-invalid={!!invalid}
                        aria-describedby={invalid ? errorId : undefined}
                        value={value}
                        placeholder={placeholder}
                        spellCheck={false}
                        autoComplete="off"
                        rows={2}
                        onChange={(e) => onChange(e.target.value.replace(/\s*[\r\n]+\s*/g, ''))}
                        onKeyDown={onKeyDown}
                        className={cn(
                            FIELD,
                            'max-h-32 min-h-10 resize-none leading-5 break-all [field-sizing:content]',
                            mono && 'font-mono',
                        )}
                    />
                ) : (
                    <input
                        aria-label={label}
                        aria-invalid={!!invalid}
                        aria-describedby={invalid ? errorId : undefined}
                        type={type}
                        value={value}
                        placeholder={placeholder}
                        spellCheck={false}
                        autoComplete="off"
                        onChange={(e) => onChange(e.target.value)}
                        onKeyDown={onKeyDown}
                        className={cn(FIELD, 'h-[30px]', mono && 'font-mono')}
                    />
                )}
            </label>
            <FieldError id={errorId} message={invalid} />
        </div>
    );
}

/** A small number field for a Bar (root font size, viewport width…): label, then a 32px box. */
export function NumberField({
    label,
    value,
    onChange,
    min,
    max,
    step,
    width = 'w-20',
    suffix,
    placeholder,
    ariaLabel,
}: {
    label: string;
    /** The name screen readers hear when the visible label is short or empty. */
    ariaLabel?: string;
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    step?: number;
    width?: string;
    suffix?: string;
    /** Shown while empty, e.g. the value used when the field is left blank. */
    placeholder?: string;
}) {
    const id = useId();
    return (
        <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <label htmlFor={id} className="whitespace-nowrap">
                {label}
            </label>
            <span className="relative flex items-center">
                <input
                    id={id}
                    type="number"
                    inputMode="decimal"
                    aria-label={ariaLabel}
                    value={Number.isFinite(value) ? value : ''}
                    min={min}
                    max={max}
                    step={step}
                    placeholder={placeholder}
                    onChange={(e) => onChange(e.target.valueAsNumber)}
                    className={cn(
                        'h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100',
                        suffix && 'pr-8',
                        width,
                    )}
                />
                {suffix && (
                    <span className="pointer-events-none absolute right-2.5 text-[11px] text-slate-400">
                        {suffix}
                    </span>
                )}
            </span>
        </span>
    );
}

/** Pill toggles for presets and quick picks (cron presets, CSS sizes, branch types…). */
export function Chips<T extends string>({
    label,
    items,
    value,
    onChange,
    className,
}: {
    label: string;
    items: readonly { value: T; label: ReactNode; title?: string }[];
    value: T | null;
    onChange: (value: T) => void;
    className?: string;
}) {
    return (
        <div role="group" aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
            {items.map((item) => (
                <button
                    key={item.value}
                    type="button"
                    title={item.title}
                    aria-pressed={value === item.value}
                    onClick={() => onChange(item.value)}
                    className="h-7 rounded-full border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5 dark:aria-pressed:border-brand-500/40 dark:aria-pressed:bg-brand-500/10 dark:aria-pressed:text-brand-300"
                >
                    {item.label}
                </button>
            ))}
        </div>
    );
}

/** A labelled section inside a card body (Next runs, Bit view…). */
export function Section({
    title,
    actions,
    children,
}: {
    title: string;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="border-t border-slate-200 first:border-t-0 dark:border-white/10">
            <div className="flex h-10 items-center gap-2 bg-slate-50 px-4 dark:bg-zinc-800/60">
                <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                    {title}
                </h3>
                {actions && <span className="ml-auto flex items-center gap-2">{actions}</span>}
            </div>
            {children}
        </section>
    );
}
