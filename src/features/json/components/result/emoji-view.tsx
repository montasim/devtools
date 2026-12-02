import { memo, type MouseEvent, useEffect, useMemo, useState } from 'react';

import { useCopy } from '@/hooks/use-copy';

import { scrollParent } from './use-virtual-rows';
import { NoMatches } from './states';

type EmojiData = typeof import('../../engine/encode/emoji-data');
type Group = EmojiData['ALL_GROUPS'][number];
type ToneId = Parameters<EmojiData['applySkinTone']>[1];

/** The emoji data (several hundred KB) loads only when an emoji page opens. */
let loading: Promise<EmojiData> | null = null;
const loadEmoji = () => (loading ??= import('../../engine/encode/emoji-data'));

/**
 * Every emoji by category, searchable; click one to copy it (with the chosen skin tone).
 *
 * Deliberately not virtualized: colour emoji are expensive for the browser to draw, and it only keeps
 * them drawn while they stay on the page. Removing rows as they scroll away (virtualization) made it
 * draw them again on every pass — measured 80 ms frames and stalls over a second — while one grid built
 * once scrolls at a steady 60 fps after the first pass. Groups are memoised, so a new search or skin
 * tone rebuilds only what changed.
 */
export function EmojiView({
    query,
    category,
    tone,
}: {
    query: string;
    category: string;
    tone: string;
}) {
    const [data, setData] = useState<EmojiData | null>(null);
    const { copy } = useCopy();
    useEffect(() => {
        let alive = true;
        void loadEmoji().then((d) => {
            if (alive) setData(d);
        });
        return () => {
            alive = false;
        };
    }, []);

    const groups = useMemo(
        () =>
            data?.getFilteredGroups(
                (category === 'all' ? 'all' : category) as Parameters<
                    EmojiData['getFilteredGroups']
                >[0],
                query,
            ) ?? [],
        [data, category, query],
    );

    if (!data) return <EmojiSkeleton />;
    if (!groups.length)
        return (
            <NoMatches title={`No emoji for “${query}”`}>
                Try a word like “heart”, “cat” or “party”, or pick another category.
            </NoMatches>
        );

    // One click handler for the whole grid (no function per button); each button carries its emoji
    const pick = (ev: MouseEvent<HTMLDivElement>) => {
        const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-emoji]');
        if (b) void copy(b.dataset.emoji ?? '', `${b.dataset.emoji} ${b.dataset.name}`);
    };
    return (
        <div ref={pauseHoverWhileScrolling} className="group/emoji space-y-4 p-4" onClick={pick}>
            {groups.map((g) => (
                <EmojiGroup
                    key={g.slug}
                    group={g}
                    tone={tone as ToneId}
                    applyTone={data.applySkinTone}
                />
            ))}
        </div>
    );
}

/**
 * While the grid scrolls, hover is off: emoji passing under a still pointer would each repaint
 * (measured ~500 ms stalls). Hover comes back a moment after scrolling stops. A ref callback, so it
 * attaches whenever the grid appears and detaches when it goes.
 */
function pauseHoverWhileScrolling(el: HTMLDivElement | null) {
    const sc = scrollParent(el);
    if (!el || !sc) return;
    let timer = 0;
    const onScroll = () => {
        if (!('scrolling' in el.dataset)) el.dataset.scrolling = '';
        window.clearTimeout(timer);
        timer = window.setTimeout(() => delete el.dataset.scrolling, 150);
    };
    sc.addEventListener('scroll', onScroll, { passive: true });
    return () => {
        sc.removeEventListener('scroll', onScroll);
        window.clearTimeout(timer);
    };
}

/** One category: its heading and grid. Memoised, so unchanged groups are never rebuilt. */
const EmojiGroup = memo(function EmojiGroup({
    group,
    tone,
    applyTone,
}: {
    group: Group;
    tone: ToneId;
    applyTone: EmojiData['applySkinTone'];
}) {
    return (
        <section>
            <h3 className="mb-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                {group.name}{' '}
                <span className="font-normal normal-case">· {group.emojis.length}</span>
            </h3>
            <ul className="grid grid-cols-[repeat(auto-fill,2.5rem)] gap-1">
                {group.emojis.map((e) => {
                    const out = e.skinToneSupport ? applyTone(e.emoji, tone) : e.emoji;
                    return (
                        <li key={e.slug}>
                            <button
                                type="button"
                                title={e.name}
                                aria-label={`Copy ${e.name}`}
                                data-emoji={out}
                                data-name={e.name}
                                className="grid size-10 place-items-center rounded-lg text-2xl group-data-scrolling/emoji:pointer-events-none hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/10"
                            >
                                {out}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
});

/**
 * While the emoji data loads: the grid in outline, built like the real one — a category heading
 * (16px line) over 40px cells in the same auto-fill grid, each with a placeholder where the emoji sits.
 */
function EmojiSkeleton() {
    return (
        <div role="status" className="space-y-4 p-4">
            <span className="sr-only">Loading emoji…</span>
            {[
                [132, 160],
                [96, 72],
            ].map(([labelW, cells], g) => (
                <section key={g} aria-hidden>
                    <span className="mb-1.5 flex h-4 items-center gap-2">
                        <span className="sk block h-2.5 rounded-full" style={{ width: labelW }} />
                        <span className="sk block h-2 w-6 rounded-full" />
                    </span>
                    <ul className="grid grid-cols-[repeat(auto-fill,2.5rem)] gap-1">
                        {Array.from({ length: cells }, (_, i) => (
                            <li key={i} className="grid size-10 place-items-center">
                                <span className="sk block size-7 rounded-lg" />
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
