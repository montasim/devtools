import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    InformationCircleIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type Action, type ToastT, toast, useSonner } from 'sonner';

import { readSetting, useSetting } from '@/features/settings/app-settings';
import { cn } from '@/lib/utils';

/**
 * Toasts as the spec draws them (`.toast`: dark, 320px, a green action), stacked as before: bottom right (top on phones),
 * newest in front, older ones peeking out behind it slightly smaller (max 3 visible). Hover the stack —
 * or press the "+N more" badge — to fan them out; timers pause while it's open. The same message again
 * replaces the old toast.
 *
 * Call sites keep using sonner's API (`toast()`, `toast.success()`, `toast.error()`, `{ action }`):
 * sonner only holds the queue, this host renders it.
 */

type Tone = 'success' | 'error' | 'info';
type ToastId = ToastT['id'];

interface Item {
    id: ToastId;
    title: ReactNode;
    /** The message as text, to spot repeats of the same message. */
    text: string | null;
    tone: Tone;
    action?: Action;
    duration?: number;
    leaving: boolean;
}

interface Timer {
    handle?: ReturnType<typeof setTimeout>;
    left: number;
    start: number;
}

const STACK = { visible: 3, peek: 16, gap: 8, scale: 0.04 };

const TONES: Record<Tone, { icon: IconSvgElement; className: string }> = {
    success: { icon: CheckmarkCircle02Icon, className: 'text-[#7fd6a5]' },
    error: { icon: AlertCircleIcon, className: 'text-[#f97066]' },
    info: { icon: InformationCircleIcon, className: 'text-[#93c5fd]' },
};

const toneOf = (type: ToastT['type']): Tone =>
    type === 'error'
        ? 'error'
        : type === 'info' || type === 'warning' || type === 'loading'
          ? 'info'
          : 'success';

const isAction = (a: ToastT['action']): a is Action =>
    typeof a === 'object' && a !== null && 'label' in a && 'onClick' in a;

const titleOf = (t: ToastT): ReactNode => (typeof t.title === 'function' ? t.title() : t.title);

function toItem(t: ToastT): Item {
    const title = titleOf(t);
    return {
        id: t.id,
        title,
        text: typeof title === 'string' ? title : null,
        tone: toneOf(t.type),
        action: isAction(t.action) ? t.action : undefined,
        duration: t.duration,
        leaving: false,
    };
}

/** Follow sonner's queue (pure): new toasts join the stack, dismissed ones and replaced repeats are marked as leaving. */
function follow(prev: Item[], toasts: ToastT[]): Item[] {
    const live = new Set(toasts.map((t) => t.id));
    const known = new Set(prev.map((i) => i.id));
    let next = prev.map((i) => (!i.leaving && !live.has(i.id) ? { ...i, leaving: true } : i));
    for (const t of [...toasts].reverse()) {
        if (known.has(t.id)) continue;
        const item = toItem(t);
        // Same message again: the older copy leaves (its sonner entry is dismissed in an effect)
        if (item.text != null)
            next = next.map((i) =>
                !i.leaving && i.text === item.text ? { ...i, leaving: true } : i,
            );
        next = [...next, item];
    }
    return next;
}

const lifetime = (i: Item) =>
    i.duration ??
    (i.action || i.tone === 'error'
        ? readSetting('notices-longer')
            ? 10_000
            : 5000
        : i.tone === 'info'
          ? 5000
          : 3200);

function Toaster() {
    const [place] = useSetting('notices');
    const { toasts } = useSonner();
    const [items, setItems] = useState<Item[]>([]); // oldest first, like the prototype's DOM order
    const [followed, setFollowed] = useState<ToastT[]>([]); // the queue `items` was last derived from
    const [expandedState, setExpandedState] = useState(false);
    const [pinnedState, setPinned] = useState(false); // opened with the "+N more" badge
    const timers = useRef(new Map<ToastId, Timer>());
    const nodes = useRef(new Map<ToastId, HTMLDivElement>());
    const hostRef = useRef<HTMLDivElement>(null);
    const moreRef = useRef<HTMLButtonElement>(null);

    // Derived while rendering (React's "adjust state when a prop changes"), not in an effect
    if (toasts !== followed) {
        setFollowed(toasts);
        setItems(follow(items, toasts));
    }
    // When the last toast is gone the stack closes again
    if (!items.length && (expandedState || pinnedState)) {
        setExpandedState(false);
        setPinned(false);
    }
    const expanded = expandedState && items.length > 0;
    const pinned = pinnedState && items.length > 0;

    const pause = useCallback((id: ToastId) => {
        const t = timers.current.get(id);
        if (!t) return;
        clearTimeout(t.handle);
        t.left -= Date.now() - t.start;
    }, []);
    const resume = useCallback((id: ToastId) => {
        const t = timers.current.get(id);
        if (!t || !Number.isFinite(t.left)) return;
        t.start = Date.now();
        t.handle = setTimeout(() => toast.dismiss(id), Math.max(800, t.left));
    }, []);

    // Timers: new toasts start theirs (paused while the stack is open); leaving ones stop, and a replaced
    // repeat that sonner still holds is dismissed there too
    useEffect(() => {
        const live = new Set(toasts.map((t) => t.id));
        for (const item of items) {
            if (item.leaving) {
                clearTimeout(timers.current.get(item.id)?.handle);
                if (live.has(item.id)) toast.dismiss(item.id);
            } else if (!timers.current.has(item.id)) {
                timers.current.set(item.id, { left: lifetime(item), start: Date.now() });
                if (!expanded) resume(item.id);
            }
        }
    }, [items, toasts, expanded, resume]);

    // Leaving toasts are removed once their slide-out has played
    useEffect(() => {
        const leaving = items.filter((i) => i.leaving);
        if (!leaving.length) return;
        const handle = setTimeout(() => {
            leaving.forEach((i) => timers.current.delete(i.id));
            setItems((prev) => prev.filter((i) => !leaving.some((l) => l.id === i.id)));
        }, 200);
        return () => clearTimeout(handle);
    }, [items]);

    /** Open or close the stack; timers pause while it's open. */
    const setExpanded = (on: boolean) => {
        if (on === expanded) return;
        for (const id of timers.current.keys()) (on ? pause : resume)(id);
        setExpandedState(on);
    };

    // Place every card (measured heights, so this runs on the DOM like the prototype's toastLayout)
    useLayoutEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        const order = [...items].reverse(); // newest first
        let offset = 0;
        order.forEach((item, i) => {
            const el = nodes.current.get(item.id);
            if (!el) return;
            if (!el.dataset.entered) {
                // enter from slightly below, then settle into the stack
                el.style.transform = 'translateY(16px)';
                el.style.opacity = '0';
                void el.offsetHeight;
                el.dataset.entered = '1';
            }
            const y = expanded ? -offset : -i * STACK.peek;
            const s = expanded ? 1 : 1 - i * STACK.scale;
            el.style.transform = item.leaving
                ? `translateY(${y + 12}px) scale(${s})`
                : `translateY(${y}px) scale(${s})`;
            el.style.opacity = item.leaving || (!expanded && i >= STACK.visible) ? '0' : '1';
            el.style.zIndex = String(100 - i);
            el.style.pointerEvents = expanded || i === 0 ? 'auto' : 'none';
            offset += el.offsetHeight + STACK.gap;
        });
        // the host covers the visible stack so hovering anywhere on it expands it
        const front = order[0] ? (nodes.current.get(order[0].id)?.offsetHeight ?? 0) : 0;
        const height = expanded
            ? Math.max(0, offset - STACK.gap)
            : front + Math.min(order.length - 1, STACK.visible - 1) * STACK.peek;
        host.style.height = `${Math.max(0, height)}px`;
        if (moreRef.current) moreRef.current.style.bottom = `${height - 10}px`; // sits on the top edge of the stack
    }, [items, expanded]);

    const live = items.filter((i) => !i.leaving).length;

    return (
        <div
            ref={hostRef}
            role="status"
            aria-live="polite"
            className={cn(
                'fixed inset-x-3 top-16 z-50 sm:inset-x-auto sm:right-4 sm:w-[320px]',
                place === 'top' ? 'sm:top-16' : 'sm:top-auto sm:bottom-4',
            )}
            onMouseEnter={() => setExpanded(true)}
            onMouseLeave={() => {
                if (!pinned) setExpanded(false);
            }}
        >
            <button
                ref={moreRef}
                type="button"
                hidden={live < 2}
                aria-label="Show all notifications"
                aria-expanded={expanded}
                onClick={() => {
                    setPinned(!pinned);
                    setExpanded(!pinned);
                }}
                className="absolute right-3 z-[200] h-6 rounded-full border border-line-strong bg-surface px-2.5 text-[11px] font-semibold text-ink shadow-xs hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
            >
                {expanded ? 'Show less' : `+${live - 1} more`}
            </button>
            {items.map((item) => {
                const tone = TONES[item.tone];
                return (
                    <div
                        key={item.id}
                        ref={(el) => {
                            if (el) nodes.current.set(item.id, el);
                            else nodes.current.delete(item.id);
                        }}
                        className="absolute inset-x-0 bottom-0 flex origin-bottom items-center gap-2.5 rounded-[10px] bg-ink px-3 py-2.5 text-[13px] text-surface shadow-[0_10px_30px_-10px_rgb(0_0_0/.4)] transition-[transform,opacity] duration-300 ease-out"
                    >
                        <HugeiconsIcon
                            icon={tone.icon}
                            className={`size-[17px] shrink-0 ${tone.className}`}
                        />
                        <span className="flex-1">{item.title}</span>
                        {item.action && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    item.action?.onClick(e);
                                    if (!e.defaultPrevented) toast.dismiss(item.id);
                                }}
                                className="font-semibold text-[#7fd6a5] hover:underline"
                            >
                                {item.action.label}
                            </button>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export { toast, Toaster };
