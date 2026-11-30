import type { Json } from '../../engine';

/** CSV preview: each item in the list is a row, nested fields become `a.b` columns. */
export function TableView({
    cols,
    rows,
}: {
    cols: string[];
    rows: Record<string, Json | undefined>[];
}) {
    return (
        <div className="p-4">
            <div className="overflow-auto rounded-lg border border-slate-200 dark:border-white/10">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-white/5">
                        <tr>
                            {cols.map((c) => (
                                <th key={c} className="px-3 py-2 font-semibold whitespace-nowrap">
                                    {c}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i} className="border-t border-slate-100 dark:border-white/5">
                                {cols.map((c) => (
                                    <td key={c} className="px-3 py-2 font-mono whitespace-nowrap">
                                        {r[c] === undefined || r[c] === null ? '' : String(r[c])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Preview of the CSV file. Copy or download to get the raw text.
            </p>
        </div>
    );
}
