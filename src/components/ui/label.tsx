import { cva, type VariantProps } from 'class-variance-authority';
import { Label as LabelPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const labelVariants = cva('select-none peer-disabled:opacity-45', {
    variants: {
        kind: {
            field: 'text-xs text-muted-foreground',
            section: 'text-label font-semibold tracking-[0.04em] text-muted-foreground uppercase',
            inline: 'flex cursor-pointer items-center gap-1.5 text-[length:inherit] text-inherit',
        },
    },
    defaultVariants: { kind: 'field' },
});

function Label({
    className,
    kind,
    ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>) {
    return (
        <LabelPrimitive.Root
            data-slot="label"
            className={cn(labelVariants({ kind }), className)}
            {...props}
        />
    );
}

export { Label, labelVariants };
