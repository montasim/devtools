import type * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * The spec's text field (`.in`): 32px, 8px radius, 12.5px text, strong border; brand border and a
 * soft ring on focus. `secret` is the tinted look for passwords and keys (`.in.sec`).
 */
function Input({
    className,
    type,
    secret = false,
    ...props
}: React.ComponentProps<'input'> & { secret?: boolean }) {
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(
                'h-8 w-full min-w-0 rounded-lg border border-line-strong bg-surface px-[9px] text-[12.5px] text-ink placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand/25 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger',
                secret && 'bg-[color-mix(in_srgb,var(--brt)_6%,var(--sf))] font-mono',
                className,
            )}
            {...props}
        />
    );
}

export { Input };
