import { ImageToolPanel, type ImageInput } from './image-tool-panel';
import { FileDropZone } from '@/features/library/file-drop-zone';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { moveIncoming, useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import {
    Image01Icon,
    ImageCompositionIcon,
    Link01Icon,
    Unlink01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type DragEvent, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DownloadButton } from '@/features/json/components/download-button';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { taskLink, type TaskId } from '@/features/json/tasks/registry';
import { useNavigate } from '@tanstack/react-router';
import { ToolError } from '@/features/security/components/security-results';
import { WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import { KeyValue } from '@/components/workspace/mode';
import { BarSelect, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { SecuritySkeleton, WorkSkeleton } from '@/features/security/components/skeletons';
import { Chips, NumberField } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';

import {
    extOf,
    FAVICON_HTML,
    type FaviconSet,
    favicons,
    fitSize,
    manifest,
    OUTPUT_TYPES,
    type OutputType,
    type Picture,
    MAX_BYTES,
    readPicture,
    render,
    sizeLabel,
    zip,
} from './image';
import { ExifResult } from './exif-result';
import { PaletteResult, QrRead } from './image-results';
import { QrCamera } from './qr-camera';

// The picture stays while you move between the tasks (it is never saved anywhere)
let kept: Picture | null = null;

/** A drawn image, and the settings (key) it was drawn for. */
type Made = { blob: Blob; url: string; width: number; height: number; key: string };

const fmt = (
    type: OutputType,
    file: string,
    make: () => Promise<Blob>,
    isDefault = false,
): DownloadFormat => ({
    id: type,
    group: 'Images',
    label: OUTPUT_TYPES.find((t) => t.value === type)!.label,
    hint: `Save as ${extOf(type).toUpperCase()}`,
    icon: Image01Icon,
    file,
    isDefault,
    build: async () => ({ data: await make(), mime: type }),
});
const pick = (f: DownloadFormat) =>
    void f.build?.().then(({ data, mime }) => saveFile(data, f.file, mime));

function Quality({ value, onChange }: { value: number; onChange: (v: number) => void }) {
    return (
        <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            Quality
            <input
                className="w-28 accent-brand-600 sm:w-36"
                type="range"
                min={10}
                max={100}
                value={value}
                onChange={(e) => onChange(e.target.valueAsNumber)}
            />
            <span className="w-7 font-mono text-slate-800 tabular-nums dark:text-slate-100">
                {value}
            </span>
        </label>
    );
}

/** The task's settings, in the result panel's header before Download. */
const Settings = ({ children }: { children: React.ReactNode }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:mr-2">{children}</div>
);

function Preview({ url, caption }: { url: string; caption: string }) {
    return (
        <figure className="grid min-h-0 flex-1 content-center justify-items-center gap-2 p-4">
            <img
                src={url}
                alt=""
                className="max-h-[60vh] max-w-full rounded-md bg-[conic-gradient(#e2e8f0_25%,#fff_0_50%,#e2e8f0_0_75%,#fff_0)] bg-[length:16px_16px] object-contain shadow-soft dark:bg-[conic-gradient(#27272a_25%,#18181b_0_50%,#27272a_0_75%,#18181b_0)]"
            />
            <figcaption className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {caption}
            </figcaption>
        </figure>
    );
}

/** Resize, Compress, Convert: the picture's new version, as the settings change. */
function Remake({ task, pic, input }: { task: TaskId; pic: Picture | null; input: ImageInput }) {
    const [unit, setUnit] = usePreference<'Pixels' | 'Percent'>('image.resize-unit', 'Pixels');
    const [percent, setPercent] = usePreference('image.resize-percent', 50);
    // Blank width and height keep the picture's own size until the user types one.
    const [width, setWidth] = usePreference('image.resize-width', NaN);
    const [height, setHeight] = usePreference('image.resize-height', NaN);
    const [keep, setKeep] = usePreference('image.keep', true);
    const [savedType, setSavedType] = usePreference<OutputType>('image.type', 'image/webp');
    // Resizing keeps the source format unless another one is picked.
    const [resizeType, setResizeType] = useState<OutputType>();
    const [quality, setQuality] = usePreference('image.quality', 80);
    const [made, setMade] = useState<Made | null>(null);
    const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
    const resize = task === 'image-resize';
    const compress = task === 'image-compress';
    const sourceType = OUTPUT_TYPES.find((t) => t.value === pic?.type)?.value ?? 'image/png';
    const type = resize ? (resizeType ?? sourceType) : savedType;
    const setType = resize ? setResizeType : setSavedType;
    const lossy = OUTPUT_TYPES.find((t) => t.value === type)!.lossy;
    const q = compress && lossy ? quality / 100 : 0.92;
    const [w, h] = pic
        ? resize
            ? unit === 'Percent'
                ? [
                      Math.max(1, Math.round((pic.width * (percent || 1)) / 100)),
                      Math.max(1, Math.round((pic.height * (percent || 1)) / 100)),
                  ]
                : fitSize(pic.width, pic.height, width, height, keep)
            : [pic.width, pic.height]
        : [0, 0];
    const key = pic ? `${pic.url}|${w}|${h}|${type}|${q}` : '';
    const error = failed?.key === key ? failed.message : '';
    // Drawing: what's shown was drawn for other settings (it stays in view until the new one is ready)
    const busy = !!pic && !error && made?.key !== key;

    useEffect(() => {
        if (!pic) return;
        let gone = false;
        const timer = window.setTimeout(() => {
            render(pic.bitmap, w, h, type, q).then(
                (blob) => {
                    if (gone) return;
                    setMade((old) => {
                        if (old) URL.revokeObjectURL(old.url);
                        return { blob, url: URL.createObjectURL(blob), width: w, height: h, key };
                    });
                },
                (e: Error) => !gone && setFailed({ key, message: e.message }),
            );
        }, 200);
        return () => {
            gone = true;
            window.clearTimeout(timer);
        };
    }, [pic, w, h, type, q, key]);

    const name = pic ? `${pic.name}-${w}x${h}` : 'image';
    const formats = pic
        ? OUTPUT_TYPES.map((t) =>
              fmt(
                  t.value,
                  `${name}.${t.ext}`,
                  () =>
                      t.value === type && made
                          ? Promise.resolve(made.blob)
                          : render(pic.bitmap, w, h, t.value, q),
                  t.value === type,
              ),
          ).sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault))
        : [];
    const saved = pic && made ? Math.trunc((1 - made.blob.size / pic.bytes) * 100) : 0;
    return (
        <ImageToolPanel
            input={input}
            fill
            flush
            title={resize ? 'Resized' : compress ? 'Compressed' : 'Converted'}
            actions={
                pic && (
                    <>
                        <Settings>
                            {resize && (
                                <BarSelect
                                    label="Resize by"
                                    value={unit}
                                    onChange={setUnit}
                                    options={[
                                        { value: 'Pixels', label: 'Pixels' },
                                        { value: 'Percent', label: 'Percent' },
                                    ]}
                                />
                            )}
                            {resize && unit === 'Percent' && (
                                <NumberField
                                    label="Scale (%)"
                                    value={percent}
                                    onChange={(value) =>
                                        setPercent(Math.max(1, Math.min(400, value || 1)))
                                    }
                                    min={1}
                                    max={400}
                                />
                            )}
                            {resize && unit === 'Pixels' && (
                                <>
                                    <NumberField
                                        label="W"
                                        value={width}
                                        onChange={setWidth}
                                        min={1}
                                        max={8192}
                                        suffix="px"
                                        width="w-24"
                                        placeholder={String(w)}
                                    />
                                    {/* Keep ratio: the link between W and H, as in image editors */}
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-pressed={keep}
                                        aria-label="Keep ratio"
                                        title={keep ? 'Keep ratio: on' : 'Keep ratio: off'}
                                        onClick={() => setKeep(!keep)}
                                        className={cn(keep && 'text-primary')}
                                    >
                                        <HugeiconsIcon icon={keep ? Link01Icon : Unlink01Icon} />
                                    </Button>
                                    <NumberField
                                        label="H"
                                        value={height}
                                        onChange={setHeight}
                                        min={1}
                                        max={8192}
                                        suffix="px"
                                        width="w-24"
                                        placeholder={String(h)}
                                    />
                                </>
                            )}
                            <BarSelect
                                label={task === 'image-convert' ? 'To' : 'Format'}
                                value={type}
                                onChange={setType}
                                options={OUTPUT_TYPES.map((t) => ({
                                    value: t.value,
                                    label: t.label,
                                }))}
                            />
                            {compress &&
                                (lossy ? (
                                    <Quality value={quality} onChange={setQuality} />
                                ) : (
                                    <span className="text-xs text-slate-500">
                                        PNG is lossless: no quality to set
                                    </span>
                                ))}
                        </Settings>
                        <DownloadButton formats={formats} disabled={!made || busy} onPick={pick} />
                    </>
                )
            }
        >
            <Motion
                motionKey={!pic ? 'empty' : error ? 'error' : made ? 'made' : 'busy'}
                className="flex min-h-0 flex-1 flex-col overflow-auto"
            >
                {!pic ? (
                    input.empty
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : made ? (
                    <Preview
                        url={made.url}
                        caption={`${made.width} × ${made.height} px · ${extOf(type).toUpperCase()} · ${sizeLabel(made.blob.size)}${saved > 0 ? ` · ${saved}% smaller` : saved < 0 ? ` · ${-saved}% bigger` : ''}`}
                    />
                ) : (
                    <WorkSkeleton kind="report" label="Drawing the image…" />
                )}
            </Motion>
        </ImageToolPanel>
    );
}

/** Favicons: every size, the .ico, and the HTML and manifest to use them. */
function Favicons({ pic, input }: { pic: Picture | null; input: ImageInput }) {
    const [set, setSet] = useState<(FaviconSet & { urls: string[] }) | null>(null);
    const [error, setError] = useState('');
    const [view, setView] = useState<'icons' | 'html'>('icons');
    useEffect(() => {
        if (!pic) return;
        let gone = false;
        favicons(pic).then(
            (s) => {
                if (gone) return;
                setSet((old) => {
                    old?.urls.forEach((u) => URL.revokeObjectURL(u));
                    return { ...s, urls: s.pngs.map((p) => URL.createObjectURL(p.blob)) };
                });
                setError('');
            },
            (e: Error) => !gone && setError(e.message),
        );
        return () => {
            gone = true;
        };
    }, [pic]);
    const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
    const name = pic?.name ?? 'site';
    const formats: DownloadFormat[] = set
        ? [
              {
                  id: 'zip',
                  group: 'Images',
                  label: 'ZIP (everything)',
                  hint: 'Every PNG, favicon.ico, site.webmanifest and the HTML',
                  icon: ImageCompositionIcon,
                  file: 'favicons.zip',
                  isDefault: true,
                  build: async () => ({
                      data: await zip([
                          ...(await Promise.all(
                              set.pngs.map(async (p) => ({
                                  name: p.name,
                                  data: await bytes(p.blob),
                              })),
                          )),
                          { name: 'favicon.ico', data: await bytes(set.ico) },
                          {
                              name: 'site.webmanifest',
                              data: new TextEncoder().encode(manifest(name)),
                          },
                          { name: 'favicon.html', data: new TextEncoder().encode(FAVICON_HTML) },
                      ]),
                      mime: 'application/zip',
                  }),
              },
              {
                  id: 'ico',
                  group: 'Images',
                  label: 'favicon.ico',
                  hint: '16, 32 and 48 px in one file',
                  icon: Image01Icon,
                  file: 'favicon.ico',
                  build: async () => ({ data: set.ico, mime: 'image/x-icon' }),
              },
          ]
        : [];
    return (
        <ImageToolPanel
            input={input}
            fill
            flush
            title="Favicons"
            actions={
                set && (
                    <>
                        <Chips
                            label="Show"
                            value={view}
                            onChange={setView}
                            items={[
                                { value: 'icons' as const, label: 'Icons' },
                                { value: 'html' as const, label: 'HTML' },
                            ]}
                        />
                        <DownloadButton formats={formats} disabled={false} onPick={pick} />
                    </>
                )
            }
        >
            <Motion
                motionKey={!pic ? 'empty' : error ? 'error' : set ? view : 'busy'}
                className="flex min-h-0 flex-1 flex-col overflow-auto"
            >
                {!pic ? (
                    input.empty
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !set ? (
                    <WorkSkeleton kind="report" label="Drawing every size…" />
                ) : view === 'icons' ? (
                    <div className="sec-cascade grid content-start gap-4 p-4 sm:grid-cols-3">
                        {set.pngs.map((p, i) => (
                            <figure
                                key={p.size}
                                className="sec-row grid justify-items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-white/10"
                            >
                                <img
                                    src={set.urls[i]}
                                    alt=""
                                    width={Math.min(p.size, 96)}
                                    height={Math.min(p.size, 96)}
                                    className="[image-rendering:pixelated]"
                                />
                                <figcaption className="text-center text-xs text-slate-500 dark:text-slate-400">
                                    <span className="font-mono">{p.name}</span>
                                    <br />
                                    {p.size} × {p.size} · {sizeLabel(p.blob.size)}
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                ) : (
                    <div className="grid content-start">
                        {[
                            {
                                label: 'In your page’s <head>',
                                text: FAVICON_HTML,
                                lang: 'html' as const,
                            },
                            {
                                label: 'site.webmanifest',
                                text: manifest(name),
                                lang: 'json' as const,
                            },
                        ].map((s) => (
                            <section
                                key={s.label}
                                className="border-b border-slate-200 dark:border-white/10"
                            >
                                <div className="flex h-10 items-center justify-between bg-slate-50 px-4 dark:bg-zinc-800/60">
                                    <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        {s.label}
                                    </h3>
                                    <CopyChip text={s.text} what={s.label} iconOnly />
                                </div>
                                <CodeView text={s.text} language={s.lang} wrap />
                            </section>
                        ))}
                    </div>
                )}
            </Motion>
        </ImageToolPanel>
    );
}

/** Local image import and the active image task share one workspace. */
/**
 * Edit image moved into the Photo editor (Crop, Rotate & flip): its address opens the editor on
 * Crop, with any file handed to it.
 */
function EditImageMoved() {
    const navigate = useNavigate();
    useEffect(() => {
        moveIncoming('image-edit', 'image-workflow-photo-editor');
        void import('./image-workflow-page').then(({ openEditorOn }) => {
            openEditorOn('Crop');
            void navigate({ ...taskLink('image-workflow-photo-editor'), replace: true });
        });
    }, [navigate]);
    return <SecuritySkeleton task="image-workflow-photo-editor" />;
}

export default function ImagePage(props: { task: TaskId; operation: Operation }) {
    return props.task === 'image-edit' ? <EditImageMoved /> : <ImagePageBody {...props} />;
}

function ImagePageBody({ task }: { task: TaskId; operation: Operation }) {
    const redirectFile = useFileRouting();
    const [pic, setPic] = useState<Picture | null>(kept);
    const [error, setError] = useState('');
    const [over, setOver] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [camera, setCamera] = useState(false);
    const [cameraResult, setCameraResult] = useState<string>();
    const open = async (file: File | undefined) => {
        if (file && (await redirectFile(file))) return;
        if (!file) return;
        setCamera(false);
        setCameraResult(undefined);
        try {
            const p = await readPicture(file);
            if (kept) URL.revokeObjectURL(kept.url);
            kept = p;
            setPic(p);
            setError('');
        } catch (e) {
            setError((e as Error).message);
        }
    };
    useIncomingFile(task, (file) => void open(file));
    // A pasted picture (a screenshot) opens like a dropped one; pasting text into a field is left alone
    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            const file = [...(e.clipboardData?.files ?? [])].find((f) =>
                f.type.startsWith('image/'),
            );
            if (!file) return;
            e.preventDefault();
            void open(file);
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    });
    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        void open(e.dataTransfer.files[0]);
    };
    const input: ImageInput = {
        actions: (
            <>
                {task === 'qr-read' && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setError('');
                            setCameraResult(undefined);
                            setCamera(!camera);
                        }}
                    >
                        {camera ? 'Stop camera' : 'Scan with camera'}
                    </Button>
                )}
                <PaneImportButton onClick={() => setImportOpen(true)} />
            </>
        ),
        details: (error || (pic && !camera && !cameraResult)) && (
            <>
                {error && <ToolError message={error} />}
                {pic && !camera && !cameraResult && (
                    <figure className="grid gap-2">
                        <img
                            src={pic.url}
                            alt=""
                            className="max-h-40 w-full rounded-md bg-surface-2 object-contain"
                        />
                        <figcaption className="grid gap-2">
                            <KeyValue name="File">
                                <span className="truncate" title={pic.name}>
                                    {pic.name}
                                </span>
                            </KeyValue>
                            <KeyValue name="Original">
                                {pic.width} × {pic.height} · {sizeLabel(pic.bytes)}
                            </KeyValue>
                            <KeyValue name="Format">
                                {pic.type.replace('image/', '').toUpperCase()}
                            </KeyValue>
                        </figcaption>
                    </figure>
                )}
            </>
        ),
        empty:
            camera && task === 'qr-read' ? (
                <QrCamera
                    onRead={(text) => {
                        setCameraResult(text);
                        setCamera(false);
                    }}
                    onError={(message) => {
                        setError(message);
                        setCamera(false);
                    }}
                />
            ) : (
                <div className="flex min-h-64 flex-1 items-center">
                    <FileDropZone
                        className={WORKSPACE_DROP_ZONE}
                        accept="image/*,.heic,.heif"
                        onChooseFiles={([file]) => void open(file)}
                        prompt="Drop an image here"
                        hint="Up to 30 MB. You can also paste a screenshot."
                    />
                </div>
            ),
    };
    return (
        <div
            data-enter
            onDragOver={(event) => {
                if (!event.dataTransfer.types.includes('Files')) return;
                event.preventDefault();
                setOver(true);
            }}
            onDragLeave={(event) => {
                if (
                    !(event.relatedTarget instanceof Node) ||
                    !event.currentTarget.contains(event.relatedTarget)
                )
                    setOver(false);
            }}
            onDrop={onDrop}
            className={cn(
                'flex h-full min-h-[420px] flex-col',
                over && '[&_[data-slot=canvas]]:bg-brand-soft',
            )}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import image"
                into="this workspace"
                maxBytes={MAX_BYTES}
                fileLabel="Image files"
                accept="image/*,.heic,.heif"
                onFiles={([file]) => void open(file)}
            />
            {task === 'image-favicon' ? (
                <Favicons pic={pic} input={input} />
            ) : task === 'qr-read' ? (
                <QrRead
                    pic={camera || cameraResult ? null : pic}
                    cameraResult={cameraResult}
                    input={input}
                />
            ) : task === 'image-palette' ? (
                <PaletteResult pic={pic} input={input} />
            ) : task === 'image-exif' ? (
                <ExifResult pic={pic} input={input} />
            ) : (
                <Remake task={task} pic={pic} input={input} />
            )}
        </div>
    );
}
