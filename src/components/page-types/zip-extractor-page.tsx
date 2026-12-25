import {
    Download04Icon,
    FileExportIcon,
    Folder01Icon,
    Search01Icon,
    Zip01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ZipExtractorFolders } from '@/components/page-types/zip-extractor-folders';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Pane, PaneRow, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ControlRow } from '@/components/ui/figures';
import { NoMatch } from '@/components/ui/launcher';
import { Input } from '@/components/ui/input';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { canWriteFolders, extractEntries, extractToFolder } from '@/lib/archive-extract';
import { downloadBlob, downloadText } from '@/lib/download';
import { withPaths } from '@/lib/file-paths';
import { sizeText } from '@/lib/files-browse';
import { folderOf } from '@/lib/folder-files';
import { byteLabel } from '@/lib/text-counts';
import { reportCsv } from '@/tools/files/report';
import type { ArchiveListing } from '@/tools/files/archives';
import { useSavedReports } from '@/stores/saved-reports';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const SHOWN_ROWS = 2000;
const NONE: Record<string, unknown> = {};

const STATES: Omit<ToolStates, 'error'> = {
    drop: {
        icon: Zip01Icon,
        title: 'Drop an archive',
        detail: 'Browse and extract ZIP, TAR, TAR.GZ and GZ files without uploading them.',
        action: 'Choose file',
        limit: 'Up to 4 GB',
    },
    work: { title: 'Reading the archive', steps: [{ label: 'Read the entry list', seconds: 1 }] },
    warning: {
        title: 'Some files can’t be extracted',
        detail: 'They’re password-protected or links.',
    },
};

const GUIDE = {
    steps: [
        'Drop a ZIP, TAR, TAR.GZ or GZ file',
        'Pick a folder on the left, or filter files by name, type or folder',
        'Tick the files you want and use Extract selected: one file downloads as itself, several as a ZIP',
        'Use Extract all for everything, or Download → All files into a folder where the browser allows it',
    ],
    tip: 'Paths that try to leave the folder are cleaned, and password-protected entries are skipped and named.',
};

type Job =
    | { label: string; done: number; total: number }
    | { label: string; note: string; tone?: 'danger' };

export function ZipExtractorPage({ title = 'ZIP extractor', tasks, state }: PageTypeProps) {
    const tool = toolDefinition('zip-extractor');
    const opened = useOpenedFiles('zip-extractor');
    const savedReport = useSavedReports((store) => store.reports['zip-extractor']);
    const file = opened[0];
    const items = useMemo(() => (file ? withPaths([file]) : undefined), [file]);
    const run = useToolRun(tool, items, NONE);
    const listing = (run.status === 'ready' ? run.result : run.previous) as
        ArchiveListing | undefined;
    const [view, setView] = useState({
        file: undefined as File | undefined,
        folder: '',
        query: '',
        checked: new Set<number>(),
    });
    const fresh =
        view.file === file ? view : { file, folder: '', query: '', checked: new Set<number>() };
    const [job, setJob] = useState<Job | null>(null);
    const entries = useMemo(
        () =>
            (listing?.entries ?? [])
                .map((entry, index) => ({ entry, index }))
                .filter(({ entry }) => !entry.directory)
                .map((item, row) => ({ ...item, row })),
        [listing],
    );
    const folders = useMemo(() => {
        const found = new Set<string>();
        for (const { entry } of entries) {
            const parts = folderOf(entry.path).split('/').filter(Boolean);
            parts.forEach((_, at) => found.add(parts.slice(0, at + 1).join('/')));
        }
        return [...found].sort((a, b) => a.localeCompare(b));
    }, [entries]);
    const needle = fresh.query.trim().toLowerCase();
    const shown = entries.filter(
        ({ entry }) =>
            (!fresh.folder || entry.path.startsWith(`${fresh.folder}/`)) &&
            (!needle || entry.path.toLowerCase().includes(needle)),
    );
    const visible = shown.slice(0, SHOWN_ROWS);
    const chosen = entries.filter(({ index }) => fresh.checked.has(index));
    const chosenBytes = chosen.reduce((sum, { entry }) => sum + entry.size, 0);
    const update = (next: Partial<typeof fresh>) => setView({ ...fresh, ...next, file });
    const extract = (indexes: number[], toFolder: boolean) => {
        if (!file || !indexes.length) return;
        const label = toFolder ? 'Extracting to the folder' : 'Extracting';
        setJob({ label, done: 0, total: 1 });
        const progress = (done: number, total: number) => setJob({ label, done, total });
        const work = toFolder
            ? extractToFolder(file, indexes, undefined, progress)
            : extractEntries(file, indexes, undefined, progress).then((made) => {
                  downloadBlob(made.name, made.blob);
                  return made;
              });
        work.then(
            (made) =>
                setJob({
                    label: 'Extracted',
                    note: t('Extracted {{a}} {{b}} · {{c}}{{d}}', {
                        a: made.count.toLocaleString('en-US'),
                        b: made.count === 1 ? 'file' : 'files',
                        c: byteLabel(made.bytes),
                        d: made.skipped.length
                            ? ` · skipped ${made.skipped.length} (${made.skipped[0]?.why.toLowerCase()})`
                            : '',
                    }),
                }),
            (error: unknown) =>
                setJob(
                    error instanceof DOMException && error.name === 'AbortError'
                        ? null
                        : {
                              label: 'Failed',
                              note: error instanceof Error ? error.message : 'Extracting failed',
                              tone: 'danger',
                          },
                ),
        );
    };
    const all = entries.map(({ index }) => index);
    const selected = chosen.map(({ index }) => index);
    const states: ToolStates = { ...STATES, error: runMessage(run) };
    const shownState =
        state && state !== 'ready'
            ? state
            : !file
              ? 'empty'
              : run.status === 'error'
                ? 'error'
                : run.status === 'work' && !listing
                  ? 'work'
                  : 'ready';
    const working = job && 'done' in job;
    if (savedReport && !file)
        return (
            <FilesSavedPage id={'zip-extractor'} saved={savedReport} title={title} tasks={tasks} />
        );
    return (
        <ToolWorkspace
            history={[{ label: 'Open the archive', kind: 'open', minutesAgo: 1 }]}
            run={run}
            state={shownState}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: listing?.name ?? file?.name ?? 'Archive',
                detail: listing?.detail ?? sizeText((file?.size ?? 0) / 1e6),
                icon: Zip01Icon,
                onRemove: () => setJob(null),
            }}
            canUndo
            guide={GUIDE}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: listing
                    ? [
                          { label: 'All files (.zip)', onSelect: () => extract(all, false) },
                          ...(selected.length
                              ? [
                                    {
                                        label: `Selected files · ${selected.length}`,
                                        onSelect: () => extract(selected, false),
                                    },
                                ]
                              : []),
                          ...(canWriteFolders()
                              ? [
                                    {
                                        label: 'All files into a folder',
                                        onSelect: () => extract(all, true),
                                    },
                                ]
                              : []),
                          {
                              label: 'Entry list (.csv)',
                              onSelect: () =>
                                  downloadText(
                                      `${listing.name}-entries.csv`,
                                      `${reportCsv(listing)}\n`,
                                      'text/csv',
                                  ),
                          },
                      ]
                    : [],
            }}
            sheetTitle="Details"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="full"
                        placeholder={t('name, type or folder')}
                        aria-label={t('Filter files by name, type or folder')}
                        value={fresh.query}
                        onChange={(event) => update({ query: event.target.value })}
                    />
                    <ControlRow>
                        <Button
                            size="sm"
                            disabled={!selected.length || Boolean(working)}
                            onClick={() => extract(selected, false)}
                        >
                            <HugeiconsIcon icon={FileExportIcon} />
                            {t('Extract selected')}
                        </Button>
                        <Button
                            size="sm"
                            disabled={!all.length || Boolean(working)}
                            onClick={() => extract(all, false)}
                        >
                            <HugeiconsIcon icon={Download04Icon} />
                            {t('Extract all')}
                        </Button>
                    </ControlRow>
                </>
            }
            main={(size) =>
                listing ? (
                    <PaneRow>
                        {size === 'phone' || !folders.length ? null : (
                            <Pane width={size === 'tablet' ? 'tree-sm' : 'tree'}>
                                <ZipExtractorFolders
                                    name={listing?.name ?? 'Archive'}
                                    folders={folders}
                                    current={fresh.folder}
                                    onPick={(folder) => update({ folder })}
                                />
                            </Pane>
                        )}
                        {!entries.length ? (
                            <NoMatch
                                icon={Folder01Icon}
                                title="This archive has no files"
                                detail="It holds only empty folders."
                            />
                        ) : visible.length ? (
                            <DataTable
                                worded
                                columns={
                                    size === 'phone'
                                        ? ['Name', 'Size']
                                        : ['Name', 'Size', 'Packed', 'Modified']
                                }
                                rows={visible.map((item) => {
                                    const row = listing?.rows[item.row] ?? [];
                                    const cells = [
                                        fresh.folder
                                            ? (row[0] ?? '').slice(fresh.folder.length + 1)
                                            : (row[0] ?? ''),
                                        ...row.slice(1),
                                    ];
                                    return size === 'phone' ? cells.slice(0, 2) : cells;
                                })}
                                checked={visible.map(({ index }) => fresh.checked.has(index))}
                                onCheck={(next) => {
                                    const checked = new Set(fresh.checked);
                                    visible.forEach(({ index }, at) =>
                                        next[at] ? checked.add(index) : checked.delete(index),
                                    );
                                    update({ checked });
                                }}
                                addRow={
                                    shown.length > SHOWN_ROWS
                                        ? `${(shown.length - SHOWN_ROWS).toLocaleString('en-US')} more files: filter to find one`
                                        : undefined
                                }
                            />
                        ) : (
                            <NoMatch
                                icon={needle ? Search01Icon : Folder01Icon}
                                title={
                                    needle
                                        ? t('No files match “{{a}}”', { a: fresh.query.trim() })
                                        : 'This folder has no files of its own'
                                }
                                detail={
                                    needle
                                        ? 'Try part of a name, type or folder.'
                                        : 'Pick a folder inside it.'
                                }
                            />
                        )}
                    </PaneRow>
                ) : null
            }
            status={
                listing ? (
                    <>
                        {job && 'note' in job ? (
                            <StatusNote tone={job.tone ?? 'success'}>{t(job.note)}</StatusNote>
                        ) : job ? (
                            <StatusNote>{`${job.label} · ${job.total ? Math.round((job.done / job.total) * 100) : 0}%`}</StatusNote>
                        ) : (
                            <StatusNote tone={listing?.tone === 'warning' ? 'warning' : 'muted'}>
                                {listing ? `${listing.status[0]} · ${listing.status[1]}` : ''}
                            </StatusNote>
                        )}
                        <BarSpacer />
                        <StatusNote>
                            {t('{{a}} selected · {{b}}', {
                                a: selected.length.toLocaleString('en-US'),
                                b: byteLabel(chosenBytes),
                            })}
                        </StatusNote>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            keepInspector
            inspector={
                listing ? (
                    <>
                        {listing.sections.map((section) => (
                            <InspectorSection key={section.title} title={section.title}>
                                {section.facts.map(([label, value]) => (
                                    <KeyValue key={label} label={label}>
                                        {value}
                                    </KeyValue>
                                ))}
                            </InspectorSection>
                        ))}
                    </>
                ) : undefined
            }
        />
    );
}
