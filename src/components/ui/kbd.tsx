import type * as React from 'react';

import { cn } from '@/lib/utils';

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
    return (
        <kbd
            data-slot="kbd"
            className={cn(
                'inline-flex h-[18px] items-center rounded-sm border border-border-strong px-1.5 font-sans text-2xs leading-none text-muted-foreground phone:hidden',
                className,
            )}
            {...props}
        />
    );
}

export { Kbd };
