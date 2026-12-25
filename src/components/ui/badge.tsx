import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';
import { said, t } from '@/lib/language';

const badgeVariants = cva(
    'inline-flex w-fit shrink-0 items-center gap-1 rounded-full font-semibold whitespace-nowrap [&>svg]:size-[17px]',
    {
        variants: {
            tone: {
                neutral: 'bg-secondary text-muted-foreground',
                success: 'bg-primary-soft text-primary-text',
                ai: 'bg-ai-soft text-ai',
                warning: 'bg-warning-soft text-warning',
                danger: 'bg-destructive-soft text-destructive',
            },
            size: {
                default: 'h-[22px] px-2 text-label',
                sm: 'px-1.5 py-px text-2xs',
                lg: 'h-[30px] px-2 text-base',
                xs: 'h-[18px] px-2 text-label',
            },
        },
        defaultVariants: { tone: 'neutral', size: 'default' },
    },
);

function Badge({
    className,
    tone,
    size,
    onRemove,
    removeLabel,
    children,
    ...props
}: React.ComponentProps<'span'> &
    VariantProps<typeof badgeVariants> & { onRemove?: () => void; removeLabel?: string }) {
    return (
        <span
            data-slot="badge"
            className={cn(badgeVariants({ tone, size }), className)}
            {...said(props)}
        >
            {t(children)}
            {onRemove ? (
                <button
                    type="button"
                    aria-label={t(removeLabel)}
                    onClick={onRemove}
                    className="tap-area inline-flex cursor-pointer items-center opacity-80 hover:opacity-100"
                >
                    <HugeiconsIcon icon={Cancel01Icon} className="size-[17px]" />
                </button>
            ) : null}
        </span>
    );
}

export { Badge, badgeVariants };
