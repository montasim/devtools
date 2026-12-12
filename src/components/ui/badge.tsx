import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Small status pill (spec `.badge`: 22px, 11.5px semibold; library rows: Active, Expired…). `outlined` adds the inset ring the prototype uses
 * on standalone pills (footer "Your data never leaves your device"); `dot` puts a status dot first.
 */
const badgeVariants = cva(
    'inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[11.5px] font-semibold',
    {
        variants: {
            tone: {
                neutral: 'bg-surface-2 text-subtle ring-line',
                brand: 'bg-brand-soft text-brand-ink ring-brand/30',
                ai: 'bg-ai-soft text-ai ring-ai/30',
                amber: 'bg-warn-soft text-warn ring-warn/30',
                rose: 'bg-danger-soft text-danger ring-danger/30',
                sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
            },
            outlined: { true: 'ring-1 ring-inset', false: '' },
        },
        defaultVariants: { tone: 'neutral', outlined: false },
    },
);

const DOT: Record<NonNullable<VariantProps<typeof badgeVariants>['tone']>, string> = {
    neutral: 'bg-slate-400',
    brand: 'bg-brand-500',
    ai: 'bg-ai',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    sky: 'bg-sky-500',
};

function Badge({
    className,
    tone,
    outlined,
    dot = false,
    children,
    ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { dot?: boolean }) {
    return (
        <span
            data-slot="badge"
            className={cn(badgeVariants({ tone, outlined }), className)}
            {...props}
        >
            {dot && (
                <span className={cn('size-1.5 rounded-full', DOT[tone ?? 'neutral'])} aria-hidden />
            )}
            {children}
        </span>
    );
}

export { Badge, badgeVariants };
