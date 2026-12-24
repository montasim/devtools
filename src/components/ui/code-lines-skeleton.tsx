import type { ReactNode } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

const WIDTHS = ['42%', '30%', '68%', '36%', '55%', '48%'];

function CodeLinesSkeleton({ count }: { count: number }) {
    return (
        <div className="m-0 code-text text-foreground">
            {Array.from({ length: count }, (_, index) => (
                <div key={index} data-skeleton-line={index + 1} className="flex items-center">
                    <span
                        data-line-number
                        className="inline-block w-(--code-gutter) flex-none text-muted-foreground opacity-80 select-none"
                    >
                        {index + 1}
                    </span>
                    <Skeleton shape="line" width={WIDTHS[index % WIDTHS.length]} />
                </div>
            ))}
        </div>
    );
}

function ResultFade({ children }: { children: ReactNode }) {
    return (
        <div className="motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0">
            {children}
        </div>
    );
}

export { CodeLinesSkeleton, ResultFade };
