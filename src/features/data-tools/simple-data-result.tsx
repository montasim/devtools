import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { TableView } from '@/features/json/components/result/table-view';

import type { mockCsv } from './mock-csv';
import type { runStatistics } from './statistics';

const displayNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 10 });
const labels: Record<string, string> = {
    count: 'Count',
    sum: 'Sum',
    mean: 'Mean',
    median: 'Median',
    modes: 'Mode',
    min: 'Minimum',
    max: 'Maximum',
    range: 'Range',
    populationVariance: 'Population variance',
    populationDeviation: 'Population standard deviation',
    sampleVariance: 'Sample variance',
    sampleDeviation: 'Sample standard deviation',
    q1: 'First quartile (Q1)',
    q3: 'Third quartile (Q3)',
    iqr: 'Interquartile range',
    lowerFence: 'Lower outlier fence',
    upperFence: 'Upper outlier fence',
    outliers: 'Outliers',
    percentile: 'Requested percentile',
    value: 'Percentile value',
    percentiles: 'Common percentiles',
};
function readable(value: number | number[] | Record<string, number> | null) {
    if (value === null) return 'Requires at least two values';
    if (Array.isArray(value))
        return value.length
            ? value
                  .slice(0, 100)
                  .map((n) => displayNumber.format(n))
                  .join(', ') + (value.length > 100 ? ' … (' + value.length + ' values)' : '')
            : 'None';
    if (typeof value === 'object')
        return Object.entries(value)
            .map(([key, val]) => key + ' · ' + displayNumber.format(val))
            .join('\n');
    return displayNumber.format(value);
}

/** Each statistic in its own tile, by its readable name. */
export function StatsReport({ report }: { report: ReturnType<typeof runStatistics> }) {
    return (
        <dl className="sec-cascade grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-2 p-4">
            {Object.entries(report).map(([key, value]) => (
                <div
                    key={key}
                    className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                >
                    <dt className="text-xs text-slate-500">{labels[key] ?? key}</dt>
                    <dd className="mt-1 font-mono text-sm break-all whitespace-pre-line">
                        {readable(value)}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** Generated rows as a numbered table. */
export function MockTable({ table }: { table: ReturnType<typeof mockCsv> }) {
    return (
        <TableView
            cols={table.headers}
            rows={table.rows.map((row) =>
                Object.fromEntries(table.headers.map((header, i) => [header, row[i]])),
            )}
            numbered
            note=""
        />
    );
}

/** The AI Workspace chat's view of a statistics result, the same tiles as its page. */
export default function StatsChatView({ data }: ChatViewProps<ReturnType<typeof runStatistics>>) {
    return (
        <ChatFrame>
            <StatsReport report={data} />
        </ChatFrame>
    );
}

/** The AI Workspace chat's view of mock CSV: the page's table. */
export function MockChatView({ data }: ChatViewProps<ReturnType<typeof mockCsv>>) {
    return (
        <ChatFrame>
            <MockTable table={data} />
        </ChatFrame>
    );
}
