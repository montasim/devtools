import { useEffect, useState } from 'react';

export type WorkStep = { label: string; seconds: number; total?: number; unit?: string };

export type WorkPlan = { title: string; steps: WorkStep[]; at?: number };

export type WorkStatus = 'running' | 'paused' | 'cancelled' | 'done';

const TICK_MS = 100;

export function workTotal(plan: WorkPlan) {
    return plan.steps.reduce((sum, step) => sum + step.seconds, 0);
}

export function workAt(plan: WorkPlan, elapsed: number) {
    let start = 0;
    for (const [index, step] of plan.steps.entries()) {
        if (elapsed < start + step.seconds || index === plan.steps.length - 1) {
            const fraction = Math.min(1, Math.max(0, (elapsed - start) / step.seconds));
            return { index, fraction, start };
        }
        start += step.seconds;
    }
    return { index: 0, fraction: 0, start: 0 };
}

export function workPace(at: number) {
    return 1 + 0.18 * Math.sin(at / 0.9) + 0.07 * Math.sin(at / 0.23);
}

function startAt(plan: WorkPlan) {
    if (plan.at !== undefined) return workTotal(plan) * plan.at;
    let start = 0;
    for (const step of plan.steps) {
        if (step.total !== undefined) return start + step.seconds * 0.6;
        start += step.seconds;
    }
    return workTotal(plan) * 0.45;
}

export function useWorkProgress(plan: WorkPlan | undefined, active: boolean) {
    const [elapsed, setElapsed] = useState(() => (plan ? startAt(plan) : 0));
    const [status, setStatus] = useState<WorkStatus>('running');
    const [background, setBackground] = useState(false);
    const [dismissed, setDismissed] = useState(false);
    const total = plan ? workTotal(plan) : 0;
    const running = active && !!plan && status === 'running' && !dismissed;
    useEffect(() => {
        if (!running) return;
        const timer = window.setInterval(() => {
            setElapsed((value) => {
                const next = value + (TICK_MS / 1000) * workPace(value);
                if (next >= total) {
                    setStatus('done');
                    setBackground(false);
                    return total;
                }
                return next;
            });
        }, TICK_MS);
        return () => window.clearInterval(timer);
    }, [running, total]);
    const step = plan ? workAt(plan, elapsed) : { index: 0, fraction: 0, start: 0 };
    const current = plan?.steps[step.index];
    const pace = workPace(elapsed);
    const amount =
        current?.total === undefined
            ? undefined
            : {
                  done: current.total * step.fraction,
                  total: current.total,
                  unit: current.unit ?? '',
                  speed: status === 'running' ? (current.total / current.seconds) * pace : 0,
              };
    return {
        plan,
        status,
        elapsed,
        total,
        percent: total ? Math.round((elapsed / total) * 100) : 0,
        step,
        current,
        amount,
        left: status === 'running' ? (total - elapsed) / pace : total - elapsed,
        background,
        dismissed,
        pause: () => setStatus('paused'),
        resume: () => setStatus('running'),
        cancel: () => {
            setStatus('cancelled');
            setBackground(false);
        },
        restart: () => {
            setElapsed(0);
            setStatus('running');
            setDismissed(false);
        },
        setBackground,
        dismiss: () => setDismissed(true),
    };
}

export type WorkProgress = ReturnType<typeof useWorkProgress>;

const PLAN: WorkPlan = {
    title: 'Test',
    steps: [
        { label: 'a', seconds: 2 },
        { label: 'b', seconds: 3 },
    ],
};
console.assert(workTotal(PLAN) === 5, 'steps add up');
console.assert(workAt(PLAN, 1).index === 0 && workAt(PLAN, 1).fraction === 0.5, 'first step');
console.assert(workAt(PLAN, 3.5).index === 1 && workAt(PLAN, 3.5).fraction === 0.5, 'second step');
console.assert(workAt(PLAN, 9).fraction === 1, 'past the end stays on the last step');
