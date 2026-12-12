import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { CSV_DELIMITERS, DELIMITER_NAMES } from '@/features/json/engine/csv';
import { inputKey } from '@/features/json/workspace-keys';
import { TASKS } from '@/features/json/tasks/registry';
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
import { DropArea, InspectorSection, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { NoMatches } from '@/features/json/components/result/states';
import { usePreference } from '@/features/utilities/preferences';
import { useWorkspaceStore } from '@/stores/workspace-store';

import { chartSvg } from './chart-svg';
import { CsvResultBody } from './csv-result';
import {
    ColumnSummary,
    CsvTable,
    StepList,
    cleaningSteps,
    type ColumnProfile,
} from './csv-studio-view';
import { DataField, DataToggle, InsertControls, choices } from './controls';
import {
    CHART_TYPES,
    FILTER_TYPES,
    NORMALIZATIONS,
    csvDefaults,
    type CsvStudioOptions,
    type CsvPreview,
} from './csv-studio';
import { CSV_TASKS, DATA_INPUT_LIMIT, type CsvDataTask } from './specs';

type Preview = CsvPreview & { columns?: ColumnProfile[] };
type Request = { task: CsvDataTask; input: string; options: CsvStudioOptions };
type Reply = { request: Request; revision: number; result?: Preview; error?: string };
const noOptions: Partial<CsvStudioOptions> = {};
const delimiterOptions = CSV_DELIMITERS.map((value) => ({ value, label: DELIMITER_NAMES[value] }));
const inputDelimiters = [{ value: 'auto' as const, label: 'Auto detect' }, ...delimiterOptions];
const modeOptions = choices(['table', 'profile', 'chart'] as const);
const TASKS_ICON = TASKS['csv-studio'].icon;

function columnOptions(headers: string[], fallback: string) {
    return [{ value: '', label: fallback }, ...headers.map((value) => ({ value, label: value }))];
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
    // CSV studio: every settings change is a step that Undo takes back; a header picks the inspected column
    const [past, setPast] = useState<Partial<CsvStudioOptions>[]>([]);
    const [picked, setPicked] = useState(0);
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

    const change = (next: Partial<CsvStudioOptions>) => {
        setPast((old) => [...old.slice(-49), custom]);
        store(next);
    };
    const update = <K extends keyof CsvStudioOptions>(key: K, next: CsvStudioOptions[K]) =>
        change({ ...custom, [key]: next });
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
    const cleanFields = (
        <>
            {clean && (
                <>
                    {toggle('Trim cells', 'trim')} {toggle('Drop empty rows', 'dropEmpty')}
                    {column('Column', 'column', columnOptions(sourceHeaders, 'First column'))}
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
                        column('Column', 'column', columnOptions(sourceHeaders, 'First column'))}
                    {field('Split on', 'splitOn')} {field('Column prefix', 'splitPrefix')}
                    {toggle('Keep source column', 'keepOriginal')}
                </>
            )}
        </>
    );
    const filterFields = (
        <>
            {column('Sort by', 'sortBy', columnOptions(headers, 'Original order'))}
            {toggle('Descending', 'descending')}
            {column('Filter column', 'filterBy', columnOptions(headers, 'All columns'))}
            <BarSelect
                label="Filter"
                value={options.filter}
                options={choices(FILTER_TYPES)}
                onChange={(value) => update('filter', value)}
            />
            {!['empty', 'not-empty'].includes(options.filter) && field('Find', 'filterText')}
            {toggle('Match case', 'caseSensitive')}
        </>
    );
    const chartFields = (
        <>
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
        </>
    );
    const ResultOptionsBar = studio ? Bar : 'div';
    const resultOptions = (
        <div
            data-guide="data-csv-controls"
            className={studio ? undefined : 'flex min-w-0 flex-wrap items-center gap-2'}
        >
            {(clean || task === 'csv-duplicates' || task === 'csv-split') && (
                <StudioControls label="Clean" collapsed={studio}>
                    <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
                        {cleanFields}
                    </ResultOptionsBar>
                </StudioControls>
            )}
            {task === 'csv-merge' && (
                <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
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
                                update('mergeColumns', [...options.mergeColumns, name.slice(7)]);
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
                </ResultOptionsBar>
            )}
            {filters && (
                <StudioControls label="Sort and filter" collapsed={studio}>
                    <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
                        {filterFields}
                    </ResultOptionsBar>
                </StudioControls>
            )}
            {profile && (
                <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
                    {field('Missing markers', 'missingMarkers', 'N/A, null')}
                </ResultOptionsBar>
            )}
            {graph && (
                <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
                    {chartFields}
                </ResultOptionsBar>
            )}
            {sql && (
                <ResultOptionsBar className="flex min-w-0 flex-wrap items-center gap-2">
                    <InsertControls
                        options={options}
                        set={(key, value) => store({ ...custom, [key]: value })}
                        csv
                    />
                </ResultOptionsBar>
            )}
        </div>
    );
    if (studio) {
        const columns = result?.headers ?? [];
        const pick = Math.min(picked, Math.max(0, columns.length - 1));
        const markers = new Set(
            options.missingMarkers
                .split(',')
                .map((part) => part.trim().toLowerCase())
                .filter(Boolean),
        );
        const missingCell = (cell: string) =>
            !cell.trim() || markers.has(cell.trim().toLowerCase());
        const missing = (result?.columns ?? []).reduce((sum, c) => sum + c.missing, 0);
        const steps = result
            ? cleaningSteps(options, sourceHeaders[0] ?? '', result.duplicateCount)
            : [];
        const loaded = !!input.trim();
        return (
            <div
                data-enter-group
                data-guide="data-csv-result"
                className="flex h-full min-h-[420px] flex-col"
                onPaste={(event) => {
                    const text = event.clipboardData.getData('text');
                    if (loaded || !text.trim()) return;
                    event.preventDefault();
                    setInput(text);
                }}
            >
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    stayInTool
                    title="Import CSV or TSV"
                    into="the table"
                    accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                    maxBytes={DATA_INPUT_LIMIT}
                    onFiles={([file]) => void read(file)}
                />
                <ModeLayout
                    sheet="Column and steps"
                    options={
                        loaded && (
                            <>
                                {field('Search rows', 'filterText', 'Any column')}
                                <BarSelect
                                    label="View"
                                    value={options.view}
                                    options={modeOptions}
                                    onChange={(value) => update('view', value)}
                                />
                                <BarSelect
                                    label="Read delimiter"
                                    value={options.delimiter}
                                    options={inputDelimiters}
                                    onChange={(v) => update('delimiter', v)}
                                />
                                <BarSelect
                                    label="Export delimiter"
                                    value={options.outputDelimiter}
                                    options={delimiterOptions}
                                    onChange={(v) => update('outputDelimiter', v)}
                                />
                                {result && (
                                    <span>
                                        {result.duplicateCount.toLocaleString()} duplicate
                                        {result.duplicateCount === 1 ? '' : 's'} ·{' '}
                                        {missing.toLocaleString()} missing
                                    </span>
                                )}
                                <span className="ml-auto flex items-center gap-2">
                                    {payload && (
                                        <CopyChip
                                            text={payload}
                                            what={
                                                chart || result?.report
                                                    ? 'JSON'
                                                    : toTsv
                                                      ? 'TSV'
                                                      : 'CSV'
                                            }
                                        />
                                    )}
                                    <SplitDownload disabled={!formats.length} formats={formats} />
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setImportOpen(true)}
                                    >
                                        Open file
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setInput('')}
                                    >
                                        Clear
                                    </Button>
                                </span>
                            </>
                        )
                    }
                    inspector={
                        loaded && (
                            <div data-guide="data-csv-controls">
                                <InspectorSection title={'Column: ' + (columns[pick] ?? 'none')}>
                                    {result?.columns?.[pick] ? (
                                        <ColumnSummary column={result.columns[pick]} />
                                    ) : (
                                        <p className="m-0 text-subtle">
                                            Select a column header to see its profile.
                                        </p>
                                    )}
                                </InspectorSection>
                                <InspectorSection title="Cleaning steps">
                                    <StepList
                                        steps={steps}
                                        onRemove={(step) => change({ ...custom, ...step.undo })}
                                        canUndo={past.length > 0}
                                        onUndo={() => {
                                            store(past.at(-1) ?? noOptions);
                                            setPast(past.slice(0, -1));
                                        }}
                                    />
                                </InspectorSection>
                                <InspectorSection title="Add a step" open={!steps.length}>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {cleanFields}
                                    </div>
                                </InspectorSection>
                                <InspectorSection title="Sort and filter" open={false}>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {filterFields}
                                    </div>
                                </InspectorSection>
                                <InspectorSection title="Missing values" open={false}>
                                    {field('Missing markers', 'missingMarkers', 'N/A, null')}
                                </InspectorSection>
                                {graph && (
                                    <InspectorSection title="Chart">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {chartFields}
                                        </div>
                                    </InspectorSection>
                                )}
                            </div>
                        )
                    }
                    status={
                        result && (
                            <>
                                {result.rowCount.toLocaleString()} of{' '}
                                {result.inputRows.toLocaleString()} rows · {columns.length} columns
                                ·{' '}
                                {DELIMITER_NAMES[
                                    result.delimiter as keyof typeof DELIMITER_NAMES
                                ] ?? 'comma'}
                                <StatusSpacer />
                                {!profile && !graph && result.rowCount > result.rows.length
                                    ? 'Showing the first ' + result.rows.length.toLocaleString()
                                    : ''}
                            </>
                        )
                    }
                >
                    <Motion
                        motionKey={String(current?.revision ?? (loaded ? 'loading' : 'empty'))}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        {!loaded ? (
                            <DropArea
                                icon={TASKS_ICON}
                                title="Drop a CSV or TSV"
                                hint="It opens as a table you can sort, filter and clean. Up to 5 MB."
                                button="Choose file"
                                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                                onFiles={([file]) => file && void read(file)}
                            />
                        ) : !current ? (
                            <WorkSkeleton
                                kind={graph ? 'image' : 'report'}
                                label="Processing CSV"
                            />
                        ) : current.error || !result ? (
                            <div className="grid justify-items-start gap-2 p-4">
                                <ToolError
                                    message={current.error ?? 'The CSV could not be read.'}
                                />
                                {Object.keys(custom).length > 0 && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => change(noOptions)}
                                    >
                                        Reset settings
                                    </Button>
                                )}
                            </div>
                        ) : !result.inputRows ? (
                            <Empty task={task} title="No rows yet">
                                The file has column names but no rows under them. Open a file with
                                rows, or paste them after Clear.
                            </Empty>
                        ) : profile || graph ? (
                            <div className="min-h-0 flex-1 overflow-auto">
                                <CsvResultBody task={task} result={result} />
                            </div>
                        ) : !result.rowCount ? (
                            <NoMatches>
                                Change or clear Search rows and the filters to see rows.
                            </NoMatches>
                        ) : (
                            <CsvTable
                                headers={columns}
                                rows={result.rows}
                                picked={pick}
                                onPick={setPicked}
                                isMissing={missingCell}
                            />
                        )}
                        {readError && (
                            <p
                                role="alert"
                                className="m-0 px-4 pb-3 text-rose-700 dark:text-rose-300"
                            >
                                {readError}
                            </p>
                        )}
                    </Motion>
                </ModeLayout>
            </div>
        );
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
                    !!input.trim() && (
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
                            {!studio && resultOptions}
                        </>
                    )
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
                {studio && !!input.trim() && resultOptions}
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
                        result && <CsvResultBody task={task} result={result} />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
