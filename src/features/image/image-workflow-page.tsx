import { ImportDialog } from '@/features/json/components/import-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    RemoveSourceFile,
    SourceFileList,
    SourceFileName,
} from '@/features/security/components/file-source';
import { Segmented } from '@/components/ui/segmented';
import { Setting } from '@/features/design/setting';
import type { DesignValues } from '@/features/design/specs';
import { MAX_FILE_BYTES } from '@/features/files/file-operations';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { DownloadFormat } from '@/features/json/download/formats';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { downloadFile } from '@/features/security/components/local-file-page';
import { WORKSPACE_DROP_ZONE, FILE_WORKSPACE } from '@/features/security/components/layout';
import { RegionPicker } from '@/features/security/components/region-picker';
import { ToolError } from '@/features/security/components/security-results';
import {
    Empty,
    Motion,
    Panel,
    SecretBox,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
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
    AI_ACTIONS,
    imageConversion,
    imageDefaults,
    imageEffect,
    imageFields,
    imageSettingsLayout,
    imageWorkflowSlug,
    isMultiImage,
    usesRegion,
    type Effect,
    type ImageWorkflow,
    type ImageWorkflowTask,
} from './image-workflows';
import { WebcamPage } from './webcam-page';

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

function InputPreview({
    file,
    regions,
    add,
}: {
    file?: File;
    regions: Region[];
    add: (region: Region) => void;
}) {
    const url = useImageUrl(file);
    if (!url) return null;
    return (
        <figure className="grid min-w-0 justify-items-center border-t border-slate-100 p-4 dark:border-white/10">
            <RegionPicker
                source={url}
                regions={regions}
                add={add}
                outline
                alt="Source image for marking an area"
            />
        </figure>
    );
}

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

function safeControls(slug: ImageWorkflow, values: DesignValues) {
    return Object.fromEntries(
        imageFields(slug, values.effect as Effect | undefined).map((field) => {
            const value = values[field.key] ?? field.initial;
            if (field.kind === 'number') {
                const n = Number.isFinite(value) ? Number(value) : field.initial;
                return [
                    field.key,
                    Math.max(
                        field.min,
                        Math.min(field.max, field.step && field.step < 1 ? n : Math.round(n)),
                    ),
                ];
            }
            if (field.kind === 'color') {
                if (!/^#[a-f0-9]{6}$/i.test(String(value)))
                    throw new Error('Enter a six-digit color for ' + field.label + '.');
            }
            return [field.key, value];
        }),
    );
}

/** The action of each model task, named for what it does. */

function PhotoWorkspace({ task, slug }: { task: ImageWorkflowTask; slug: ImageWorkflow }) {
    const automatic = AUTOMATIC_IMAGE_TASKS.includes(slug) || Boolean(imageEffect(slug));
    const pdf = slug === 'extract-images';
    const multiple = isMultiImage(slug);
    const fileLimit = pdf ? 80 * 1024 * 1024 : MAX_BYTES;
    const max = slug === 'compare' || slug === 'photo-editor' ? 2 : multiple ? 100 : 1;
    const [files, setFiles] = useState<File[]>([]);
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
    const conversion = imageConversion(slug);
    const accept = pdf
        ? '.pdf,application/pdf'
        : slug === 'gif-frames'
          ? '.gif,image/gif'
          : conversion?.input
            ? conversion.extension === 'jpg'
                ? '.jpg,.jpeg,image/jpeg'
                : '.' + conversion.extension + ',' + conversion.input
            : 'image/*';
    const ready = files.length >= minimumFiles(slug);
    const auto = useMemo(
        () => (automatic && ready ? { files, values, regions, password } : undefined),
        [automatic, ready, files, values, regions, password],
    );
    const request = automatic ? auto : manual;
    const { fields, groups } = imageSettingsLayout(slug, values);
    const [activeGroup, setActiveGroup] = useState<string>();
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
    useIncomingFile(task, (file) => add([file]));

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
    const sourcePreview = useImageUrl(!automatic && !pdf && !result ? files[0] : undefined);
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

    const importAction = (
        <span data-guide="image-source">
            <PaneImportButton onClick={() => setImportOpen(true)} />
        </span>
    );
    const upload = (
        <div className="flex min-h-64 flex-1 items-center">
            <FileDropZone
                className={WORKSPACE_DROP_ZONE}
                compact={files.length > 0}
                accept={accept}
                multiple={multiple}
                onChooseFiles={add}
                prompt={
                    pdf
                        ? 'Drop a PDF here'
                        : multiple
                          ? files.length
                              ? 'Drop more images'
                              : 'Drop images here'
                          : files.length
                            ? 'Drop a replacement image'
                            : 'Drop an image here'
                }
                hint={
                    multiple
                        ? `Up to ${max} images · ${formatImportLimit(fileLimit)} each${max * fileLimit > MAX_FILE_BYTES ? ` · ${formatImportLimit(MAX_FILE_BYTES)} total` : ''}`
                        : `Up to ${formatImportLimit(fileLimit)}`
                }
            />
        </div>
    );
    const headerFile =
        !automatic && !busy && !result && slug !== 'viewer' && files.length === 1
            ? files[0]
            : undefined;
    function remove(index: number) {
        setFiles((old) => old.filter((_, current) => current !== index));
        setRegions([]);
        setManual(undefined);
        setError('');
    }
    const sourceBar = (
        <>
            {!headerFile && files.length > 0 && (
                <SourceFileList count={files.length}>
                    <ul
                        aria-label={sourceLabel(slug)}
                        className="sec-cascade max-h-36 shrink-0 divide-y divide-slate-100 overflow-y-auto border-b border-slate-100 dark:divide-white/10 dark:border-white/10"
                    >
                        {files.map((file, index) => (
                            <li
                                key={index}
                                className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
                            >
                                <span className="min-w-0 flex-1 wrap-anywhere">
                                    <span className="font-medium">{file.name}</span>
                                    <span className="ml-2 text-xs text-slate-500">
                                        {sizeLabel(file.size)}
                                        {slug === 'photo-editor' && index === 1 ? ' · Overlay' : ''}
                                    </span>
                                </span>
                                {multiple && files.length > 1 && (
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            aria-label={'Move ' + file.name + ' earlier'}
                                            disabled={index === 0}
                                            onClick={() => reorder(index, -1)}
                                        >
                                            ↑
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            aria-label={'Move ' + file.name + ' later'}
                                            disabled={index + 1 === files.length}
                                            onClick={() => reorder(index, 1)}
                                        >
                                            ↓
                                        </Button>
                                    </>
                                )}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={'Remove ' + file.name}
                                    onClick={() => remove(index)}
                                >
                                    Remove
                                </Button>
                            </li>
                        ))}
                    </ul>
                </SourceFileList>
            )}
            {error && <ToolError message={error} />}
        </>
    );
    return (
        <div
            className={FILE_WORKSPACE}
            data-enter
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                if (!event.dataTransfer.files.length) return;
                event.preventDefault();
                add(Array.from(event.dataTransfer.files));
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
                onFiles={add}
            />
            {slug === 'viewer' ? (
                <ImageViewer
                    files={files}
                    importAction={importAction}
                    sourceBar={sourceBar}
                    upload={upload}
                />
            ) : (
                <Panel
                    title={
                        headerFile ? (
                            <SourceFileName file={headerFile} />
                        ) : files.length ? (
                            'Result'
                        ) : (
                            sourceLabel(slug)
                        )
                    }
                    fill
                    guide="image-result"
                    settings={
                        ready &&
                        (pdf || group || fields.length > 0) && (
                            <div data-guide="image-settings" className="grid min-w-0 gap-2.5">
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

                                {group && groups && (
                                    <Segmented
                                        variant="options"
                                        className="max-w-full flex-wrap justify-self-start"
                                        ariaLabel="Image settings"
                                        items={groups.map(({ label }) => ({ value: label, label }))}
                                        value={group.label}
                                        onChange={setActiveGroup}
                                    />
                                )}
                                {slug === 'photo-editor' &&
                                group?.label === 'Overlay' &&
                                files.length < 2 ? (
                                    <p className="text-xs text-slate-600 dark:text-slate-400">
                                        Add a second image to overlay it on the photo.
                                    </p>
                                ) : (
                                    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                                        {renderSettings(group?.fields ?? fields)}
                                    </div>
                                )}
                            </div>
                        )
                    }
                    actions={
                        slug === 'dimensions' && ready ? (
                            <div
                                role="group"
                                aria-label="Image dimensions actions"
                                className="inline-flex shrink-0 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-zinc-900 [&_button]:rounded-none! [&_button]:shadow-none! [&_button]:focus-visible:-outline-offset-2 [&_.split-r]:ml-0! [&_.split-r]:border-l [&_.split-r]:border-slate-200 dark:[&_.split-r]:border-white/10"
                            >
                                {importAction}
                                <CopyChip
                                    text={valid?.result?.report ?? ''}
                                    what="image dimensions"
                                    variant="ghost"
                                    disabled={!valid?.result?.report}
                                />
                                <SplitDownload formats={formats} disabled={!formats.length} />
                            </div>
                        ) : (
                            <>
                                {importAction}
                                {headerFile && (
                                    <RemoveSourceFile
                                        name={headerFile.name}
                                        onRemove={() => remove(0)}
                                    />
                                )}
                                {canMark && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        aria-pressed={marking}
                                        className="aria-pressed:border-brand-300 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 dark:aria-pressed:border-brand-700 dark:aria-pressed:bg-brand-950 dark:aria-pressed:text-brand-300"
                                        onClick={() => setMarking((open) => !open)}
                                    >
                                        Mark area
                                    </Button>
                                )}
                                {ready && !busy && action}
                                {slug === 'ocr' && result?.report && (
                                    <CopyChip text={result.report} what="text" />
                                )}
                                {!!formats.length && <SplitDownload formats={formats} />}
                            </>
                        )
                    }
                >
                    {sourceBar}
                    {canMark && marking ? (
                        <>
                            <details className="border-b border-slate-100 px-4 py-2 dark:border-white/10">
                                <summary className="cursor-pointer text-sm">Area controls</summary>
                                <div className="flex flex-wrap items-center gap-2 py-2">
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
                                        variant="outline"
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
                                </div>
                            </details>
                            <InputPreview file={files[0]} regions={regions} add={mark} />
                        </>
                    ) : busy && !visible ? (
                        <WorkSkeleton
                            kind={pdf || slug === 'ocr' ? 'files' : 'image'}
                            label={
                                model && fetchingModel
                                    ? (modelState?.status === 'preparing'
                                          ? 'Starting the '
                                          : 'Downloading the ') + MODELS[model].name.toLowerCase()
                                    : step
                                      ? step.label
                                      : model
                                        ? (AI_WORKING[slug] ?? 'Working on the image')
                                        : files.length > 1
                                          ? `Processing ${files.length} images`
                                          : 'Processing the image'
                            }
                            done={
                                modelState?.status === 'downloading'
                                    ? modelState.progress
                                    : step?.done
                            }
                        />
                    ) : (
                        <Motion
                            motionKey={String(visible?.revision ?? 'empty')}
                            className="flex min-h-0 min-w-0 flex-1 flex-col"
                        >
                            {visible?.error ? (
                                <ToolError
                                    message={visible.error}
                                    onRetry={automatic ? undefined : run}
                                />
                            ) : result?.empty ? (
                                <NoMatches title={result.summary}>{result.empty}</NoMatches>
                            ) : result ? (
                                <Output result={result} />
                            ) : files.length < minimumFiles(slug) ? (
                                upload
                            ) : action && files.length > 1 ? (
                                <Empty task={task} title="Ready when you are">
                                    Adjust the settings, then select {actionLabel}.
                                </Empty>
                            ) : action ? (
                                <>
                                    {model && (
                                        <div className="px-4 pt-4">
                                            <ModelNote id={model} />
                                        </div>
                                    )}
                                    {sourcePreview && (
                                        <img
                                            src={sourcePreview}
                                            alt="Source preview"
                                            className="mx-auto my-4 max-h-[42vh] max-w-full rounded object-contain"
                                        />
                                    )}
                                </>
                            ) : (
                                <Empty task={task} title="Result will appear here">
                                    Adjust the settings to update the preview.
                                </Empty>
                            )}
                        </Motion>
                    )}
                </Panel>
            )}
        </div>
    );
}

export default function ImageWorkflowPage({ task }: { task: ImageWorkflowTask }) {
    const slug = imageWorkflowSlug(task);
    if (slug === 'webcam') return <WebcamPage task={task} />;
    return <PhotoWorkspace task={task} slug={slug} />;
}
