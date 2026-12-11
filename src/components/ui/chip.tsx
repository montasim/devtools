import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

/** The spec's pill (`.pill`): 28px rounded filter and suggestion chips; `on` is the chosen one. */
const chipVariants = cva(
    'inline-flex h-7 shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full border px-2.5 text-[12.5px] [&_svg]:size-[15px]',
    {
        variants: {
            tone: {
                default: 'border-line-strong bg-surface text-ink hover:bg-surface-2',
                on: 'border-brand bg-brand-soft font-semibold text-brand-ink',
                ai: 'border-ai-soft bg-ai-soft text-ai',
            },
        },
        defaultVariants: { tone: 'default' },
    },
);

function Chip({
    className,
    tone,
    ...props
}: React.ComponentProps<'button'> & VariantProps<typeof chipVariants>) {
    return (
        <button
            type="button"
            data-slot="chip"
            className={cn(chipVariants({ tone }), className)}
            {...props}
        />
    );
}

/** An attached file in a composer or header (`.fchip`): 26px, tinted, icon and name. */
function FileChip({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="file-chip"
            className={cn(
                'inline-flex h-[26px] items-center gap-[5px] rounded-[7px] bg-surface-2 px-2 text-xs [&_svg]:size-[15px]',
                className,
            )}
            {...props}
        />
    );
}

export { Chip, chipVariants, FileChip };
