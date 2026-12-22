import { useCallback, useEffect, useState } from 'react';
import {
    Add01Icon,
    GridViewIcon,
    Image01Icon,
    ListViewIcon,
    Album01Icon,
    Pdf01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { BatchFacts } from '@/components/page-types/batch-facts';
import { BatchSummary } from '@/components/page-types/batch-summary';
import { BatchThumbs } from '@/components/page-types/batch-thumbs';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Checkbox } from '@/components/ui/checkbox';
import { DropZone } from '@/components/ui/state';
import { SettingControl } from '@/components/ui/tool-settings';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer, Canvas, InspectorSection } from '@/components/ui/workspace';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { BatchSourceContext } from '@/hooks/use-batch-plan';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfImages } from '@/hooks/use-pdf-images';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { downloadBlob } from '@/lib/download';
import { extractPdfImages, problemOf, type PdfImagesProblem } from '@/lib/pdf-images';
import { byteLabel } from '@/lib/text-counts';
import { makeZip } from '@/lib/zip';
import { FILE_LIMITS } from '@/lib/file-limits';
import {
    batchHistory,
    batchKind,
    batchPlan,
    batchWork,
    SAMPLE_IMAGE,
    type BatchPlan,
    type BatchSource,
} from '@/lib/batch-look';
import { chooseImage, readImage } from '@/lib/open-image';
import { buildContactSheet, processImageFiles } from '@/lib/image-batch';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { settingsFor, type SettingField } from '@/lib/tool-settings';
import { useStillPreview } from '@/hooks/use-still-preview';

const DROP = {
    icon: Album01Icon,
    title: 'Drop images or a folder',
    detail: 'Every image gets the same settings. They stay on this device.',
    action: 'Choose images',
    limit: FILE_LIMITS.images,
};

const STATES: ToolStates = {
    drop: DROP,
    work: { title: '', steps: [] },
    error: {
        title: '3 images couldn’t be read',
        detail: 'IMG_0131.psd and 2 others aren’t images this browser can open. The other 21 are ready.',
        action: 'Remove them',
    },
    warning: {
        title: 'Total is close to the limit',
        detail: '148 of 160 MB used. Adding more images may stop the export.',
    },
};

const PDF_WORK = {
    reading: {
        title: 'Reading the PDF',
        steps: [{ label: 'Find the images on each page', seconds: 2 }],
    },
    exporting: {
        title: 'Saving the images',
        steps: [
            { label: 'Save each image as PNG', seconds: 4 },
            { label: 'Pack the ZIP', seconds: 1 },
        ],
    },
};

const PDF_GUIDE = {
    steps: [
        'Drop a PDF up to 80 MB and 250 pages, or choose it. It is read on this device',
        'Every image inside is listed by page. An image drawn more than once on a page is saved once',
        'Export saves every image as a PNG, together in one ZIP',
    ],
    tip: 'Text and drawings are not images, so a PDF that has only those has nothing to save.',
};

const NO_IMAGES = {
    title: 'No images in this PDF',
    detail: 'Its pages hold only text and drawings, so there is nothing to save. Try another PDF.',
};

const ONE_FILE = {
    drop: {
        icon: Image01Icon,
        title: 'Drop a file',
        detail: 'It stays on this device.',
        action: 'Choose file',
        limit: FILE_LIMITS.image,
    },
    error: {
        title: 'This file can’t be opened',
        detail: 'This browser can’t read it. Save it as PNG or JPG and try again.',
        action: 'Choose another',
    },
    warning: {
        title: 'Very large file',
        detail: 'Over 24 megapixels. The result may take a few seconds.',
    },
} satisfies Omit<ToolStates, 'work'>;

const LAYOUT = {
    phone: { columns: 3 },
    tablet: { columns: 4 },
    desktop: { columns: 6 },
};

const EMPTY_VALUES: Record<string, ToolValue> = {};

const FIELDS: SettingField[] = [
    { key: 'width', l: 'Width', k: 'number', i: 1200, min: 0, max: 8192, u: 'px' },
    { key: 'height', l: 'Height', k: 'number', i: 0, min: 0, max: 8192, u: 'px' },
    { key: 'lock', l: 'Keep aspect ratio', k: 'switch', i: 'On', c: ['Off', 'On'] },
    {
        key: 'format',
        l: 'Output format',
        k: 'choice',
        i: 'WebP',
        c: ['PNG', 'JPEG', 'WebP', 'AVIF'],
    },
    { key: 'quality', l: 'Quality', k: 'number', i: 82, min: 1, max: 100, u: '%' },
];

export function BatchPage({ title = 'Batch resize', tasks, state }: PageTypeProps) {
    const [selected, setSelected] = useState<number[]>([]);
    const [source, setSource] = useState<BatchSource>();
    const [unreadable, setUnreadable] = useState(false);
    const [view, setView] = useState('grid');
    const identity = useToolIdentity();
    const still = useStillPreview();
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const kind = batchKind(identity?.id ?? 'batch-resize');
    const toolId = identity?.id ?? 'batch-resize';
    const pdfMode = kind === 'extract-images';
    const multiMode = toolId === 'batch-image-processor' || toolId === 'contact-sheet';
    const openedFiles = useOpenedFiles(toolId);
    const values = useToolValuesStore((store) => store.tools[toolId] ?? EMPTY_VALUES);
    const pdfFile = pdfMode ? openedFiles[0] : undefined;
    const pdfRead = usePdfImages(pdfMode ? pdfFile : undefined);
    const [exporting, setExporting] = useState(false);
    const [exportProblem, setExportProblem] = useState<PdfImagesProblem>();
    const [multiSources, setMultiSources] = useState<BatchSource[]>([]);
    const [multiUnreadable, setMultiUnreadable] = useState(0);
    const multiFiles = multiMode ? openedFiles : [];
    const pdfSource =
        pdfFile && pdfRead?.found
            ? { name: pdfFile.name, width: 0, height: 0, bytes: pdfFile.size, pdf: pdfRead.found }
            : undefined;
    const shown = pdfMode
        ? pdfSource
        : multiMode && multiSources[0]
          ? { ...multiSources[0], files: multiSources }
          : source;
    const settingNumber = (key: string, fallback = 0) => {
        const value = Number(
            values[key] ?? own?.f.find((field) => field.key === key)?.i ?? fallback,
        );
        return Number.isFinite(value) ? value : fallback;
    };
    const settingText = (key: string, fallback = '') =>
        String(values[key] ?? own?.f.find((field) => field.key === key)?.i ?? fallback);
    const settingOn = (key: string, fallback = false) => {
        const value = values[key] ?? own?.f.find((field) => field.key === key)?.i;
        return value === true || value === 'On' || (value === undefined && fallback);
    };
    const samplePlan = batchPlan(kind, own?.f ?? FIELDS, values, shown);
    const plan: BatchPlan =
        multiMode && multiFiles.length
            ? {
                  ...samplePlan,
                  files: `${multiFiles.length} images`,
                  filesDetail: byteLabel(multiFiles.reduce((sum, file) => sum + file.size, 0)),
                  count: multiFiles.length,
                  captions: multiFiles.map((file) => file.name),
                  summary:
                      kind === 'contact-sheet'
                          ? `${multiFiles.length} images · ${settingNumber('columns', 4)} columns · ${settingNumber('tile', 180)} px tiles`
                          : `${multiFiles.length} images · ${settingText('type', 'PNG')} output`,
                  facts:
                      kind === 'contact-sheet'
                          ? ([
                                ['Images', String(multiFiles.length)],
                                ['Grid', `${settingNumber('columns', 4)} columns`],
                                ['Tile', `${settingNumber('tile', 180)} px`],
                            ] as [string, string][])
                          : ([
                                ['Images', String(multiFiles.length)],
                                ['Output', settingText('type', 'PNG')],
                                [
                                    'Source size',
                                    byteLabel(multiFiles.reduce((sum, file) => sum + file.size, 0)),
                                ],
                            ] as [string, string][]),
                  action: kind === 'contact-sheet' ? 'Build sheet' : 'Process images',
              }
            : samplePlan;
    const pdfProblem =
        exportProblem ??
        pdfRead?.problem ??
        (pdfRead?.found && !pdfRead.found.images.some(Boolean) ? NO_IMAGES : undefined);
    const acceptMulti = useCallback(
        async (files: File[]) => {
            const images = files.filter(
                (file) =>
                    file.type.startsWith('image/') ||
                    /\.(avif|bmp|gif|ico|jpe?g|png|svg|tiff?|webp)$/i.test(file.name),
            );
            const checked = await Promise.all(
                images.map(async (file) => ({ file, result: await readImage(file) })),
            );
            const good = checked.filter(
                (item): item is { file: File; result: BatchSource } => item.result !== 'unreadable',
            );
            setMultiUnreadable(files.length - good.length);
            setMultiSources(good.map((item) => item.result));
            useChosenFiles.getState().choose(
                toolId,
                good.map((item) => item.file),
            );
            return good.length > 0;
        },
        [setMultiSources, setMultiUnreadable, toolId],
    );
    const readDropped = (files: File[]) => {
        if (multiMode) void acceptMulti(files);
        else if (files[0]) void readImage(files[0]).then(take);
    };
    const choosePdf = () =>
        new Promise<boolean>((resolve) =>
            pickFile((files) => {
                setExportProblem(undefined);
                useChosenFiles.getState().choose(toolId, files.slice(0, 1));
                resolve(true);
            }),
        );
    const importPdf = (file: File) => {
        setExportProblem(undefined);
        useChosenFiles.getState().choose(toolId, [file]);
    };
    const pdfDrop = {
        icon: Pdf01Icon,
        title: 'Drop a PDF',
        detail: 'Every image inside is saved as a PNG. It stays on this device.',
        action: 'Choose PDF',
        limit: FILE_LIMITS.pdfExtract,
        onChoose: choosePdf,
        onUrl: importPdf,
    };
    const exportPdf = () => {
        if (!pdfFile || exporting || pdfProblem) return;
        setExporting(true);
        void extractPdfImages(pdfFile, new AbortController().signal)
            .then((files) =>
                downloadBlob(`${pdfFile.name.replace(/\.pdf$/i, '')}-images.zip`, makeZip(files)),
            )
            .catch((error: unknown) => setExportProblem(problemOf(error)))
            .finally(() => setExporting(false));
    };
    const processMulti = async (format?: 'PNG' | 'JPEG') => {
        if (!multiFiles.length || exporting) return;
        setExporting(true);
        setExportProblem(undefined);
        try {
            if (kind === 'contact-sheet') {
                const made = await buildContactSheet(multiFiles, {
                    columns: settingNumber('columns', 4),
                    tile: settingNumber('tile', 180),
                    captions: settingOn('captions', true),
                    background: settingText('background', 'White') === 'Dark' ? 'Dark' : 'White',
                    format: format ?? 'PNG',
                });
                downloadBlob(`contact-sheet.${format === 'JPEG' ? 'jpg' : 'png'}`, made);
            } else {
                const images = await processImageFiles(multiFiles, {
                    format: settingText('type', 'PNG'),
                    width: settingNumber('width') || undefined,
                    height: settingNumber('height') || undefined,
                    keep: settingOn('keep', true),
                    quality: settingNumber('quality', 85),
                });
                downloadBlob(
                    'processed-images.zip',
                    makeZip(
                        await Promise.all(
                            images.map(async (image) => ({
                                name: image.name,
                                data: new Uint8Array(await image.blob.arrayBuffer()),
                            })),
                        ),
                    ),
                );
            }
        } catch (error: unknown) {
            setExportProblem(problemOf(error));
        } finally {
            setExporting(false);
        }
    };
    const copyMultiReport = async () => {
        const text = multiFiles.map((file) => `${file.name}\t${byteLabel(file.size)}`).join('\n');
        await navigator.clipboard?.writeText(text);
    };
    const single = plan.action === 'Download';
    const oneFile = !/^\d/.test(plan.files);
    const open = source ?? SAMPLE_IMAGE;
    const replace = (next?: BatchSource) => {
        if (source?.url) URL.revokeObjectURL(source.url);
        setSource(next);
    };
    const take = (picked: BatchSource | 'unreadable' | undefined) => {
        if (picked === 'unreadable') setUnreadable(true);
        else if (picked) {
            setSource((current) => {
                if (current?.url) URL.revokeObjectURL(current.url);
                return picked;
            });
            setUnreadable(false);
        }
    };
    useEffect(() => {
        const handed = identity ? useChosenFiles.getState().take(identity.id) : undefined;
        if (handed?.length) {
            if (multiMode) void Promise.resolve().then(() => acceptMulti(handed));
            else if (handed[0]) void readImage(handed[0]).then(take);
        }
    }, [acceptMulti, identity, multiMode]);
    const choose = () =>
        chooseImage().then((picked) => {
            if (picked === 'unreadable') setUnreadable(true);
            else if (picked) {
                replace(picked);
                setUnreadable(false);
            }
            return picked !== undefined;
        });
    const chooseMany = () =>
        new Promise<boolean>((resolve) =>
            pickFile((files) => {
                void acceptMulti(files).then(resolve);
            }, true),
        );
    const multiDrop = {
        ...DROP,
        multiple: true,
        onChoose: chooseMany,
        onFiles: readDropped,
        onUrl: (file: File) => readDropped([file]),
    };
    const hasInput = multiMode ? multiFiles.length > 0 : Boolean(shown);
    const primaryAction = multiMode
        ? kind === 'contact-sheet'
            ? () => void processMulti('PNG')
            : () => void processMulti()
        : undefined;
    const multiItems =
        kind === 'contact-sheet'
            ? [
                  { label: 'Copy file report', onSelect: copyMultiReport },
                  { label: 'Download PNG', onSelect: () => processMulti('PNG') },
                  { label: 'Download JPG', onSelect: () => processMulti('JPEG') },
              ]
            : [
                  { label: 'Copy file report', onSelect: copyMultiReport },
                  { label: 'Download ZIP', onSelect: () => processMulti() },
              ];
    return (
        <BatchSourceContext.Provider value={shown}>
            <ToolWorkspace
                hints={{
                    ...(oneFile ? { width: String(open.width), height: String(open.height) } : {}),
                    ...(own?.f.some((field) => field.key === 'filter-results')
                        ? { 'filter-results': 'name, type or folder' }
                        : {}),
                }}
                keepInspector
                guide={pdfMode ? PDF_GUIDE : undefined}
                history={batchHistory(title, plan, own?.f ?? FIELDS)}
                state={
                    pdfMode
                        ? !pdfFile
                            ? still
                                ? state
                                : 'empty'
                            : pdfProblem
                              ? 'error'
                              : !pdfRead || exporting
                                ? 'work'
                                : state
                        : multiMode
                          ? multiUnreadable > 0
                              ? 'error'
                              : multiFiles.length || still
                                ? state
                                : 'empty'
                          : unreadable
                            ? 'error'
                            : source || still
                              ? state
                              : 'empty'
                }
                states={{
                    ...STATES,
                    drop: multiMode
                        ? multiDrop
                        : { ...DROP, onChoose: choose, onFiles: readDropped },
                    ...(pdfMode
                        ? {
                              drop: pdfDrop,
                              error: {
                                  ...(pdfProblem ?? NO_IMAGES),
                                  action: 'Choose another PDF',
                                  onAction: () => void choosePdf(),
                              },
                          }
                        : oneFile
                          ? {
                                ...ONE_FILE,
                                drop: { ...ONE_FILE.drop, onChoose: choose, onFiles: readDropped },
                                error: { ...ONE_FILE.error, onAction: choose },
                            }
                          : {}),
                    work: pdfMode
                        ? exporting
                            ? PDF_WORK.exporting
                            : PDF_WORK.reading
                        : batchWork(title, plan),
                }}
                fields={own ? undefined : FIELDS}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                file={
                    pdfMode && pdfFile
                        ? {
                              name: pdfFile.name,
                              detail: pdfSource ? plan.filesDetail : byteLabel(pdfFile.size),
                              icon: Pdf01Icon,
                              onRemove: () => {
                                  setExportProblem(undefined);
                                  useChosenFiles.getState().choose(toolId, []);
                              },
                          }
                        : multiMode && multiFiles.length
                          ? {
                                name: `${multiFiles.length} images`,
                                detail: byteLabel(
                                    multiFiles.reduce((sum, file) => sum + file.size, 0),
                                ),
                                icon: Image01Icon,
                                onRemove: () => {
                                    setMultiSources([]);
                                    setMultiUnreadable(0);
                                    useChosenFiles.getState().choose(toolId, []);
                                },
                            }
                          : !pdfMode && source
                            ? {
                                  name: plan.files,
                                  detail: plan.filesDetail,
                                  icon: Image01Icon,
                                  onRemove: () => replace(undefined),
                              }
                            : undefined
                }
                canUndo
                mainAction={{
                    label: hasInput ? plan.action : 'Export',
                    menuLabel: 'Export options',
                    onClick: primaryAction,
                    items: pdfMode
                        ? [{ label: 'ZIP of every image', onSelect: exportPdf }]
                        : multiMode
                          ? multiItems
                          : single
                            ? [{ label: 'Download' }]
                            : [{ label: 'ZIP of every file' }, { label: 'Each file separately' }],
                }}
                sheetTitle="Resize and export"
                options={
                    <>
                        {pdfMode ? (
                            <FileImportMenu
                                onFiles={(files) => {
                                    const file = files[0];
                                    if (file) importPdf(file);
                                }}
                                accept="application/pdf"
                                label="Choose another PDF"
                                icon={Pdf01Icon}
                                variant="outline"
                            />
                        ) : multiMode ? (
                            <FileImportMenu
                                onFiles={(files) => void acceptMulti(files)}
                                accept="image/*"
                                multiple
                                label="Add images"
                                icon={Add01Icon}
                                variant="outline"
                            />
                        ) : (
                            <FileImportMenu
                                onFiles={(files) => {
                                    const file = files[0];
                                    if (file) void readImage(file).then(take);
                                }}
                                accept="image/*"
                                label="Add images"
                                icon={Add01Icon}
                                variant="outline"
                            />
                        )}
                        {pdfMode ? null : (
                            <Text size="inherit" tone="muted">
                                Select images to remove or reorder them
                            </Text>
                        )}
                        <BarSpacer />
                        <ToggleGroup
                            type="single"
                            value={view}
                            aria-label="View"
                            onValueChange={(next) => {
                                if (next) setView(next);
                            }}
                        >
                            <ToggleGroupItem value="grid" aria-label="Grid">
                                <HugeiconsIcon icon={GridViewIcon} />
                            </ToggleGroupItem>
                            <ToggleGroupItem value="list" aria-label="List">
                                <HugeiconsIcon icon={ListViewIcon} />
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </>
                }
                main={(size) =>
                    pdfMode && (!pdfSource || pdfProblem) ? (
                        <DropZone {...pdfDrop} />
                    ) : (
                        <Canvas align="top">
                            <BatchThumbs
                                columns={view === 'list' ? 1 : LAYOUT[size].columns}
                                list={view === 'list'}
                                selected={selected}
                                plan={plan}
                                onSelect={(index) =>
                                    setSelected((current) =>
                                        current.includes(index)
                                            ? current.filter((id) => id !== index)
                                            : [...current, index],
                                    )
                                }
                            />
                        </Canvas>
                    )
                }
                status={
                    <>
                        {selected.length > 0 && (
                            <Checkbox
                                checked
                                aria-label="Clear selection"
                                onCheckedChange={() => setSelected([])}
                            />
                        )}
                        <BatchSummary selected={selected.length} plan={plan} />
                        {pdfMode ? (
                            <>
                                <BarSpacer />
                                <StatusNote tone="success">
                                    Choose {plan.action} in the task bar to save the ZIP
                                </StatusNote>
                            </>
                        ) : null}
                    </>
                }
                inspectorLabel={own ? 'Result' : 'Resize and export'}
                inspector={
                    pdfMode && (!pdfSource || pdfProblem) ? undefined : own ? (
                        <BatchFacts plan={plan} />
                    ) : (
                        <>
                            <InspectorSection title="Resize and export">
                                {FIELDS.map((field) => (
                                    <SettingControl key={field.key} field={field} place="panel" />
                                ))}
                            </InspectorSection>
                            <BatchFacts plan={plan} />
                        </>
                    )
                }
            />
        </BatchSourceContext.Provider>
    );
}
