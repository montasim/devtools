import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Buttons as the design spec draws them (`.mb`): 32px, 8px radius, 13px medium text, 17px icons.
 * - `outline` the spec's default button (`mb`); `solid` the main action (`mb pr`); `ai` (`mb ai`);
 *   `selected` a pressed toggle (`mb on`); `ghost` quiet icon and text buttons (`mb gh`);
 *   `glass` on a coloured hero (`mb gl`).
 * - `lg` (40px) only for a page's one main call to action (AGENTS.md §2).
 * `primary`/`default`, `destructive`, `danger-ghost` and `link` are the pre-redesign looks; pages
 * move off them as their phase rebuilds them.
 */
const buttonVariants = cva(
    'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-medium focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                outline:
                    'rounded-lg border border-line-strong bg-surface text-ink hover:bg-surface-2 disabled:hover:bg-surface',
                solid: 'rounded-lg border border-brand bg-brand text-white hover:brightness-110 disabled:hover:brightness-100',
                ai: 'rounded-lg border border-ai bg-ai text-white hover:brightness-110 disabled:hover:brightness-100',
                selected: 'rounded-lg border border-brand bg-brand-soft text-brand-ink',
                ghost: 'rounded-lg border border-transparent text-subtle hover:bg-surface-2 hover:text-ink disabled:hover:bg-transparent',
                glass: 'rounded-lg border border-white/22 bg-white/12 text-white hover:bg-white/20',
                default: 'btn-primary',
                primary: 'btn-primary',
                'danger-ghost':
                    'rounded-lg text-subtle hover:bg-danger-soft hover:text-danger disabled:hover:bg-transparent disabled:hover:text-subtle',
                destructive:
                    'rounded-lg border border-danger/30 bg-danger-soft text-danger hover:border-danger/50',
                link: 'text-brand hover:underline',
            },
            size: {
                default:
                    "h-8 min-w-8 px-[9px] text-[13px] [&_svg:not([class*='size-'])]:size-[17px]",
                sm: "h-8 min-w-8 px-[9px] text-xs [&_svg:not([class*='size-'])]:size-[17px]",
                lg: "h-10 min-w-10 px-3.5 text-[13px] [&_svg:not([class*='size-'])]:size-[17px]",
                icon: "size-8 [&_svg:not([class*='size-'])]:size-[17px]",
                'icon-sm': "size-8 [&_svg:not([class*='size-'])]:size-[17px]",
                inline: 'h-auto p-0 text-[13px]',
            },
        },
        compoundVariants: [{ variant: 'ghost', size: ['default', 'sm'], className: 'px-1.5' }],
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
