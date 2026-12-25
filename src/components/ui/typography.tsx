import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

const headingVariants = cva('font-heading text-foreground tracking-tight', {
    variants: {
        level: {
            1: 'text-2xl font-semibold',
            2: 'text-xl font-semibold',
            3: 'text-base font-semibold',
        },
    },
    defaultVariants: { level: 1 },
});

type HeadingProps = VariantProps<typeof headingVariants> & { children: ReactNode };

export function Heading({ level = 1, children }: HeadingProps) {
    const Tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
    return <Tag className={cn(headingVariants({ level }))}>{t(children)}</Tag>;
}

const textVariants = cva('m-0', {
    variants: {
        tone: { default: 'text-foreground', muted: 'text-muted-foreground', inherit: '' },
        size: { lg: 'text-[15px]', sm: 'text-sm', xs: 'text-xs', inherit: '' },
        truncate: { true: 'min-w-0 shrink! truncate', false: '' },
    },
    defaultVariants: { tone: 'default', size: 'sm' },
});

type TextProps = VariantProps<typeof textVariants> & { children: ReactNode };

export function Text({ tone, size, truncate, children }: TextProps) {
    return <p className={cn(textVariants({ tone, size, truncate }))}>{t(children)}</p>;
}
