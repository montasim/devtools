import { Bookmark01Icon, DatabaseIcon, Link01Icon, ViewIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { type ReactNode, useEffect, useState } from 'react';

import { useNow } from '@/hooks/use-now';

import { cn } from '@/lib/utils';

import { fmtBytes } from '../format';

/** What browsers typically allow per site for local storage. */
const QUOTA = 5 * 1024 * 1024;
const DAY = 86_400_000;
const MUTED = 'text-slate-500 dark:text-slate-400';

export interface StatsLink {
    title: string | null;
    live: boolean;
    expiresAt: number | null;
    /** null while the views are loading from the server. */
    views: number | null;
}

interface LibraryStatsProps {
    saved: { createdAt: number }[];
    links: StatsLink[];
    storageBytes: number;
}

/** Counts up from 0 the first time the page opens (not on every change); respects reduced motion. */
function CountUp({ to }: { to: number }) {
    // Decided once, when the number first appears: later changes (delete, undo) update in place
    const [animates] = useState(
        () => to > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    const [progress, setProgress] = useState(animates ? 0 : 1);
    useEffect(() => {
        if (!animates) return;
        let raf = 0;
        let t0 = 0;
        const step = (t: number) => {
            t0 ||= t;
            const k = Math.min(1, (t - t0) / 700);
            setProgress(k);
            if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [animates]);
    return <>{Math.round(to * (1 - Math.pow(1 - progress, 3))).toLocaleString()}</>;
}

function Tile({
    icon,
    label,
    value,
    sub,
    tone = MUTED,
    children,
}: {
    icon: IconSvgElement;
    label: string;
    value: ReactNode;
    sub: string;
    tone?: string;
    children?: ReactNode;
}) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-soft dark:border-white/10 dark:bg-zinc-900">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <HugeiconsIcon icon={icon} size={14} />
                {label}
            </dt>
            <dd className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {value}
            </dd>
            <dd className={cn('mt-1 truncate text-xs', tone)}>{sub}</dd>
            {children}
        </div>
    );
}

/** At a glance: four numbers that matter for this library (tiles cascade in, the storage bar fills). */
export function LibraryStats({ saved, links, storageBytes }: LibraryStatsProps) {
    const now = useNow();
    const savedWeek = saved.filter((x) => x.createdAt >= now - 7 * DAY).length;
    const active = links.filter((l) => l.live);
    const soon = active.filter((l) => l.expiresAt != null && l.expiresAt - now < DAY).length;
    const expired = links.length - active.length;
    const viewsLoaded = links.every((l) => l.views != null);
    const views = links.reduce((n, l) => n + (l.views ?? 0), 0);
    const top = [...active].sort((a, b) => (b.views ?? 0) - (a.views ?? 0))[0];
    const pct = Math.min(100, (storageBytes / QUOTA) * 100);

    return (
        <dl
            className="lib-stats mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"
            aria-label="Library at a glance"
        >
            <Tile
                icon={Bookmark01Icon}
                label="Saved items"
                value={<CountUp to={saved.length} />}
                sub={savedWeek ? `+${savedWeek} this week` : 'None added this week'}
            />
            <Tile
                icon={Link01Icon}
                label="Active links"
                value={<CountUp to={active.length} />}
                sub={
                    soon
                        ? `${soon} expire${soon === 1 ? 's' : ''} within 24 h`
                        : expired
                          ? `${expired} expired`
                          : 'All links are live'
                }
                tone={soon ? 'text-amber-700 dark:text-amber-400' : MUTED}
            />
            <Tile
                icon={ViewIcon}
                label="Link views"
                value={
                    viewsLoaded ? (
                        <CountUp to={views} />
                    ) : (
                        <span className="sk inline-block h-7 w-10 align-middle" />
                    )
                }
                sub={
                    top?.views ? `Most viewed: ${top.title ?? 'an untitled link'}` : 'No views yet'
                }
            />
            <Tile
                icon={DatabaseIcon}
                label="Storage used"
                value={fmtBytes(storageBytes)}
                sub={`${pct < 1 ? '<1' : Math.round(pct)}% of about 5 MB on this device`}
            >
                <div
                    className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
                    role="progressbar"
                    aria-label="Storage used"
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                >
                    <span
                        className={cn(
                            'stat-bar block h-full rounded-full',
                            pct > 80 ? 'bg-amber-500' : 'bg-brand-500',
                        )}
                        style={{ width: `${Math.max(pct, 1.5)}%` }}
                    />
                </div>
            </Tile>
        </dl>
    );
}
