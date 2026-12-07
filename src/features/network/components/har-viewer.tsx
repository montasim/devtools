import { FileDropZone } from '@/features/library/file-drop-zone';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import { useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { type Operation } from '@/features/security/components/security-workspace';
import { Bar, Card, Motion } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { readHar, timingHar, type HarRequest } from '../har';

const MAX_FILE = 5 * 1024 * 1024;
const PAGE_SIZE = 100;
const ms = (n: number) => `${Math.round(n).toLocaleString()} ms`;

export default function HarViewer({ operation }: { operation: Operation }) {
    const redirectFile = useFileRouting();
    const [importOpen, setImportOpen] = useState(false);
    const revision = useRef(0);
    const [capture, setCapture] = useState<HarRequest[]>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);
    const [query, setQuery] = useState('');
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<number>();
    const { publish } = operation;
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (capture ?? []).filter((row) =>
            `${row.method} ${row.status} ${row.url}`.toLowerCase().includes(q),
        );
    }, [capture, query]);
    const end = useMemo(
        () => capture?.reduce((max, row) => Math.max(max, row.offset + row.duration), 1) ?? 1,
        [capture],
    );

    const open = async (chosen: File) => {
        if (await redirectFile(chosen)) return;
        const next = ++revision.current;
        setError('');
        setCapture(undefined);
        setQuery('');
        setPage(0);
        setSelected(undefined);
        publish(undefined);
        setBusy(true);
        try {
            if (chosen.size > MAX_FILE) throw new Error('Choose a HAR file no larger than 5 MB.');
            const input = await chosen.text();
            if (next !== revision.current) return;
            const requests = readHar(input);
            setCapture(requests);
            setVersion(next);
            if (requests.length) {
                const text = timingHar(requests);
                publish({
                    cards: [{ label: 'Timing-only HAR', text }],
                    text,
                    shareText:
                        text.length > 1_000_000
                            ? `Timing-only HAR · ${requests.length} requests\nThe full capture is available through Download after opening the original file.`
                            : text,
                    file: 'timing-only.har',
                    title: 'Timing-only HAR',
                });
            }
        } catch (cause) {
            if (next === revision.current)
                setError(cause instanceof Error ? cause.message : 'Could not read the file.');
        } finally {
            if (next === revision.current) setBusy(false);
        }
    };
    useIncomingFile('har-view', (file) => void open(file));

    return (
        <Card label="HAR requests">
            <Bar
                actions={
                    <>
                        <PaneImportButton onClick={() => setImportOpen(true)} />
                        {operation.result && (
                            <ResultActions
                                operation={operation}
                                copyLabel="timing-only HAR"
                                filename="timing-only.har"
                            />
                        )}
                    </>
                }
            >
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    title="Import HAR"
                    into="the requests panel"
                    maxBytes={MAX_FILE}
                    fileLabel="HAR files"
                    accept=".har,.json"
                    onFiles={([file]) => void open(file)}
                />
                <Input
                    aria-label="Filter requests"
                    className="h-8 min-w-0 flex-1 sm:max-w-xs"
                    placeholder="Filter requests"
                    value={query}
                    disabled={!capture?.length}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(0);
                        setSelected(undefined);
                    }}
                />
            </Bar>
            <Motion
                motionKey={busy ? 'reading' : error ? 'error' : capture ? String(version) : 'empty'}
                className="panel-scroll flex min-h-0 flex-1 flex-col overflow-y-auto"
            >
                {busy ? (
                    <WorkSkeleton kind="har" label="Reading HAR" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !capture ? (
                    <FileDropZone
                        className="m-4"
                        accept=".har,.json"
                        onChooseFiles={([file]) => void open(file)}
                        prompt="Drop a HAR file here"
                        hint="HAR files up to 5 MB."
                    />
                ) : !filtered.length ? (
                    <NoMatches
                        title={capture.length ? 'No requests match' : 'No requests in this capture'}
                    >
                        {capture.length
                            ? 'Try a different URL, method, or status.'
                            : 'Open a HAR file containing requests.'}
                    </NoMatches>
                ) : (
                    <>
                        <div className="divide-y divide-slate-200 dark:divide-white/10">
                            {filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row) => (
                                <div key={row.id}>
                                    <button
                                        type="button"
                                        aria-expanded={selected === row.id}
                                        className="grid min-h-[35px] w-full grid-cols-[5ch_4ch_minmax(0,1fr)_6ch] items-center gap-2 px-4 py-1 text-left text-xs hover:bg-slate-50 sm:grid-cols-[7ch_5ch_minmax(0,1fr)_minmax(60px,20%)_8ch] dark:hover:bg-white/5"
                                        onClick={() =>
                                            setSelected(selected === row.id ? undefined : row.id)
                                        }
                                    >
                                        <span className="truncate font-semibold">{row.method}</span>
                                        <span>{row.status || '—'}</span>
                                        <span className="truncate">{row.url}</span>
                                        <span
                                            aria-hidden
                                            className="hidden h-2 rounded-sm bg-slate-100 sm:block dark:bg-white/10"
                                        >
                                            <span
                                                className="relative block h-full rounded-sm bg-brand-500"
                                                style={{
                                                    left: `${(row.offset / end) * 100}%`,
                                                    width: `${(row.duration / end) * 100}%`,
                                                }}
                                            />
                                        </span>
                                        <span
                                            className="truncate text-right"
                                            title={ms(row.duration)}
                                        >
                                            {ms(row.duration)}
                                        </span>
                                    </button>
                                    {selected === row.id && (
                                        <div className="bg-slate-50 px-4 py-2 text-xs break-all dark:bg-white/5">
                                            <p>{row.url}</p>
                                            <p className="mt-1">
                                                Starts {ms(row.offset)} into the capture · Duration{' '}
                                                {ms(row.duration)}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-3 text-xs dark:border-white/10">
                            <span role="status">
                                {page * PAGE_SIZE + 1}–
                                {Math.min(filtered.length, (page + 1) * PAGE_SIZE)} of{' '}
                                {filtered.length} requests
                            </span>
                            {filtered.length > PAGE_SIZE && (
                                <div className="flex gap-2">
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={!page}
                                        onClick={() => setPage(page - 1)}
                                    >
                                        Previous
                                    </Button>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        disabled={(page + 1) * PAGE_SIZE >= filtered.length}
                                        onClick={() => setPage(page + 1)}
                                    >
                                        Next
                                    </Button>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </Motion>
        </Card>
    );
}
