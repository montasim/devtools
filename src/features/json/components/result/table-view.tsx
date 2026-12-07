import { TableIcon } from '@hugeicons/core-free-icons';

import type { Json } from '../../engine';
import { Centered, NoMatches } from './states';

/** Big tables show this many rows; Copy and Download still include every row. */
const MAX_ROWS = 500;

/**
 * A list of records as a table: JSON → CSV's preview (nested fields become `a.b` columns) and
 * CSV's Table view (with row numbers).
 */
export function TableView({
    cols,
    rows,
    numbered = false,
    note = 'Preview of the CSV file. Copy or download to get the raw text.',
    empty,
}: {
    cols: string[];
    rows: Record<string, Json | undefined>[];
    numbered?: boolean;
    note?: string;
    empty?: string;
}) {
    const shown = rows.length > MAX_ROWS ? rows.slice(0, MAX_ROWS) : rows;
    if (empty && !shown.length) return <NoMatches>{empty}</NoMatches>;
    // An object with no fields ({} or [{}]) has nothing to make columns from: say so, not an empty grid
    if (!cols.length)
        return (
            <Centered icon={TableIcon} tone="slate" title="No columns to show">
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {numbered
                        ? 'The first row is empty, so there are no column names. Put the headers on the first line.'
                        : 'The objects have no fields, so there is nothing to turn into columns. Add some fields, like {"name": "Ada"}.'}
                </p>
            </Centered>
        );
    return (
        <div className="p-4">
            {shown.length < rows.length && (
                <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    Showing the first {MAX_ROWS} of {rows.length} rows. Copy and Download include
                    them all.
                </p>
            )}
            <div className="overflow-auto rounded-lg border border-slate-200 dark:border-white/10">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/5">
                        <tr>
                            {numbered && (
                                <th className="w-10 px-3 py-2 text-right font-mono font-normal text-slate-400 dark:text-slate-500">
                                    #
                                </th>
                            )}
                            {cols.map((c) => (
                                <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap">
                                    {c}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {shown.length === 0 && (
                            <tr>
                                <td
                                    colSpan={cols.length + (numbered ? 1 : 0)}
                                    className="px-3 py-6 text-center text-slate-500 dark:text-slate-400"
                                >
                                    Only the header row — there are no data rows yet.
                                </td>
                            </tr>
                        )}
                        {shown.map((r, i) => (
                            <tr key={i} className="border-t border-slate-100 dark:border-white/5">
                                {numbered && (
                                    <td className="px-3 py-2 text-right font-mono text-slate-400 select-none dark:text-slate-500">
                                        {i + 1}
                                    </td>
                                )}
                                {cols.map((c) => {
                                    const v = r[c];
                                    const s = v === undefined || v === null ? '' : String(v);
                                    return (
                                        <td
                                            key={c}
                                            title={s.length > 40 ? s : undefined}
                                            className="max-w-xs truncate px-3 py-2 font-mono whitespace-nowrap"
                                        >
                                            {s || (
                                                <span className="text-slate-300 dark:text-slate-600">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {note && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{note}</p>}
        </div>
    );
}
