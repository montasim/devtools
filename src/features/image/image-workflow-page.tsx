import { ImportDialog } from '@/features/json/components/import-dialog';
import {
    Add01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    Cancel01Icon,
    CircleIcon,
    CropIcon,
    File01Icon,
    FrameIcon,
    Image01Icon,
    Layers01Icon,
    RotateClockwiseIcon,
    SlidersHorizontalIcon,
    SparklesIcon,
    TextIcon,
    ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
    Banner,
    Canvas,
    DropArea,
    History,
    InspectorSection,
    KeyValue,
    ModeLayout,
    StatusSpacer,
    WorkCard,
} from '@/components/workspace/mode';
import { taskLink, TASKS } from '@/features/json/tasks/registry';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { MAX_FILE_BYTES } from '@/features/files/file-operations';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { DownloadFormat } from '@/features/json/download/formats';
import { formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { downloadFile } from '@/features/security/components/local-file-page';
import { FILE_WORKSPACE } from '@/features/security/components/layout';
import { RegionPicker } from '@/features/security/components/region-picker';
import { ToolError } from '@/features/security/components/security-results';
import { Motion, SecretBox, SplitDownload } from '@/features/security/components/security-ui';
import { NumberField } from '@/features/utilities/components/kit';
import type { Region } from '@/features/security/file-redaction';
import { cn } from '@/lib/utils';

import { ModelNote, useModelAction } from '@/features/ai/model-download';
import { MODELS, useModels } from '@/features/ai/models';

import { IMAGE_MODELS } from './ai-image-jobs';
import { MAX_BYTES, OUTPUT_TYPES, sizeLabel } from './image';
import { convertOutput, runImageJob, type ImageJob } from './image-jobs';
import { ImageViewer, useImageUrl } from './image-viewer';
import {
    AUTOMATIC_IMAGE_TASKS,
    EDITOR_RAIL,
    editorTool,
    showsGrid,
    type EditorTool,
    AI_ACTIONS,
    imageAccept,
    imageDefaults,
    imageEffect,
    imageSettingsLayout,
    imageWorkflowSlug,
    isMultiImage,
    usesRegion,
    safeControls,
    type Effect,
    type ImageWorkflow,
    type ImageWorkflowTask,
} from './image-workflows';
import { WebcamPage } from './webcam-page';

/** What the rail carries from one tool to the next: the picture and its History. */
type Kept = { label: string; file: File };
const carried: { files: File[]; history: Kept[]; group?: string } = { files: [], history: [] };
/** Opens the Photo editor on one of its tools (Edit image lands on Crop). */
export const openEditorOn = (group: string) => {
    carried.group = group;
};

const RAIL_ICONS: Record<EditorTool, IconSvgElement> = {
    Crop: CropIcon,
    'Rotate & flip': RotateClockwiseIcon,
    Adjust: SlidersHorizontalIcon,
    Overlay: Layers01Icon,
    Text: TextIcon,
    Redact: ViewOffIcon,
    Frame: FrameIcon,
    AI: SparklesIcon,
};

/** The natural size of a picture at a URL, once it has loaded. */
function useImageSize(url: string) {
    const [size, setSize] = useState<{ url: string; width: number; height: number }>();
    useEffect(() => {
        if (!url) return;
        const img = new Image();
        img.onload = () => setSize({ url, width: img.naturalWidth, height: img.naturalHeight });
        img.src = url;
    }, [url]);
    return size?.url === url ? size : undefined;
}

const minimumFiles = (slug: ImageWorkflow) =>
    ['compare', 'combine', 'stitch-vertical', 'stitch-horizontal', 'gif-maker'].includes(slug)
        ? 2
        : 1;
const sourceLabel = (slug: ImageWorkflow) =>
    slug === 'extract-images'
        ? 'Source PDF'
        : isMultiImage(slug)
          ? 'Source images'
          : 'Source image';

/** What the AI tasks say while they run. */
const AI_WORKING: Partial<Record<ImageWorkflow, string>> = {
    cutout: 'Removing the background',
    upscale: 'Upscaling 2×',
    'portrait-blur': 'Finding the subject and blurring the background',
    ocr: 'Reading the text',
};

function Output({ result }: { result: ImageJob }) {
    const file =
        result.preview ?? (result.file?.type.startsWith('image/') ? result.file : undefined);
    const url = useImageUrl(file);
    return (
        <>
            <p
                className={cn('px-4 pt-4 text-sm font-medium', result.dimensions && 'sr-only')}
                role="status"
            >
                {result.summary}
            </p>
            {result.dimensions && (
                <dl
                    aria-label="Image dimensions"
                    className="sec-cascade grid grid-cols-2 gap-2 px-4 pt-4 sm:grid-cols-3 @min-[68rem]/workspace:grid-cols-6"
                >
                    {result.dimensions.map(({ label, value }) => (
                        <div
                            key={label}
                            className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/5"
                        >
                            <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {label}
                            </dt>
                            <dd className="mt-1 text-base font-semibold break-words text-slate-900 tabular-nums dark:text-white">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}
            {url && (
                <figure className="grid min-w-0 justify-items-center p-4">
                    <img
                        src={url}
                        alt="Processed image"
                        className="max-h-[65vh] max-w-full rounded border border-slate-200 object-contain dark:border-white/10"
                    />
                </figure>
            )}
            {result.report && !result.dimensions && (
                <pre className="mx-4 mb-4 max-h-[50vh] overflow-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3 font-sans text-sm whitespace-pre-wrap dark:border-white/10 dark:bg-white/5">
                    {result.report}
                </pre>
            )}
            {result.details?.length ? (
                <ul className="sec-cascade divide-y divide-slate-100 px-4 py-2 text-sm dark:divide-white/10">
                    {result.details.map((detail, index) => (
                        <li className="wrap-anywhere py-2" key={index}>
                            {detail}
                        </li>
                    ))}
                </ul>
            ) : null}
        </>
    );
}

function formatsFor(result?: ImageJob): DownloadFormat[] {
    const file = result?.file;
    if (!file) return [];
    const first = downloadFile(file);
    const formats = [
        file.type.startsWith('image/') ? { ...first, group: 'Images' as const } : first,
    ];
    if (!result.allowAlternate) return formats;
    const stem = file.name.replace(/\.png$/i, '');
    for (const format of OUTPUT_TYPES.filter(({ value }) => value !== file.type)) {
        formats.push({
            ...formats[0],
            id: format.value,
            label: format.label,
            file: stem + '.' + format.ext,
            isDefault: false,
            build: async () => ({
                data: await convertOutput(file, format.value),
                mime: format.value,
            }),
        });
    }
    return formats;
}

type RenderRequest = { files: File[]; values: DesignValues; regions: Region[]; password: string };
type Outcome = { request: RenderRequest; result?: ImageJob; error?: string; revision: number };
const manualRegion = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };

/** The action of each model task, named for what it does. */

function PhotoWorkspace({ task, slug }: { task: ImageWorkflowTask; slug: ImageWorkflow }) {
    const automatic = AUTOMATIC_IMAGE_TASKS.includes(slug) || Boolean(imageEffect(slug));
    const pdf = slug === 'extract-images';
    const multiple = isMultiImage(slug);
    const fileLimit = pdf ? 80 * 1024 * 1024 : MAX_BYTES;
    const max = slug === 'compare' || slug === 'photo-editor' ? 2 : multiple ? 100 : 1;
    const [files, setFiles] = useState<File[]>(() => (showsGrid(slug) ? [] : carried.files));
    const [values, setValues] = useState(() => imageDefaults(slug));
    const [regions, setRegions] = useState<Region[]>([]);
    const [area, setArea] = useState(manualRegion);
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [manual, setManual] = useState<RenderRequest>();
    const [outcome, setOutcome] = useState<Outcome>();
    const [step, setStep] = useState<{ label: string; done?: number }>();
    const [importOpen, setImportOpen] = useState(false);
    const [marking, setMarking] = useState(false);
    const revision = useRef(0);
    const accept = imageAccept(slug);
    const ready = files.length >= minimumFiles(slug);
    const auto = useMemo(
        () => (automatic && ready ? { files, values, regions, password } : undefined),
        [automatic, ready, files, values, regions, password],
    );
    const request = automatic ? auto : manual;
    const { fields, groups } = imageSettingsLayout(slug, values);
    const [activeGroup, setActiveGroup] = useState<string | undefined>(() => carried.group);
    const [zoom, setZoom] = useState<'fit' | 'full'>('fit');
    const group = groups?.find(({ label }) => label === activeGroup) ?? groups?.[0];

    useEffect(() => {
        if (!request) return;
        const work = new AbortController();
        const next = ++revision.current;
        const timer = window.setTimeout(
            async () => {
                setStep(undefined);
                try {
                    const result = await runImageJob(
                        slug,
                        request.files,
                        safeControls(slug, request.values),
                        request.regions,
                        work.signal,
                        request.password,
                        (now) => {
                            if (!work.signal.aborted) setStep(now);
                        },
                    );
                    if (!work.signal.aborted) setOutcome({ result, request, revision: next });
                } catch (cause) {
                    if (!work.signal.aborted)
                        setOutcome({ error: (cause as Error).message, request, revision: next });
                }
            },
            automatic ? 160 : 0,
        );
        return () => {
            window.clearTimeout(timer);
            work.abort();
        };
    }, [automatic, request, slug]);

    function add(incoming: File[]) {
        if (!incoming.length) return;
        const next = multiple ? [...files, ...incoming] : incoming.slice(0, 1);
        if (next.length > max) {
            setError('Choose at most ' + max + ' images. Remove a source to replace it.');
            return;
        }
        if (
            next.reduce((total, file) => total + file.size, 0) > MAX_FILE_BYTES ||
            next.some((file) => file.size > fileLimit)
        ) {
            setError(
                pdf
                    ? 'Choose a PDF below 80 MB.'
                    : 'Use images below 30 MB each and up to 160 MB in total.',
            );
            return;
        }
        setFiles(next);
        setManual(undefined);
        setRegions([]);
        setError('');
    }
    useIncomingFile(task, (file, settings) => {
        for (const [key, value] of Object.entries(settings ?? {})) change(key, value);
        add([file]);
    });

    function mark(region: Region) {
        setRegions((previous) =>
            slug === 'crop' || slug === 'photo-editor'
                ? [region]
                : [...previous.slice(-49), region],
        );
    }

    function change(key: string, value: string | number) {
        setValues((old) =>
            key === 'effect' ? imageDefaults(slug, value as Effect) : { ...old, [key]: value },
        );
        setManual(undefined);
    }

    function reorder(index: number, delta: number) {
        const next = [...files];
        const target = index + delta;
        if (!next[target]) return;
        [next[target], next[index]] = [next[index], next[target]];
        setFiles(next);
        setRegions([]);
        setManual(undefined);
    }

    const valid = outcome?.request === request ? outcome : undefined;
    const busy = Boolean(request && !valid);
    const visible =
        valid ??
        (request && outcome?.request.files === request.files && outcome.result
            ? outcome
            : undefined);
    const result = visible?.result;
    const formats = formatsFor(valid?.result);
    const canMark = usesRegion(slug) && Boolean(files[0]);
    const run = () => setManual({ files, values, regions, password });
    const model = IMAGE_MODELS[slug];
    const modelState = useModels((m) => (model ? m.models[model] : undefined));
    const fetchingModel =
        modelState?.status === 'downloading' || modelState?.status === 'preparing';
    const modelAction = useModelAction(model ?? 'ocr', AI_ACTIONS[slug] ?? '');
    const actionLabel = model
        ? modelAction.label
        : pdf
          ? 'Extract images'
          : slug === 'gif-maker'
            ? 'Build GIF'
            : 'Process images';
    const action = !automatic && slug !== 'viewer' && (
        <Button
            variant="primary"
            size="sm"
            className="btn-accent"
            disabled={!ready || busy || (model && modelAction.unsupported)}
            onClick={run}
        >
            {actionLabel}
        </Button>
    );

    const renderSettings = (fieldsToShow: typeof fields) =>
        fieldsToShow.map((field) =>
            field.key === 'position' ? (
                <label key={field.key} className="flex items-center gap-2 text-xs text-slate-500">
                    {field.label}
                    <input
                        type="range"
                        className="w-28 accent-brand-600 sm:w-36"
                        min={0}
                        max={100}
                        value={Number(values.position)}
                        onChange={(event) => change('position', event.target.valueAsNumber)}
                    />
                    <span className="w-7 font-mono tabular-nums">{values.position}</span>
                </label>
            ) : (
                <Setting
                    key={field.key}
                    field={field}
                    value={values[field.key] ?? field.initial}
                    set={(value) => change(field.key, value)}
                />
            ),
        );

    function remove(index: number) {
        setFiles((old) => old.filter((_, current) => current !== index));
        setRegions([]);
        setManual(undefined);
        setError('');
    }
    const importAction = (
        <span data-guide="image-source">
            <PaneImportButton onClick={() => setImportOpen(true)} />
        </span>
    );
    const grid = showsGrid(slug);
    const tool = editorTool(slug);
    const editor = slug === 'photo-editor';
    const railValue = editor ? (group?.label ?? 'Crop') : (tool ?? '');
    const resultFile = valid?.result?.file?.type.startsWith('image/')
        ? valid.result.file
        : undefined;
    const sourceUrl = useImageUrl(files[0]);
    const shownFile =
        result?.preview ?? (result?.file?.type.startsWith('image/') ? result.file : undefined);
    const shownUrl = useImageUrl(shownFile);
    const original = useImageSize(sourceUrl);
    const made = useImageSize(shownUrl);

    // A new source starts the History; the rail carries the picture (and its History) to the next tool
    function openFiles(incoming: File[]) {
        add(incoming);
        if (!grid && incoming[0])
            setHistory([{ label: 'Open ' + incoming[0].name, file: incoming[0] }]);
    }
    const [history, setHistory] = useState<Kept[]>(() =>
        carried.files.length && !grid ? carried.history : [],
    );
    useEffect(() => {
        carried.files = grid ? [] : files;
        carried.history = history;
    }, [files, history, grid]);
    const navigate = useNavigate();
    // A dot on a rail tool: its settings differ from the defaults (or it has marked areas)
    const defaults = useMemo(() => imageDefaults(slug), [slug]);
    const changed = (id: string) => {
        const keys = editor
            ? (groups?.find((g) => g.label === id)?.fields ?? []).map((field) => field.key)
            : id === tool
              ? fields.map((field) => field.key)
              : [];
        return (
            keys.some((key) => String(values[key]) !== String(defaults[key])) ||
            (id === railValue && regions.length > 0)
        );
    };
    function pickTool(id: string) {
        const next = EDITOR_RAIL.find((item) => item.id === id);
        if (!next) return;
        if (editor && next.task === 'photo-editor') return setActiveGroup(id);
        // The result so far becomes the next tool's picture, as a History step
        const edited =
            regions.length > 0 ||
            fields.some((field) => String(values[field.key]) !== String(defaults[field.key]));
        if (resultFile && edited) {
            const changedGroups = editor
                ? (groups ?? []).filter((g) => changed(g.label)).map((g) => g.label)
                : [];
            const step = {
                label: changedGroups.length ? changedGroups.join(', ') : TASKS[task].label,
                file: resultFile,
            };
            carried.files = [resultFile];
            carried.history = [...history, step];
        }
        carried.group = next.task === 'photo-editor' ? id : undefined;
        void navigate(taskLink(`image-workflow-${next.task}`));
    }
    function backTo(index: number) {
        const step = history[index];
        if (!step) return;
        setHistory(history.slice(0, index + 1));
        setFiles([step.file]);
        setManual(undefined);
        setRegions([]);
    }

    const settings =
        ready &&
        (pdf || fields.length > 0) &&
        (editor && group?.label === 'Overlay' && files.length < 2 ? (
            <span>Add a second image to overlay it on the photo.</span>
        ) : (
            <>
                {pdf && (
                    <SecretBox
                        label="PDF password"
                        className="w-48 max-w-full"
                        value={password}
                        placeholder="PDF password (optional)"
                        onChange={(value) => {
                            setPassword(value);
                            setManual(undefined);
                        }}
                    />
                )}
                {group && groups && !editor && (
                    <Segmented
                        variant="spec"
                        ariaLabel="Image settings"
                        items={groups.map(({ label }) => ({ value: label, label }))}
                        value={group.label}
                        onChange={setActiveGroup}
                    />
                )}
                {editor && group && <b>{group.label}</b>}
                {!editor && tool && <b>{EDITOR_RAIL.find((item) => item.id === tool)?.label}</b>}
                {renderSettings(group?.fields ?? fields)}
            </>
        ));
    const actions = (
        <span className="ml-auto flex items-center gap-2">
            {importAction}
            {canMark && (
                <Button
                    variant={marking ? 'selected' : 'outline'}
                    size="sm"
                    aria-pressed={marking}
                    onClick={() => setMarking((open) => !open)}
                >
                    Mark area
                </Button>
            )}
            {ready && !busy && action}
            {(slug === 'ocr' || slug === 'dimensions') && result?.report && (
                <CopyChip
                    text={result.report}
                    what={slug === 'ocr' ? 'text' : 'image dimensions'}
                />
            )}
            {!!formats.length && <SplitDownload formats={formats} />}
        </span>
    );
    const working = busy && !visible && (
        <WorkCard
            title={
                model && fetchingModel
                    ? (modelState?.status === 'preparing' ? 'Starting the ' : 'Downloading the ') +
                      MODELS[model].name.toLowerCase()
                    : step
                      ? step.label
                      : model
                        ? (AI_WORKING[slug] ?? 'Working on the image')
                        : files.length > 1
                          ? `Processing ${files.length} images`
                          : 'Processing the image'
            }
            done={modelState?.status === 'downloading' ? modelState.progress : step?.done}
        />
    );
    const drop = (
        <DropArea
            icon={pdf ? File01Icon : Image01Icon}
            title={
                pdf
                    ? 'Drop a PDF'
                    : grid
                      ? 'Drop images'
                      : tool || editor
                        ? 'Drop an image to edit'
                        : 'Drop an image'
            }
            hint={
                grid
                    ? `Up to ${max} images, ${formatImportLimit(fileLimit)} each, ${formatImportLimit(MAX_FILE_BYTES)} in total.`
                    : pdf
                      ? 'Up to 80 MB. A protected PDF asks for its password here.'
                      : `JPG, PNG, WebP, HEIC up to ${formatImportLimit(fileLimit)}.`
            }
            button={pdf ? 'Choose PDF' : grid ? 'Choose images' : 'Choose image'}
            accept={accept}
            multiple={multiple}
            onFiles={openFiles}
        />
    );
    // What the canvas shows: the area being marked, the result, or the source while it's made
    const canvas = !ready ? (
        files.length && grid ? (
            <Thumbs files={files} slug={slug} remove={remove} reorder={reorder} />
        ) : (
            drop
        )
    ) : canMark && marking ? (
        <Canvas className="p-4">
            <RegionPicker
                source={sourceUrl}
                regions={regions}
                add={mark}
                outline
                alt="Source image for marking an area"
            />
        </Canvas>
    ) : (
        <Canvas className={cn(grid && !result && 'items-start')}>
            <Motion
                motionKey={String(visible?.revision ?? 'source')}
                className="flex size-full min-h-0 flex-col"
            >
                {visible?.error ? (
                    <Banner
                        tone="error"
                        title="That didn’t work"
                        action={
                            !automatic && (
                                <Button size="sm" onClick={run}>
                                    Try again
                                </Button>
                            )
                        }
                    >
                        {visible.error}
                    </Banner>
                ) : result?.empty ? (
                    <NoMatches title={result.summary}>{result.empty}</NoMatches>
                ) : result && (!shownUrl || result.dimensions || result.report) ? (
                    <div className="min-h-0 flex-1 overflow-auto bg-surface">
                        <Output result={result} />
                    </div>
                ) : shownUrl ? (
                    <Picture url={shownUrl} zoom={zoom} />
                ) : grid ? (
                    <Thumbs files={files} slug={slug} remove={remove} reorder={reorder} />
                ) : (
                    <>
                        {model && (
                            <div className="px-3 pt-2.5">
                                <ModelNote id={model} />
                            </div>
                        )}
                        {sourceUrl && <Picture url={sourceUrl} zoom={zoom} />}
                    </>
                )}
            </Motion>
            {working}
        </Canvas>
    );
    const outputType = shownFile?.type.replace('image/', '').toUpperCase();
    const inspector = !ready ? undefined : grid ? (
        <>
            {groups ? (
                groups.map((g) => (
                    <InspectorSection key={g.label} title={g.label}>
                        {renderSettings(g.fields)}
                    </InspectorSection>
                ))
            ) : fields.length ? (
                <InspectorSection title="Settings">{renderSettings(fields)}</InspectorSection>
            ) : null}
            <InspectorSection title="Result">
                <KeyValue name="Images">{files.length}</KeyValue>
                <KeyValue name="Before">
                    {sizeLabel(files.reduce((total, file) => total + file.size, 0))}
                </KeyValue>
                {valid?.result?.file && (
                    <KeyValue name="After">{sizeLabel(valid.result.file.size)}</KeyValue>
                )}
            </InspectorSection>
        </>
    ) : (
        <>
            <InspectorSection title="Details">
                <KeyValue name="Original">
                    {original ? `${original.width} × ${original.height} · ` : ''}
                    {sizeLabel(files[0]?.size ?? 0)}
                </KeyValue>
                {shownFile && (
                    <KeyValue name="Result">
                        {made ? `${made.width} × ${made.height} · ` : ''}
                        {sizeLabel(shownFile.size)}
                    </KeyValue>
                )}
                {outputType && <KeyValue name="Format">{outputType}</KeyValue>}
            </InspectorSection>
            {history.length > 0 && (
                <InspectorSection title="History">
                    <History
                        steps={history.map((step, index) => ({
                            label: step.label,
                            icon: index ? CircleIcon : Image01Icon,
                        }))}
                        onPick={history.length > 1 ? backTo : undefined}
                    />
                </InspectorSection>
            )}
        </>
    );
    const status = ready && (
        <>
            {grid ? (
                <span>
                    {files.length} {files.length === 1 ? 'image' : 'images'}
                </span>
            ) : (
                <Segmented
                    variant="spec"
                    ariaLabel="Zoom"
                    className="h-6 text-[11.5px]"
                    items={[
                        { value: 'fit', label: 'Fit' },
                        { value: 'full', label: '100%' },
                    ]}
                    value={zoom}
                    onChange={setZoom}
                />
            )}
            <StatusSpacer />
            {made && !grid && (
                <span>
                    Result {made.width} × {made.height} px
                </span>
            )}
            {grid && (
                <span>
                    {sizeLabel(files.reduce((total, file) => total + file.size, 0))}
                    {valid?.result?.file ? ' → ' + sizeLabel(valid.result.file.size) : ''}
                </span>
            )}
        </>
    );

    return (
        <div
            className="flex h-full min-h-[420px] flex-col"
            data-enter
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                openFiles(Array.from(event.dataTransfer.files));
            }}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={'Import ' + sourceLabel(slug).toLowerCase()}
                into="this workspace"
                accept={accept}
                multiple={multiple}
                maxBytes={fileLimit}
                onFiles={openFiles}
            />
            {slug === 'viewer' ? (
                <div className={FILE_WORKSPACE}>
                    <ImageViewer
                        files={files}
                        importAction={importAction}
                        sourceBar={error && <ToolError message={error} />}
                        upload={drop}
                    />
                </div>
            ) : (
                <ModeLayout
                    rail={
                        files.length > 0 && !grid && !pdf && (editor || tool)
                            ? EDITOR_RAIL.map((item) => ({
                                  id: item.id,
                                  label: item.label,
                                  icon: RAIL_ICONS[item.id],
                                  shortcut: item.key,
                                  changed: changed(item.id),
                              }))
                            : undefined
                    }
                    railValue={railValue}
                    onRail={pickTool}
                    sheet={
                        (editor
                            ? group?.label
                            : EDITOR_RAIL.find((item) => item.id === tool)?.label) ??
                        (grid ? 'Settings and result' : 'Settings')
                    }
                    options={
                        files.length > 0 && (
                            <>
                                {grid ? (
                                    <>
                                        <Button size="sm" onClick={() => setImportOpen(true)}>
                                            <HugeiconsIcon icon={Add01Icon} />
                                            Add images
                                        </Button>
                                        <span>Remove or reorder images in the grid</span>
                                    </>
                                ) : (
                                    <span
                                        data-guide="image-settings"
                                        className="inline-flex flex-wrap items-center gap-x-3.5 gap-y-2"
                                    >
                                        {settings}
                                    </span>
                                )}
                                {canMark && marking && (
                                    <span className="flex flex-wrap items-center gap-2">
                                        {(['x', 'y', 'width', 'height'] as const).map((key) => (
                                            <NumberField
                                                key={key}
                                                label={key + ' (%)'}
                                                min={0}
                                                max={100}
                                                value={Math.round(area[key] * 100)}
                                                onChange={(value) =>
                                                    setArea((old) => ({
                                                        ...old,
                                                        [key]:
                                                            Math.max(0, Math.min(100, value || 0)) /
                                                            100,
                                                    }))
                                                }
                                            />
                                        ))}
                                        <Button
                                            size="sm"
                                            disabled={
                                                !area.width ||
                                                !area.height ||
                                                area.x + area.width > 1 ||
                                                area.y + area.height > 1
                                            }
                                            onClick={() => mark(area)}
                                        >
                                            Apply area
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={!regions.length}
                                            onClick={() => setRegions((old) => old.slice(0, -1))}
                                        >
                                            Undo area
                                        </Button>
                                    </span>
                                )}
                                {error && <span className="text-danger">{error}</span>}
                                {actions}
                            </>
                        )
                    }
                    inspector={inspector}
                    status={status}
                >
                    <div data-guide="image-result" className="flex min-h-0 flex-1 flex-col">
                        {canvas}
                    </div>
                </ModeLayout>
            )}
        </div>
    );
}

/** The picture on the canvas: fitted, or at full size with scrolling. */
function Picture({ url, zoom }: { url: string; zoom: 'fit' | 'full' }) {
    return (
        <div
            className={cn(
                'flex min-h-0 flex-1 p-4',
                zoom === 'fit' ? 'items-center justify-center' : 'overflow-auto',
            )}
        >
            <img
                src={url}
                alt="Image preview"
                className={cn(
                    'bg-[conic-gradient(#e2e8f0_25%,#fff_0_50%,#e2e8f0_0_75%,#fff_0)] bg-[length:16px_16px] shadow-[0_2px_12px_rgb(0_0_0/.2)]',
                    zoom === 'fit' ? 'max-h-full max-w-full object-contain' : 'max-w-none',
                )}
            />
        </div>
    );
}

/** Sources of a several-image task, as a grid (`img-batch`): name, size, move and remove. */
function Thumbs({
    files,
    slug,
    remove,
    reorder,
}: {
    files: File[];
    slug: ImageWorkflow;
    remove: (index: number) => void;
    reorder: (index: number, delta: number) => void;
}) {
    return (
        <ul
            aria-label={sourceLabel(slug)}
            className="sec-cascade grid w-full grid-cols-3 content-start gap-2.5 self-start overflow-y-auto p-3.5 md:grid-cols-4 lg:grid-cols-6"
        >
            {files.map((file, index) => (
                <Thumb
                    key={index}
                    file={file}
                    first={index === 0}
                    last={index === files.length - 1}
                    remove={() => remove(index)}
                    move={(delta) => reorder(index, delta)}
                />
            ))}
        </ul>
    );
}

function Thumb({
    file,
    first,
    last,
    remove,
    move,
}: {
    file: File;
    first: boolean;
    last: boolean;
    remove: () => void;
    move: (delta: number) => void;
}) {
    const url = useImageUrl(file.type.startsWith('image/') ? file : undefined);
    return (
        <li className="group/thumb sec-row grid min-w-0 gap-1">
            <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-surface-2">
                {url && <img src={url} alt="" className="size-full object-cover" />}
                <span className="absolute top-1 right-1 flex gap-1 opacity-0 transition-opacity group-focus-within/thumb:opacity-100 group-hover/thumb:opacity-100">
                    {!first && (
                        <Button
                            variant="glass"
                            size="icon-sm"
                            aria-label={'Move ' + file.name + ' earlier'}
                            onClick={() => move(-1)}
                        >
                            <HugeiconsIcon icon={ArrowLeft01Icon} />
                        </Button>
                    )}
                    {!last && (
                        <Button
                            variant="glass"
                            size="icon-sm"
                            aria-label={'Move ' + file.name + ' later'}
                            onClick={() => move(1)}
                        >
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    )}
                    <Button
                        variant="glass"
                        size="icon-sm"
                        aria-label={'Remove ' + file.name}
                        onClick={remove}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </Button>
                </span>
            </div>
            <span className="truncate text-[11px] text-subtle" title={file.name}>
                {file.name} · {sizeLabel(file.size)}
            </span>
        </li>
    );
}

export default function ImageWorkflowPage({ task }: { task: ImageWorkflowTask }) {
    const slug = imageWorkflowSlug(task);
    if (slug === 'webcam') return <WebcamPage task={task} />;
    return <PhotoWorkspace task={task} slug={slug} />;
}
