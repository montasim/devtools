import { cn } from '@/lib/utils';

import { PANEL_HEADER, WORKSPACE_CARD, WORKSPACE_GRID } from './workspace-page';

/** /ai-workspace while it loads: the same two cards, header and composer at the same sizes. */
export function WorkspaceSkeleton() {
    return (
        <main
            id="main"
            aria-busy="true"
            aria-label="Loading the AI workspace"
            className="flex min-h-0 flex-1 flex-col p-(--page-gutter)"
        >
            <div className={WORKSPACE_GRID}>
                <div className={cn(WORKSPACE_CARD, 'max-lg:hidden')}>
                    <div className={PANEL_HEADER}>
                        <span className="sk h-3.5 w-12 rounded-full" />
                        <span className="sk h-8 w-17 rounded-lg" />
                    </div>
                    <div className="space-y-0.5 p-2">
                        {[70, 55, 80, 45].map((width) => (
                            <div key={width} className="flex min-h-9 items-center gap-2 px-2.5">
                                <span
                                    className="sk h-3.5 rounded-full"
                                    style={{ width: `${width}%` }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
                <div className={cn(WORKSPACE_CARD, 'max-lg:min-h-[32rem]')}>
                    <div className={PANEL_HEADER}>
                        <span className="sk h-3.5 w-24 rounded-full" />
                        <span className="flex gap-2 lg:hidden">
                            <span className="sk h-8 w-20 rounded-lg" />
                            <span className="sk h-8 w-16 rounded-lg" />
                        </span>
                    </div>
                    <div className="grid flex-1 place-items-center p-4">
                        <div className="grid w-full max-w-sm justify-items-center gap-3">
                            <span className="sk size-14 rounded-2xl" />
                            <span className="sk h-4 w-3/4 rounded-full" />
                            <span className="sk h-3 w-full rounded-full" />
                            <span className="sk h-3 w-2/3 rounded-full" />
                        </div>
                    </div>
                    <div className="shrink-0 px-3 pt-1 pb-2 sm:px-5">
                        <div className="mx-auto grid max-w-3xl rounded-2xl border border-slate-200 dark:border-white/15">
                            <div className="flex min-h-12 items-start px-4 pt-3 pb-1">
                                <span className="sk mt-1 h-3.5 w-64 max-w-full rounded-full" />
                            </div>
                            <div className="flex items-center justify-between px-2 pb-2">
                                <span className="sk size-8 rounded-full" />
                                <span className="sk size-8 rounded-full" />
                            </div>
                        </div>
                        <div className="mx-auto mt-1.5 flex h-4 max-w-3xl justify-center">
                            <span className="sk h-3 w-72 max-w-full rounded-full" />
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
