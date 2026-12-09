import { SparklesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { cn } from '@/lib/utils';

/** Marks a page where an on-device AI model does part of the work. */
export function AiBadge({ className }: { className?: string }) {
    return (
        <span
            title="Uses an on-device AI model"
            className={cn(
                'inline-flex shrink-0 items-center gap-0.5 rounded-full bg-violet-50 px-1.5 py-px text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200 ring-inset dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30',
                className,
            )}
        >
            <HugeiconsIcon icon={SparklesIcon} size={10} aria-hidden />
            AI
        </span>
    );
}
