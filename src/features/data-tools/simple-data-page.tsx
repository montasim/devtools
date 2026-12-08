import { useDeferredValue, useEffect, useMemo } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { TableView } from '@/features/json/components/result/table-view';
import { CSV_DELIMITERS, DELIMITER_NAMES } from '@/features/json/engine/csv';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { ToolError } from '@/features/security/components/security-results';
import { textFormats } from '@/features/security/components/text-formats';
import type { Operation } from '@/features/security/components/security-workspace';
import { NumberField } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';

import { mockCsv, MOCK_CSV_DEFAULTS, MOCK_COLUMN_TYPES } from './mock-csv';
import { runStatistics } from './statistics';
import { DATA_INPUT_LIMIT, STATS_TASKS, type StatsTask } from './specs';

const delimiters = CSV_DELIMITERS.map((value) => ({ value, label: DELIMITER_NAMES[value] }));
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

export default function SimpleDataPage({
    task,
    operation,
}: {
    task: StatsTask | 'sample-mock-csv';
    operation: Operation;
}) {
    const mock = task === 'sample-mock-csv';
    const [input, setInput] = usePreference(
        'data.' + task + '.input',
        operation.initialInput ?? '',
    );
    const [options, setOptions] = usePreference('data.mock.settings', MOCK_CSV_DEFAULTS);
    const [percentile, setPercentile] = usePreference('data.statistics.percentile', 90);
    const query = useDeferredValue(input);
    const result = useMemo(() => {
        if (!query.trim()) return {};
        try {
            if (query.length > DATA_INPUT_LIMIT)
                throw new Error('Enter at most 5 million characters.');
            return mock
                ? { table: mockCsv(query, options) }
                : { report: runStatistics(task, query, percentile) };
        } catch (error) {
            return { error: (error as Error).message };
        }
    }, [mock, options, percentile, query, task]);
    const title = mock ? 'Mock CSV Generator' : STATS_TASKS[task].label;
    const output =
        result.table?.output ?? (result.report ? JSON.stringify(result.report, null, 2) : '');
    const file = !mock
        ? 'statistics.json'
        : options.delimiter === '\t'
          ? 'mock-data.tsv'
          : 'mock-data.csv';
    const mime = !mock
        ? 'application/json'
        : options.delimiter === '\t'
          ? 'text/tab-separated-values'
          : 'text/csv';
    const { publish } = operation;
    useEffect(() => {
        publish(
            output
                ? { cards: [{ label: title, text: output }], title, text: output, file }
                : undefined,
        );
    }, [file, output, publish, title]);
    const formats = output
        ? textFormats({
              text: output,
              title,
              file,
              mime,
              label: mock ? (options.delimiter === '\t' ? 'TSV' : 'CSV') : 'JSON',
          })
        : [];
    return (
        <div className={EVEN_SPLIT} data-enter-group>
            <TextPane
                title={mock ? 'Column schema' : 'Numbers'}
                text={input}
                setText={setInput}
                placeholder={
                    mock
                        ? 'Enter one name:type definition per line'
                        : 'Paste numbers separated by commas, spaces or new lines'
                }
                footer={
                    mock && (
                        <details className="max-w-full">
                            <summary className="cursor-pointer font-medium">
                                Supported column types
                            </summary>
                            <p className="py-1 break-words">{MOCK_COLUMN_TYPES.join(', ')}</p>
                        </details>
                    )
                }
            />
            <Panel
                fill
                title={mock ? 'Generated CSV' : 'Statistics'}
                guide="data-simple-result"
                settings={
                    !input.trim() ? null : mock ? (
                        <div
                            data-guide="data-simple-controls"
                            className="flex min-w-0 flex-wrap items-center gap-2"
                        >
                            <NumberField
                                label="Rows"
                                min={1}
                                max={1000}
                                value={options.count}
                                onChange={(count) => setOptions({ ...options, count })}
                            />
                            <NumberField
                                label="Seed"
                                min={-2147483648}
                                max={4294967295}
                                value={options.seed}
                                onChange={(seed) => setOptions({ ...options, seed })}
                            />
                            <BarSelect
                                label="Delimiter"
                                options={delimiters}
                                value={options.delimiter}
                                onChange={(delimiter) => setOptions({ ...options, delimiter })}
                            />
                        </div>
                    ) : task === 'stats-percentile' ? (
                        <NumberField
                            label="Percentile"
                            min={0}
                            max={100}
                            step={0.1}
                            value={percentile}
                            onChange={setPercentile}
                        />
                    ) : null
                }
                actions={
                    <>
                        {output && (
                            <CopyChip text={output} what={mock ? 'CSV data' : 'statistics'} />
                        )}
                        <SplitDownload formats={formats} disabled={!formats.length} />
                    </>
                }
            >
                <Motion motionKey={result.error ?? output} className="flex min-h-0 flex-1 flex-col">
                    {result.error ? (
                        <div className="p-4">
                            <ToolError message={result.error} />
                        </div>
                    ) : result.table ? (
                        <TableView
                            cols={result.table.headers}
                            rows={result.table.rows.map((row) =>
                                Object.fromEntries(
                                    result.table!.headers.map((header, i) => [header, row[i]]),
                                ),
                            )}
                            numbered
                            note=""
                        />
                    ) : result.report ? (
                        <dl className="sec-cascade grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-2 p-4">
                            {Object.entries(result.report).map(([key, value]) => (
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
                    ) : (
                        <Empty task={task} title="Your result will appear here">
                            {mock
                                ? 'Describe the columns to generate. Use one name:type definition per line.'
                                : 'Enter one or more numbers to see the calculations.'}
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
