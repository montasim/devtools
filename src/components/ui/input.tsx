import { cva, type VariantProps } from 'class-variance-authority';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const inputVariants = cva(
    'h-7 min-w-0 rounded-lg border border-border-strong bg-card px-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary-soft disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive file:border-0 file:bg-transparent file:text-sm file:font-medium',
    {
        variants: {
            tone: {
                default: '',
                missing: 'border-warning ring-3 ring-warning-soft',
                secret: 'bg-[color-mix(in_srgb,var(--primary-text)_6%,var(--card))] font-mono',
            },
            width: {
                full: 'w-full',
                fit: 'field-sizing-content',
                shortcut: 'w-24 text-center',
                wide: 'field-sizing-content min-w-[120px]',
            },
        },
        defaultVariants: { tone: 'default', width: 'full' },
    },
);

function Input({
    className,
    tone,
    width,
    type,
    icon,
    ...props
}: React.ComponentProps<'input'> & VariantProps<typeof inputVariants> & { icon?: IconSvgElement }) {
    if (icon) {
        return (
            <span
                className={cn('relative inline-flex', width === 'full' || !width ? 'w-full' : '')}
            >
                <HugeiconsIcon
                    icon={icon}
                    className="pointer-events-none absolute top-1/2 left-[9px] size-[17px] -translate-y-1/2 text-muted-foreground"
                />
                <input
                    type={type}
                    data-slot="input"
                    className={cn(inputVariants({ tone, width }), 'pl-8', className)}
                    {...props}
                />
            </span>
        );
    }
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(inputVariants({ tone, width }), className)}
            {...props}
        />
    );
}

export { Input, inputVariants };
