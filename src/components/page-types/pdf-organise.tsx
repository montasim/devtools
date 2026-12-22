import { useState } from 'react';
import {
    Add01Icon,
    Copy01Icon,
    Delete02Icon,
    FileExportIcon,
    Files01Icon,
    Image01Icon,
    Pdf01Icon,
    RotateRight01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PDF_ORGANISE_TOOLS } from '@/components/page-types/pdf-organise-tools';
import { PdfGridStatus } from '@/components/page-types/pdf-grid-status';
import { PdfPageGrid } from '@/components/page-types/pdf-page-grid';
import { usePdfRun } from '@/components/page-types/pdf-run';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { FileOrderItem, FileOrderList, PageThumb } from '@/components/ui/pages';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { StatusNote } from '@/components/ui/code';
import { Text } from '@/components/ui/typography';
import {
    BarDivider,
    BarSpacer,
    Canvas,
    InspectorSection,
    KeyValue,
    ThumbGrid,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS, limitForFile } from '@/lib/file-limits';
import type { HistorySeed } from '@/lib/tool-history';
import { settingsFor } from '@/lib/tool-settings';
import { PdfThumb, WordPages } from '@/components/ui/document-preview';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfDocuments } from '@/hooks/use-pdf-document';
import { pdfMessage } from '@/lib/pdf-view';
import { bytesText } from '@/lib/recording';
import { useChosenFiles } from '@/stores/chosen-files';

const FILES = [
    { colour: '#378add', name: 'report.pdf', detail: '9 pages', pages: 9 },
    { colour: '#1d9e75', name: 'appendix.pdf', detail: '8 pages', pages: 8 },
    { colour: '#d85a30', name: 'scan.pdf', detail: '10 pages', pages: 10 },
    { colour: '#7f77dd', name: 'cover.pdf', detail: '2 pages', pages: 2 },
];

const LAYOUT = {
    phone: { count: 9, columns: 3 },
    tablet: { count: 15, columns: 5 },
    desktop: { count: 21, columns: 7 },
};

const MERGE_HISTORY: HistorySeed[] = [
    { label: 'Add 3 files', kind: 'open', minutesAgo: 36 },
    { label: 'Move page 4 to 1', kind: 'edit', minutesAgo: 30 },
    { label: 'Rotate page 9', kind: 'edit', minutesAgo: 27 },
    { label: 'Delete 2 pages', kind: 'edit', minutesAgo: 20 },
    { label: 'Merge 3 files', kind: 'run', minutesAgo: 5 },
];

type Turn = 0 | 90 | 180 | 270;

const TURNS: Turn[] = [0, 90, 180, 270];

type Entry = { key: number; source: number };

type Source = { colour: string; name: string; detail: string; pages: number; file?: File };

function fileOf(files: Source[], source: number) {
    let end = 0;
    return files.findIndex((file) => (end += file.pages) > source);
}

function sourcePages(fileCount: number) {
    return FILES.slice(0, fileCount).reduce((sum, file) => sum + file.pages, 0);
}

function sourcePage(files: Source[], source: number) {
    const index = fileOf(files, source);
    const before = files.slice(0, index).reduce((sum, file) => sum + file.pages, 0);
    return { file: files[index]?.file, page: source - before + 1 };
}

const NO_FILES: File[] = [];

const MANY = new Set(['merge-front-and-back-scans']);

export function PdfOrganisePage({ title = 'Merge PDF', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const mock = identity ? PDF_ORGANISE_TOOLS[identity.id] : undefined;
    const toolId = identity?.id ?? 'merge-pdf';
    const hasPagesSetting = Boolean(
        identity &&
        settingsFor(identity.id, identity.pageType)?.f.some((field) => field.l === 'Pages'),
    );
    const word = toolId === 'word-to-pdf';
    const reads = !mock || !mock.source || word;
    const run = usePdfRun(state ?? 'empty');
    const opened = useOpenedFiles(toolId);
    const pdfs = reads && !word ? opened : NO_FILES;
    const docs = usePdfDocuments(pdfs);
    const broken = docs.find((one) => one?.error)?.error;
    const loaded = docs.every((one) => one?.doc);
    const [wordPages, setWordPages] = useState<{ file: File; count: number }>();
    const counts = docs.map((one) => one?.doc?.numPages ?? 0);
    const realTotal = word
        ? wordPages && wordPages.file === opened[0]
            ? wordPages.count
            : 1
        : counts.reduce((sum, count) => sum + count, 0);
    const real = reads && opened.length > 0;
    const tool =
        mock && real
            ? {
                  ...mock,
                  name: opened.map((file) => file.name).join(' + '),
                  detail: `${counts.join(' + ') || realTotal} pages · ${bytesText(opened.reduce((sum, file) => sum + file.size, 0))}`,
                  pages: Math.max(1, realTotal),
                  pick: Array.isArray(mock.pick)
                      ? mock.pick.filter((index) => index < realTotal)
                      : mock.pick,
              }
            : mock;
    const [fileCount, setFileCount] = useState(3);
    const sources: Source[] =
        real && !mock
            ? loaded
                ? opened.map((file, index) => ({
                      colour: FILES[index % FILES.length]?.colour ?? '#378add',
                      name: file.name,
                      detail: `${counts[index]} pages`,
                      pages: counts[index] ?? 0,
                      file,
                  }))
                : []
            : FILES.slice(0, fileCount);
    const sourceTotal = sources.reduce((sum, file) => sum + file.pages, 0);
    const [stored, setStored] = useState<{ real: boolean; total: number; list: Entry[] }>(() => ({
        real: false,
        total: sourcePages(3),
        list: Array.from({ length: sourcePages(3) }, (_, index) => ({ key: index, source: index })),
    }));
    const kept = stored.real === real ? stored : { real, total: 0, list: [] };
    const firstKey = Math.max(-1, ...kept.list.map((entry) => entry.key)) + 1;
    const entries =
        kept.total < sourceTotal
            ? [
                  ...kept.list,
                  ...Array.from({ length: sourceTotal - kept.total }, (_, index) => ({
                      key: firstKey + index,
                      source: kept.total + index,
                  })),
              ]
            : kept.list;
    const setEntries = (list: Entry[]) => setStored({ real, total: sourceTotal, list });
    const openFiles = (files: File[]) => {
        useChosenFiles.getState().choose(toolId, files);
        run.open();
    };
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                (files) => {
                    openFiles(files);
                    resolve(true);
                },
                !mock || MANY.has(toolId),
            ),
        );
    const [selected, setSelected] = useState<number[]>([4, 5]);
    const [picks, setPicks] = useState<Record<string, number[]>>({});
    const [turned, setTurned] = useState<Record<number, Turn>>({});
    const [view, setView] = useState('pages');
    const [extracting, setExtracting] = useState(false);
    const toggle = (id: number) =>
        setSelected((current) =>
            current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
        );
    const nextKey = Math.max(-1, ...entries.map((entry) => entry.key)) + 1;
    const total = tool ? tool.pages : entries.length;
    const states: ToolStates = {
        drop: tool
            ? {
                  icon: tool.source === 'images' ? Image01Icon : Pdf01Icon,
                  title: tool.source === 'images' ? 'Drop images' : `Drop ${tool.name}`,
                  detail:
                      tool.source === 'images'
                          ? 'JPG, PNG or WebP. Each image becomes one page.'
                          : 'It stays on this device.',
                  action: tool.source === 'images' ? 'Choose images' : 'Choose file',
                  limit:
                      tool.source === 'images'
                          ? FILE_LIMITS.pdfImages
                          : tool.source === 'document'
                            ? limitForFile(tool.name)
                            : FILE_LIMITS.pdf,
                  onChoose: reads ? choose : run.open,
                  onUrl: reads ? (file) => openFiles([file]) : () => run.open(),
              }
            : {
                  icon: Files01Icon,
                  title: 'Drop PDFs to merge',
                  detail: 'Add two or more. Drag pages between files once they open.',
                  action: 'Choose PDFs',
                  limit: FILE_LIMITS.pdfs,
                  onChoose: choose,
                  onUrl: (file) => openFiles([file]),
              },
        work: tool
            ? {
                  title: tool.work,
                  steps: [
                      { label: 'Read the file', seconds: 1 },
                      { label: tool.verb, seconds: 4, total, unit: 'pages' },
                      { label: 'Write the result', seconds: 1 },
                  ],
              }
            : {
                  title: extracting
                      ? `Extracting ${selected.length} pages`
                      : `Merging ${sources.length} files`,
                  steps: [
                      { label: 'Read the files', seconds: 1.5, total: 12, unit: 'MB' },
                      { label: 'Copy the pages', seconds: 5, total, unit: 'pages' },
                      { label: 'Write the PDF', seconds: 1.5 },
                  ],
              },
        error: broken
            ? { ...pdfMessage(broken), action: 'Choose another', onAction: choose }
            : {
                  title: tool ? `${tool.name} is damaged` : 'scan.pdf is damaged',
                  detail: 'Its page list can’t be read. Try saving it again from the app that made it.',
                  action: 'Remove file',
              },
        warning: {
            title: 'Mixed page sizes',
            detail: 'Some pages are A4 and some are Letter. They stay as they are unless you resize them.',
        },
    };
    const history: HistorySeed[] = tool
        ? [
              { label: `Open ${tool.name}`, kind: 'open', minutesAgo: 30 },
              { label: tool.work, kind: 'run', minutesAgo: 6 },
          ]
        : MERGE_HISTORY;
    return (
        <ToolWorkspace
            history={history}
            guide={
                word
                    ? {
                          steps: [
                              'Choose a Word (.docx) file. It opens on this device.',
                              'Its real pages show here. Scroll, or use the arrows and the page box under the page.',
                              'Download the PDF',
                          ],
                          tip: 'Pages are split where the Word file has page or section breaks.',
                      }
                    : reads
                      ? {
                            steps: [
                                mock
                                    ? 'Choose the PDF'
                                    : 'Choose two or more PDFs. Add PDFs adds more.',
                                'Each thumbnail is a real page of your file. Click thumbnails to pick pages.',
                                'Set the options in the side panel',
                                `${mock ? 'Download' : 'Merge'} the result from the task bar`,
                            ],
                        }
                      : undefined
            }
            state={
                broken
                    ? 'error'
                    : reads && opened.length && run.state === 'empty'
                      ? 'ready'
                      : run.state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: tool ? tool.name : `${sources.length} files`,
                detail: tool ? tool.detail : `${entries.length} pages`,
                icon: tool ? (tool.source === 'images' ? Image01Icon : Pdf01Icon) : Files01Icon,
                onRemove: run.close,
            }}
            canUndo
            optionsRight
            mainAction={{
                label: tool ? 'Download' : 'Merge',
                menuLabel: tool ? 'Download options' : 'Merge options',
                items: tool
                    ? [{ label: 'PDF' }]
                    : [{ label: 'One PDF' }, { label: 'Selected pages only' }],
            }}
            sheetTitle="Files and output"
            options={
                <>
                    {real ? (
                        <FileImportMenu
                            onFiles={(files) =>
                                useChosenFiles.getState().choose(toolId, [...opened, ...files])
                            }
                            multiple
                            label="Add PDFs"
                            icon={Add01Icon}
                        />
                    ) : (
                        <Button
                            size="sm"
                            disabled={fileCount === FILES.length}
                            onClick={() => setFileCount(fileCount + 1)}
                        >
                            <HugeiconsIcon icon={Add01Icon} />
                            Add PDFs
                        </Button>
                    )}
                    <BarDivider />
                    <Button
                        size="sm"
                        disabled={!selected.length}
                        onClick={() =>
                            setTurned({
                                ...turned,
                                ...Object.fromEntries(
                                    selected.map((key) => [
                                        key,
                                        TURNS[(TURNS.indexOf(turned[key] ?? 0) + 1) % 4],
                                    ]),
                                ),
                            })
                        }
                    >
                        <HugeiconsIcon icon={RotateRight01Icon} />
                        Rotate
                    </Button>
                    <Button
                        size="sm"
                        disabled={!selected.length}
                        onClick={() =>
                            setEntries(
                                entries.flatMap((entry) =>
                                    selected.includes(entry.key)
                                        ? [
                                              entry,
                                              {
                                                  key: nextKey + selected.indexOf(entry.key),
                                                  source: entry.source,
                                              },
                                          ]
                                        : [entry],
                                ),
                            )
                        }
                    >
                        <HugeiconsIcon icon={Copy01Icon} />
                        Duplicate
                    </Button>
                    <ConfirmButton
                        confirmation={{ title: 'Delete the selected PDF pages?', action: 'Delete' }}
                        disabled={!selected.length}
                        onClick={() => {
                            setEntries(entries.filter((entry) => !selected.includes(entry.key)));
                            setSelected([]);
                        }}
                        variant="outline-danger"
                        size="sm"
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                        Delete
                    </ConfirmButton>
                    <Button
                        size="sm"
                        disabled={!selected.length || !run.start}
                        onClick={() => {
                            setExtracting(true);
                            run.start?.();
                        }}
                    >
                        <HugeiconsIcon icon={FileExportIcon} />
                        Extract
                    </Button>
                    {selected.length > 0 && (
                        <Checkbox
                            checked
                            aria-label="Clear selection"
                            onCheckedChange={() => setSelected([])}
                        />
                    )}
                    <Text size="inherit" tone="muted">
                        {selected.length} pages selected
                    </Text>
                    <BarSpacer />
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => setView(next || view)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="pages">Pages</ToggleGroupItem>
                        <ToggleGroupItem value="files">Files</ToggleGroupItem>
                    </ToggleGroup>
                </>
            }
            main={(size) =>
                broken ? (
                    <Canvas>{null}</Canvas>
                ) : word && opened[0] ? (
                    <WordPages
                        file={opened[0]}
                        onCount={(count) => setWordPages({ file: opened[0], count })}
                    />
                ) : tool ? (
                    <PdfPageGrid
                        files={real ? opened : undefined}
                        size={size}
                        tool={tool}
                        picks={picks}
                        onPick={(key, pick) => setPicks({ ...picks, [key]: pick })}
                    />
                ) : view === 'files' ? (
                    <Canvas align="column">
                        <FileOrderList>
                            {sources.map((file) => (
                                <FileOrderItem
                                    key={file.name}
                                    colour={file.colour}
                                    name={file.name}
                                    detail={file.detail}
                                />
                            ))}
                        </FileOrderList>
                    </Canvas>
                ) : (
                    <Canvas align="document">
                        <ThumbGrid columns={LAYOUT[size].columns} gap="md">
                            {entries
                                .slice(0, real ? undefined : LAYOUT[size].count)
                                .map((entry) => {
                                    const shown = sourcePage(sources, entry.source);
                                    return (
                                        <PageThumb
                                            key={entry.key}
                                            number={real ? shown.page : entry.source + 1}
                                            size="fill"
                                            lines={5}
                                            rotation={turned[entry.key]}
                                            accent={sources[fileOf(sources, entry.source)]?.colour}
                                            selected={selected.includes(entry.key)}
                                            onSelect={() => toggle(entry.key)}
                                            preview={
                                                shown.file ? (
                                                    <PdfThumb
                                                        file={shown.file}
                                                        number={shown.page}
                                                    />
                                                ) : undefined
                                            }
                                        />
                                    );
                                })}
                        </ThumbGrid>
                    </Canvas>
                )
            }
            status={
                tool ? (
                    <PdfGridStatus tool={tool} picks={picks} />
                ) : (
                    <>
                        <Text size="inherit" tone="muted">
                            {entries.length} pages from {sources.length} files · {selected.length}{' '}
                            selected
                        </Text>
                        <BarSpacer />
                        <StatusNote tone="success">
                            Reorder pages, then choose Merge to create the PDF
                        </StatusNote>
                    </>
                )
            }
            inspectorLabel={tool ? 'Output' : 'Files and output'}
            inspector={
                tool ? (
                    hasPagesSetting ? null : (
                        <InspectorSection>
                            <KeyValue label="Pages">{total}</KeyValue>
                        </InspectorSection>
                    )
                ) : (
                    <>
                        <InspectorSection>
                            <FileOrderList>
                                {sources.map((file) => (
                                    <FileOrderItem
                                        key={file.name}
                                        colour={file.colour}
                                        name={file.name}
                                        detail={file.detail}
                                    />
                                ))}
                            </FileOrderList>
                        </InspectorSection>
                        <InspectorSection>
                            <KeyValue label="Result">1 PDF · {entries.length} pages</KeyValue>
                            <KeyValue label="Size, estimated">
                                ≈ {(entries.length * 0.23).toFixed(1)} MB
                            </KeyValue>
                        </InspectorSection>
                    </>
                )
            }
        />
    );
}
