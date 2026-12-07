import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { memo, useCallback, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useCopy } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

import type { Card } from '../../engine/encode';
import { NoMatches } from './states';

/** Copy, the same size and style as the app's other action buttons; a tick shows for a moment after. */
export function CopyChip({
    text,
    what,
    className,
    iconOnly = true,
    disabled,
    label = 'Copy',
    variant = 'primary',
}: {
    text: string;
    what: string;
    /** Explicit action label for the tooltip and assistive technology. */
    label?: string;
    className?: string;
    /** Just the icon (tight cards); the tooltip and screen readers still say what it copies. */
    iconOnly?: boolean;
    disabled?: boolean;
    variant?: 'primary' | 'ghost';
}) {
    const { copy, copied: done } = useCopy();
    const actionLabel = label === 'Copy' ? `Copy ${what}` : label;
    return (
        <Button
            variant={variant}
            size={iconOnly ? 'icon-sm' : 'sm'}
            title={actionLabel}
            aria-label={actionLabel}
            disabled={disabled}
            onClick={() => void copy(text, what)}
            className={cn(
                !iconOnly && 'px-3',
                done && (variant === 'ghost' ? 'text-brand-700 dark:text-brand-300' : 'copied'),
                className,
            )}
        >
            <HugeiconsIcon key={String(done)} icon={done ? Tick02Icon : Copy01Icon} size={14} />
            {!iconOnly && <span>{done ? 'Copied' : label}</span>}
        </Button>
    );
}

/**
 * How wide a line of text art renders, in px. Measured with the card's own font (11px monospace) on a
 * canvas, which falls back to the same fonts the page does — braille and block characters can be twice
 * as wide as letters, so a fixed width per character isn't enough. 0 on the server.
 */
let ruler: CanvasRenderingContext2D | null = null;
function artWidth(line: string): number {
    if (typeof document === 'undefined') return 0;
    if (!ruler) {
        ruler = document.createElement('canvas').getContext('2d');
        if (!ruler) return 0;
        ruler.font = "11px 'JetBrains Mono', ui-monospace, monospace";
    }
    return ruler.measureText(line).width;
}

/**
 * Named results, each with its own Copy: every Fancy / Leet / Text art style of your text (list), or
 * every style's chart or preview (grid), 1–3 to a row.
 *
 * Built once rather than virtualized: many fancy styles are emoji-style glyphs (🅰, 🄰…), which the
 * browser redraws whenever they re-enter the page — removing off-screen cards caused 2-second stalls.
 * At most ~110 cards, so keeping them all is cheap; each card is memoised.
 */
export function CardsView({
    cards,
    layout,
    empty,
}: {
    cards: Card[];
    layout: 'list' | 'grid';
    empty: string;
}) {
    // Styles of your text sit up to 3 to a row; text art needs room, so at most 2 — and only one when
    // its widest line wouldn't fit in half the width (no sideways scrolling in every card)
    const art = cards.some((c) => c.art);
    const widest = useMemo(
        () => (art ? Math.max(0, ...cards.flatMap((c) => c.text.split('\n').map(artWidth))) : 0),
        [art, cards],
    );
    const [width, setWidth] = useState(0);
    const measure = useCallback((el: HTMLUListElement | null) => {
        if (!el) return;
        const ro = new ResizeObserver(() => setWidth(el.clientWidth));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    // Half the grid (minus its padding and gap), against the widest art plus the card's padding and border
    const half = (width - 32 - 12) / 2;
    const artFitsTwo = !width || widest + 26 <= half;
    if (!cards.length) return <NoMatches>{empty}</NoMatches>;
    return (
        <ul
            ref={measure}
            className={cn(
                'grid grid-cols-1 gap-3 p-4',
                art && artFitsTwo && 'md:grid-cols-2',
                !art && (width >= 780 ? 'grid-cols-3' : width >= 520 && 'grid-cols-2'),
                // Charts vary in height: each card keeps its own; same-size style results line up
                layout === 'grid' ? 'items-start' : 'items-stretch',
            )}
        >
            {cards.map((c) => (
                <StyleCard key={c.id} card={c} />
            ))}
        </ul>
    );
}

/** One card. Memoised: a new filter or text only rebuilds the cards whose content changed. */
const StyleCard = memo(function StyleCard({ card: c }: { card: Card }) {
    return (
        <li className="min-w-0 rounded-xl border border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-3 border-b border-slate-100 px-3 py-2 dark:border-white/5">
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {c.name}
                    </p>
                    {c.description && (
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {c.description}
                        </p>
                    )}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">
                    {c.group}
                </span>
                <CopyChip text={c.text} what={c.name} />
            </div>
            {c.chart ? (
                <div className="flex flex-wrap gap-1 p-3 font-mono text-sm">
                    {c.chart.map(([from, to]) => (
                        <span
                            key={from}
                            title={`${from} → ${to}`}
                            className="inline-flex min-w-9 flex-col items-center rounded-md bg-slate-50 px-1.5 py-0.5 dark:bg-white/5"
                        >
                            <span className="text-[10px] text-slate-400">{from}</span>
                            <span className="text-slate-800 dark:text-slate-100">{to}</span>
                        </span>
                    ))}
                </div>
            ) : (
                <div className="overflow-x-auto px-3 py-2.5">
                    <pre
                        className={cn(
                            'font-mono text-slate-800 dark:text-slate-100',
                            c.art
                                ? 'text-[11px] leading-tight whitespace-pre'
                                : 'text-base break-words whitespace-pre-wrap',
                        )}
                    >
                        {c.text || ' '}
                    </pre>
                </div>
            )}
        </li>
    );
});
