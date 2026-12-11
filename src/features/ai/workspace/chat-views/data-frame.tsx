import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** The chat result card's box for a task's own view: the engine views' border, height and scroll. */
export function ChatFrame({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <div
            className={cn(
                'chat-view max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900',
                className,
            )}
        >
            {children}
        </div>
    );
}
