import {
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    BulbIcon,
    Cancel01Icon,
    HelpCircleIcon,
    PlayIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DialogOverlay } from '@/components/ui/dialog';
import { TASKS, type TaskId, toolOf, toolOrder, TOOLS } from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';

import {
    APP_TOUR,
    GUIDE_PANE_EVENT,
    type Guide,
    type GuideStep,
    guideFor,
    hasTour,
} from './guides';

/** The step's control as shown now: phones and desktops can mark different copies of it. */
const find = (s: GuideStep) =>
    !s.target
        ? null
        : ([...document.querySelectorAll<HTMLElement>(`[data-guide="${s.target}"]`)].find((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
          }) ?? null);

const APP_SEEN = 'guide.seen.app';
/** Anything can replay the app tour (the Guide panel does) without sharing state with it. */
const APP_TOUR_EVENT = 'devtools:app-tour';

/**
 * A tour that starts once by itself: it waits for the page's controls (pages load in parts), then
 * opens. `when` holds it back, e.g. a page's tour until the app tour has been seen. `ready` is the
 * part whose arrival means the page is in (default: the first step's).
 */
function useFirstVisit(steps: GuideStep[] | undefined, seen: boolean, when = true, ready?: string) {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const first = ready ?? steps?.find((s) => s.target)?.target;
        if (!first || seen || !when) return;
        const mark = { target: first, title: '', body: '' };
        let tries = 0;
        const t = window.setInterval(() => {
            if (find(mark) || ++tries > 30) {
                window.clearInterval(t);
                if (tries <= 30) setOpen(true);
            }
        }, 200);
        return () => window.clearInterval(t);
    }, [steps, seen, when, ready]);
    return [open, setOpen] as const;
}

/**
 * The tour: a spotlight on one control at a time with a card beside it (step n of m, Back / Next,
 * Skip). Steps whose control isn't on screen are left out. Esc closes; ← → step through.
 */
function Tour({ steps: all, onClose }: { steps: GuideStep[]; onClose: () => void }) {
    // Steps on a pane that is switched in on the way stay; others need their control on screen
    const [steps] = useState(() => all.filter((s) => s.pane || find(s)));
    const [i, setI] = useState(0);
    const [rect, setRect] = useState<DOMRect | null>(null);
    const card = useRef<HTMLDivElement>(null);
    // Which way the tour is moving, to step past a control that turns out not to be there
    const dir = useRef(1);
    const go = useCallback(
        (by: 1 | -1) => {
            dir.current = by;
            setI((n) => Math.max(0, Math.min(steps.length - 1, n + by)));
        },
        [steps.length],
    );
    const step = steps[i];

    // Show the step's pane, then follow its control as the page scrolls or resizes
    useLayoutEffect(() => {
        if (!step) return;
        if (step.pane)
            window.dispatchEvent(new CustomEvent(GUIDE_PANE_EVENT, { detail: step.pane }));
        let raf = 0;
        let first = true;
        const measure = () => {
            cancelAnimationFrame(raf);
            // Two frames, so a pane switch has rendered before measuring
            raf = requestAnimationFrame(() => {
                raf = requestAnimationFrame(() => {
                    const el = find(step);
                    if (first) {
                        first = false;
                        if (!el) {
                            const next = i + dir.current;
                            if (next < 0 || next >= steps.length) onClose();
                            else setI(next);
                            return;
                        }
                        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }
                    setRect(el?.getBoundingClientRect() ?? null);
                });
            });
        };
        measure();
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', measure, true);
        };
    }, [step, i, steps.length, onClose]);

    useEffect(() => card.current?.focus(), [i]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') go(1);
            if (e.key === 'ArrowLeft') go(-1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, go]);

    if (!step || !rect) return null;
    const pad = 6;
    const last = i === steps.length - 1;
    // The card goes below the control, or above it when there's no room; kept inside the window
    const width = Math.min(340, window.innerWidth - 24);
    const below = rect.bottom + pad + 12 + 220 < window.innerHeight || rect.top < 240;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const top = below
        ? Math.min(rect.bottom + pad + 12, window.innerHeight - 220)
        : Math.max(12, rect.top - pad - 12);

    return createPortal(
        <div className="fixed inset-0 z-[60]" data-guide-tour>
            {/* Clicking outside ends the tour; the dimming has a hole over the control */}
            <div className="absolute inset-0" onClick={onClose} aria-hidden />
            <div
                className="guide-spot pointer-events-none fixed rounded-xl ring-2 ring-brand-500"
                style={{
                    top: rect.top - pad,
                    left: rect.left - pad,
                    width: rect.width + pad * 2,
                    height: rect.height + pad * 2,
                    boxShadow: '0 0 0 9999px rgb(2 6 23 / 0.5)',
                }}
            />
            <div
                ref={card}
                key={i}
                role="dialog"
                aria-modal="true"
                aria-labelledby="guide-step-title"
                tabIndex={-1}
                className="guide-card fixed rounded-xl border border-slate-200 bg-white p-4 text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                style={{ width, left, top, transform: below ? undefined : 'translateY(-100%)' }}
            >
                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-brand-700 tabular-nums dark:text-brand-300">
                        Step {i + 1} of {steps.length}
                    </span>
                    <span className="flex flex-1 gap-1" aria-hidden>
                        {steps.map((_, k) => (
                            <span
                                key={k}
                                className={cn(
                                    'h-1 flex-1 rounded-full',
                                    k <= i ? 'bg-brand-500' : 'bg-slate-200 dark:bg-white/10',
                                )}
                            />
                        ))}
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close the tour"
                        className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} />
                    </button>
                </div>
                <h2 id="guide-step-title" className="mt-2 font-semibold">
                    {step.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{step.body}</p>
                <div className="mt-4 flex items-center gap-2">
                    {!last && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="text-xs text-slate-500 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
                        >
                            Skip the tour
                        </button>
                    )}
                    <span className="flex-1" />
                    {i > 0 && (
                        <Button size="sm" variant="ghost" onClick={() => go(-1)}>
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                            Back
                        </Button>
                    )}
                    <Button size="sm" variant="primary" onClick={() => (last ? onClose() : go(1))}>
                        {last ? 'Done' : 'Next'}
                        {!last && <HugeiconsIcon icon={ArrowRight01Icon} size={14} />}
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
    );
}

/**
 * A tool guide lists every task's settings, tagged like "Indent (Format, From JSON)". Show only
 * the ones for this task, without the task names; untagged ones and other notes stay.
 */
function settingsFor(settings: Guide['settings'], task: TaskId) {
    const tool = TOOLS[TASKS[task].tool];
    const ids = [...toolOrder(tool.id), ...(tool.compareTask ? [tool.compareTask] : [])];
    const labels = new Set(ids.map((id) => TASKS[id].label));
    return settings.flatMap((st) => {
        const m = /^(.*?)\s*\(([^)]*)\)$/.exec(st.name);
        if (!m) return [st];
        const parts = m[2].split(',').map((p) => p.trim());
        const tasks = parts.filter((p) => labels.has(p));
        if (!tasks.length) return [st];
        if (!tasks.includes(TASKS[task].label)) return [];
        const rest = parts.filter((p) => !labels.has(p));
        return [{ ...st, name: rest.length ? `${m[1]} (${rest.join(', ')})` : m[1] }];
    });
}

function Section({
    title,
    count,
    children,
}: {
    title: string;
    count: number;
    children: ReactNode;
}) {
    return (
        <section className="mt-6">
            <h3 className="flex items-center gap-2 px-2 text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                {title}
                <span className="rounded-full bg-slate-100 px-1.5 text-[11px] tracking-normal text-slate-500 tabular-nums dark:bg-white/5 dark:text-slate-400">
                    {count}
                </span>
            </h3>
            {children}
        </section>
    );
}

/** Opens and closes its content smoothly (height from 0 to its own). */
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
    return (
        <div
            className="grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200"
            style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
        >
            <div className="overflow-hidden" inert={!open}>
                {children}
            </div>
        </div>
    );
}

/** A step on the "How to use it" timeline: numbered dots joined by a line; its detail opens under it. */
function Step({
    n,
    last,
    title,
    body,
    open,
    onToggle,
}: {
    n: number;
    last: boolean;
    title: string;
    body: string;
    open: boolean;
    onToggle: () => void;
}) {
    return (
        <li className="relative">
            {/* The line to the next step */}
            {!last && (
                <span
                    aria-hidden
                    className="absolute top-[30px] -bottom-1.5 left-[19.5px] w-px bg-slate-200 dark:bg-white/10"
                />
            )}
            <button
                type="button"
                aria-expanded={open}
                onClick={onToggle}
                className="group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-brand-500"
            >
                <span
                    className={cn(
                        'relative grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums motion-safe:transition-colors',
                        open
                            ? 'bg-brand-500 text-white dark:bg-brand-500 dark:text-white'
                            : 'bg-white text-slate-500 ring-1 ring-slate-200 group-hover:text-brand-700 group-hover:ring-brand-300 dark:bg-zinc-900 dark:text-slate-400 dark:ring-white/15 dark:group-hover:text-brand-300',
                    )}
                >
                    {n}
                </span>
                <span
                    className={cn(
                        'min-w-0 flex-1',
                        open
                            ? 'font-medium text-slate-900 dark:text-white'
                            : 'text-slate-700 group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white',
                    )}
                >
                    {title}
                </span>
            </button>
            <Reveal open={open}>
                <p className="pr-2 pb-2 pl-11 text-[13px] text-slate-600 dark:text-slate-400">
                    {body}
                </p>
            </Reveal>
        </li>
    );
}

/** A setting: its name and the start of what it does; the rest opens on tap. */
function Setting({
    name,
    about,
    open,
    onToggle,
}: {
    name: string;
    about: string;
    open: boolean;
    onToggle: () => void;
}) {
    return (
        <li>
            <button
                type="button"
                aria-expanded={open}
                onClick={onToggle}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-white/[0.03]"
            >
                <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-slate-900 dark:text-white">
                        {name}
                    </span>
                    <span
                        className={cn(
                            'block text-xs text-slate-500 dark:text-slate-400',
                            !open && 'truncate',
                        )}
                    >
                        {about}
                    </span>
                </span>
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className={cn(
                        'mt-0.5 shrink-0 text-slate-400 motion-safe:transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
        </li>
    );
}

/** The reference: what the page does, its steps, every setting explained, and tips. */
function Panel({
    task,
    guide,
    open,
    onOpenChange,
    onTour,
}: {
    task: TaskId;
    guide: Guide;
    open: boolean;
    onOpenChange: (on: boolean) => void;
    /** `true`: the tour of the app (task bar, Save, Library, search) rather than this page's. */
    onTour: (app?: boolean) => void;
}) {
    const [openRow, setOpenRow] = useState<string | null>(null);
    const toggle = (key: string) => setOpenRow((k) => (k === key ? null : key));
    const settings = settingsFor(guide.settings, task);
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    data-slot="nav-drawer"
                    aria-describedby="guide-intro"
                    className="fixed inset-y-3 right-3 z-50 flex w-[min(26rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                >
                    <div className="flex shrink-0 items-start gap-3 border-b border-slate-200 p-4 dark:border-white/10">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                            <HugeiconsIcon icon={TASKS[task].icon} size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                            <DialogPrimitive.Title className="font-semibold">
                                {toolOf(task).name} · {TASKS[task].label}
                            </DialogPrimitive.Title>
                            <p
                                id="guide-intro"
                                className="text-sm text-slate-500 dark:text-slate-400"
                            >
                                {guide.intro}
                            </p>
                        </div>
                        <DialogPrimitive.Close
                            aria-label="Close the guide"
                            className="grid size-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={16} />
                        </DialogPrimitive.Close>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm">
                        <div className="flex gap-2">
                            {hasTour(guide) && (
                                <Button
                                    variant="primary"
                                    className="h-9 flex-1"
                                    onClick={() => onTour()}
                                >
                                    <HugeiconsIcon icon={PlayIcon} size={14} />
                                    Take the tour
                                </Button>
                            )}
                            <Button
                                variant={hasTour(guide) ? 'ghost' : 'primary'}
                                className={cn('h-9', !hasTour(guide) && 'flex-1')}
                                onClick={() => onTour(true)}
                                title="The parts every tool shares: tasks, Save and Share, Library, search"
                            >
                                {!hasTour(guide) && <HugeiconsIcon icon={PlayIcon} size={14} />}
                                App tour
                            </Button>
                        </div>

                        <Section title="How to use it" count={guide.steps.length}>
                            <ol className="mt-1.5">
                                {guide.steps.map((st, n) => (
                                    <Step
                                        key={st.title}
                                        n={n + 1}
                                        last={n === guide.steps.length - 1}
                                        title={st.title}
                                        body={st.body}
                                        open={openRow === `step-${n}`}
                                        onToggle={() => toggle(`step-${n}`)}
                                    />
                                ))}
                            </ol>
                        </Section>

                        {settings.length > 0 && (
                            <Section title="Settings" count={settings.length}>
                                <ul className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 dark:divide-white/5 dark:border-white/10">
                                    {settings.map((st) => (
                                        <Setting
                                            key={st.name}
                                            name={st.name}
                                            about={st.about}
                                            open={openRow === st.name}
                                            onToggle={() => toggle(st.name)}
                                        />
                                    ))}
                                </ul>
                            </Section>
                        )}

                        {guide.tips.length > 0 && (
                            <aside className="mt-6 rounded-lg bg-brand-50/70 p-3 dark:bg-brand-500/10">
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
                                    <HugeiconsIcon icon={BulbIcon} size={14} />
                                    {guide.tips.length === 1 ? 'Tip' : 'Tips'}
                                </p>
                                <ul className="mt-1.5 space-y-1.5 text-[13px] text-slate-700 dark:text-slate-300">
                                    {guide.tips.map((t) => (
                                        <li key={t} className="flex gap-2">
                                            <span
                                                aria-hidden
                                                className="mt-[7px] size-1 shrink-0 rounded-full bg-brand-500"
                                            />
                                            {t}
                                        </li>
                                    ))}
                                </ul>
                            </aside>
                        )}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

/**
 * "Guide" in the task bar of pages that have one: opens the reference panel, which can start the
 * tour. On a page's first visit the tour starts by itself, once its controls are on screen.
 */
export function GuideButton({ task, className }: { task: TaskId; className?: string }) {
    const guide = guideFor(task);
    const [seen, setSeen] = usePreference<boolean>(`guide.seen.${task}`, false);
    const [appSeen] = usePreference<boolean>(APP_SEEN, false);
    const [panel, setPanel] = useState(false);
    // The page's own tour comes after the app tour, never on top of it
    const [tour, setTour] = useFirstVisit(guide?.steps, seen, appSeen);

    const closeTour = useCallback(() => {
        setTour(false);
        setSeen(true);
    }, [setSeen, setTour]);

    if (!guide) return null;
    return (
        <>
            <Button
                size="sm"
                variant="ghost"
                onClick={() => setPanel(true)}
                title="How this page works: a short tour and every setting explained"
                aria-label="Guide"
                className={className}
            >
                <HugeiconsIcon icon={HelpCircleIcon} size={14} className="nudge" />
                <span className="hidden sm:inline">Guide</span>
            </Button>
            <Panel
                task={task}
                guide={guide}
                open={panel}
                onOpenChange={setPanel}
                onTour={(app) => {
                    setPanel(false);
                    // After the panel's closing slide, so the spotlight measures the settled page
                    window.setTimeout(
                        () =>
                            app ? window.dispatchEvent(new Event(APP_TOUR_EVENT)) : setTour(true),
                        250,
                    );
                }}
            />
            {tour && <Tour steps={guide.steps} onClose={closeTour} />}
        </>
    );
}

/**
 * The app tour: once, on the first tool page someone opens, the parts every tool shares. Lives in
 * the task bar's place so every tool page has it, with or without a task bar.
 */
export function AppTour() {
    const [seen, setSeen] = usePreference<boolean>(APP_SEEN, false);
    // Header parts are there at once; wait for the page itself (its task bar comes with it)
    const [open, setOpen] = useFirstVisit(APP_TOUR, seen, true, 'app-main');

    useEffect(() => {
        const replay = () => setOpen(true);
        window.addEventListener(APP_TOUR_EVENT, replay);
        return () => window.removeEventListener(APP_TOUR_EVENT, replay);
    }, [setOpen]);

    const close = useCallback(() => {
        setOpen(false);
        setSeen(true);
    }, [setOpen, setSeen]);

    return open ? <Tour steps={APP_TOUR} onClose={close} /> : null;
}
