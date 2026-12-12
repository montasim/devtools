import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { sizeLabel } from '@/features/image/image';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { FILE_TYPE_COUNT, inspectLocalFile } from '@/features/security/local-file';
import { downloadFile } from '@/features/security/components/local-file-page';
import { EVEN_SPLIT, FILE_WORKSPACE } from '@/features/security/components/layout';
import { SplitMode, StatusNote } from '@/features/security/components/split-mode';
import { InspectorSection, KeyValue, StatusSpacer } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SplitDownload } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { saveFile } from '@/lib/download';

import { processImages, contactSheet } from './file-images';
import { FileInput } from './file-input';
import {
    compareFiles,
    duplicates,
    MAX_FILE_BYTES,
    MAX_FILE_COUNT,
    renamePaths,
    safeArchivePath,
    summarizeFiles,
    uniquePaths,
    zipSources,
    type FileRow,
    type SourceFile,
} from './file-operations';
import { FILE_DEFAULTS, FileSettings, type FileOptions } from './file-settings';
import { HexViewer } from './hex-viewer';
import { archiveReader, imageBatchTask, singleFileTask, type LocalFilesTask } from './specs';
import { exportEntries, readZip } from './zip-reader';

type Archive = Awaited<ReturnType<typeof readZip>>;
interface Result {
    rows: FileRow[];
    summary?: string;
    file?: File;
    extra?: File;
    archive?: Archive;
}
type SelectedFile = SourceFile & { slot?: number };

async function runFiles(
    task: LocalFilesTask,
    sources: SourceFile[],
    options: FileOptions,
    paths: string[],
    signal: AbortSignal,
): Promise<Result> {
    const first = sources[0].file;
    switch (task) {
        case 'file-type': {
            const info = await inspectLocalFile(first);
            return {
                summary: info.signature,
                rows: [
                    { name: 'Detected MIME type', detail: info.detectedMime || 'Unknown' },
                    { name: 'Browser-reported MIME type', detail: first.type || 'Unknown' },
                    { name: 'File size', detail: sizeLabel(first.size) },
                ],
            };
        }
        case 'file-compare': {
            const second = sources[1].file;
            const offset = await compareFiles(first, second, signal);
            return {
                summary: offset === undefined ? 'Files are identical' : 'Files differ',
                rows: [
                    ...sources.map(({ path, file }) => ({
                        name: path,
                        detail: sizeLabel(file.size),
                    })),
                    ...(offset === undefined
                        ? []
                        : [
                              {
                                  name: 'First difference',
                                  detail:
                                      'Offset ' +
                                      offset.toLocaleString() +
                                      ' (0x' +
                                      offset.toString(16) +
                                      ')',
                              },
                          ]),
                ],
            };
        }
        case 'zip-extract':
        case 'zip-browse': {
            const archive = await readZip(first);
            const files = archive.entries.filter((entry) => !entry.directory);
            const total = (key: 'size' | 'packed') =>
                sizeLabel(files.reduce((sum, entry) => sum + entry[key], 0));
            return {
                rows: [],
                archive,
                summary: files.length
                    ? files.length +
                      (files.length === 1 ? ' file · ' : ' files · ') +
                      total('size') +
                      ' · ' +
                      total('packed') +
                      ' compressed'
                    : undefined,
            };
        }
        case 'zip-create':
        case 'file-rename': {
            const archive =
                task === 'file-rename'
                    ? 'renamed-files'
                    : options.archiveName.trim().replace(/\.zip$/i, '');
            if (!archive || /[/\\]/.test(archive) || !safeArchivePath(archive + '.zip'))
                throw new Error('Enter a valid archive name.');
            const file = await zipSources(
                sources,
                paths,
                archive + '.zip',
                signal,
                task !== 'zip-create' || options.compress,
            );
            return {
                summary:
                    file.name +
                    ' · ' +
                    sources.length +
                    (sources.length === 1 ? ' file · ' : ' files · ') +
                    sizeLabel(file.size),
                rows: sources.map(({ path, file }, i) => ({
                    name: paths[i],
                    detail: path + ' · ' + sizeLabel(file.size),
                })),
                file,
            };
        }
        case 'file-folder':
        case 'file-sizes': {
            const summary =
                sources.length +
                (sources.length === 1 ? ' file · ' : ' files · ') +
                sizeLabel(sources.reduce((bytes, entry) => bytes + entry.file.size, 0));
            const groups = summarizeFiles(sources, task === 'file-folder' ? 'type' : 'folder');
            return {
                summary,
                rows:
                    task === 'file-folder'
                        ? groups
                        : [
                              ...groups.map((group) => ({
                                  ...group,
                                  name:
                                      group.name === 'Top-level files'
                                          ? group.name
                                          : group.name + '/',
                              })),
                              ...sources
                                  .map(({ file, path }) => ({
                                      name: path,
                                      detail: sizeLabel(file.size),
                                      bytes: file.size,
                                  }))
                                  .sort((a, b) => b.bytes - a.bytes),
                          ],
            };
        }
        case 'file-duplicates': {
            const groups = await duplicates(sources, signal);
            const reclaimable = groups.reduce(
                (sum, group) => sum + (group.members.length - 1) * group.members[0].file.size,
                0,
            );
            return {
                summary: !groups.length
                    ? undefined
                    : groups.length +
                      (groups.length === 1 ? ' duplicate group · ' : ' duplicate groups · ') +
                      sizeLabel(reclaimable) +
                      ' in extra copies',
                rows: groups.flatMap(({ digest, members }, index) => [
                    {
                        name: 'Group ' + (index + 1),
                        detail: members.length + ' files · SHA-256 ' + digest,
                    },
                    ...members.map(({ path, file }) => ({
                        name: path,
                        detail: sizeLabel(file.size),
                    })),
                ]),
            };
        }
        case 'image-batch':
            return processImages(sources, options.batch, signal);
        case 'image-contact-sheet':
            return contactSheet(sources, options.sheet, signal);
        default:
            throw new Error('Choose a file to view its bytes.');
    }
}

function ImagePreview({ file }: { file: File }) {
    const [preview, setPreview] = useState<{ file: File; url: string }>();
    useEffect(() => {
        const url = URL.createObjectURL(file);
        const frame = requestAnimationFrame(() => setPreview({ file, url }));
        return () => {
            cancelAnimationFrame(frame);
            URL.revokeObjectURL(url);
        };
    }, [file]);
    return (
        preview?.file === file && (
            <img
                className="mx-auto max-w-full rounded border border-slate-200 dark:border-white/10"
                src={preview.url}
                alt="Generated image contact sheet"
            />
        )
    );
}

function Rows({ rows }: { rows: FileRow[] }) {
    return (
        <dl className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
            {rows.map((row, index) => (
                <div key={index} className="grid min-w-0 gap-1 px-4 py-2.5">
                    <dt className="wrap-anywhere text-sm font-medium">{row.name}</dt>
                    <dd className="wrap-anywhere text-xs text-slate-500">{row.detail}</dd>
                </div>
            ))}
        </dl>
    );
}

const localText = (name: string, text: string) =>
    new File([text + '\n'], name, { type: 'text/plain' });

export default function FilesPage({ task }: { task: LocalFilesTask }) {
    const [sources, setSources] = useState<SelectedFile[]>([]);
    const [options, setOptions] = useState(FILE_DEFAULTS);
    const [result, setResult] = useState<Result>();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
    // The archive browser: the folder shown ('' is every entry) and the entry in the details
    const [folder, setFolder] = useState('');
    const [focus, setFocus] = useState<number>();
    const [extracted, setExtracted] = useState<File>();
    const [version, setVersion] = useState(0);
    const workRef = useRef<AbortController>(null);
    const zipWork = archiveReader(task);
    const configurable = task === 'zip-create' || task === 'file-rename' || imageBatchTask(task);
    const hex = task === 'file-hex';
    // Reading and summarizing is instant: show the result as soon as files are chosen.
    const auto = !hex && !configurable;
    const enough = (list: SourceFile[]) => list.length >= (task === 'file-compare' ? 2 : 1);
    useEffect(() => () => workRef.current?.abort(), []);

    function invalidate() {
        workRef.current?.abort();
        setResult(undefined);
        setError('');
        setBusy(false);
        setExtracted(undefined);
        setSelected(new Set());
        setQuery('');
        setFolder('');
        setFocus(undefined);
        setVersion((value) => value + 1);
    }

    function add(incoming: SourceFile[], slot?: number) {
        if (!incoming.length) return;
        let next: SelectedFile[] = [...sources, ...incoming];
        if (singleFileTask(task)) next = incoming.slice(0, 1);
        if (task === 'file-compare') {
            if (slot !== undefined || incoming.length === 1) {
                const position = slot ?? (sources.some((source) => source.slot === 0) ? 1 : 0);
                next = [
                    ...sources.filter((source) => source.slot !== position),
                    { ...incoming[0], slot: position },
                ];
            } else
                next = incoming
                    .slice(0, 2)
                    .map((source, position) => ({ ...source, slot: position }));
            next.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
        }
        const limit = imageBatchTask(task) ? 100 : MAX_FILE_COUNT;
        if (next.length > limit) {
            setError('Choose at most ' + limit.toLocaleString() + ' files.');
            return;
        }
        const readsAll = configurable || task === 'file-duplicates';
        if (
            readsAll &&
            next.reduce((bytes, source) => bytes + source.file.size, 0) > MAX_FILE_BYTES
        ) {
            setError('Choose files totaling up to 160 MB.');
            return;
        }
        invalidate();
        setSources(next);
        if (auto && enough(next)) run(next);
    }

    let paths: string[] = [];
    let pathError = '';
    try {
        if (task === 'file-rename') paths = renamePaths(sources, options.rename);
        else if (task === 'zip-create') paths = uniquePaths(sources.map((source) => source.path));
    } catch (error) {
        pathError = (error as Error).message;
    }

    async function perform(action: (signal: AbortSignal) => Promise<void>) {
        const work = new AbortController();
        workRef.current?.abort();
        workRef.current = work;
        setError('');
        setBusy(true);
        try {
            await action(work.signal);
        } catch (error) {
            if (!work.signal.aborted) setError((error as Error).message);
        } finally {
            if (!work.signal.aborted) setBusy(false);
        }
    }

    function run(list: SourceFile[] = sources) {
        setExtracted(undefined);
        setSelected(new Set());
        setQuery('');
        void perform(async (signal) => {
            const next = await runFiles(task, list, options, paths, signal);
            if (signal.aborted) return;
            setResult(next);
            setVersion((value) => value + 1);
        });
    }

    const archive = result?.archive;
    const needle = query.trim().toLowerCase();
    const archiveRows =
        archive?.entries
            .map((entry, index) => ({ entry, index }))
            .filter(
                ({ entry }) =>
                    entry.name.toLowerCase().includes(needle) &&
                    (!folder || entry.name.startsWith(folder + '/')),
            ) ?? [];
    // Every folder in the archive, from its entries' paths (folders need no entry of their own)
    const folders = archive
        ? [
              ...new Set(
                  archive.entries.flatMap(({ name }) =>
                      name
                          .split('/')
                          .slice(0, -1)
                          .map((_, i, parts) => parts.slice(0, i + 1).join('/')),
                  ),
              ),
          ].sort()
        : [];
    const focused = focus !== undefined ? archive?.entries[focus] : undefined;
    const archiveFiles = archive?.entries.filter((entry) => !entry.directory) ?? [];
    const visible = archiveRows.filter(({ entry }) => entry.extractable).map(({ index }) => index);
    const allSelected = visible.length > 0 && visible.every((index) => selected.has(index));
    const rows =
        result?.rows ??
        (paths.length
            ? sources.map((source, index) => ({
                  name: paths[index],
                  detail: source.path + ' · ' + sizeLabel(source.file.size),
              }))
            : []);
    const filtered = rows.filter(({ name, detail }) =>
        (name + ' ' + detail).toLowerCase().includes(needle),
    );
    const outputFiles = [extracted ?? result?.file, result?.extra].filter((file): file is File =>
        Boolean(file),
    );
    const listing = archive?.entries
        .map((entry) => entry.name + '\t' + entry.size + '\t' + entry.packed)
        .join('\n');
    const report =
        listing !== undefined
            ? 'Path\tBytes\tCompressed bytes\n' + listing
            : result && !result.file
              ? [result.summary, ...rows.map(({ name, detail }) => name + ': ' + detail)]
                    .filter(Boolean)
                    .join('\n')
              : '';
    const formats = outputFiles.map(downloadFile);
    // The extractor's download is the extracted file; its listing lives in Archive Browser.
    if (report && !formats.length && task !== 'zip-extract')
        formats.push(
            downloadFile(localText(zipWork ? 'zip-entries.tsv' : 'file-report.txt', report)),
        );
    const canRun = sources.length >= (task === 'file-compare' ? 2 : 1) && !busy && !pathError;
    const actionLabel =
        task === 'zip-create'
            ? 'Create ZIP'
            : task === 'file-rename'
              ? 'Package renamed files'
              : task === 'image-batch'
                ? 'Process images'
                : task === 'image-contact-sheet'
                  ? 'Build sheet'
                  : task === 'file-compare'
                    ? 'Compare files'
                    : zipWork
                      ? 'Open ZIP'
                      : task === 'file-type'
                        ? 'Detect file type'
                        : 'Analyze files';
    const action = (
        <Button
            variant="primary"
            size="sm"
            className="btn-accent"
            disabled={!canRun}
            onClick={() => run()}
        >
            {actionLabel}
        </Button>
    );

    function extract(indices: number[]) {
        if (!archive || !indices.length) return;
        void perform(async (signal) => {
            const file = await exportEntries(
                sources[0].file,
                indices.map((index) => archive.entries[index]),
                archive.start,
                signal,
            );
            if (signal.aborted) return;
            setExtracted(file);
            // Extract means save: no second trip to the header's Download.
            saveFile(file, file.name);
            toast.success('Downloaded ' + file.name);
        });
    }

    function toggle(indices: number[], checked: boolean) {
        setSelected((previous) => {
            const next = new Set(previous);
            for (const index of indices) {
                if (checked) next.add(index);
                else next.delete(index);
            }
            return next;
        });
    }

    const image = imageBatchTask(task);
    // The spec's file manager: filter and Extract selected in the strip, counts in the status bar
    const strip = (archive || rows.length > 3) && (
        <>
            <Input
                type="search"
                aria-label="Filter results"
                placeholder={archive ? 'Filter files' : 'Filter results'}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-8 w-56"
            />
            {task === 'zip-extract' && (
                <span className="ml-auto flex items-center gap-2">
                    {selected.size > 0 && <span>{selected.size} selected</span>}
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={busy || !selected.size}
                        onClick={() => extract([...selected])}
                    >
                        Extract selected
                    </Button>
                </span>
            )}
        </>
    );
    const selectedBytes = archive
        ? [...selected].reduce((bytes, index) => bytes + (archive.entries[index]?.size ?? 0), 0)
        : 0;
    const chosenBytes = sources.reduce((bytes, source) => bytes + source.file.size, 0);
    const status = (
        <>
            {error || pathError ? (
                <StatusNote tone="err">{error || pathError}</StatusNote>
            ) : busy ? (
                <StatusNote>Working on this device</StatusNote>
            ) : archive ? (
                <StatusNote tone="ok">
                    {archiveFiles.length} files · {folders.length} folders
                </StatusNote>
            ) : result ? (
                <StatusNote tone="ok">Done</StatusNote>
            ) : (
                <StatusNote>
                    {sources.length ? 'Ready to run' : 'Choose files; nothing is uploaded'}
                </StatusNote>
            )}
            {selected.size > 0 && (
                <span>
                    {selected.size} selected · {sizeLabel(selectedBytes)}
                </span>
            )}
            {needle && archive && <span>{archiveRows.length} shown</span>}
            <StatusSpacer />
            {sources.length > 0 && (
                <span>
                    {sources.length} {sources.length === 1 ? 'file' : 'files'} ·{' '}
                    {sizeLabel(chosenBytes)}
                </span>
            )}
        </>
    );
    const renderResult = (
        importButton?: ReactNode,
        source?: ReactNode,
        sourceTitle?: ReactNode,
    ) => (
        <Panel
            title={
                sourceTitle ||
                (zipWork
                    ? 'Archive contents'
                    : task === 'file-rename'
                      ? 'Rename preview'
                      : 'Result')
            }
            fill
            guide="files-result"
            settings={
                sources.length > 0 &&
                configurable && (
                    <FileSettings
                        task={task}
                        options={options}
                        onChange={(next) => {
                            invalidate();
                            setOptions(next);
                        }}
                    />
                )
            }
            actions={
                <>
                    {importButton}
                    {configurable && sources.length > 0 && action}
                    {report && (
                        <CopyChip
                            text={report}
                            what={archive ? 'archive listing' : 'file report'}
                        />
                    )}
                    {formats.length > 0 && <SplitDownload formats={formats} />}
                </>
            }
        >
            {(error || pathError) && (
                <ToolError
                    message={error || pathError}
                    onRetry={error && !pathError ? () => run() : undefined}
                />
            )}
            {source}
            {image && !sources.length ? null : busy ? (
                <WorkSkeleton
                    kind={task === 'image-contact-sheet' ? 'image' : 'files'}
                    label="Processing local files"
                />
            ) : (
                <Motion
                    motionKey={String(version) + (result ? ':result' : ':idle')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {extracted && (
                        <div
                            role="status"
                            className="border-b border-slate-100 px-4 py-2 text-sm text-brand-700 dark:border-white/10 dark:text-brand-300"
                        >
                            Downloaded {extracted.name} · use Download to save it again
                        </div>
                    )}
                    {result?.summary && (
                        <p className="px-4 py-3 text-sm font-semibold">{result.summary}</p>
                    )}
                    {task === 'image-contact-sheet' && result?.file && (
                        <div className="p-4">
                            <ImagePreview file={result.file} />
                        </div>
                    )}
                    {archive ? (
                        <div className="flex min-h-0 flex-1">
                            {folders.length > 0 && (
                                <nav
                                    aria-label="Folders"
                                    className="hidden w-36 shrink-0 overflow-y-auto border-r border-line py-2 text-xs md:block"
                                >
                                    {['', ...folders].map((path) => (
                                        <button
                                            key={path || 'all'}
                                            type="button"
                                            aria-current={folder === path || undefined}
                                            onClick={() => setFolder(path)}
                                            style={{
                                                paddingLeft:
                                                    12 + (path ? path.split('/').length * 10 : 0),
                                            }}
                                            className={cn(
                                                'block w-full truncate py-1 pr-2 text-left hover:bg-surface-2',
                                                folder === path &&
                                                    'bg-brand-50 font-medium text-brand-800 dark:bg-brand-900/30 dark:text-brand-200',
                                            )}
                                        >
                                            {path ? path.split('/').at(-1) : 'All files'}
                                        </button>
                                    ))}
                                </nav>
                            )}
                            <div className="min-w-0 flex-1 overflow-y-auto">
                                {archiveRows.length ? (
                                    <>
                                        {task === 'zip-extract' && visible.length > 0 && (
                                            <label className="flex items-center gap-2 border-b border-slate-100 px-4 py-2 text-xs dark:border-white/10">
                                                <Checkbox
                                                    checked={allSelected}
                                                    ref={(node) => {
                                                        if (node)
                                                            node.indeterminate =
                                                                !allSelected &&
                                                                visible.some((index) =>
                                                                    selected.has(index),
                                                                );
                                                    }}
                                                    onCheckedChange={(checked) =>
                                                        toggle(visible, checked === true)
                                                    }
                                                />
                                                Select visible entries
                                            </label>
                                        )}
                                        <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                            {archiveRows.map(({ entry, index }) => (
                                                <li
                                                    key={index}
                                                    className="flex items-center gap-2 px-4 py-2"
                                                >
                                                    {task === 'zip-extract' &&
                                                        entry.extractable && (
                                                            <Checkbox
                                                                aria-label={'Select ' + entry.name}
                                                                checked={selected.has(index)}
                                                                onCheckedChange={(checked) =>
                                                                    toggle(
                                                                        [index],
                                                                        checked === true,
                                                                    )
                                                                }
                                                            />
                                                        )}
                                                    <button
                                                        type="button"
                                                        onClick={() => setFocus(index)}
                                                        aria-current={focus === index || undefined}
                                                        className={cn(
                                                            'min-w-0 flex-1 rounded text-left',
                                                            focus === index &&
                                                                'text-brand-800 dark:text-brand-200',
                                                        )}
                                                    >
                                                        <p className="wrap-anywhere text-sm font-medium">
                                                            {entry.name}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {entry.directory
                                                                ? 'Folder'
                                                                : sizeLabel(entry.size) +
                                                                  ' · ' +
                                                                  sizeLabel(entry.packed) +
                                                                  ' compressed · ' +
                                                                  (entry.method === 0
                                                                      ? 'Stored'
                                                                      : entry.method === 8
                                                                        ? 'Deflate'
                                                                        : 'Method ' + entry.method)}
                                                            {!entry.directory &&
                                                                !entry.extractable &&
                                                                ' · Extraction unavailable'}
                                                        </p>
                                                    </button>
                                                    {task === 'zip-extract' &&
                                                        entry.extractable && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                aria-label={'Extract ' + entry.name}
                                                                onClick={() => extract([index])}
                                                            >
                                                                Extract
                                                            </Button>
                                                        )}
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : (
                                    <NoMatches
                                        title={
                                            needle || folder
                                                ? 'No matching entries'
                                                : 'This ZIP is empty'
                                        }
                                    >
                                        {needle || folder
                                            ? 'Try a different file or folder name, or All files.'
                                            : 'Open another ZIP to view its files.'}
                                    </NoMatches>
                                )}
                                {focused && (
                                    <p
                                        role="status"
                                        className="sticky bottom-0 m-0 border-t border-line bg-surface px-4 py-2 text-xs text-subtle 2xl:hidden"
                                    >
                                        <span className="font-medium text-ink">{focused.name}</span>{' '}
                                        · {sizeLabel(focused.size)} · {sizeLabel(focused.packed)}{' '}
                                        compressed · CRC-32{' '}
                                        {focused.crc.toString(16).padStart(8, '0')}
                                    </p>
                                )}
                            </div>
                            <aside
                                aria-label="Details"
                                className="hidden w-60 shrink-0 overflow-y-auto border-l border-line 2xl:block"
                            >
                                <InspectorSection
                                    title={
                                        focused
                                            ? focused.name.split('/').at(-1) || focused.name
                                            : 'Entry'
                                    }
                                >
                                    {focused ? (
                                        <>
                                            <KeyValue name="Path">
                                                <span className="wrap-anywhere">
                                                    {focused.name}
                                                </span>
                                            </KeyValue>
                                            <KeyValue name="Size">
                                                {sizeLabel(focused.size)}
                                            </KeyValue>
                                            <KeyValue name="Compressed">
                                                {sizeLabel(focused.packed)}
                                            </KeyValue>
                                            <KeyValue name="CRC-32">
                                                {focused.crc.toString(16).padStart(8, '0')}
                                            </KeyValue>
                                        </>
                                    ) : (
                                        <p className="m-0 text-subtle">
                                            Select a file to see its size, compression and checksum.
                                        </p>
                                    )}
                                </InspectorSection>
                                <InspectorSection title="Archive">
                                    <KeyValue name="Files">
                                        {archiveFiles.length} in {folders.length}{' '}
                                        {folders.length === 1 ? 'folder' : 'folders'}
                                    </KeyValue>
                                    <KeyValue name="Compressed">
                                        {sizeLabel(archiveFiles.reduce((s, e) => s + e.packed, 0))}{' '}
                                        → {sizeLabel(archiveFiles.reduce((s, e) => s + e.size, 0))}
                                    </KeyValue>
                                </InspectorSection>
                            </aside>
                        </div>
                    ) : filtered.length ? (
                        <Rows rows={filtered} />
                    ) : result || needle ? (
                        <NoMatches
                            title={
                                !needle && task === 'file-duplicates'
                                    ? 'No duplicate files'
                                    : 'No matching results'
                            }
                        >
                            {needle
                                ? 'Clear or change the filter.'
                                : 'Choose other files to check.'}
                        </NoMatches>
                    ) : !result && canRun ? null : (
                        <Empty
                            task={task}
                            title={
                                task === 'file-rename'
                                    ? 'Renamed files will appear here'
                                    : 'Results will appear here'
                            }
                        >
                            {hex
                                ? 'Choose a source file to view its bytes.'
                                : task === 'file-compare' && sources.length === 1
                                  ? 'Choose the second file to compare.'
                                  : task === 'file-type'
                                    ? `Choose a file to identify it from its first bytes, against ${FILE_TYPE_COUNT} known file types.`
                                    : singleFileTask(task)
                                      ? 'Choose a file to get started.'
                                      : 'Choose your files to get started.'}
                        </Empty>
                    )}
                </Motion>
            )}
        </Panel>
    );
    // An open file in the hex viewer takes the whole page, as in the spec's hex mode
    if (hex && sources[0])
        return (
            <HexViewer
                key={version}
                file={sources[0].file}
                onReplace={() => {
                    invalidate();
                    setSources([]);
                }}
            />
        );
    if (!image)
        return (
            <SplitMode split={EVEN_SPLIT} options={strip || undefined} status={status}>
                <FileInput
                    task={task}
                    sources={sources}
                    onAdd={add}
                    onError={setError}
                    onRemove={(index) => {
                        const next = sources.filter((_, current) => current !== index);
                        invalidate();
                        setSources(next);
                        if (auto && enough(next)) run(next);
                    }}
                />
                {renderResult()}
            </SplitMode>
        );
    return (
        <div className={image ? FILE_WORKSPACE : EVEN_SPLIT} data-enter-group>
            <FileInput
                task={task}
                sources={sources}
                onAdd={add}
                onError={setError}
                onRemove={(index) => {
                    const next = sources.filter((_, current) => current !== index);
                    invalidate();
                    setSources(next);
                    if (auto && enough(next)) run(next);
                }}
                render={image ? renderResult : undefined}
            />
            {!image && renderResult()}
        </div>
    );
}
