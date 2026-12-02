import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Buttons follow the approved prototype (Tailwind v3 `shadow-sm` = v4 `shadow-xs`):
 * - `primary` (alias `default`) is the prototype's `.btn-primary` (dialog confirm, Copy, Download): white, slate-200 inset
 *   outline, small shadow; styled in app.css so it also covers `split-l` / `split-r` / `copied`.
 * - `outline` is the toolbar Save / Share look (real border, darkens on hover).
 * - `ghost` for quiet actions (dialog Cancel, pane header actions, header icon buttons).
 * - `destructive` is the soft rose confirm (Delete / Turn off); `danger-ghost` the quiet Clear.
 * Icons follow the prototype's font sizes: 14px in text buttons, 18px in `icon`, 16px in `icon-sm`.
 */
const buttonVariants = cva(
    'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-medium focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'btn-primary',
                primary: 'btn-primary',
                outline:
                    'rounded-lg border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:shadow-none disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-700 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/5 dark:hover:text-white dark:disabled:hover:border-white/15 dark:disabled:hover:bg-transparent dark:disabled:hover:text-slate-200',
                ghost: 'rounded-lg text-slate-600 hover:bg-slate-100 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-white/5 dark:disabled:hover:bg-transparent',
                'danger-ghost':
                    'rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:hover:bg-transparent disabled:hover:text-slate-600 dark:text-slate-300 dark:hover:bg-rose-500/10 dark:disabled:hover:bg-transparent',
                destructive:
                    'rounded-lg bg-rose-50 text-rose-700 shadow-xs ring-1 ring-rose-200 ring-inset hover:bg-rose-100 hover:ring-rose-300 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/20',
                link: 'text-brand-600 hover:underline dark:text-brand-400',
            },
            size: {
                default: "h-9 px-3.5 text-sm [&_svg:not([class*='size-'])]:size-3.5",
                sm: "h-8 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
                lg: "h-10 px-3 text-sm [&_svg:not([class*='size-'])]:size-3.5",
                icon: "size-9 [&_svg:not([class*='size-'])]:size-[18px]",
                'icon-sm': "size-8 [&_svg:not([class*='size-'])]:size-4",
                inline: 'h-auto p-0 text-sm',
            },
        },
        compoundVariants: [
            // Pane-header actions (Sample, Import, Clear…) are h-8 with rounded-md, like the prototype
            {
                variant: ['ghost', 'danger-ghost'],
                size: ['sm', 'icon-sm'],
                className: 'rounded-md',
            },
            { variant: 'outline', size: 'icon-sm', className: 'rounded-md' },
        ],
        defaultVariants: { variant: 'outline', size: 'default' },
    },
);

function Button({
    className,
    variant,
    size,
    asChild = false,
    type,
    ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
    const Comp = asChild ? Slot.Root : 'button';
    return (
        <Comp
            data-slot="button"
            type={asChild ? type : (type ?? 'button')}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
}

export { Button, buttonVariants };
