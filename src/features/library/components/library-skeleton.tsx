import { LIBRARY_ROW, LIBRARY_ROW_ACTIONS, LIBRARY_ROW_DETAILS } from './library-row-layout';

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
        <li className={LIBRARY_ROW}>
            <span className="sk size-4 shrink-0 rounded-[4px]" />
            <span className="flex min-w-0 items-center gap-3">
                <span className="sk size-9 shrink-0 rounded-lg" />
                <span className="flex h-11 min-w-0 flex-1 flex-col justify-center gap-2">
                    <span className="sk block h-3.5 rounded-full" style={{ width: `${title}%` }} />
                    <span className="sk block h-3 rounded-full" style={{ width: `${line}%` }} />
                </span>
            </span>
            <span className={LIBRARY_ROW_DETAILS}>
                <span className="sk h-3 w-16 rounded-full" />
                <span className={LIBRARY_ROW_ACTIONS}>
                    {[0, 1].map((i) => (
                        <span key={i} className="grid size-8 place-items-center">
                            <span className="sk size-4 rounded" />
                        </span>
                    ))}
                </span>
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
            className="flex min-h-0 flex-1 flex-col"
        >
            <div className="grid min-h-0 flex-1 lg:grid-cols-[13.5rem_minmax(0,1fr)] xl:grid-cols-[13.5rem_minmax(0,1fr)_24rem]">
                <aside className="flex flex-col border-r border-line bg-surface max-lg:hidden">
                    <div className="grid gap-0.5 p-2">
                        {[56, 80, 60, 40, 32].map((w) => (
                            <span key={w} className="flex h-8 items-center gap-2 px-2.5">
                                <span className="sk size-4 rounded" />
                                <span className="sk h-3 rounded-full" style={{ width: w }} />
                            </span>
                        ))}
                    </div>
                </aside>
                <section className="flex min-h-0 min-w-0 flex-col bg-surface">
                    <div className="flex flex-wrap gap-2 border-b border-line p-2.5">
                        <span className="sk h-8 flex-1 rounded-lg max-sm:basis-full sm:w-56 sm:flex-none" />
                        <span className="sk h-8 min-w-36 rounded-lg max-sm:flex-1 lg:hidden" />
                        <span className="sk h-8 min-w-32 rounded-lg max-sm:flex-1" />
                    </div>
                    <div className="flex h-12 items-center gap-5 border-b border-line px-5 lg:hidden">
                        {[64, 104, 76, 48, 36].map((w) => (
                            <span key={w} className="sk h-4 rounded-full" style={{ width: w }} />
                        ))}
                    </div>
                    <div className="flex h-11 items-center gap-3 border-b border-line px-4">
                        <span className="sk size-4 rounded-[4px]" />
                        <span className="sk h-3.5 w-28 rounded-full" />
                    </div>
                    <ul>
                        {ROWS.map(([title, line], i) => (
                            <Row key={i} title={title} line={line} />
                        ))}
                    </ul>
                </section>
                <aside className="border-l border-line bg-surface max-xl:hidden" />
            </div>
        </main>
    );
}
