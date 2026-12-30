import {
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
import { t } from '@/lib/language';

function WorkBar({ work }: { work: WorkProgress }) {
    const steps = work.plan?.steps ?? [];
    const running = work.status === 'running';
    return (
        <div
            role="progressbar"
            aria-valuenow={work.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t(work.plan?.title)}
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
                            {t(step.label)}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {finished
                                ? formatDuration(step.seconds)
                                : current
                                  ? `${Math.round(work.step.fraction * 100)}%`
                                  : index === work.step.index + 1
                                    ? t('Next')
                                    : ''}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

const LONG_SECONDS = 8;

export type LiveRun = { title: string; stage?: string; progress?: { done: number; total: number } };

function liveAmount(progress: LiveRun['progress']) {
    if (!progress || !progress.total) return undefined;
    if (progress.total === 100) return `${Math.round(progress.done)}%`;
    if (progress.total >= 1_000_000)
        return formatAmount(progress.done / 1_000_000, progress.total / 1_000_000, 'MB');
    return `${progress.done} of ${progress.total}`;
}

function StripBar({ fraction: given }: { fraction?: number }) {
    const fraction = given === undefined || given >= 1 ? undefined : given;
    return (
        <span
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={fraction === undefined ? undefined : Math.round(fraction * 100)}
            className="h-1.5 overflow-hidden rounded-full bg-secondary"
        >
            <span
                data-slot={fraction === undefined ? 'work-slide' : undefined}
                className={cn(
                    'block h-full rounded-full bg-primary transition-[width] duration-200 ease-linear',
                    fraction === undefined && 'w-1/3',
                )}
                style={fraction === undefined ? undefined : { width: `${fraction * 100}%` }}
            />
        </span>
    );
}

function WorkStrip({
    title,
    line,
    actions,
    floating = false,
    children,
}: {
    title: string;
    line?: string;
    floating?: boolean;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section
            aria-label={t(title)}
            className={cn(
                'grid flex-none gap-2 rounded-xl border border-border bg-card px-3.5 py-3',
                floating
                    ? 'w-full max-w-80 shadow-lg'
                    : 'mx-3 mt-3 shadow-[0_8px_24px_-16px_rgb(15_23_42/0.3)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1',
            )}
        >
            <div className="flex items-center gap-3">
                <div role="status" aria-live="polite" className="grid min-w-0 flex-1 gap-0.5">
                    <b className="truncate text-[13px] font-semibold">{t(title)}</b>
                    {line ? (
                        <span className="truncate text-xs text-muted-foreground tabular-nums">
                            {line}
                        </span>
                    ) : null}
                </div>
                {actions ? (
                    <div className="flex flex-none items-center gap-2">{actions}</div>
                ) : null}
            </div>
            {t(children)}
        </section>
    );
}

function LiveRunCard({ live, aside }: { live: LiveRun; aside: boolean }) {
    const fraction = live.progress?.total
        ? Math.min(1, live.progress.done / live.progress.total)
        : undefined;
    return (
        <div
            data-slot="work-screen"
            className={cn(
                'pointer-events-none absolute inset-0 z-20 flex justify-center p-5',
                aside ? 'items-end' : 'items-center',
            )}
        >
            <WorkStrip floating title={live.stage ?? live.title} line={liveAmount(live.progress)}>
                <StripBar fraction={fraction} />
            </WorkStrip>
        </div>
    );
}

function stripLine(work: WorkProgress) {
    const amount = work.amount;
    const count = work.plan?.steps.length ?? 0;
    const running = work.status === 'running';
    return [
        count > 1
            ? `Step ${work.step.index + 1} of ${count} · ${work.current?.label ?? ''}`
            : work.current?.label,
        amount ? formatAmount(amount.done, amount.total, amount.unit) : `${work.percent}%`,
        running ? formatLeft(work.left) : 'Paused',
    ]
        .filter(Boolean)
        .join(' · ');
}

function PlanStrip({ work }: { work: WorkProgress }) {
    if (work.status === 'cancelled')
        return (
            <WorkStrip
                title="Cancelled"
                line="Nothing was changed."
                actions={
                    <>
                        <Button size="sm" onClick={work.dismiss}>
                            {t('Close')}
                        </Button>
                        <Button size="sm" variant="primary" onClick={work.restart}>
                            <HugeiconsIcon icon={ReloadIcon} />
                            {t('Start again')}
                        </Button>
                    </>
                }
            >
                {null}
            </WorkStrip>
        );
    const long = work.total >= LONG_SECONDS;
    const paused = work.status === 'paused';
    return (
        <WorkStrip
            title={work.plan?.title ?? ''}
            line={stripLine(work)}
            actions={
                <>
                    {long ? (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={paused ? work.resume : work.pause}
                        >
                            <HugeiconsIcon icon={paused ? PlayIcon : PauseIcon} />
                            {paused ? t('Resume') : t('Pause')}
                        </Button>
                    ) : null}
                    <Button size="sm" onClick={work.cancel}>
                        <HugeiconsIcon icon={Cancel01Icon} />
                        {t('Cancel')}
                    </Button>
                </>
            }
        >
            <WorkBar work={work} />
            {long && (work.plan?.steps.length ?? 0) > 1 ? <WorkSteps work={work} /> : null}
        </WorkStrip>
    );
}

function WorkOverlay({
    work,
    active = true,
    live,
    aside = false,
    children,
}: {
    work: WorkProgress;
    active?: boolean;
    live?: LiveRun;
    aside?: boolean;
    children: ReactNode;
}) {
    const strip =
        !live && active && work.plan && !work.dismissed && work.status !== 'done' ? (
            <PlanStrip work={work} />
        ) : null;
    return (
        <div className="relative flex min-h-0 flex-1 flex-col">
            {strip}
            <div
                data-slot="work-main"
                aria-busy={live ? true : undefined}
                data-dim={live && !aside ? '' : undefined}
                className="flex min-h-0 flex-1 flex-col"
            >
                {t(children)}
            </div>
            {live ? <LiveRunCard live={live} aside={aside} /> : null}
        </div>
    );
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
                {t('Done in')} {formatDuration(work.total)}
            </span>
        );
    if (work.status === 'cancelled')
        return (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
                {t('Cancelled · nothing was changed')}
                <Button size="sm" variant="link" onClick={work.restart}>
                    {t('Start again')}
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
                        aria-label={work.status === 'paused' ? t('Resume') : t('Pause')}
                        onClick={work.status === 'paused' ? work.resume : work.pause}
                    >
                        <HugeiconsIcon icon={work.status === 'paused' ? PlayIcon : PauseIcon} />
                    </Button>
                ) : null}
                {actions.includes('cancel') ? (
                    <Button
                        size="mini"
                        variant="ghost"
                        aria-label={t('Cancel')}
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

export { LiveWork, StripBar, WorkOverlay };
