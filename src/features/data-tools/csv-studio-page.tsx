import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';
import { TableView } from '@/features/json/components/result/table-view';
import { CSV_DELIMITERS, DELIMITER_NAMES } from '@/features/json/engine/csv';
import { inputKey } from '@/features/json/workspace-keys';
import { useIncomingFile } from '@/features/library/file-handoff';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { imageFormats, textFormats } from '@/features/security/components/text-formats';
import type { Operation } from '@/features/security/components/security-workspace';
import { svgToPng } from '@/features/json/download/images';
import { NumberField } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { useWorkspaceStore } from '@/stores/workspace-store';

import { chartSvg } from './chart-svg';
import { DataField, DataToggle, InsertControls, choices } from './controls';
import {
    CHART_TYPES,
    FILTER_TYPES,
    NORMALIZATIONS,
    csvDefaults,
    type CsvStudioOptions,
    type CsvStudioResult,
} from './csv-studio';
import { CSV_TASKS, DATA_INPUT_LIMIT, type CsvDataTask } from './specs';

type Preview = CsvStudioResult & { rowCount: number; duplicateCount: number };
type Request = { task: CsvDataTask; input: string; options: CsvStudioOptions };
type Reply = { request: Request; revision: number; result?: Preview; error?: string };
const noOptions: Partial<CsvStudioOptions> = {};
const delimiterOptions = CSV_DELIMITERS.map((value) => ({ value, label: DELIMITER_NAMES[value] }));
const inputDelimiters = [{ value: 'auto' as const, label: 'Auto detect' }, ...delimiterOptions];
const modeOptions = choices(['table', 'profile', 'chart'] as const);
const counts = new Intl.NumberFormat('en', { maximumSignificantDigits: 7 });

function columnOptions(headers: string[], fallback: string) {
    return [{ value: '', label: fallback }, ...headers.map((value) => ({ value, label: value }))];
}
function asTable(headers: string[], rows: string[][]) {
    return rows.map((row) => Object.fromEntries(headers.map((name, i) => [name, row[i] ?? ''])));
}

function StudioControls({
    label,
    collapsed,
    children,
}: {
    label: string;
    collapsed: boolean;
    children: ReactNode;
}) {
    return collapsed ? (
        <details className="border-b border-slate-200 dark:border-white/10">
            <summary className="min-h-9 cursor-pointer px-4 py-2 text-xs font-medium">
                {label}
            </summary>
            {children}
        </details>
    ) : (
        children
    );
}

function Profile({ report }: { report: NonNullable<Preview['report']> }) {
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

export default function CsvStudioPage({
    task,
    operation,
}: {
    task: CsvDataTask;
    operation: Operation;
}) {
    const doc = inputKey(task);
    const input = useWorkspaceStore((state) => state.docs[doc] ?? '');
    const setDoc = useWorkspaceStore((state) => state.setDoc);
    const setLastTask = useWorkspaceStore((state) => state.setLastTask);
    const [custom, store] = usePreference<Partial<CsvStudioOptions>>('csv-data.' + task, noOptions);
    const options = useMemo(() => ({ ...csvDefaults(task), ...custom }), [task, custom]);
    const request = useMemo(() => ({ task, input, options }), [task, input, options]);
    const [settled, setSettled] = useState<Reply>();
    const [readError, setReadError] = useState('');
    const [importOpen, setImportOpen] = useState(false);
    const importRevision = useRef(0);
    const revision = useRef(0);
    const setInput = (next: string) => {
        importRevision.current++;
        setReadError('');
        setDoc(doc, next);
    };
    useEffect(() => {
        setLastTask('csv', task);
        if (operation.initialInput !== undefined) setDoc(doc, operation.initialInput);
    }, [doc, operation.initialInput, setDoc, setLastTask, task]);

    async function read(file: File) {
        const sequence = ++importRevision.current;
        if (file.size > DATA_INPUT_LIMIT) {
            setReadError('Choose a text file below 5 MB.');
            return;
        }
        try {
            const value = await file.text();
            if (sequence === importRevision.current) setInput(value);
        } catch {
            if (sequence === importRevision.current) setReadError('The file could not be read.');
        }
    }
    useIncomingFile(task, (file) => void read(file));
    useEffect(
        () => () => {
            importRevision.current++;
        },
        [],
    );
    useEffect(() => {
        if (!request.input.trim()) return;
        let worker: Worker | undefined;
        const timer = window.setTimeout(() => {
            try {
                worker = new Worker(new URL('./csv-studio.worker.ts', import.meta.url), {
                    type: 'module',
                });
                worker.onmessage = ({
                    data,
                }: MessageEvent<{ result?: Preview; error?: string }>) => {
                    setSettled({ request, revision: ++revision.current, ...data });
                    worker?.terminate();
                };
                worker.onerror = () => {
                    setSettled({
                        request,
                        revision: ++revision.current,
                        error: 'The CSV processor could not start.',
                    });
                    worker?.terminate();
                };
                worker.postMessage(request);
            } catch {
                setSettled({
                    request,
                    revision: ++revision.current,
                    error: 'The CSV processor could not start.',
                });
            }
        }, 140);
        return () => {
            window.clearTimeout(timer);
            worker?.terminate();
        };
    }, [request]);

    const current = settled?.request === request ? settled : undefined;
    const result = current?.result;
    const available = settled?.request.input === input ? settled.result : undefined;
    const headers = available?.headers ?? [];
    const sourceHeaders = available?.sourceHeaders ?? [];
    const chart = result?.chart;
    const svg = chart ? chartSvg(chart) : '';
    const payload = result?.chart
        ? JSON.stringify(result.chart, null, 2)
        : result?.report
          ? JSON.stringify(result.report, null, 2)
          : (result?.output ?? '');
    const sql = task === 'csv-to-sql';
    const toTsv = task === 'csv-to-tsv' || (!sql && result?.delimiter === '\t');
    const dataFile = sql ? 'inserts.sql' : toTsv ? 'data.tsv' : 'data.csv';
    const mime = sql ? 'application/sql' : toTsv ? 'text/tab-separated-values' : 'text/csv';
    const file = chart ? 'chart-data.json' : result?.report ? 'column-report.json' : dataFile;
    const { publish } = operation;
    useEffect(() => {
        publish(
            payload
                ? { text: payload, cards: [{ label: CSV_TASKS[task].label, text: payload }], file }
                : undefined,
        );
    }, [payload, file, publish, task]);

    const update = <K extends keyof CsvStudioOptions>(key: K, next: CsvStudioOptions[K]) =>
        store({ ...custom, [key]: next });
    const column = (
        label: string,
        setting: 'column' | 'sortBy' | 'filterBy' | 'chartX' | 'chartY',
        items: { value: string; label: string }[],
    ) => {
        const selected = options[setting];
        const available = items.some(({ value }) => value === selected)
            ? items
            : [...items, { value: selected, label: selected + ' (unavailable)' }];
        return (
            <BarSelect
                label={label}
                value={String(available.findIndex(({ value }) => value === selected))}
                options={available.map((item, index) => ({
                    value: String(index),
                    label: item.label,
                }))}
                onChange={(index) => update(setting, available[Number(index)].value)}
            />
        );
    };
    const field = (
        label: string,
        key:
            | 'rename'
            | 'splitOn'
            | 'splitPrefix'
            | 'mergeName'
            | 'mergeWith'
            | 'filterText'
            | 'missingMarkers',
        placeholder?: string,
    ) => (
        <DataField
            label={label}
            value={options[key]}
            set={(value) => update(key, value)}
            placeholder={placeholder}
        />
    );
    const toggle = (
        label: string,
        key:
            | 'trim'
            | 'deduplicate'
            | 'dropEmpty'
            | 'cleanSplit'
            | 'keepOriginal'
            | 'descending'
            | 'caseSensitive',
    ) => <DataToggle label={label} value={options[key]} set={(value) => update(key, value)} />;

    const studio = task === 'csv-studio';
    const clean = task === 'csv-clean' || studio;
    const filters = task === 'csv-sort-filter' || studio;
    const profile =
        task === 'csv-analyze' || task === 'csv-missing' || (studio && options.view === 'profile');
    const graph = task === 'csv-charts' || (studio && options.view === 'chart');
    const formats =
        result && payload
            ? [
                  ...textFormats({
                      text: payload,
                      file,
                      title: CSV_TASKS[task].label,
                      mime: result.report || chart ? 'application/json' : mime,
                      label: result.report || chart ? 'JSON' : sql ? 'SQL' : toTsv ? 'TSV' : 'CSV',
                  }).filter((format) => !chart || format.id === 'main'),
                  ...(studio && (result.report || chart)
                      ? [
                            {
                                id: 'table-csv',
                                group: 'Data' as const,
                                label: toTsv ? 'Table TSV' : 'Table CSV',
                                icon: File01Icon,
                                hint: 'Download every row of the current table',
                                file: dataFile,
                                build: async () => ({ data: result.output, mime }),
                            },
                        ]
                      : []),
              ]
            : [];
    if (svg) {
        const image = imageFormats({
            svg,
            png: () => svgToPng(svg),
            base: 'chart',
            title: 'Chart',
        }).map((format) => ({ ...format, isDefault: false, id: 'chart-' + format.id }));
        formats.push(...image);
    }
    return (
        <div className={EVEN_SPLIT} data-enter-group>
            <TextPane
                title={task === 'csv-from-tsv' ? 'TSV input' : 'CSV input'}
                placeholder="Paste tabular data with column names on the first row"
                text={input}
                setText={setInput}
                settings={
                    task !== 'csv-from-tsv' && (
                        <BarSelect
                            label="Read delimiter"
                            value={options.delimiter}
                            options={inputDelimiters}
                            onChange={(v) => update('delimiter', v)}
                        />
                    )
                }
                onImportFile={() => setImportOpen(true)}
                onFileDrop={(file) => void read(file)}
                footer={
                    <>
                        <ImportDialog
                            open={importOpen}
                            onOpenChange={setImportOpen}
                            stayInTool
                            title={'Import CSV or TSV'}
                            into={'your input'}
                            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                            maxBytes={DATA_INPUT_LIMIT}
                            onFiles={([file]) => {
                                void read(file);
                            }}
                        />
                        {readError && (
                            <span role="alert" className="text-rose-700 dark:text-rose-300">
                                {readError}
                            </span>
                        )}
                    </>
                }
            />
            <Panel
                fill
                title={
                    graph
                        ? 'Chart'
                        : profile
                          ? 'Column report'
                          : sql
                            ? 'SQL result'
                            : 'Table result'
                }
                settings={
                    <>
                        {!sql &&
                            ![
                                'csv-from-tsv',
                                'csv-to-tsv',
                                'csv-analyze',
                                'csv-missing',
                                'csv-charts',
                            ].includes(task) && (
                                <BarSelect
                                    label="Export delimiter"
                                    value={options.outputDelimiter}
                                    options={delimiterOptions}
                                    onChange={(v) => update('outputDelimiter', v)}
                                />
                            )}
                        {studio && (
                            <BarSelect
                                label="View"
                                value={options.view}
                                options={modeOptions}
                                onChange={(value) => update('view', value)}
                            />
                        )}
                    </>
                }
                guide="data-csv-result"
                actions={
                    <>
                        {payload && (
                            <CopyChip
                                text={payload}
                                what={
                                    chart || result?.report
                                        ? 'JSON'
                                        : sql
                                          ? 'SQL'
                                          : toTsv
                                            ? 'TSV'
                                            : 'CSV'
                                }
                            />
                        )}
                        <SplitDownload disabled={!formats.length} formats={formats} />
                    </>
                }
            >
                <div data-guide="data-csv-controls">
                    {(clean || task === 'csv-duplicates' || task === 'csv-split') && (
                        <StudioControls label="Clean" collapsed={studio}>
                            <Bar className="flex-wrap">
                                {clean && (
                                    <>
                                        {toggle('Trim cells', 'trim')}{' '}
                                        {toggle('Drop empty rows', 'dropEmpty')}
                                        {column(
                                            'Column',
                                            'column',
                                            columnOptions(sourceHeaders, 'First column'),
                                        )}
                                        {field('Rename to', 'rename', 'Keep name')}
                                        <BarSelect
                                            label="Normalize"
                                            value={options.normalize}
                                            options={choices(NORMALIZATIONS)}
                                            onChange={(value) => update('normalize', value)}
                                        />
                                        {toggle('Split column', 'cleanSplit')}
                                    </>
                                )}
                                {task !== 'csv-split' && toggle('Remove duplicates', 'deduplicate')}
                                {(task === 'csv-split' || options.cleanSplit) && (
                                    <>
                                        {task === 'csv-split' &&
                                            column(
                                                'Column',
                                                'column',
                                                columnOptions(sourceHeaders, 'First column'),
                                            )}
                                        {field('Split on', 'splitOn')}{' '}
                                        {field('Column prefix', 'splitPrefix')}
                                        {toggle('Keep source column', 'keepOriginal')}
                                    </>
                                )}
                            </Bar>
                        </StudioControls>
                    )}
                    {task === 'csv-merge' && (
                        <Bar className="flex-wrap">
                            <BarSelect
                                label="Add column"
                                options={[
                                    { value: 'default', label: 'Choose column' },
                                    ...sourceHeaders
                                        .filter((name) => !options.mergeColumns.includes(name))
                                        .map((value) => ({
                                            value: 'column:' + value,
                                            label: value,
                                        })),
                                ]}
                                value="default"
                                onChange={(name) => {
                                    if (name !== 'default')
                                        update('mergeColumns', [
                                            ...options.mergeColumns,
                                            name.slice(7),
                                        ]);
                                }}
                            />
                            {options.mergeColumns.map((name) => (
                                <button
                                    type="button"
                                    key={name}
                                    onClick={() =>
                                        update(
                                            'mergeColumns',
                                            options.mergeColumns.filter((n) => n !== name),
                                        )
                                    }
                                    className="rounded-md border border-slate-200 px-2 py-1 text-xs dark:border-white/10"
                                    aria-label={'Remove ' + name}
                                >
                                    {name} ×
                                </button>
                            ))}
                            {field('Column name', 'mergeName')} {field('Separator', 'mergeWith')}{' '}
                            {toggle('Keep source columns', 'keepOriginal')}
                        </Bar>
                    )}
                    {filters && (
                        <StudioControls label="Sort and filter" collapsed={studio}>
                            <Bar className="flex-wrap">
                                {column(
                                    'Sort by',
                                    'sortBy',
                                    columnOptions(headers, 'Original order'),
                                )}
                                {toggle('Descending', 'descending')}
                                {column(
                                    'Filter column',
                                    'filterBy',
                                    columnOptions(headers, 'All columns'),
                                )}
                                <BarSelect
                                    label="Filter"
                                    value={options.filter}
                                    options={choices(FILTER_TYPES)}
                                    onChange={(value) => update('filter', value)}
                                />
                                {!['empty', 'not-empty'].includes(options.filter) &&
                                    field('Find', 'filterText')}
                                {toggle('Match case', 'caseSensitive')}
                            </Bar>
                        </StudioControls>
                    )}
                    {profile && (
                        <Bar className="flex-wrap">
                            {field('Missing markers', 'missingMarkers', 'N/A, null')}
                        </Bar>
                    )}
                    {graph && (
                        <Bar className="flex-wrap">
                            <BarSelect
                                label="Chart type"
                                value={options.chartType}
                                options={choices(CHART_TYPES)}
                                onChange={(value) => update('chartType', value)}
                            />
                            {column(
                                options.chartType === 'histogram' ? 'Column' : 'X / category',
                                'chartX',
                                columnOptions(headers, 'Automatic'),
                            )}
                            {options.chartType === 'histogram' ? (
                                <NumberField
                                    label="Bins"
                                    value={options.bins}
                                    min={2}
                                    max={50}
                                    onChange={(value) => {
                                        if (Number.isInteger(value) && value >= 2 && value <= 50)
                                            update('bins', value);
                                    }}
                                />
                            ) : (
                                column('Y / value', 'chartY', [
                                    ...columnOptions(headers, 'Automatic'),
                                    { value: '__count__', label: 'Count rows' },
                                ])
                            )}
                        </Bar>
                    )}
                    {sql && (
                        <Bar className="flex-wrap">
                            <InsertControls
                                options={options}
                                set={(key, value) => store({ ...custom, [key]: value })}
                                csv
                            />
                        </Bar>
                    )}
                </div>
                <Motion
                    motionKey={String(current?.revision ?? (input.trim() ? 'loading' : 'empty'))}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!input.trim() ? (
                        <Empty task={task} title="Your result will appear here">
                            Paste CSV or import a tabular file to get started.
                        </Empty>
                    ) : !current ? (
                        <WorkSkeleton kind={graph ? 'image' : 'report'} label="Processing CSV" />
                    ) : current.error ? (
                        <div className="grid justify-items-start gap-2 p-4">
                            <ToolError message={current.error} />
                            {Object.keys(custom).length > 0 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => store(noOptions)}
                                >
                                    Reset settings
                                </Button>
                            )}
                        </div>
                    ) : (
                        result && (
                            <>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10">
                                    <span>
                                        {result.rowCount.toLocaleString()} of{' '}
                                        {result.inputRows.toLocaleString()} rows
                                    </span>
                                    <span>{result.headers.length} columns</span>
                                    {result.duplicates && (
                                        <span>{result.duplicateCount} duplicate rows</span>
                                    )}
                                    {!profile && !graph && result.rowCount > result.rows.length && (
                                        <span>
                                            Preview shows the first {result.rows.length} rows
                                        </span>
                                    )}
                                </div>
                                {result.duplicates &&
                                    task === 'csv-duplicates' &&
                                    result.duplicates.length > 0 && (
                                        <details className="px-4 pt-3">
                                            <summary className="cursor-pointer text-sm">
                                                Duplicate row numbers
                                            </summary>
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
                                                alt={
                                                    chart.type +
                                                    ' chart of ' +
                                                    chart.yLabel +
                                                    ' by ' +
                                                    chart.xLabel
                                                }
                                                src={
                                                    'data:image/svg+xml;charset=utf-8,' +
                                                    encodeURIComponent(
                                                        svg.replace(/[\uD800-\uDFFF]/gu, '\uFFFD'),
                                                    )
                                                }
                                            />
                                            {chart.total > chart.points.length && (
                                                <p className="px-4 text-xs text-slate-500">
                                                    {chart.points.length} displayed points from{' '}
                                                    {chart.total} categories or values.
                                                </p>
                                            )}
                                            <details className="px-4 pb-4">
                                                <summary className="cursor-pointer text-sm">
                                                    Chart data
                                                </summary>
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
                                        <NoMatches>
                                            Choose a numeric column with values to plot.
                                        </NoMatches>
                                    )
                                ) : result.report ? (
                                    <Profile report={result.report} />
                                ) : sql ? (
                                    result.output ? (
                                        <CodeView text={result.output} language="sql" wrap />
                                    ) : (
                                        <NoMatches>
                                            No rows to insert. Enable Create table to keep the
                                            schema.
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
                        )
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
