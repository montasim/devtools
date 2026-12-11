import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A task's own view in an AI Workspace chat card: the card's width, scrolling past 24rem. */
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
