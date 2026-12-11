import type * as React from 'react';

import { cn } from '@/lib/utils';

/** A skeleton block (`sk`): the shape of what's coming, never a spinner (AGENTS.md §4). */
function Skeleton({
    className,
    width,
    height = 12,
    ...props
}: React.ComponentProps<'span'> & { width?: number | string; height?: number }) {
    return (
        <span
            aria-hidden
            data-slot="skeleton"
            className={cn(
                'block shrink-0 rounded-md bg-[linear-gradient(90deg,var(--ln),color-mix(in_srgb,var(--ln2)_70%,var(--ln))_50%,var(--ln))]',
                className,
            )}
            style={{ width, height }}
            {...props}
        />
    );
}

/** The "will appear here", empty and no-match states (`ph`): icon, title, what to do, an action. */
function EmptyState({
    icon,
    title,
    children,
    action,
    className,
}: {
    icon?: React.ReactNode;
    title: React.ReactNode;
    children?: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            data-slot="empty-state"
            className={cn(
                'flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-subtle',
                className,
            )}
        >
            {icon && <span className="text-brand [&_svg]:size-7">{icon}</span>}
            <b className="text-[15px] font-semibold text-ink">{title}</b>
            {children && <span className="max-w-[340px] text-[13px]">{children}</span>}
            {action}
        </div>
    );
}

/** A progress bar (`.bar`): 6px, brand fill; `value` from 0 to 1. */
function Progress({ value, className }: { value: number; className?: string }) {
    return (
        <span
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(value * 100)}
            data-slot="progress"
            className={cn('block h-1.5 overflow-hidden rounded-[3px] bg-surface-2', className)}
        >
            <span
                className="block h-full rounded-[3px] bg-brand motion-safe:transition-[width]"
                style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
            />
        </span>
    );
}

export { EmptyState, Progress, Skeleton };
