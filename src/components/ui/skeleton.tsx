import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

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
            suppressHydrationWarning
            className={cn(skeletonVariants({ shape }))}
            style={width === undefined ? undefined : { width }}
        />
    );
}

function TextSkeleton({ width }: { width: React.CSSProperties['width'] }) {
    return (
        <span className="flex h-[1lh] max-w-full items-center indent-0">
            <Skeleton width={width} />
        </span>
    );
}

function ValueSkeleton({ like }: { like: string }) {
    return (
        <span
            aria-hidden
            data-slot="value-skeleton"
            suppressHydrationWarning
            className="text-transparent select-none [text-decoration-skip-ink:none] [text-decoration:line-through_0.78em_var(--border-strong)] motion-safe:animate-pulse"
        >
            {like}
        </span>
    );
}

function SkeletonRegion({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div role="status" aria-busy="true" aria-label={t(label)} className="contents">
            {children}
        </div>
    );
}

const LINE_WIDTHS = ['62%', '88%', '74%', '46%'];

function LinesSkeleton() {
    return (
        <div
            role="status"
            aria-busy="true"
            aria-label={t('Loading')}
            className="flex min-h-full w-full flex-1 flex-col gap-3.5 bg-card p-5"
        >
            {LINE_WIDTHS.map((width) => (
                <Skeleton key={width} width={width} />
            ))}
        </div>
    );
}

export { LinesSkeleton, Skeleton, SkeletonRegion, TextSkeleton, ValueSkeleton };
