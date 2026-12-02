import {
    Cancel01Icon,
    Clock01Icon,
    LinkSquare02Icon,
    SquareLock02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { PaneButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ago, preview, shareUrl, until } from '@/features/library/format';
import type { LinkStat } from '@/features/library/hooks/use-link-stats';
import type { OwnedLink } from '@/features/library/model';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';

import { FORMAT, type ShareFormat } from '../format';
import { linkState } from './own-links';

const HOUR = 3_600_000;

function Badge({ format }: { format?: string }) {
    if (!format || !(format in FORMAT)) return null;
    return (
        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
            {FORMAT[format as ShareFormat].label}
        </span>
    );
}

export function Band({
    title,
    count,
    action,
}: {
    title: string;
    count: number;
    action?: ReactNode;
}) {
    return (
        <div className="sticky top-0 z-10 flex h-9 items-center gap-2 border-y border-slate-200 bg-slate-50/95 px-4 backdrop-blur first:border-t-0 dark:border-white/10 dark:bg-zinc-800/95">
            <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                {title}
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">{count}</span>
            {action && <span className="ml-auto">{action}</span>}
        </div>
    );
}

/** A live link: what it is, how often it was opened, how long it has left, and what to do with it. */
function LiveCard({
    link,
    views,
    onStop,
}: {
    link: OwnedLink;
    views?: number;
    onStop: () => void;
}) {
    const url = shareUrl(link.code);
    const now = useNow();
    const left = link.expiresAt == null ? null : link.expiresAt - now;
    return (
        <li className="sec-row px-3 py-1.5">
            <div className="rounded-lg border border-slate-200 p-3 transition-colors hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20">
                <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {preview(link.title ?? '') || 'Untitled'}
                    </span>
                    <Badge format={link.format} />
                    {link.protected && (
                        <HugeiconsIcon
                            icon={SquareLock02Icon}
                            size={13}
                            className="shrink-0 text-slate-400"
                            aria-label="Password"
                        />
                    )}
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    /{link.code}
                </p>
                <p className="mt-2 flex items-center gap-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                    <span className="flex items-center gap-1" title="Times the link was opened">
                        <HugeiconsIcon icon={ViewIcon} size={13} className="text-slate-400" />
                        {views ?? '…'} view{views === 1 ? '' : 's'}
                    </span>
                    <span
                        className={cn(
                            'flex items-center gap-1',
                            left != null && left < HOUR && 'text-amber-600 dark:text-amber-400',
                        )}
                        title={
                            link.expiresAt == null
                                ? 'This link never expires'
                                : `Stops working ${new Date(link.expiresAt).toLocaleString()}`
                        }
                    >
                        <HugeiconsIcon icon={Clock01Icon} size={13} className="opacity-70" />
                        {link.expiresAt == null
                            ? 'No expiry'
                            : `${until(link.expiresAt)?.replace(/^in /, '')} left`}
                    </span>
                    <span className="ml-auto text-slate-400">{ago(link.createdAt)}</span>
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                    <CopyChip text={url} what="link" label="Copy link" />
                    <Button asChild variant="outline" size="sm" aria-label="Open the link">
                        <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open the link"
                        >
                            <HugeiconsIcon icon={LinkSquare02Icon} size={14} />
                            Open
                        </a>
                    </Button>
                    <PaneButton
                        danger
                        className="ml-auto"
                        onClick={onStop}
                        title="Stop the link: it no longer opens"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} />
                        Stop
                    </PaneButton>
                </div>
            </div>
        </li>
    );
}

/** An ended link, kept quiet: its name and when it stopped working. */
function EndedRow({ link, stat }: { link: OwnedLink; stat?: LinkStat }) {
    const stopped = linkState(link, stat) === 'stopped';
    const when = stopped ? link.endedAt : (link.expiresAt ?? undefined);
    return (
        <li className="sec-row flex items-center gap-2 px-4 py-2 text-xs">
            <span className="min-w-0 truncate text-slate-500 dark:text-slate-400">
                {preview(link.title ?? '') || 'Untitled'}
            </span>
            <Badge format={link.format} />
            <span className="ml-auto shrink-0 text-slate-400 tabular-nums">
                {stopped ? 'Stopped' : 'Expired'}
                {when ? ` ${ago(when)}` : ''}
                {stat ? ` · ${stat.views} view${stat.views === 1 ? '' : 's'}` : ''}
            </span>
        </li>
    );
}

/** Your shared texts: live ones as cards on top, ended ones quietly below with a way to clear them. */
export function SharedLinks({
    links,
    stats,
    onStop,
    onClearEnded,
}: {
    links: OwnedLink[];
    stats: Map<string, LinkStat> | null;
    onStop: (link: OwnedLink) => void;
    onClearEnded: () => void;
}) {
    const live = links.filter((l) => linkState(l, stats?.get(l.code)) === 'live');
    const ended = links.filter((l) => linkState(l, stats?.get(l.code)) !== 'live');
    return (
        <div aria-label="Shared texts">
            <Band title="Live" count={live.length} />
            {live.length ? (
                <ul className="sec-cascade py-1.5">
                    {live.map((l) => (
                        <LiveCard
                            key={l.code}
                            link={l}
                            views={stats?.get(l.code)?.views}
                            onStop={() => onStop(l)}
                        />
                    ))}
                </ul>
            ) : (
                <p className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                    No live links. Press Share above to make one.
                </p>
            )}
            {ended.length > 0 && (
                <>
                    <Band
                        title="Ended"
                        count={ended.length}
                        action={
                            <button
                                type="button"
                                onClick={onClearEnded}
                                title="Remove ended links from this list and from Library"
                                className="rounded-md px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                                Clear
                            </button>
                        }
                    />
                    <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                        {ended.map((l) => (
                            <EndedRow key={l.code} link={l} stat={stats?.get(l.code)} />
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
