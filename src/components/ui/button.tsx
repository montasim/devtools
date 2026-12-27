import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { said, t } from '@/lib/language';

const buttonVariants = cva(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[17px]",
    {
        variants: {
            variant: {
                outline:
                    'border-border-strong bg-card text-foreground hover:bg-secondary aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-text aria-expanded:bg-secondary',
                primary: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
                ai: 'border-ai bg-ai text-primary-foreground hover:bg-ai/90',
                ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground aria-pressed:text-primary-text aria-expanded:bg-secondary',
                destructive:
                    'border-destructive bg-destructive-soft text-destructive hover:bg-destructive hover:text-primary-foreground',
                'outline-danger':
                    'border-border-strong bg-card text-destructive hover:bg-destructive-soft',
                dashed: 'border-dashed border-border-strong bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                fold: 'border-transparent px-0! font-semibold! text-foreground hover:text-primary-text',
                link: 'h-auto border-transparent px-0 text-primary underline-offset-4 hover:underline',
            },
            size: {
                default: 'h-7 min-w-7 px-2 text-base phone:h-9 phone:min-w-9',
                sm: 'h-7 min-w-7 px-2 text-xs phone:h-9 phone:min-w-9',
                field: 'h-7 min-w-7 px-2 text-sm font-normal phone:h-9 phone:min-w-9',
                icon: 'size-7 px-0 phone:size-9',
                'icon-sm': 'h-7 w-8 px-0 phone:h-9 phone:w-9',
                mini: 'size-6 min-w-6 rounded-md px-0',
                bare: 'size-[17px] min-w-0 rounded-sm border-0 px-0',
            },
        },
        compoundVariants: [{ variant: 'ghost', size: 'default', class: 'px-1.5' }],
        defaultVariants: {
            variant: 'outline',
            size: 'default',
        },
    },
);

const ICON_ONLY = new Set(['icon', 'icon-sm', 'mini', 'bare']);

function Button({
    className,
    variant = 'outline',
    size = 'default',
    asChild = false,
    tooltipSide = 'bottom',
    title,
    ...props
}: React.ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & {
        asChild?: boolean;
        tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
    }) {
    const Comp = asChild ? Slot.Root : 'button';
    const tip = ICON_ONLY.has(size ?? '') ? (title ?? props['aria-label']) : undefined;
    const button = (
        <Comp
            data-slot="button"
            data-variant={variant}
            data-size={size}
            title={tip ? undefined : title}
            className={cn(buttonVariants({ variant, size, className }))}
            {...said(props)}
        />
    );
    if (!tip) return button;
    return (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side={tooltipSide}>{t(tip)}</TooltipContent>
        </Tooltip>
    );
}

export { Button, buttonVariants };
