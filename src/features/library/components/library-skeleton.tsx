/** Row widths, so the placeholder list doesn't look stamped out. */
const ROWS = [
    [38, 62],
    [30, 54],
    [44, 70],
    [34, 58],
    [26, 48],
    [40, 66],
    [32, 60],
];

function Row({ title, line }: { title: number; line: number }) {
    return (
        <li className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 max-sm:flex-wrap dark:border-white/5">
            <span className="sk size-4 shrink-0 rounded-[4px]" />
            <span className="sk size-9 shrink-0 rounded-lg" />
            <span className="flex h-[38px] min-w-0 flex-1 flex-col justify-center gap-2 max-sm:basis-[calc(100%-6rem)]">
                <span className="sk block h-3.5 rounded-full" style={{ width: `${title}%` }} />
                <span className="sk block h-3 rounded-full" style={{ width: `${line}%` }} />
            </span>
            <span className="sk hidden h-3 w-16 rounded-full sm:block" />
            {/* Phones: the row's actions sit on their own line, under the text */}
            <span className="flex w-full gap-0.5 pl-[4.75rem] sm:hidden">
                {[0, 1, 2].map((i) => (
                    <span key={i} className="grid size-8 place-items-center">
                        <span className="sk size-4 rounded" />
                    </span>
                ))}
            </span>
        </li>
    );
}

/**
 * /library while it loads: the same frame, header, filters, tabs and list as the page, at the
 * same sizes, so nothing moves when the real one takes over.
 */
export function LibrarySkeleton() {
    return (
        <main
            id="main"
            aria-busy="true"
            aria-label="Loading your library"
            className="min-h-0 flex-1 overflow-y-auto pointer-fine:[scrollbar-gutter:stable]"
        >
            <div className="px-6 py-6 sm:px-8 pointer-fine:sm:pr-[22px]">
                <header className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
                    <div className="min-w-0 flex-1">
                        <span className="sk block h-8 w-28 rounded-lg" />
                        {/* The description wraps to two lines on phones */}
                        <span className="mt-1 flex h-10 flex-col justify-center gap-[22px] sm:h-5 sm:gap-0">
                            <span className="sk block h-3.5 w-full max-w-sm rounded-full" />
                            <span className="sk block h-3.5 w-1/3 rounded-full sm:hidden" />
                        </span>
                    </div>
                    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                        <span className="sk h-8 flex-1 rounded-lg max-sm:basis-full sm:w-56 sm:flex-none" />
                        <span className="sk h-8 w-36 rounded-lg max-sm:flex-1" />
                        <span className="sk h-8 w-32 rounded-lg max-sm:flex-1" />
                    </div>
                </header>

                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
                    <div className="flex h-12 items-center gap-5 border-b border-slate-200 px-5 dark:border-white/10">
                        {[64, 104, 76, 48, 36].map((w) => (
                            <span key={w} className="sk h-4 rounded-full" style={{ width: w }} />
                        ))}
                    </div>
                    <div className="flex h-11 items-center gap-3 border-b border-slate-200 px-4 dark:border-white/10">
                        <span className="sk size-4 rounded-[4px]" />
                        <span className="sk h-3.5 w-28 rounded-full" />
                    </div>
                    <div className="flex h-[29.5px] items-center border-b border-slate-100 bg-slate-50/70 px-4 dark:border-white/5 dark:bg-white/[0.02]">
                        <span className="sk block h-2.5 w-14 rounded-full" />
                    </div>
                    <ul>
                        {ROWS.map(([title, line], i) => (
                            <Row key={i} title={title} line={line} />
                        ))}
                    </ul>
                </section>
            </div>
        </main>
    );
}
