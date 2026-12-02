import {
    ArrowLeft01Icon,
    ArrowRight01Icon,
    Cancel01Icon,
    HelpCircleIcon,
    PlayIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DialogOverlay } from '@/components/ui/dialog';
import { TASKS, type TaskId, toolOf } from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';

import { type Guide, type GuideStep, guideFor } from './guides';

const find = (s: GuideStep) => document.querySelector<HTMLElement>(`[data-guide="${s.target}"]`);

/**
 * The tour: a spotlight on one control at a time with a card beside it (step n of m, Back / Next,
 * Skip). Steps whose control isn't on screen are left out. Esc closes; ← → step through.
 */
function Tour({ guide, onClose }: { guide: Guide; onClose: () => void }) {
    const [steps] = useState(() => guide.steps.filter((s) => find(s)));
    const [i, setI] = useState(0);
    const [rect, setRect] = useState<DOMRect | null>(null);
    const card = useRef<HTMLDivElement>(null);
    const step = steps[i];

    // Follow the control as the page scrolls or resizes
    useLayoutEffect(() => {
        if (!step) return;
        const el = find(step);
        el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        let raf = 0;
        const measure = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => setRect(find(step)?.getBoundingClientRect() ?? null));
        };
        measure();
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', measure, true);
        };
    }, [step]);

    useEffect(() => card.current?.focus(), [i]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') setI((n) => Math.min(steps.length - 1, n + 1));
            if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, steps.length]);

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
                        <Button size="sm" variant="ghost" onClick={() => setI(i - 1)}>
                            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                            Back
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="primary"
                        onClick={() => (last ? onClose() : setI(i + 1))}
                    >
                        {last ? 'Done' : 'Next'}
                        {!last && <HugeiconsIcon icon={ArrowRight01Icon} size={14} />}
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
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
    onTour: () => void;
}) {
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
                        <Button variant="primary" className="h-9 w-full" onClick={onTour}>
                            <HugeiconsIcon icon={PlayIcon} size={14} />
                            Take the tour
                        </Button>

                        <h3 className="mt-6 text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                            Steps
                        </h3>
                        <ol className="mt-2 space-y-3">
                            {guide.steps.map((s, n) => (
                                <li key={s.target} className="flex gap-3">
                                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                        {n + 1}
                                    </span>
                                    <span>
                                        <span className="block font-medium text-slate-900 dark:text-white">
                                            {s.title}
                                        </span>
                                        <span className="text-slate-600 dark:text-slate-300">
                                            {s.body}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ol>

                        <h3 className="mt-6 text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                            Settings
                        </h3>
                        <dl className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-white/5 dark:border-white/10">
                            {guide.settings.map((s) => (
                                <div key={s.name} className="px-3 py-2">
                                    <dt className="font-medium text-slate-900 dark:text-white">
                                        {s.name}
                                    </dt>
                                    <dd className="text-slate-600 dark:text-slate-300">
                                        {s.about}
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        <h3 className="mt-6 text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                            Tips
                        </h3>
                        <ul className="mt-2 space-y-2">
                            {guide.tips.map((t) => (
                                <li
                                    key={t}
                                    className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600 dark:bg-white/[0.04] dark:text-slate-300"
                                >
                                    {t}
                                </li>
                            ))}
                        </ul>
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
    const [panel, setPanel] = useState(false);
    const [tour, setTour] = useState(false);

    const closeTour = useCallback(() => {
        setTour(false);
        setSeen(true);
    }, [setSeen]);

    // First visit: wait for the page's controls (pages load in parts), then show the tour once
    useEffect(() => {
        if (!guide || seen) return;
        let tries = 0;
        const t = window.setInterval(() => {
            if (guide.steps.some((s) => find(s)) || ++tries > 30) {
                window.clearInterval(t);
                if (tries <= 30) setTour(true);
            }
        }, 200);
        return () => window.clearInterval(t);
    }, [guide, seen]);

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
                onTour={() => {
                    setPanel(false);
                    // After the panel's closing slide, so the spotlight measures the settled page
                    window.setTimeout(() => setTour(true), 250);
                }}
            />
            {tour && <Tour guide={guide} onClose={closeTour} />}
        </>
    );
}
