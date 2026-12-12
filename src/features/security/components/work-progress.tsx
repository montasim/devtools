import { useEffect, useState } from 'react';

import { notifyDone } from '@/lib/done-sound';

import { transferText, useTransferRate } from '@/hooks/use-transfer';
import { clock, cn } from '@/lib/utils';

/** Waiting on a server rather than working on this device. */
export type WorkPlace = 'device' | 'network';

/** Quick work finishes before this, so the panel never flashes. */
const SHOW_AFTER_MS = 400;
/** Past this, say the work is slow, not stuck. */
const SLOW_AFTER_S = 20;

/**
 * What slow work is doing, how far along it is (when known) and how long it has run, so the
 * page never looks stuck. done is 0–1; without it the bar sweeps.
 */
export function WorkProgress({
    label,
    done,
    place = 'device',
    note,
    bytes,
    className,
}: {
    label: string;
    done?: number;
    /** A download's size: then the right side shows bytes, speed and time left. */
    bytes?: number;
    place?: WorkPlace;
    /** Replaces the default note under the bar. */
    note?: string;
    className?: string;
}) {
    const [started] = useState(() => Date.now());
    const [now, setNow] = useState(started);
    const rate = useTransferRate(done, bytes);
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(timer);
    }, []);
    // Settings → Sound when long work finishes: the panel leaving after a long run means it's done
    useEffect(() => () => notifyDone(started), [started]);
    const ms = now - started;
    if (ms < SHOW_AFTER_MS) return null;
    const seconds = ms / 1000;
    const slow = seconds >= SLOW_AFTER_S;
    const pct = done == null ? undefined : Math.min(100, Math.max(0, Math.round(done * 100)));
    const text = label.replace(/…$/, '');
    return (
        <div
            className={cn(
                'work-progress grid gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/10',
                className,
            )}
        >
            <div className="flex items-baseline justify-between gap-3 text-sm">
                <p className="min-w-0 font-medium text-slate-800 dark:text-slate-100">
                    {text}
                    {pct != null && !/%/.test(text) && ` · ${pct}%`}
                </p>
                <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {done != null && bytes ? transferText(done, bytes, rate) : clock(seconds)}
                </span>
            </div>
            <span
                role="progressbar"
                aria-label={text}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="relative block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
            >
                {pct == null ? (
                    <span className="work-indeterminate absolute inset-y-0 w-1/3 rounded-full bg-brand-500" />
                ) : (
                    <span
                        className="block h-full rounded-full bg-brand-500 transition-[width] duration-500"
                        style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                )}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
                {note ??
                    (bytes
                        ? 'Downloading once; it stays on this device. Keep this tab open.'
                        : place === 'network'
                          ? slow
                              ? 'The server is slow to answer. It can still reply; you can also try again later.'
                              : 'Waiting for the reply.'
                          : slow
                            ? 'Still working: large inputs take longer. Keep this tab open.'
                            : 'Working on this device. Keep this tab open.')}
            </p>
        </div>
    );
}
