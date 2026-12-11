import { FileDropZone } from '@/features/library/file-drop-zone';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import { useHandedInput } from '@/features/library/paste-input';
import { Download01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type DragEvent, useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CodeView } from '@/features/json/components/result/code-view';
import { TableView } from '@/features/json/components/result/table-view';
import { formatBytes } from '@/features/json/engine/inspect';
import { parseCsv } from '@/features/json/engine/csv';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';

import {
    csvToXlsx,
    readWorkbook,
    sheetCsv,
    sheetRecords,
    type SheetData,
    XLSX_MIME,
} from '../excel';
import { usePreference } from '../preferences';

type Props = { operation: Operation; task: TaskId };

export default function ExcelPage(props: Props) {
    return props.task === 'csv-to-excel' ? <ToExcel {...props} /> : <FromExcel {...props} />;
}

const FORMATS = [
    { value: 'csv', label: 'CSV' },
    { value: 'json', label: 'JSON' },
] as const;
type Format = (typeof FORMATS)[number]['value'];

const MAX_BYTES = 30 * 1024 * 1024;
const HEAD =
    'border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400';

/** A spreadsheet file in, a sheet out as CSV or JSON. The file never leaves the browser. */
function FromExcel({ operation, task }: Props) {
    const redirectFile = useFileRouting();
    const [importOpen, setImportOpen] = useState(false);
    const [book, setBook] = useState<{ file: string; bytes: number; sheets: SheetData[] } | null>(
        null,
    );
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [over, setOver] = useState(false);
    const [picked, setPicked] = useState(0);
    const [format, setFormat] = usePreference<Format>('excel.format', 'csv');

    const open = async (file?: File) => {
        if (file && (await redirectFile(file))) return;
        if (!file) return;
        if (file.size > MAX_BYTES) {
            setError(`${file.name} is ${formatBytes(file.size)}; the limit is 30 MB`);
            return;
        }
        setBusy(true);
        setError('');
        try {
            const sheets = await readWorkbook(new Uint8Array(await file.arrayBuffer()));
            setBook({ file: file.name, bytes: file.size, sheets });
            // Start on the first sheet that has something in it
            setPicked(
                Math.max(
                    0,
                    sheets.findIndex((s) => s.headers.length > 0),
                ),
            );
        } catch (e) {
            setBook(null);
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };
    useIncomingFile(task, (file) => void open(file));

    const sheet = book?.sheets[picked];
    const text = useMemo(() => {
        if (!sheet || !sheet.headers.length) return '';
        return format === 'csv' ? sheetCsv(sheet) : JSON.stringify(sheetRecords(sheet), null, 2);
    }, [format, sheet]);
    const base = book?.file.replace(/\.[^.]+$/, '') ?? 'sheet';
    const file = `${base}${book && book.sheets.length > 1 ? `-${sheet?.name}` : ''}.${format}`;

    const { publish } = operation;
    useEffect(() => {
        publish(
            text && sheet
                ? {
                      cards: [{ label: `${sheet.name} · ${format.toUpperCase()}`, text }],
                      text,
                      file,
                      title: `${book?.file} · ${sheet.name}`,
                  }
                : undefined,
        );
    }, [book?.file, file, format, publish, sheet, text]);

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        void open(e.dataTransfer.files[0]);
    };

    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                flush
                title="Workbook"
                actions={<PaneImportButton onClick={() => setImportOpen(true)} />}
            >
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    title="Import workbook"
                    into="the workbook panel"
                    maxBytes={MAX_BYTES}
                    fileLabel="Excel and OpenDocument spreadsheets"
                    accept=".xlsx,.xls,.xlsm,.ods"
                    onFiles={([file]) => void open(file)}
                />
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={onDrop}
                    className={cn(
                        'flex min-h-0 flex-1 flex-col transition-colors',
                        over && 'bg-brand-50/60 dark:bg-brand-500/10',
                    )}
                >
                    {error && (
                        <div className="p-4 pb-0">
                            <ToolError message={error} />
                        </div>
                    )}
                    {busy ? (
                        <WorkSkeleton kind="lookup" label="Reading the workbook…" />
                    ) : book ? (
                        <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                            <p className={HEAD}>
                                {book.file} · {formatBytes(book.bytes)} · {book.sheets.length} sheet
                                {book.sheets.length > 1 ? 's' : ''}
                            </p>
                            <div
                                role="radiogroup"
                                aria-label="Sheet"
                                className="sec-cascade divide-y divide-slate-100 dark:divide-white/5"
                            >
                                {book.sheets.map((s, i) => (
                                    <label
                                        key={`${i}:${s.name}`}
                                        className={cn(
                                            'sec-row flex cursor-pointer items-center gap-3 px-4 py-2.5',
                                            i === picked
                                                ? 'bg-brand-50/70 dark:bg-brand-500/10'
                                                : 'hover:bg-slate-50 dark:hover:bg-white/5',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="sheet"
                                            className="size-3.5 shrink-0 accent-brand-600"
                                            checked={i === picked}
                                            onChange={() => setPicked(i)}
                                        />
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                            {s.name}
                                        </span>
                                        <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                            {s.headers.length
                                                ? `${s.rows.length} row${s.rows.length === 1 ? '' : 's'} · ${s.headers.length} column${s.headers.length === 1 ? '' : 's'}`
                                                : 'Empty'}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <FileDropZone
                            className="m-4"
                            accept=".xlsx,.xls,.xlsm,.ods"
                            onChooseFiles={([file]) => void open(file)}
                            prompt="Drop a spreadsheet here"
                            hint="XLSX, XLS and ODS up to 30 MB."
                        />
                    )}
                </div>
            </Panel>
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? 'Saved sheet' : (sheet?.name ?? 'Sheet')}
                actions={
                    <>
                        <BarSelect
                            label="Format"
                            hideLabel
                            value={format}
                            onChange={setFormat}
                            options={FORMATS}
                        />
                        {text && (
                            <ResultActions
                                operation={operation}
                                copyLabel={format.toUpperCase()}
                                filename={file}
                            />
                        )}
                    </>
                }
            >
                <Motion
                    motionKey={`${book?.file}:${picked}:${format}`}
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {!sheet ? (
                        <Empty task={task} title="The sheet will appear here">
                            Drop a spreadsheet on the left and pick a sheet. Dates come out as ISO
                            8601, formulas as their last value, merged cells in their first cell.
                        </Empty>
                    ) : !sheet.headers.length ? (
                        <Empty task={task} title={`${sheet.name} is empty`}>
                            This sheet has no cells with values. Pick another sheet on the left.
                        </Empty>
                    ) : format === 'csv' ? (
                        <TableView
                            cols={sheet.headers}
                            rows={sheetRecords(sheet)}
                            numbered
                            note="Preview of the sheet. Copy or download to get the CSV."
                        />
                    ) : (
                        <div className="sec-swap px-1">
                            <CodeView text={text} language="json" wrap={false} />
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

/** CSV in, an .xlsx download out (plain numbers become numbers). */
function ToExcel({ operation, task }: Props) {
    const [csv, setCsv] = usePreference('excel.csv', '');
    useHandedInput(operation.initialInput, csv, setCsv);
    const [name, setName] = useState('');
    const text = useDeferredValue(csv);
    const parsed = useMemo(() => (text.trim() ? parseCsv(text) : null), [text]);
    const table = parsed?.ok ? parsed.table : null;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const { publish } = operation;
    useEffect(() => {
        publish(
            table
                ? {
                      cards: [{ label: 'CSV', text }],
                      text,
                      file: 'sheet.csv',
                      title: `Excel · ${table.rows.length} rows`,
                  }
                : undefined,
        );
    }, [publish, table, text]);

    const download = async () => {
        setBusy(true);
        setError('');
        try {
            const bytes = await csvToXlsx(text);
            saveFile(
                new Blob([bytes as Uint8Array<ArrayBuffer>], { type: XLSX_MIME }),
                `${(name || 'sheet').replace(/\.csv$/i, '')}.xlsx`,
            );
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="CSV"
                text={csv}
                setText={setCsv}
                colour="csv"
                placeholder={'CSV with a header row, e.g.\nname,qty,price\nPen,3,1.20'}
                onFileDrop={(f) => {
                    setName(f.name);
                    void f.text().then(setCsv);
                }}
            />
            <Panel
                fill
                flush
                title="Excel"
                actions={
                    table && (
                        <Button
                            variant="primary"
                            size="icon-sm"
                            aria-label="Download Excel workbook"
                            title={busy ? 'Making Excel workbook…' : 'Download .xlsx'}
                            aria-busy={busy}
                            disabled={busy}
                            onClick={() => void download()}
                        >
                            <HugeiconsIcon icon={Download01Icon} size={14} />
                        </Button>
                    )
                }
            >
                <Motion
                    motionKey={!parsed ? 'empty' : parsed.ok ? 'ok' : 'error'}
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {error && (
                        <div className="p-4 pb-0">
                            <ToolError message={error} />
                        </div>
                    )}
                    {!parsed ? (
                        <Empty task={task} title="The spreadsheet will appear here">
                            Paste CSV on the left, or drop a .csv file. The first row names the
                            columns; plain numbers become numbers in Excel.
                        </Empty>
                    ) : !parsed.ok ? (
                        <div className="p-4">
                            <ToolError
                                message={parsed.empty ? 'No CSV to convert' : parsed.error.message}
                            />
                        </div>
                    ) : (
                        <TableView
                            cols={parsed.table.headers}
                            rows={parsed.value as Record<string, string>[]}
                            numbered
                            note="Preview of the sheet. Download .xlsx to get the file."
                        />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
