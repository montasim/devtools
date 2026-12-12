import type * as React from 'react';

import { cn } from '@/lib/utils';

/** A key as the spec draws it (`.k`): 11px, outlined, 4px radius. */
function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
    return (
        <kbd
            data-slot="kbd"
            className={cn(
                'rounded border border-line-strong px-1.5 py-px font-sans text-[11px] text-subtle',
                className,
            )}
            {...props}
        />
    );
}

/** A shortcut: one Kbd per key (`['⌘', 'K']`). */
function Keys({ keys, className }: { keys: readonly string[]; className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-1', className)}>
            {keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
            ))}
        </span>
    );
}

export { Kbd, Keys };
