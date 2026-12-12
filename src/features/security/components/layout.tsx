import type { ReactNode } from 'react';

import { BAR } from '@/features/json/components/quick-input';
import { cn } from '@/lib/utils';

/*
 * The two page layouts of the security tools. Kept apart from the rest of the security UI so the
 * loading outlines (which show before that code arrives) can use them without loading it.
 */

/**
 * The spec's flush panes: the cards inside lose their corners, borders and shadows and are split
 * by one line — under each other on narrow screens, beside each other on wide ones.
 */
const FLUSH =
    ' [&>*]:rounded-none [&>*]:border-0 [&>*]:border-line [&>*]:shadow-none [&>*+*]:border-t! @min-[70rem]/workspace:[&>*+*]:border-t-0! @min-[70rem]/workspace:[&>*+*]:border-l!';

/**
 * Input card | result card, filling the window like the JSON workspace; one above the other on
 * narrow screens, where the input card keeps its full height (a form never hides its button in a
 * squeezed scroll box) and the result card takes the rest.
 */
export const SPLIT =
    'flex h-full min-h-[360px] flex-col *:min-h-[320px] *:flex-1 *:first:flex-none @min-[70rem]/workspace:grid @min-[70rem]/workspace:grid-cols-2' +
    FLUSH;

/**
 * For builders where every tap changes the result (cron): on narrow screens both cards share the
 * window, the builder scrolling inside its card, so the result stays in view.
 */
export const PICKER_SPLIT =
    'grid h-full min-h-[360px] @min-[70rem]/workspace:grid-cols-2 *:min-h-[320px]' + FLUSH;

export const EVEN_SPLIT =
    SPLIT + ' grid-rows-[repeat(2,minmax(320px,1fr))] @min-[70rem]/workspace:grid-rows-1';

/** One card for file workflows, with an optional import section above the editing or result area. */
export const FILE_WORKSPACE =
    'flex min-h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900 [&>[data-workspace-panel]]:rounded-none [&>[data-workspace-panel]]:border-0 [&>[data-workspace-panel]]:shadow-none [&>[data-workspace-panel]:first-child:not(:only-child)]:flex-none [&>[data-workspace-panel]+[data-workspace-panel]]:min-h-64 [&>[data-workspace-panel]+[data-workspace-panel]]:border-t [&>[data-workspace-panel]+[data-workspace-panel]]:border-slate-200 dark:[&>[data-workspace-panel]+[data-workspace-panel]]:border-white/10';

export const WORKSPACE_DROP_ZONE = 'my-4 mx-auto w-[calc(100%-2rem)] max-w-2xl';

export const DOCUMENT_SPLIT =
    SPLIT +
    ' @min-[58rem]/workspace:grid @min-[58rem]/workspace:grid-cols-2 @min-[58rem]/workspace:[&>*+*]:border-t-0! @min-[58rem]/workspace:[&>*+*]:border-l!';

export const SHARE_PANES =
    'grid h-full min-h-[360px] gap-3 *:min-h-[320px] @min-[52rem]/workspace:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]';

export const SHORTENER_PANES =
    'grid min-h-0 flex-1 content-start overflow-y-auto @min-[58rem]/workspace:grid-cols-[minmax(0,1fr)_18rem] @min-[58rem]/workspace:grid-rows-[minmax(0,1fr)] @min-[58rem]/workspace:overflow-hidden';

export const SHORTENER_HISTORY =
    'flex min-h-0 min-w-0 flex-col border-t border-slate-200 @min-[58rem]/workspace:border-t-0 @min-[58rem]/workspace:border-l dark:border-white/10';

export const PANEL_FOOTER =
    'flex min-h-8 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-1.5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400';

export const PANEL_HEADER_ROW =
    'flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-[5px]';

export const PANEL_SETTINGS =
    'flex min-w-0 flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2 empty:hidden dark:border-white/10 dark:bg-white/3';

/** Keep pane actions together at the end of the title row. */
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
