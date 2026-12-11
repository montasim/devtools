import { ArrowDown02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type RefObject, useState } from 'react';

/** Scrolled further up than this from the latest message counts as reading earlier ones. */
const AWAY_PX = 120;

/**
 * For a reversed (latest at the bottom, scrollTop 0) chat column: whether the reader has scrolled
 * up, and how many replies came in since.
 * @param replies how many assistant messages the chat has now
 */
export function useNewReplies(scroller: RefObject<HTMLElement | null>, replies: number) {
    const [away, setAway] = useState(false);
    const [seen, setSeen] = useState(0);
    return {
        away,
        count: away ? Math.max(0, replies - seen) : 0,
        onScroll: () => {
            const now = Math.abs(scroller.current?.scrollTop ?? 0) > AWAY_PX;
            if (now && !away) setSeen(replies);
            if (now !== away) setAway(now);
        },
        jump: () => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }),
    };
}

/** Floats over the bottom of the chat while you read earlier messages: "↓ 2 new replies". */
export function NewRepliesPill({
    away,
    count,
    jump,
}: Pick<ReturnType<typeof useNewReplies>, 'away' | 'count' | 'jump'>) {
    if (!away) return null;
    return (
        <div className="relative h-0">
            <button
                type="button"
                onClick={jump}
                aria-label={
                    count
                        ? `${count} new ${count === 1 ? 'reply' : 'replies'}, go to the latest`
                        : 'Go to the latest message'
                }
                className="sec-swap absolute bottom-3 left-1/2 z-10 inline-flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-md transition hover:bg-slate-50 dark:border-white/10 dark:bg-zinc-800 dark:text-slate-200 dark:hover:bg-zinc-700"
            >
                <HugeiconsIcon icon={ArrowDown02Icon} size={14} className="nudge nudge-down" />
                {count ? (
                    <>
                        {count} new {count === 1 ? 'reply' : 'replies'}
                        <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" />
                    </>
                ) : (
                    'Latest'
                )}
            </button>
        </div>
    );
}
