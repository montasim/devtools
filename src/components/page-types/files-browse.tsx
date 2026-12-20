import { useState } from 'react';
import {
    Download04Icon,
    FileExportIcon,
    Zip01Icon,
    Folder01Icon,
    FolderOpenIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { FilesBrowseStatus } from '@/components/page-types/files-browse-status';
import { FilesBrowseTable } from '@/components/page-types/files-browse-table';
import { FILES_BROWSE_TOOLS } from '@/components/page-types/files-browse-tools';
import { MailReaderPage } from '@/components/page-types/mail-reader-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Pane, PaneRow, Placeholder, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { FormPanel, PreviewTile } from '@/components/ui/figures';
import { Input } from '@/components/ui/input';
import {
    BarSpacer,
    HistoryItem,
    HistoryList,
    InspectorSection,
    KeyValue,
} from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS } from '@/lib/file-limits';
import { downloadBlob } from '@/lib/download';
import { chosenZip, zipFiles } from '@/lib/zip-create';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: Zip01Icon,
        title: 'Drop a ZIP or a folder',
        detail: 'Browse, preview and extract without uploading.',
        action: 'Choose file',
        limit: FILE_LIMITS.archive,
    },
    work: {
        title: 'Extracting',
        steps: [
            { label: 'Read the ZIP', seconds: 2, total: 64, unit: 'MB' },
            { label: 'Write the files', seconds: 6, total: 48, unit: 'files' },
        ],
    },
    error: {
        title: 'This ZIP is encrypted',
        detail: 'It needs a password. Enter it to open; it never leaves this device.',
        action: 'Enter password',
    },
    warning: {
        title: 'Many files',
        detail: '12,400 files. The list shows them all; previews load as you scroll.',
    },
};

const FILES = [
    ['IMG_0101.jpg', '4.1 MB', 'JPEG', '2 Mar'],
    ['IMG_0102.jpg', '3.8 MB', 'JPEG', '2 Mar'],
    ['notes.txt', '2 KB', 'Text', '5 Mar'],
    ['clip.mov', '88 MB', 'Video', '9 Mar'],
    ['scan.pdf', '1.2 MB', 'PDF', '9 Mar'],
];
const CHECKED = [true, true, true, false, false];

const HISTORY: HistorySeed[] = [
    { label: 'Open photos.zip', kind: 'open', minutesAgo: 1460 },
    { label: 'Select 12 files', kind: 'edit', minutesAgo: 16 },
    { label: 'Extract 48 files', kind: 'run', minutesAgo: 15 },
];

export function FilesBrowsePage({ title = 'ZIP extractor', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [checked, setChecked] = useState(CHECKED);
    const [extracted, setExtracted] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const chosen = useOpenedFiles(identity?.id ?? 'files');
    if (identity?.id === 'email-reader')
        return <MailReaderPage title={title} tasks={tasks} state={state} />;
    const listed = identity ? FILES_BROWSE_TOOLS[identity.id] : undefined;
    const real = identity?.id === 'zip-creator' && chosen.length > 0;
    const own = listed && real ? chosenZip(listed, chosen) : listed;
    if (own)
        return (
            <ToolWorkspace
                history={[{ label: `Open ${own.file.name}`, kind: 'open', minutesAgo: 6 }]}
                state={state}
                states={{ ...own.states, drop: { ...own.states.drop, icon: Folder01Icon } }}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                file={{
                    ...own.file,
                    icon: identity?.id === 'archive-browser' ? Zip01Icon : Folder01Icon,
                    onRemove: () => undefined,
                }}
                canUndo
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: real
                        ? [
                              {
                                  label: 'ZIP archive (.zip)',
                                  onSelect: () =>
                                      void zipFiles(chosen).then((blob) =>
                                          downloadBlob('archive.zip', blob),
                                      ),
                              },
                          ]
                        : own.downloads.map((label) => ({ label })),
                }}
                main={(size) => <FilesBrowseTable tool={own} phone={size === 'phone'} />}
                status={<FilesBrowseStatus tool={own} />}
                inspectorLabel="Details"
                inspector={
                    own.sections.length ? (
                        <>
                            {own.sections.map((section) => (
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
    const needle = query.trim().toLowerCase();
    const shown = FILES.map((file, index) => ({ file, index })).filter(({ file }) =>
        file.some((cell) => cell.toLowerCase().includes(needle)),
    );
    const count = checked.filter(Boolean).length;
    const megabytes = FILES.reduce(
        (sum, file, index) =>
            sum + (checked[index] ? parseFloat(file[1]) / (file[1].endsWith('KB') ? 1000 : 1) : 0),
        0,
    );
    const download = {
        label: 'Download',
        menuLabel: 'Download options',
        items: [{ label: 'All files (.zip)' }, { label: 'As a folder' }],
    };
    return (
        <ToolWorkspace
            history={HISTORY}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'photos.zip',
                detail: '48 files · 210 MB',
                icon: Zip01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={download}
            sheetTitle="Preview"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder="Filter files"
                        aria-label="Filter files"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    <BarSpacer />
                    <Button
                        size="sm"
                        disabled={!count}
                        onClick={() =>
                            setExtracted(
                                `Extracted ${count} ${count === 1 ? 'file' : 'files'} · ${megabytes.toFixed(1)} MB`,
                            )
                        }
                    >
                        <HugeiconsIcon icon={FileExportIcon} />
                        Extract selected
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => setExtracted(`Extracted ${FILES.length} files`)}
                    >
                        <HugeiconsIcon icon={Download04Icon} />
                        Extract all
                    </Button>
                </>
            }
            main={(size) => (
                <PaneRow>
                    {size === 'phone' ? null : (
                        <Pane width={size === 'tablet' ? 'tree-sm' : 'tree'}>
                            <FormPanel pad="tree">
                                <HistoryList label="Folders">
                                    <HistoryItem icon={FolderOpenIcon} current>
                                        photos
                                    </HistoryItem>
                                    <HistoryItem icon={Folder01Icon} nested>
                                        2025
                                    </HistoryItem>
                                    <HistoryItem icon={Folder01Icon} nested>
                                        2026
                                    </HistoryItem>
                                    <HistoryItem icon={Folder01Icon}>docs</HistoryItem>
                                </HistoryList>
                            </FormPanel>
                        </Pane>
                    )}
                    {shown.length ? (
                        <DataTable
                            columns={
                                size === 'phone'
                                    ? ['Name', 'Size']
                                    : ['Name', 'Size', 'Type', 'Modified']
                            }
                            rows={shown.map(({ file }) =>
                                size === 'phone' ? file.slice(0, 2) : file,
                            )}
                            checked={shown.map(({ index }) => checked[index] ?? false)}
                            onCheck={(next) =>
                                setChecked(
                                    checked.map((value, index) => {
                                        const at = shown.findIndex((row) => row.index === index);
                                        return at < 0 ? value : (next[at] ?? value);
                                    }),
                                )
                            }
                            selectedRow={needle ? undefined : 1}
                        />
                    ) : (
                        <Placeholder tone="centered">
                            No files match “{query.trim()}”. Try part of a name or a type.
                        </Placeholder>
                    )}
                </PaneRow>
            )}
            status={
                <>
                    <StatusNote>{extracted ?? '48 files · 4 folders'}</StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {count} selected · {megabytes.toFixed(1)} MB
                    </StatusNote>
                </>
            }
            inspectorLabel="Preview"
            inspector={
                <>
                    <InspectorSection title="IMG_0102.jpg">
                        <PreviewTile color="#9fe1cb" label="Preview of IMG_0102.jpg" />
                        <KeyValue label="Size">3.8 MB</KeyValue>
                        <KeyValue label="Dimensions">4032 × 3024</KeyValue>
                        <KeyValue label="SHA-256">
                            9f2c7a1e5b3d8c4f0a6e2b9d7c1f3e5a8b4d6c2e0f9a7b3d5c1e8f4a2b6d41ab
                        </KeyValue>
                    </InspectorSection>
                    <InspectorSection title="Archive">
                        <KeyValue label="Compressed">210 → 236 MB</KeyValue>
                    </InspectorSection>
                </>
            }
        />
    );
}
