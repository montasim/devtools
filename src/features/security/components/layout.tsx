import type { ReactNode } from 'react';

import { BAR } from '@/features/json/components/quick-input';
import { cn } from '@/lib/utils';

/*
 * The two page layouts of the security tools. Kept apart from the rest of the security UI so the
 * loading outlines (which show before that code arrives) can use them without loading it.
 */

/**
 * Input card | result card, filling the window like the JSON workspace; one above the other on
 * narrow screens.
 */
export const SPLIT =
    'grid h-full min-h-[360px] gap-3 @min-[70rem]/workspace:grid-cols-2 *:min-h-[320px]';

/** A pane title stays to the left. Its controls wrap together at the right. */
export function PaneControls({ children }: { children: ReactNode }) {
    return (
        <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
            {children}
        </div>
    );
}

/** The card's header row of fields and settings — the same bar as the other single-card tools. */
export function Bar({
    children,
    actions,
    className,
}: {
    children: ReactNode;
    /** Copy, Download, Generate…: kept together at the right; the settings wrap first. */
    actions?: ReactNode;
    className?: string;
}) {
    // While a field shows its error underneath, the row lines up at the top so buttons stay level with the field
    const alert = 'has-[[role=alert]]:items-start';
    if (!actions)
        return <div className={cn(BAR, 'sm:flex-wrap', alert, className)}>{children}</div>;
    return (
        <div
            className={cn(BAR, 'items-start sm:items-center', 'sm:has-[[role=alert]]:items-start')}
        >
            <div
                className={cn('flex min-w-0 flex-1 flex-wrap items-center gap-2', alert, className)}
            >
                {children}
            </div>
            <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:justify-end max-sm:border-t max-sm:border-slate-100 max-sm:pt-2 dark:max-sm:border-white/5">
                {actions}
            </div>
        </div>
    );
}
