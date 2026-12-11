import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';
import { TableView } from '@/features/json/components/result/table-view';

import { chartSvg } from './chart-svg';
import type { CsvPreview } from './csv-studio';
import type { CsvDataTask } from './specs';

const counts = new Intl.NumberFormat('en', { maximumSignificantDigits: 7 });

function asTable(headers: string[], rows: string[][]) {
    return rows.map((row) => Object.fromEntries(headers.map((name, i) => [name, row[i] ?? ''])));
}

function Profile({ report }: { report: NonNullable<CsvPreview['report']> }) {
    const columns = [
        'Column',
        'Present',
        'Missing',
        'Missing %',
        ...(report.some((r) => 'type' in r) ? ['Type', 'Distinct'] : []),
    ];
    return (
        <>
            <TableView
                cols={columns}
                rows={report.map((column) => ({
                    Column: column.name,
                    Present: column.present,
                    Missing: column.missing,
                    'Missing %': column.rows
                        ? counts.format((column.missing / column.rows) * 100) + '%'
                        : '—',
                    ...('type' in column && { Type: column.type, Distinct: column.distinct }),
                }))}
                note=""
            />
            <div className="sec-cascade grid gap-2 px-4 pb-4">
                {report.map(
                    (column) =>
                        'top' in column &&
                        column.top && (
                            <details
                                key={column.name}
                                className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                            >
                                <summary className="cursor-pointer break-all text-sm font-medium">
                                    {column.name}
                                </summary>
                                {column.stats && (
                                    <dl className="mt-3 grid grid-cols-2 gap-3">
                                        {(
                                            [
                                                ['Mean', column.stats.mean],
                                                ['Median', column.stats.median],
                                                ['Minimum', column.stats.min],
                                                ['Maximum', column.stats.max],
                                                [
                                                    'Standard deviation',
                                                    column.stats.populationDeviation,
                                                ],
                                                ['Outliers', column.stats.outlierCount],
                                            ] as const
                                        ).map(([label, value]) => (
                                            <div key={label}>
                                                <dt className="text-xs text-slate-500">{label}</dt>
                                                <dd className="text-sm break-all">
                                                    {counts.format(value)}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                )}
                                {column.stats?.outliers.length ? (
                                    <p className="mt-3 break-all text-xs text-slate-600 dark:text-slate-400">
                                        Outlier values ·{' '}
                                        {column.stats.outliers
                                            .map((value) => counts.format(value))
                                            .join(', ')}
                                    </p>
                                ) : null}
                                {column.distribution?.length ? (
                                    <div className="mt-3 grid gap-1">
                                        <p className="text-xs font-medium">Distribution</p>
                                        {column.distribution.map((bin, i) => (
                                            <label
                                                key={i}
                                                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 text-xs"
                                            >
                                                <span className="break-all">
                                                    {counts.format(bin.start)} –{' '}
                                                    {counts.format(bin.end)}
                                                </span>
                                                <progress
                                                    value={bin.count}
                                                    max={Math.max(
                                                        ...column.distribution!.map(
                                                            ({ count }) => count,
                                                        ),
                                                    )}
                                                    className="h-2 w-full accent-brand-600"
                                                />
                                                <span>{bin.count}</span>
                                            </label>
                                        ))}
                                    </div>
                                ) : null}
                                {column.top.length > 0 && (
                                    <TableView
                                        cols={['Value', 'Count']}
                                        rows={column.top.map(({ value, count }) => ({
                                            Value: value,
                                            Count: count,
                                        }))}
                                        note="Most frequent values"
                                    />
                                )}
                            </details>
                        ),
                )}
            </div>
        </>
    );
}

/** The CSV tools' result: counts, duplicates, then the chart, column report, SQL or table. */
export function CsvResultBody({ task, result }: { task: CsvDataTask; result: CsvPreview }) {
    const { chart } = result;
    const svg = chart ? chartSvg(chart) : '';
    const profile = !!result.report;
    const graph = !!chart;
    const sql = task === 'csv-to-sql';
    return (
        <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10">
                <span>
                    {result.rowCount.toLocaleString()} of {result.inputRows.toLocaleString()} rows
                </span>
                <span>{result.headers.length} columns</span>
                {result.duplicates && (
                    <span>
                        {result.duplicateCount} duplicate{' '}
                        {result.duplicateCount === 1 ? 'row' : 'rows'}
                    </span>
                )}
                {!profile && !graph && result.rowCount > result.rows.length && (
                    <span>Preview shows the first {result.rows.length} rows</span>
                )}
            </div>
            {result.duplicates && task === 'csv-duplicates' && result.duplicates.length > 0 && (
                <details className="px-4 pt-3">
                    <summary className="cursor-pointer text-sm">Duplicate row numbers</summary>
                    <TableView
                        cols={['Row', 'First occurrence']}
                        rows={result.duplicates.map(({ row, first }) => ({
                            Row: row,
                            'First occurrence': first,
                        }))}
                        note="Up to the first 100 duplicates"
                    />
                </details>
            )}
            {chart ? (
                svg ? (
                    <>
                        <img
                            className="mx-auto w-full max-w-3xl p-3"
                            alt={chart.type + ' chart of ' + chart.yLabel + ' by ' + chart.xLabel}
                            src={
                                'data:image/svg+xml;charset=utf-8,' +
                                encodeURIComponent(svg.replace(/[\uD800-\uDFFF]/gu, '\uFFFD'))
                            }
                        />
                        {chart.total > chart.points.length && (
                            <p className="px-4 text-xs text-slate-500">
                                {chart.points.length} displayed points from {chart.total} categories
                                or values.
                            </p>
                        )}
                        <details className="px-4 pb-4">
                            <summary className="cursor-pointer text-sm">Chart data</summary>
                            <TableView
                                cols={
                                    chart.type === 'scatter'
                                        ? ['Label', 'X', 'Value']
                                        : ['Label', 'Value']
                                }
                                rows={chart.points.map(({ label, x, y }) => ({
                                    Label: label,
                                    X: x,
                                    Value: y,
                                }))}
                                note=""
                            />
                        </details>
                    </>
                ) : (
                    <NoMatches>Choose a numeric column with values to plot.</NoMatches>
                )
            ) : result.report ? (
                <Profile report={result.report} />
            ) : sql ? (
                result.output ? (
                    <CodeView text={result.output} language="sql" wrap />
                ) : (
                    <NoMatches>
                        No rows to insert. Enable Create table to keep the schema.
                    </NoMatches>
                )
            ) : !result.rowCount && result.inputRows ? (
                <NoMatches>Change or clear the filters to see rows.</NoMatches>
            ) : (
                <TableView
                    cols={result.headers}
                    rows={asTable(result.headers, result.rows)}
                    numbered
                    note=""
                />
            )}
        </>
    );
}

/** The AI Workspace chat's view of a CSV tool's result, the same as its page shows. */
export default function CsvChatView({ data }: ChatViewProps<CsvPreview & { task: CsvDataTask }>) {
    return (
        <ChatFrame>
            <CsvResultBody task={data.task} result={data} />
        </ChatFrame>
    );
}
