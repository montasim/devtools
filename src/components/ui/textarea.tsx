import type * as React from 'react';

import { cn } from '@/lib/utils';
import { said } from '@/lib/language';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                'field-sizing-content min-h-16 w-full rounded-lg border border-border-strong bg-card px-[9px] py-2 text-sm leading-[1.4] text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary-soft disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive',
                className,
            )}
            {...said(props)}
        />
    );
}

export { Textarea };
