import type * as React from 'react';

import { cn } from '@/lib/utils';

/** The prototype's text field: h-10, slate-200 border, brand border + soft ring on focus. */
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(
                'h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-rose-500 dark:border-white/10 dark:bg-zinc-800',
                className,
            )}
            {...props}
        />
    );
}

export { Input };
