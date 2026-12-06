import { ImportDialog } from '@/features/json/components/import-dialog';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DiagramDownload, diagramFormat } from '@/features/diagrams/diagram-download';
import {
    MAX_BYTES,
    OUTPUT_TYPES,
    extOf,
    readPicture,
    render,
    sizeLabel,
    type OutputType,
    zip,
} from '@/features/image/image';
import { PaneClearButton, PaneImportButton } from '@/features/json/components/editor-panel';
import type { TaskId } from '@/features/json/tasks/registry';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { cleanFileName, fileBase } from '@/lib/download';

import { blobSource } from './byte-source';
import { cleanImage, FORMAT_MIME, inspectImage, type MetadataFinding } from './image-metadata';
import {
    cleanVideoName,
    DEFAULT_VIDEO_OPTIONS,
    MAX_VIDEO_BYTES,
    VIDEO_ACCEPT,
} from './video-format';
import { cleanVideo, inspectVideo } from './video-metadata';

interface Output {
    name: string;
    file?: Blob;
    before: MetadataFinding[];
    after?: MetadataFinding[];
    warnings?: string[];
    error?: string;
    removed?: number;
}

function Findings({ items }: { items: MetadataFinding[] }) {
    if (!items.length)
        return <p className="px-4 py-2 text-sm text-slate-500">No metadata found by this scan.</p>;
    return (
        <ul className="divide-y">
            {items.map((item, index) => (
                <li key={index} className="px-4 py-2">
                    <details>
                        <summary className="cursor-pointer break-all text-sm">
                            {item.label}{' '}
                            <span className="ml-1 text-xs text-slate-500">{item.source}</span>
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap break-all text-xs">
                            {item.raw || item.detail}
                        </p>
                    </details>
                </li>
            ))}
        </ul>
    );
}

export default function MediaPage({ task }: { task: TaskId }) {
    const redirectFile = useFileRouting();
    const video = task === 'video-clean';
    const [importOpen, setImportOpen] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const [output, setOutput] = useState<Output[]>([]);
    const [active, setActive] = useState(0);
    const [busy, setBusy] = useState<'scan' | 'clean'>();
    const [format, setFormat] = useState<'original' | OutputType>('original');
    const [quality, setQuality] = useState(85);
    const [imageOptions, setImageOptions] = useState({
        keepColorProfile: true,
        keepOrientation: true,
    });
    const [videoOptions, setVideoOptions] = useState(DEFAULT_VIDEO_OPTIONS);
    const item = output[active];

    const select = async (incoming: FileList | File[] | null) => {
        if (busy || !incoming?.length) return;
        const selected = Array.from(incoming).slice(0, video ? 1 : 25);
        for (const file of selected) {
            if (await redirectFile(file)) return;
        }
        setFiles(selected);
        setOutput([]);
        setActive(0);
    };
    useIncomingFile(task, (file) => void select([file]));

    const check = (label: string, checked: boolean, change: (value: boolean) => void) => (
        <label key={label} className="flex items-center gap-2 text-xs">
            <input
                type="checkbox"
                checked={checked}
                disabled={!!busy}
                onChange={(event) => {
                    change(event.target.checked);
                    setOutput([]);
                }}
            />
            {label}
        </label>
    );

    const processImage = async (file: File, clean: boolean): Promise<Output> => {
        if (file.size > MAX_BYTES) throw new Error('Choose an image smaller than 30 MB.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (format === 'original') {
            if (!clean)
                return { name: file.name, before: inspectImage(bytes, imageOptions).findings };
            const cleaned = cleanImage(bytes, imageOptions);
            const ext = cleaned.after.format === 'jpeg' ? 'jpg' : cleaned.after.format;
            let warnings: string[] | undefined;
            if (!imageOptions.keepOrientation && (cleaned.before.orientation ?? 1) > 1)
                warnings = ['Removing orientation metadata can change how the image appears.'];
            return {
                name: cleanFileName(fileBase(file.name) + '-clean.' + ext),
                file: new Blob([Uint8Array.from(cleaned.bytes)], {
                    type: FORMAT_MIME[cleaned.after.format],
                }),
                before: cleaned.before.findings,
                after: cleaned.after.findings,
                warnings,
                removed: cleaned.removedCount,
            };
        }
        let before: MetadataFinding[] = [];
        let warnings: string[] | undefined;
        try {
            before = inspectImage(bytes, imageOptions).findings;
        } catch {
            warnings = [
                'This format can be re-encoded when supported by your browser, but its original metadata cannot be fully inspected here.',
            ];
        }
        if (!clean) return { name: file.name, before, warnings };
        const picture = await readPicture(file);
        try {
            const fileOut = await render(
                picture.bitmap,
                picture.width,
                picture.height,
                format,
                quality / 100,
            );
            let after: MetadataFinding[] | undefined;
            if (format !== 'image/avif')
                after = inspectImage(
                    new Uint8Array(await fileOut.arrayBuffer()),
                    imageOptions,
                ).findings;
            else
                warnings = [
                    ...(warnings ?? []),
                    'AVIF output cannot be rescanned with this metadata inspector.',
                ];
            return {
                name: cleanFileName(fileBase(file.name) + '-clean.' + extOf(format)),
                file: fileOut,
                before,
                after,
                warnings,
            };
        } finally {
            picture.bitmap.close();
            URL.revokeObjectURL(picture.url);
        }
    };

    const processVideo = async (file: File, clean: boolean): Promise<Output> => {
        if (file.size > MAX_VIDEO_BYTES) throw new Error('Choose a video smaller than 2 GB.');
        const before = await inspectVideo(blobSource(file), videoOptions);
        if (!clean) return { name: file.name, before: before.findings, warnings: before.warnings };
        const result = await cleanVideo(file, before, videoOptions);
        return {
            name: cleanVideoName(file.name, result.after.format),
            file: result.blob,
            before: before.findings,
            after: result.after.findings,
            warnings: [...new Set([...before.warnings, ...result.after.warnings])],
            removed: result.removedCount,
        };
    };

    const start = async (clean: boolean) => {
        if (!files.length || busy) return;
        setBusy(clean ? 'clean' : 'scan');
        setActive(0);
        const next: Output[] = [];
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        for (const file of files) {
            try {
                next.push(await (video ? processVideo(file, clean) : processImage(file, clean)));
            } catch (cause) {
                next.push({
                    name: file.name,
                    before: [],
                    error: cause instanceof Error ? cause.message : 'Could not read this file.',
                });
            }
        }
        setOutput(next);
        setBusy(undefined);
    };

    const ready = output.filter((entry): entry is Output & { file: Blob } => !!entry.file);
    const formats = busy
        ? []
        : [
              ...(item?.file
                  ? [
                        diagramFormat(
                            'file',
                            'Clean copy',
                            item.name,
                            item.file.type,
                            () => item.file!,
                        ),
                    ]
                  : []),
              ...(ready.length > 1
                  ? [
                        diagramFormat(
                            'zip',
                            'All clean images',
                            'clean-images.zip',
                            'application/zip',
                            async () => {
                                const used = new Set<string>();
                                const entries = await Promise.all(
                                    ready.map(async ({ name, file }) => {
                                        let unique = name;
                                        for (let index = 2; used.has(unique.toLowerCase()); index++)
                                            unique = index + '-' + name;
                                        used.add(unique.toLowerCase());
                                        return {
                                            name: unique,
                                            data: new Uint8Array(await file.arrayBuffer()),
                                        };
                                    }),
                                );
                                return zip(entries);
                            },
                        ),
                    ]
                  : []),
          ];

    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                title={video ? 'Video file' : 'Image files'}
                actions={
                    <>
                        <ImportDialog
                            open={importOpen}
                            onOpenChange={setImportOpen}
                            title="Import media"
                            into="the file list"
                            maxBytes={video ? MAX_VIDEO_BYTES : MAX_BYTES}
                            fileLabel={video ? 'Video files' : 'Image files'}
                            accept={video ? VIDEO_ACCEPT : 'image/*,.heic,.heif'}
                            multiple={!video}
                            onFiles={(files) => void select(files)}
                        />
                        <PaneImportButton disabled={!!busy} onClick={() => setImportOpen(true)} />
                    </>
                }
                settings={
                    <>
                        {video ? (
                            <>
                                {check('Clear dates', videoOptions.clearDates, (value) =>
                                    setVideoOptions({ ...videoOptions, clearDates: value }),
                                )}
                                {check(
                                    'Remove metadata tracks',
                                    videoOptions.removeMetadataTracks,
                                    (value) =>
                                        setVideoOptions({
                                            ...videoOptions,
                                            removeMetadataTracks: value,
                                        }),
                                )}
                                {check('Keep fonts', videoOptions.keepFonts, (value) =>
                                    setVideoOptions({ ...videoOptions, keepFonts: value }),
                                )}
                            </>
                        ) : (
                            <>
                                <BarSelect
                                    label="Output"
                                    disabled={!!busy}
                                    value={format}
                                    options={[
                                        { value: 'original', label: 'Original format' },
                                        ...OUTPUT_TYPES,
                                    ]}
                                    onChange={(value) => {
                                        setFormat(value);
                                        setOutput([]);
                                    }}
                                />
                                {format === 'original' ? (
                                    <>
                                        {check(
                                            'Keep color profile',
                                            imageOptions.keepColorProfile,
                                            (value) =>
                                                setImageOptions({
                                                    ...imageOptions,
                                                    keepColorProfile: value,
                                                }),
                                        )}
                                        {check(
                                            'Keep orientation',
                                            imageOptions.keepOrientation,
                                            (value) =>
                                                setImageOptions({
                                                    ...imageOptions,
                                                    keepOrientation: value,
                                                }),
                                        )}
                                    </>
                                ) : (
                                    OUTPUT_TYPES.find((entry) => entry.value === format)?.lossy && (
                                        <label className="flex items-center gap-2 text-xs">
                                            Quality
                                            <Input
                                                type="range"
                                                min={1}
                                                max={100}
                                                className="w-28"
                                                value={quality}
                                                disabled={!!busy}
                                                onChange={(event) => {
                                                    setQuality(Number(event.target.value));
                                                    setOutput([]);
                                                }}
                                            />
                                            {quality}%
                                        </label>
                                    )
                                )}
                            </>
                        )}
                    </>
                }
            >
                <div
                    className="flex min-h-0 flex-1 flex-col"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                        event.preventDefault();
                        void select(event.dataTransfer.files);
                    }}
                >
                    {files.length > 0 ? (
                        <>
                            <ul className="divide-y">
                                {files.map((file, index) => (
                                    <li key={file.name + index}>
                                        <button
                                            type="button"
                                            className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-sm aria-pressed:bg-brand-50 dark:aria-pressed:bg-zinc-800"
                                            aria-pressed={active === index}
                                            onClick={() => setActive(index)}
                                        >
                                            <span className="min-w-0 truncate" title={file.name}>
                                                {file.name}
                                            </span>
                                            <span className="shrink-0 text-xs text-slate-500">
                                                {sizeLabel(file.size)}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <Bar>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!!busy}
                                    onClick={() => void start(false)}
                                >
                                    Inspect
                                </Button>
                                <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={!!busy}
                                    onClick={() => void start(true)}
                                >
                                    Clean
                                </Button>
                                <PaneClearButton
                                    label="Clear files"
                                    disabled={!!busy}
                                    onClick={() => {
                                        setFiles([]);
                                        setOutput([]);
                                        setActive(0);
                                    }}
                                />
                            </Bar>
                        </>
                    ) : (
                        <Empty task={task} title={video ? 'Drop a video here' : 'Drop images here'}>
                            {video
                                ? 'Open MP4, MOV, M4V, 3GP, MKV or WebM.'
                                : 'Original format supports JPEG, PNG and WebP. Select a different output format to re-encode.'}{' '}
                            Files stay in your browser.
                        </Empty>
                    )}
                </div>
            </Panel>
            <Panel fill title="Metadata" actions={<DiagramDownload formats={formats} />}>
                <Motion
                    motionKey={
                        busy ??
                        (item ? active + '-' + (item.file ? 'clean' : 'inspection') : 'empty')
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {busy ? (
                        <WorkSkeleton
                            kind="report"
                            label={
                                busy === 'scan' ? 'Inspecting metadata' : 'Cleaning and rescanning'
                            }
                        />
                    ) : item?.error ? (
                        <div className="p-4">
                            <ToolError message={item.error} />
                        </div>
                    ) : item ? (
                        <div className="sec-cascade">
                            {item.warnings?.map((warning) => (
                                <p
                                    key={warning}
                                    className="border-b px-4 py-2 text-sm text-amber-800 dark:text-amber-300"
                                >
                                    {warning}
                                </p>
                            ))}
                            {item.removed !== undefined && (
                                <p className="px-4 py-2 text-sm">
                                    {item.removed} removable metadata{' '}
                                    {item.removed === 1 ? 'entry' : 'entries'} targeted
                                </p>
                            )}
                            <h3 className="border-y px-4 py-2 text-xs font-semibold">
                                {item.file ? 'Before cleaning' : 'Inspection'}
                            </h3>
                            <Findings items={item.before} />
                            {item.after && (
                                <>
                                    <h3 className="border-y px-4 py-2 text-xs font-semibold">
                                        After cleaning
                                    </h3>
                                    <Findings items={item.after} />
                                </>
                            )}
                        </div>
                    ) : (
                        <Empty task={task} title="Metadata will appear here">
                            Choose a file and select Inspect or Clean.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
