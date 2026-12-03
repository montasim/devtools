import {
    AlertCircleIcon,
    CancelCircleIcon,
    CheckmarkCircle02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/* The rows of the lookup pages' summaries (DNS, SSL/TLS, WHOIS, link preview): a label, a mark, the answer. */

export type Level = 'good' | 'warn' | 'bad';
export const MARK = {
    good: { icon: CheckmarkCircle02Icon, tone: 'text-brand-600 dark:text-brand-400' },
    warn: { icon: AlertCircleIcon, tone: 'text-amber-600 dark:text-amber-400' },
    bad: { icon: CancelCircleIcon, tone: 'text-rose-600 dark:text-rose-400' },
};

export function Fact({
    label,
    level,
    children,
}: {
    label: string;
    level?: Level;
    children: ReactNode;
}) {
    return (
        <section className="sec-row border-b border-slate-100 px-4 py-3 dark:border-white/5">
            <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                {label}
                {level && (
                    <HugeiconsIcon
                        icon={MARK[level].icon}
                        size={14}
                        className={cn('ml-auto', MARK[level].tone)}
                    />
                )}
            </h3>
            {children}
        </section>
    );
}

export const Tag = ({ children, title }: { children: ReactNode; title?: string }) => (
    <span
        title={title}
        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-white/10 dark:text-slate-200"
    >
        {children}
    </span>
);

export const Muted = ({ children }: { children: ReactNode }) => (
    <p className="mt-0.5 text-xs break-all text-slate-500 dark:text-slate-400">{children}</p>
);

/** A grey band naming the section below it (Chain, Status, Tags…). */
export const Band = ({ children }: { children: ReactNode }) => (
    <h3 className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-zinc-800 dark:text-slate-300">
        {children}
    </h3>
);
