import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';

const skeletonVariants = cva(
    'block flex-none rounded-md bg-[linear-gradient(90deg,var(--border),color-mix(in_srgb,var(--border-strong)_70%,var(--border))_50%,var(--border))] bg-size-[200%_100%] motion-safe:animate-work-sheen',
    {
        variants: {
            shape: {
                line: 'h-3',
                glyph: 'size-7 rounded-lg',
                block: 'h-full w-full rounded-lg',
            },
        },
        defaultVariants: { shape: 'line' },
    },
);

function Skeleton({
    shape,
    width,
}: VariantProps<typeof skeletonVariants> & { width?: React.CSSProperties['width'] }) {
    return (
        <span
            aria-hidden
            data-slot="skeleton"
            className={cn(skeletonVariants({ shape }))}
            style={width === undefined ? undefined : { width }}
        />
    );
}

function SkeletonRegion({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div role="status" aria-busy="true" aria-label={label} className="contents">
            {children}
        </div>
    );
}

export { Skeleton, SkeletonRegion };
