import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Small status pill (library rows: Active, Expired…). `outlined` adds the inset ring the prototype uses
 * on standalone pills (footer "Your data never leaves your device"); `dot` puts a status dot first.
 */
const badgeVariants = cva(
    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
    {
        variants: {
            tone: {
                neutral:
                    'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-white/10 dark:text-slate-400 dark:ring-white/10',
                brand: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
                amber: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
                rose: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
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
