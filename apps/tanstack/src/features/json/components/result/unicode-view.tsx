import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { cn } from '@/lib/utils';

import type { UnicodeEntry } from '../../engine/encode';
import { CopyChip } from './cards-view';
import { useVirtualRows } from './use-virtual-rows';

const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;

/**
 * Characters with their name and codes, as cards 1–4 to a row (by the list's width); open one to copy
 * it as HTML, CSS, JavaScript or UTF-8. Only the rows in view are on the page; opened cards are
 * measured so the list keeps its place.
 */
export function UnicodeView({ entries, empty }: { entries: UnicodeEntry[]; empty: string }) {
    // Reads the virtualizer while rendering: React Compiler must not memoize this component (stale rows)
    'use no memo';
    const [open, setOpen] = useState<number | null>(null);
    const [cols, setCols] = useState(1);
    const rowCount = Math.ceil(entries.length / cols);
    const { ref, virtualizer, width } = useVirtualRows({
        count: rowCount,
        estimateSize: () => 70,
        getItemKey: (i) => `${entries[i * cols]?.codepoint}-${i}-${cols}`,
    });
    // Columns follow the width (adjusting state while rendering, not in an effect)
    const fit = width >= 1300 ? 4 : width >= 1000 ? 3 : width >= 600 ? 2 : 1;
    if (width && fit !== cols) setCols(fit);

    if (!entries.length)
        return (
            <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">{empty}</p>
        );
    const margin = virtualizer.options.scrollMargin;
    return (
        <div className="p-4">
            <div ref={ref} className="relative" style={{ height: virtualizer.getTotalSize() }}>
                {virtualizer.getVirtualItems().map((v) => (
                    <ul
                        key={v.key}
                        data-index={v.index}
                        ref={virtualizer.measureElement}
                        className="absolute inset-x-0 top-0 grid items-start gap-3 pb-3"
                        style={{
                            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                            transform: `translateY(${v.start - margin}px)`,
                        }}
                    >
                        {entries.slice(v.index * cols, v.index * cols + cols).map((e, j) => {
                            const i = v.index * cols + j;
                            return (
                                <li
                                    key={`${e.codepoint}-${i}`}
                                    className="min-w-0 rounded-xl border border-slate-200 dark:border-white/10"
                                >
                                    <UnicodeRow
                                        entry={e}
                                        open={open === i}
                                        onToggle={() => setOpen(open === i ? null : i)}
                                    />
                                </li>
                            );
                        })}
                    </ul>
                ))}
            </div>
        </div>
    );
}

function UnicodeRow({
    entry: e,
    open,
    onToggle,
}: {
    entry: UnicodeEntry;
    open: boolean;
    onToggle: () => void;
}) {
    return (
        <>
            <div className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-50 text-xl dark:bg-white/5">
                    {e.codepoint >= 0x20 ? e.char : '·'}
                </span>
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={onToggle}
                    // Narrow cards may cut long names short: the full name shows on hover
                    title={`${e.name} · ${hex(e.codepoint)} · ${e.category} · ${e.block}`}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-800 dark:text-slate-100">
                            {e.name}
                        </span>
                        <span className="block truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                            {hex(e.codepoint)} · {e.category} · {e.block}
                        </span>
                    </span>
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={14}
                        className={cn(
                            'shrink-0 text-slate-400 transition-transform',
                            open && 'rotate-180',
                        )}
                    />
                </button>
                <CopyChip text={e.char} what={`${e.name} (${hex(e.codepoint)})`} iconOnly />
            </div>
            {open && (
                <dl className="grid grid-cols-1 gap-2 border-t border-slate-100 p-3 dark:border-white/5">
                    {(
                        [
                            ['HTML decimal', e.htmlDecimal],
                            ['HTML hex', e.htmlHex],
                            ['CSS', e.css],
                            ['JavaScript', e.js],
                            ['UTF-8 bytes', e.utf8Bytes],
                            ['Code point', String(e.codepoint)],
                        ] as const
                    ).map(([label, value]) => (
                        <div
                            key={label}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10"
                        >
                            <dt className="w-24 shrink-0 text-xs text-slate-500 dark:text-slate-400">
                                {label}
                            </dt>
                            <dd className="min-w-0 flex-1 truncate font-mono text-xs">{value}</dd>
                            <CopyChip text={value} what={label} className="h-6" />
                        </div>
                    ))}
                </dl>
            )}
        </>
    );
}
