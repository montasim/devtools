import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    ArrowShrink02Icon,
    Cancel01Icon,
    PauseIcon,
    PlayIcon,
    ReloadIcon,
    StopIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useWorkProgress, type WorkPlan, type WorkProgress } from '@/hooks/use-work-progress';
import { cn } from '@/lib/utils';
import { formatAmount, formatDuration, formatLeft, formatSpeed } from '@/lib/work-format';

const RING = 2 * Math.PI * 19;

function WorkRing({ work, size = 'lg' }: { work: WorkProgress; size?: 'lg' | 'sm' }) {
    const done = work.status === 'done';
    const muted = work.status === 'paused' || work.status === 'cancelled';
    return (
        <span
            className={cn(
                'relative grid flex-none place-items-center',
                size === 'lg' ? 'size-12' : 'size-6',
            )}
        >
            <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle
                    cx="22"
                    cy="22"
                    r="19"
                    fill="none"
                    strokeWidth="4"
                    className="stroke-secondary"
                />
                <circle
                    cx="22"
                    cy="22"
                    r="19"
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={RING}
                    strokeDashoffset={RING * (1 - work.percent / 100)}
                    className={cn(
                        'transition-[stroke-dashoffset] duration-100 ease-linear',
                        muted ? 'stroke-muted-foreground' : 'stroke-primary',
                    )}
                />
            </svg>
            {size === 'lg' ? (
                done ? (
                    <HugeiconsIcon
                        icon={Tick02Icon}
                        className="size-5 text-primary"
                        strokeWidth={2.4}
                    />
                ) : (
                    <span className="text-xs font-semibold tabular-nums">{work.percent}%</span>
                )
            ) : null}
        </span>
    );
}

function WorkBar({ work }: { work: WorkProgress }) {
    const steps = work.plan?.steps ?? [];
    const running = work.status === 'running';
    return (
        <div
            role="progressbar"
            aria-valuenow={work.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={work.plan?.title}
            className="flex gap-1"
        >
            {steps.map((step, index) => {
                const fill =
                    index < work.step.index
                        ? 1
                        : index === work.step.index
                          ? work.step.fraction
                          : 0;
                const active = index === work.step.index && running;
                return (
                    <span
                        key={step.label}
                        className="h-1.5 overflow-hidden rounded-full bg-secondary"
                        style={{ flexGrow: step.seconds, flexBasis: 0 }}
                    >
                        <span
                            className={cn(
                                'block h-full rounded-full transition-[width] duration-100 ease-linear',
                                work.status === 'paused' || work.status === 'cancelled'
                                    ? 'bg-muted-foreground'
                                    : 'bg-primary',
                                active &&
                                    'motion-safe:animate-work-sheen motion-safe:bg-[linear-gradient(90deg,var(--primary)_0%,color-mix(in_srgb,var(--primary)_55%,white)_50%,var(--primary)_100%)] motion-safe:bg-[length:200%_100%]',
                            )}
                            style={{ width: `${fill * 100}%` }}
                        />
                    </span>
                );
            })}
        </div>
    );
}

function WorkStat({ label, value }: { label: string; value: string }) {
    return (
        <div className="grid min-w-0 gap-0.5 rounded-lg bg-secondary/70 px-2.5 py-2">
            <span className="text-xs text-muted-foreground">{label}</span>
            <span className="truncate text-sm font-medium tabular-nums">{value}</span>
        </div>
    );
}

function WorkStats({ work }: { work: WorkProgress }) {
    if (work.status === 'done')
        return (
            <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2">
                <WorkStat label="Took" value={formatDuration(work.total)} />
                <WorkStat
                    label="Steps"
                    value={`${work.plan?.steps.length ?? 0} of ${work.plan?.steps.length ?? 0}`}
                />
                <WorkStat label="Result" value="Ready" />
            </div>
        );
    const amount = work.amount;
    return (
        <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2">
            {amount ? (
                <>
                    <WorkStat
                        label="Done"
                        value={formatAmount(amount.done, amount.total, amount.unit)}
                    />
                    <WorkStat label="Speed" value={formatSpeed(amount.speed, amount.unit)} />
                </>
            ) : (
                <>
                    <WorkStat
                        label="Step"
                        value={`${work.step.index + 1} of ${work.plan?.steps.length ?? 0}`}
                    />
                    <WorkStat label="Elapsed" value={formatDuration(work.elapsed)} />
                </>
            )}
            <WorkStat
                label="Time left"
                value={work.status === 'running' ? formatLeft(work.left) : 'On hold'}
            />
        </div>
    );
}

function WorkSteps({ work }: { work: WorkProgress }) {
    const steps = work.plan?.steps ?? [];
    return (
        <ol className="m-0 grid list-none gap-1.5 p-0">
            {steps.map((step, index) => {
                const finished = work.status === 'done' || index < work.step.index;
                const current = !finished && index === work.step.index;
                return (
                    <li key={step.label} className="flex items-center gap-2 text-sm">
                        <span
                            className={cn(
                                'grid size-[18px] flex-none place-items-center rounded-full border',
                                finished && 'border-primary bg-primary text-primary-foreground',
                                current && 'border-primary',
                                !finished && !current && 'border-border-strong',
                            )}
                        >
                            {finished ? (
                                <HugeiconsIcon
                                    icon={Tick02Icon}
                                    className="size-3"
                                    strokeWidth={3}
                                />
                            ) : current ? (
                                <span
                                    className={cn(
                                        'size-2 rounded-full bg-primary',
                                        work.status === 'running' && 'motion-safe:animate-pulse',
                                    )}
                                />
                            ) : null}
                        </span>
                        <span
                            className={cn(
                                'min-w-0 flex-1 truncate',
                                finished || current ? 'text-foreground' : 'text-muted-foreground',
                                current && 'font-medium',
                            )}
                        >
                            {step.label}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {finished
                                ? formatDuration(step.seconds)
                                : current
                                  ? `${Math.round(work.step.fraction * 100)}%`
                                  : index === work.step.index + 1
                                    ? 'Next'
                                    : ''}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

function workHeading(work: WorkProgress) {
    const title = work.plan?.title ?? '';
    const count = work.plan?.steps.length ?? 0;
    if (work.status === 'done')
        return { title: `${title} · done`, detail: `Finished in ${formatDuration(work.total)}` };
    if (work.status === 'cancelled')
        return { title: 'Cancelled', detail: 'Nothing was changed. You can start again any time.' };
    const step = `Step ${work.step.index + 1} of ${count} · ${work.current?.label ?? ''}`;
    if (work.status === 'paused') return { title: `${title} · paused`, detail: step };
    return { title, detail: step };
}

function WorkActions({ work }: { work: WorkProgress }) {
    if (work.status === 'done')
        return (
            <div className="flex justify-end gap-2">
                <Button size="sm" onClick={work.restart}>
                    <HugeiconsIcon icon={ReloadIcon} />
                    Run again
                </Button>
                <Button size="sm" variant="primary" onClick={work.dismiss}>
                    Show the result
                </Button>
            </div>
        );
    if (work.status === 'cancelled')
        return (
            <div className="flex justify-end gap-2">
                <Button size="sm" onClick={work.dismiss}>
                    Close
                </Button>
                <Button size="sm" variant="primary" onClick={work.restart}>
                    <HugeiconsIcon icon={ReloadIcon} />
                    Start again
                </Button>
            </div>
        );
    return (
        <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => work.setBackground(true)}>
                <HugeiconsIcon icon={ArrowShrink02Icon} />
                Keep working
            </Button>
            <span className="flex-1" />
            {work.status === 'paused' ? (
                <Button size="sm" onClick={work.resume}>
                    <HugeiconsIcon icon={PlayIcon} />
                    Resume
                </Button>
            ) : (
                <Button size="sm" onClick={work.pause}>
                    <HugeiconsIcon icon={PauseIcon} />
                    Pause
                </Button>
            )}
            <ConfirmButton
                confirmation={{ title: 'Cancel this operation?', action: 'Cancel operation' }}
                size="sm"
                variant="outline-danger"
                onClick={work.cancel}
            >
                <HugeiconsIcon icon={Cancel01Icon} />
                Cancel
            </ConfirmButton>
        </div>
    );
}

function WorkPill({ work }: { work: WorkProgress }) {
    return (
        <Button
            className="absolute right-3 bottom-3 h-10 gap-2.5 rounded-full pr-3.5 pl-2 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)]"
            onClick={() => work.setBackground(false)}
            aria-label={`${work.plan?.title ?? ''}, ${work.percent}% done. Show progress`}
        >
            <WorkRing work={work} size="sm" />
            <span className="text-sm">{work.plan?.title}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
                {work.status === 'running' ? formatLeft(work.left) : `${work.percent}%`}
            </span>
        </Button>
    );
}

function WorkOverlay({ work, children }: { work: WorkProgress; children: ReactNode }) {
    if (work.dismissed) return children;
    if (work.plan && !work.background && work.status !== 'done')
        return (
            <div className="relative flex min-h-0 flex-1 flex-col">
                {children}
                <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--canvas)_78%,transparent)] motion-safe:animate-in motion-safe:fade-in-0">
                    <section
                        aria-label={work.plan.title}
                        className="grid w-[min(298px,86%)] gap-2.5 rounded-xl border border-border bg-card p-4 shadow-[0_18px_50px_-20px_rgb(15_23_42/0.35)] motion-safe:animate-in motion-safe:zoom-in-95"
                    >
                        <b className="text-[13px] font-semibold">{work.plan.title}</b>
                        <WorkBar work={work} />
                        <span
                            role="status"
                            aria-live="polite"
                            className="text-xs text-muted-foreground"
                        >
                            {work.status === 'cancelled' ? 'Cancelled' : plainLine(work)}
                        </span>
                        <span>
                            <Button
                                size="sm"
                                onClick={work.status === 'cancelled' ? work.dismiss : work.cancel}
                            >
                                {work.status === 'cancelled' ? 'Close' : 'Cancel'}
                            </Button>
                        </span>
                    </section>
                </div>
            </div>
        );
    const heading = workHeading(work);
    return (
        <div className="relative flex min-h-0 flex-1 flex-col">
            {children}
            {work.background ? (
                <WorkPill work={work} />
            ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--canvas)_78%,transparent)] motion-safe:animate-in motion-safe:fade-in-0">
                    <section
                        aria-label={work.plan?.title}
                        className="grid w-[min(420px,92%)] gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-[0_18px_50px_-20px_rgb(15_23_42/0.35)] motion-safe:animate-in motion-safe:zoom-in-95"
                    >
                        <div className="flex items-center gap-3">
                            <WorkRing work={work} />
                            <div role="status" aria-live="polite" className="grid min-w-0 gap-0.5">
                                <b className="truncate font-semibold">{heading.title}</b>
                                <span className="truncate text-xs text-muted-foreground">
                                    {heading.detail}
                                </span>
                            </div>
                        </div>
                        {work.status === 'cancelled' ? null : (
                            <>
                                <WorkBar work={work} />
                                <WorkStats work={work} />
                                <WorkSteps work={work} />
                            </>
                        )}
                        <WorkActions work={work} />
                    </section>
                </div>
            )}
        </div>
    );
}

function plainLine(work: WorkProgress) {
    const amount = work.amount;
    return [
        work.current?.label ?? '',
        amount ? formatAmount(amount.done, amount.total, amount.unit) : null,
        work.status === 'running' ? null : 'Paused',
    ]
        .filter(Boolean)
        .join(' · ');
}

function lineText(work: WorkProgress) {
    const amount = work.amount;
    const count = work.plan?.steps.length ?? 0;
    const running = work.status === 'running';
    return [
        count > 1 ? `Step ${work.step.index + 1} of ${count}: ${work.current?.label ?? ''}` : null,
        amount ? formatAmount(amount.done, amount.total, amount.unit) : `${work.percent}%`,
        amount && running ? formatSpeed(amount.speed, amount.unit) : null,
        running ? formatLeft(work.left) : 'Paused',
    ]
        .filter(Boolean)
        .join(' · ');
}

function LiveWork({
    plan,
    actions = ['pause', 'cancel'],
    onDone,
    onCancel,
}: {
    plan: WorkPlan;
    actions?: ('pause' | 'cancel')[];
    onDone?: () => void;
    onCancel?: () => void;
}) {
    const work = useWorkProgress(plan, true);
    const doneRef = useRef(onDone);
    useEffect(() => {
        doneRef.current = onDone;
    });
    useEffect(() => {
        if (work.status === 'done') doneRef.current?.();
    }, [work.status]);
    if (work.status === 'done')
        return (
            <span className="flex items-center gap-1.5 text-sm text-primary-text">
                <HugeiconsIcon icon={Tick02Icon} className="size-4" strokeWidth={2.4} />
                Done in {formatDuration(work.total)}
            </span>
        );
    if (work.status === 'cancelled')
        return (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
                Cancelled · nothing was changed
                <Button size="sm" variant="link" onClick={work.restart}>
                    Start again
                </Button>
            </span>
        );
    return (
        <span className="grid gap-1.5">
            <WorkBar work={work} />
            <span className="flex items-center gap-2">
                <span
                    role="status"
                    className="min-w-0 flex-1 text-xs text-muted-foreground tabular-nums"
                >
                    {lineText(work)}
                </span>
                {actions.includes('pause') ? (
                    <Button
                        size="mini"
                        variant="ghost"
                        aria-label={work.status === 'paused' ? 'Resume' : 'Pause'}
                        onClick={work.status === 'paused' ? work.resume : work.pause}
                    >
                        <HugeiconsIcon icon={work.status === 'paused' ? PlayIcon : PauseIcon} />
                    </Button>
                ) : null}
                {actions.includes('cancel') ? (
                    <Button
                        size="mini"
                        variant="ghost"
                        aria-label="Cancel"
                        onClick={() => {
                            work.cancel();
                            onCancel?.();
                        }}
                    >
                        <HugeiconsIcon icon={StopIcon} />
                    </Button>
                ) : null}
            </span>
        </span>
    );
}

export { LiveWork, WorkOverlay };
