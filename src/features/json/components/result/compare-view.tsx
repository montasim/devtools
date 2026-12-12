import {
    ArrowRight02Icon,
    CheckmarkCircle02Icon,
    CursorPointer02Icon,
    Delete02Icon,
    Edit02Icon,
    PlusSignIcon,
    Sorting01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import {
    type Change,
    type ChangeKind,
    formatJson,
    highlight,
    type Json,
    type Language,
} from '../../engine';
import { Centered } from './states';

const KIND: Record<ChangeKind, { label: string; icon: IconSvgElement; chip: string; bar: string }> =
    {
        added: {
            label: 'Added',
            icon: PlusSignIcon,
            chip: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
            bar: 'border-l-brand-500',
        },
        removed: {
            label: 'Removed',
            icon: Delete02Icon,
            chip: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
            bar: 'border-l-rose-500',
        },
        changed: {
            label: 'Changed',
            icon: Edit02Icon,
            chip: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
            bar: 'border-l-amber-500',
        },
        moved: {
            label: 'Reordered',
            icon: Sorting01Icon,
            chip: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
            bar: 'border-l-sky-500',
        },
    };
const KINDS = Object.keys(KIND) as ChangeKind[];

interface CompareViewProps {
    changes: Change[];
    a: Json;
    b: Json;
    view: 'list' | 'side';
    linesA: Map<string, number> | null;
    linesB: Map<string, number> | null;
    /** Jump both editors to the lines of a difference. */
    onReveal?: (lineA?: number, lineB?: number) => void;
    /**
     * Which kind of difference to show. When given, the parent owns the filter and shows the summary chips
     * itself (the workspace puts them in the result header); otherwise they sit above the list.
     */
    filter?: ChangeKind | null;
    /** Side by side: wrap long lines inside each column. */
    wrap?: boolean;
    /** Side by side shows these texts (e.g. formatted XML) instead of the data as JSON. */
    sides?: Sides;
}

const countKinds = (changes: Change[]) =>
    changes.reduce<Partial<Record<ChangeKind, number>>>(
        (m, c) => ((m[c.kind] = (m[c.kind] ?? 0) + 1), m),
        {},
    );

interface DiffSummaryProps {
    changes: Change[];
    filter: ChangeKind | null;
    onFilterChange: (kind: ChangeKind | null) => void;
    className?: string;
}

/** "9 differences: + 5 added · 4 removed" — each chip shows only that kind (click again for all). */
export function DiffSummary({ changes, filter, onFilterChange, className }: DiffSummaryProps) {
    const counts = useMemo(() => countKinds(changes), [changes]);
    if (!changes.length) return null;
    return (
        <div className={cn('flex items-center gap-2 text-xs', className)}>
            <span className="mr-1 font-medium whitespace-nowrap text-slate-700 dark:text-slate-200">
                {changes.length} difference{changes.length > 1 ? 's' : ''}:
            </span>
            {KINDS.filter((k) => counts[k]).map((k) => (
                <button
                    key={k}
                    type="button"
                    aria-pressed={filter === k}
                    onClick={() => onFilterChange(filter === k ? null : k)}
                    title={`Show only ${KIND[k].label.toLowerCase()}`}
                    className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-medium whitespace-nowrap ring-1 ring-inset aria-pressed:ring-2',
                        KIND[k].chip,
                    )}
                >
                    <HugeiconsIcon icon={KIND[k].icon} size={12} />
                    {counts[k]} {KIND[k].label.toLowerCase()}
                </button>
            ))}
        </div>
    );
}

const Val = ({ v }: { v: unknown }) => (
    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">
        {JSON.stringify(v)}
    </code>
);

/** What a difference was and is now ("New value …", "Was …", "a → b"). */
export function ChangeDetail({ change: c }: { change: Change }) {
    if (c.kind === 'added')
        return (
            <>
                New value <Val v={c.to} />
            </>
        );
    if (c.kind === 'removed')
        return (
            <>
                Was <Val v={c.from} />
            </>
        );
    if (c.kind === 'moved') return <>Key order changed</>;
    return (
        <>
            <Val v={c.from} />{' '}
            <HugeiconsIcon
                icon={ArrowRight02Icon}
                size={14}
                className="mx-1 inline-block text-slate-400"
            />{' '}
            <Val v={c.to} />
        </>
    );
}

/** Coloured "Added / Removed / Changed / Reordered" label with its icon. */
export function ChangeKindLabel({ kind }: { kind: ChangeKind }) {
    return (
        <span className="inline-flex w-24 shrink-0 items-center gap-1.5 text-xs font-semibold">
            <HugeiconsIcon icon={KIND[kind].icon} size={12} />
            {KIND[kind].label}
        </span>
    );
}
export const changeBar = (kind: ChangeKind) => KIND[kind].bar;

export function CompareView({
    changes,
    a,
    b,
    view,
    linesA,
    linesB,
    onReveal,
    filter: outerFilter,
    wrap = false,
    sides,
}: CompareViewProps) {
    const [ownFilter, setOwnFilter] = useState<ChangeKind | null>(null);
    const [shown, setShown] = useState<string | null>(null);
    const summaryOutside = outerFilter !== undefined;
    const wanted = summaryOutside ? outerFilter : ownFilter;
    // A filter for a kind that no longer exists (after editing) shows everything again
    const filter = wanted && changes.some((c) => c.kind === wanted) ? wanted : null;

    if (!changes.length)
        return (
            <Centered icon={CheckmarkCircle02Icon} tone="brand" title="No differences">
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Both versions contain exactly the same data.
                </p>
            </Centered>
        );

    return (
        <div className="flex min-h-full flex-col">
            {!summaryOutside && (
                <DiffSummary
                    changes={changes}
                    filter={filter}
                    onFilterChange={setOwnFilter}
                    className="flex-wrap border-b border-slate-200 px-4 py-3 dark:border-white/10"
                />
            )}

            {view === 'list' ? (
                <ul>
                    {changes.map((c) => {
                        const lineA = c.kind === 'added' ? undefined : linesA?.get(c.path);
                        const lineB = c.kind === 'removed' ? undefined : linesB?.get(c.path);
                        const where = onReveal
                            ? [lineA && `A line ${lineA}`, lineB && `B line ${lineB}`]
                                  .filter(Boolean)
                                  .join(' · ')
                            : '';
                        const key = `${c.kind}${c.path}`;
                        const reveal = () => {
                            setShown(key);
                            onReveal?.(lineA, lineB);
                        };
                        return (
                            <li
                                key={key}
                                data-diff={filter && c.kind !== filter ? undefined : key}
                                hidden={!!filter && c.kind !== filter}
                                tabIndex={where ? 0 : undefined}
                                role={where ? 'button' : undefined}
                                title={where ? `Show in the editors (${where})` : undefined}
                                onClick={where ? reveal : undefined}
                                onKeyDown={(e) =>
                                    where &&
                                    (e.key === 'Enter' || e.key === ' ') &&
                                    (e.preventDefault(), reveal())
                                }
                                className={cn(
                                    'diff-row flex cursor-pointer flex-col gap-1 border-t border-l-4 border-t-slate-100 px-4 py-3 first:border-t-0 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none dark:border-t-white/5 dark:hover:bg-white/5 dark:focus-visible:bg-white/5',
                                    KIND[c.kind].bar,
                                    shown === key && 'is-shown',
                                )}
                            >
                                <span className="flex items-center gap-3">
                                    <ChangeKindLabel kind={c.kind} />
                                    <code
                                        className="min-w-0 truncate font-mono text-xs text-slate-900 dark:text-slate-100"
                                        title={c.path}
                                    >
                                        {c.path}
                                    </code>
                                    {where && (
                                        <span className="diff-where ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                                            <HugeiconsIcon icon={CursorPointer02Icon} size={11} />
                                            {where}
                                        </span>
                                    )}
                                </span>
                                <span className="min-w-0 pl-[6.75rem] text-sm break-all text-slate-600 dark:text-slate-300">
                                    <ChangeDetail change={c} />
                                </span>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <SideBySide a={a} b={b} wrap={wrap} sides={sides} />
            )}
        </div>
    );
}

interface ColumnProps {
    title: string;
    titleTone: string;
    lines: string[];
    other: Set<string>;
    tone: string;
    wrap: boolean;
    language: Language;
}

/** One side of Side by side: lines missing from the other side are tinted. */
function Column({ title, titleTone, lines, other, tone, wrap, language }: ColumnProps) {
    return (
        <div className="overflow-auto py-2">
            <p className={cn('px-3 pb-1 font-sans text-xs font-semibold', titleTone)}>{title}</p>
            {lines.map((l, i) => (
                <div
                    key={i}
                    // The first line of each changed block: what the strip's ↑ ↓ step through
                    data-diff={
                        !other.has(l) && (i === 0 || other.has(lines[i - 1])) ? i : undefined
                    }
                    className={cn('flex', !other.has(l) && tone)}
                >
                    {/* Wrapped lines would leave gaps in the numbering, so wrapping hides the numbers (as in the other results) */}
                    {!wrap && (
                        <span className="w-9 shrink-0 pr-2 text-right text-slate-400 select-none">
                            {i + 1}
                        </span>
                    )}
                    <span
                        className={cn(
                            'min-w-0',
                            wrap
                                ? 'px-3 whitespace-pre-wrap [overflow-wrap:anywhere]'
                                : 'pl-2 whitespace-pre',
                        )}
                        dangerouslySetInnerHTML={{ __html: highlight(l, language) }}
                    />
                </div>
            ))}
        </div>
    );
}

type Sides = { a: string; b: string; language: Language };

function SideBySide({ a, b, wrap, sides }: { a: Json; b: Json; wrap: boolean; sides?: Sides }) {
    // The documents as written in their own language (XML), or the data as formatted JSON
    const language = sides?.language ?? 'json';
    const fa = useMemo(() => (sides ? sides.a : formatJson(a, 2)).split('\n'), [a, sides]);
    const fb = useMemo(() => (sides ? sides.b : formatJson(b, 2)).split('\n'), [b, sides]);
    const inA = useMemo(() => new Set(fa), [fa]);
    const inB = useMemo(() => new Set(fb), [fb]);
    return (
        // flex-1: the columns stretch to the bottom of the result, so the divider runs all the way down
        <div className="grid flex-1 font-mono text-[12px] leading-6 md:grid-cols-2 md:divide-x md:divide-slate-200 dark:md:divide-white/10">
            <Column
                title="A · Original"
                titleTone="text-slate-700 dark:text-slate-200"
                lines={fa}
                other={inB}
                tone="bg-rose-50 dark:bg-rose-500/10"
                wrap={wrap}
                language={language}
            />
            <Column
                title="B · Changed"
                titleTone="text-brand-700 dark:text-brand-300"
                lines={fb}
                other={inA}
                tone="bg-brand-50 dark:bg-brand-500/10"
                wrap={wrap}
                language={language}
            />
        </div>
    );
}
