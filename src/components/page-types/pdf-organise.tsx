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
import type { HistorySeed } from '@/lib/tool-history';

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

function fileOf(source: number) {
    let end = 0;
    return FILES.findIndex((file) => (end += file.pages) > source);
}

function sourcePages(fileCount: number) {
    return FILES.slice(0, fileCount).reduce((sum, file) => sum + file.pages, 0);
}

export function PdfOrganisePage({ title = 'Merge PDF', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const tool = identity ? PDF_ORGANISE_TOOLS[identity.id] : undefined;
    const run = usePdfRun(state ?? 'empty');
    const [fileCount, setFileCount] = useState(3);
    const [entries, setEntries] = useState<Entry[]>(() =>
        Array.from({ length: sourcePages(3) }, (_, index) => ({ key: index, source: index })),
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
                          : 'Up to 80 MB. It stays on this device.',
                  action: tool.source === 'images' ? 'Choose images' : 'Choose file',
                  onChoose: run.open,
              }
            : {
                  icon: Files01Icon,
                  title: 'Drop PDFs to merge',
                  detail: 'Add two or more. Drag pages between files once they open.',
                  action: 'Choose PDFs',
                  onChoose: run.open,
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
                      : `Merging ${fileCount} files`,
                  steps: [
                      { label: 'Read the files', seconds: 1.5, total: 12, unit: 'MB' },
                      { label: 'Copy the pages', seconds: 5, total, unit: 'pages' },
                      { label: 'Write the PDF', seconds: 1.5 },
                  ],
              },
        error: {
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
            state={run.state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: tool ? tool.name : `${fileCount} files`,
                detail: tool ? tool.detail : `${entries.length} pages`,
                icon: tool ? (tool.source === 'images' ? Image01Icon : Pdf01Icon) : Files01Icon,
                onRemove: run.close,
            }}
            canUndo
            mainAction={{
                label: tool ? 'Download' : 'Merge',
                menuLabel: tool ? 'Download options' : 'Merge options',
                items: tool
                    ? [{ label: 'PDF' }]
                    : [{ label: 'One PDF' }, { label: 'Selected pages only' }],
                onClick: run.start
                    ? () => {
                          setExtracting(false);
                          run.start?.();
                      }
                    : undefined,
            }}
            sheetTitle="Files and output"
            options={
                <>
                    <Button
                        size="sm"
                        disabled={fileCount === FILES.length}
                        onClick={() => {
                            const start = sourcePages(fileCount);
                            setEntries([
                                ...entries,
                                ...Array.from({ length: FILES[fileCount]?.pages ?? 0 }, (_, i) => ({
                                    key: nextKey + i,
                                    source: start + i,
                                })),
                            ]);
                            setFileCount(fileCount + 1);
                        }}
                    >
                        <HugeiconsIcon icon={Add01Icon} />
                        Add PDFs
                    </Button>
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
                tool ? (
                    <PdfPageGrid
                        size={size}
                        tool={tool}
                        picks={picks}
                        onPick={(key, pick) => setPicks({ ...picks, [key]: pick })}
                    />
                ) : view === 'files' ? (
                    <Canvas align="column">
                        <FileOrderList>
                            {FILES.slice(0, fileCount).map((file) => (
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
                            {entries.slice(0, LAYOUT[size].count).map((entry) => (
                                <PageThumb
                                    key={entry.key}
                                    number={entry.source + 1}
                                    size="fill"
                                    lines={5}
                                    rotation={turned[entry.key]}
                                    accent={FILES[fileOf(entry.source)]?.colour}
                                    selected={selected.includes(entry.key)}
                                    onSelect={() => toggle(entry.key)}
                                />
                            ))}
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
                            {entries.length} pages from {fileCount} files · {selected.length}{' '}
                            selected
                        </Text>
                        <BarSpacer />
                        <Text size="inherit" tone="muted">
                            Drag pages to reorder
                        </Text>
                    </>
                )
            }
            inspectorLabel={tool ? 'Output' : 'Files and output'}
            inspector={
                tool ? (
                    <InspectorSection title="Output">
                        <KeyValue label="Pages">{total}</KeyValue>
                    </InspectorSection>
                ) : (
                    <>
                        <InspectorSection title="Files, in order">
                            <FileOrderList>
                                {FILES.slice(0, fileCount).map((file) => (
                                    <FileOrderItem
                                        key={file.name}
                                        colour={file.colour}
                                        name={file.name}
                                        detail={file.detail}
                                    />
                                ))}
                            </FileOrderList>
                        </InspectorSection>
                        <InspectorSection title="Output">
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
