import { Slot } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * A row in a side list (`.hrow`): sidebar groups, settings categories, history. 32px, icon, label,
 * an optional count on the right; `active` is tinted brand. Pass `asChild` to render a Link.
 */
function NavRow({
    className,
    active = false,
    asChild = false,
    ...props
}: React.ComponentProps<'button'> & { active?: boolean; asChild?: boolean }) {
    const Comp = asChild ? Slot.Root : 'button';
    return (
        <Comp
            data-slot="nav-row"
            data-active={active || undefined}
            className={cn(
                'mx-1.5 flex min-h-8 shrink-0 items-center gap-2 overflow-hidden rounded-lg px-3 text-left text-ellipsis whitespace-nowrap hover:bg-surface-2 [&_svg]:size-[17px] [&_svg]:text-subtle',
                active &&
                    'bg-brand-soft font-semibold text-brand-ink hover:bg-brand-soft [&_svg]:text-brand-ink',
                className,
            )}
            {...props}
        />
    );
}

/** The count at the end of a NavRow (`.cnt`). */
function NavCount({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            className={cn('ml-auto text-[11.5px] font-normal text-subtle', className)}
            {...props}
        />
    );
}

export { NavCount, NavRow };
