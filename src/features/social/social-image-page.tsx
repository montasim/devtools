import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon, Image01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { DownloadFormat } from '@/features/json/download/formats';
import { MAX_BYTES, readPicture, type Picture } from '@/features/image/image';
import { ModelNote, ModelProgress, useModelAction } from '@/features/ai/model-download';
import { cutOutPicture } from '@/features/image/ai-image-jobs';
import { FileDropZone, formatImportLimit } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Motion, SplitDownload } from '@/features/security/components/security-ui';
import { WORKSPACE_DROP_ZONE } from '@/features/security/components/layout';
import { StatusNote } from '@/features/security/components/split-mode';
import { InspectorSection, KeyValue, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { NumberField } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { SOCIAL_FRAME, SOCIAL_PREVIEW_META, SOCIAL_STAGE, socialFrameSize } from './editor-layout';

import {
    exportSocialImage,
    imageDefaults,
    previewSocialImage,
    SOCIAL_ALIGN,
    SOCIAL_BACKGROUNDS,
    SOCIAL_FITS,
    SOCIAL_FONTS,
    SOCIAL_TEXT_POSITION,
    socialImageLayout,
    type SocialImageOptions,
} from './image';
import {
    PRESET_IDS,
    requiresPhoto,
    SOCIAL_IMAGE_SPECS,
    SOCIAL_PRESETS,
    type SocialImageSlug,
} from './specs';

const optionsFor = <T extends string>(values: readonly T[]) =>
    values.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));
const PRESETS = PRESET_IDS.map((value) => ({ value, label: SOCIAL_PRESETS[value].label }));
const exports = [
    { ext: 'png', mime: 'image/png', label: 'PNG', isDefault: true },
    { ext: 'jpg', mime: 'image/jpeg', label: 'JPEG', isDefault: false },
    { ext: 'webp', mime: 'image/webp', label: 'WebP', isDefault: false },
];

function Color({
    label,
    value,
    change,
}: {
    label: string;
    value: string;
    change: (value: string) => void;
}) {
    return (
        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            {label}
            <input
                type="color"
                value={value}
                onChange={(event) => change(event.target.value)}
                className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-zinc-900"
            />
        </label>
    );
}

function closePicture(picture?: Picture) {
    if (!picture) return;
    picture.bitmap.close();
    URL.revokeObjectURL(picture.url);
}

export default function SocialImagePage({ slug }: { slug: SocialImageSlug }) {
    const task = `social-${slug}` as const;
    const defaults = useMemo(() => imageDefaults(slug), [slug]);
    const [stored, store] = usePreference<Partial<SocialImageOptions>>('social.image.' + slug, {});
    const values = useMemo(() => ({ ...defaults, ...stored }), [defaults, stored]);
    const options = useDeferredValue(values);
    const [original, setOriginal] = useState<Picture>();
    /** The photo with its background removed, while the cut-out is on. */
    const [cut, setCut] = useState<Picture>();
    const [cutting, setCutting] = useState(false);
    const [cutError, setCutError] = useState('');
    const picture = cut ?? original;
    // a new photo starts without its cut-out
    const setPicture = (next?: Picture) => {
        setOriginal(next);
        setCut(undefined);
        setCutError('');
    };
    const cutter = useModelAction('cutout', 'Remove background');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [renderError, setRenderError] = useState('');
    const revision = useRef(0);
    const [importOpen, setImportOpen] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null);
    const open = async (file: File) => {
        const sequence = ++revision.current;
        setBusy(true);
        setError('');
        try {
            const next = await readPicture(file);
            if (sequence === revision.current) setPicture(next);
            else closePicture(next);
        } catch (failure) {
            if (sequence === revision.current) setError((failure as Error).message);
        } finally {
            if (sequence === revision.current) setBusy(false);
        }
    };
    useIncomingFile(task, (file) => void open(file));
    useEffect(
        () => () => {
            revision.current++;
        },
        [],
    );
    useEffect(() => () => closePicture(original), [original]);
    useEffect(() => () => closePicture(cut), [cut]);
    const cutOut = async () => {
        if (!original) return;
        const sequence = revision.current;
        setCutting(true);
        setCutError('');
        try {
            const next = await cutOutPicture(original);
            if (sequence === revision.current) setCut(next);
            else closePicture(next);
        } catch (failure) {
            if (sequence === revision.current) setCutError((failure as Error).message);
        } finally {
            if (sequence === revision.current) setCutting(false);
        }
    };

    const layout = useMemo(
        () => socialImageLayout(slug, options, picture),
        [slug, options, picture],
    );
    const ready = !busy && (!requiresPhoto(slug) || !!picture);
    useEffect(() => {
        if (!ready) return;
        const frame = requestAnimationFrame(() => {
            if (!canvas.current) return;
            try {
                previewSocialImage(canvas.current, slug, layout, options, picture, original);
                setRenderError('');
            } catch (failure) {
                setRenderError((failure as Error).message);
            }
        });
        return () => cancelAnimationFrame(frame);
    }, [layout, options, picture, original, ready, slug]);
    const update = <K extends keyof SocialImageOptions>(key: K, next: SocialImageOptions[K]) =>
        store({ ...stored, [key]: next });
    const numeric = <K extends 'angle' | 'zoom' | 'x' | 'y' | 'overlay' | 'scale'>(
        key: K,
        label: string,
        min: number,
        max: number,
    ) => (
        <NumberField
            label={label}
            value={values[key]}
            min={min}
            max={max}
            onChange={(value) => {
                if (Number.isFinite(value) && value >= min && value <= max) update(key, value);
            }}
        />
    );
    const toggle = (key: 'guides' | 'round' | 'uppercase', label: string) => (
        <label className="flex items-center gap-1.5 text-xs">
            <Checkbox
                checked={values[key]}
                onCheckedChange={(next) => update(key, next === true)}
            />
            {label}
        </label>
    );
    const presetPicker = slug === 'image-maker' || slug === 'image-resizer';
    const artwork = !['image-resizer', 'profile-picture', 'meme', 'caption-image'].includes(slug);
    const crop = !['meme', 'caption-image'].includes(slug);
    const hasGuides = crop && !!(layout.preset.safe || layout.preset.avatar);
    const allowText = artwork || ['meme', 'caption-image'].includes(slug);
    const formats: DownloadFormat[] = exports.map(({ ext, mime, label, isDefault }) => ({
        id: ext,
        label,
        isDefault,
        group: 'Images',
        icon: Image01Icon,
        hint: 'At the full output dimensions',
        file: slug + '.' + ext,
        build: async () => ({
            data: await exportSocialImage(slug, layout, options, picture, mime, original),
            mime,
        }),
    }));
    const copy = () => {
        if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
            toast.error('Image clipboard is unavailable. Use Download instead.');
            return;
        }
        void navigator.clipboard
            .write([
                new ClipboardItem({
                    'image/png': exportSocialImage(
                        slug,
                        layout,
                        options,
                        picture,
                        'image/png',
                        original,
                    ),
                }),
            ])
            .then(
                () => toast.success('Copied PNG'),
                () => toast.error('Could not copy the image.'),
            );
    };

    const field = (key: 'title' | 'secondary' | 'marker', label: string, maxLength = 320) => (
        <label className="grid gap-1.5 text-sm">
            {label}
            <Input
                value={values[key]}
                maxLength={maxLength}
                onChange={(event) => update(key, event.target.value)}
            />
        </label>
    );
    const textInputs = (
        <div className="grid gap-2.5" data-guide="social-image-text">
            {field(
                'title',
                slug === 'meme' ? 'Top text' : slug === 'caption-image' ? 'Caption' : 'Headline',
            )}
            {slug === 'meme'
                ? field('secondary', 'Bottom text')
                : artwork && (
                      <>
                          {field('secondary', 'Subtitle')}
                          {field('marker', 'Badge', 80)}
                      </>
                  )}
        </div>
    );
    const textStyle = (
        <div className="grid justify-items-start gap-2.5">
            <BarSelect
                label="Font"
                value={values.font}
                options={optionsFor(SOCIAL_FONTS)}
                onChange={(next) => update('font', next)}
            />
            <BarSelect
                label="Alignment"
                value={values.alignment}
                options={optionsFor(SOCIAL_ALIGN)}
                onChange={(next) => update('alignment', next)}
            />
            {slug !== 'meme' && (
                <BarSelect
                    label={slug === 'caption-image' ? 'Caption position' : 'Text position'}
                    value={values.position}
                    options={optionsFor(
                        slug === 'caption-image'
                            ? (['top', 'bottom'] as const)
                            : SOCIAL_TEXT_POSITION,
                    )}
                    onChange={(next) => update('position', next)}
                />
            )}
            {numeric('scale', 'Text size (%)', 2, 25)}
            <Color
                label="Text color"
                value={values.foreground}
                change={(next) => update('foreground', next)}
            />
            {slug === 'caption-image' && (
                <Color
                    label="Caption fill"
                    value={values.background}
                    change={(next) => update('background', next)}
                />
            )}
            {slug === 'meme' && toggle('uppercase', 'Uppercase')}
        </div>
    );
    const presetSelect = presetPicker && (
        <BarSelect
            label="Size preset"
            value={values.preset}
            options={PRESETS}
            onChange={(next) => update('preset', next)}
        />
    );
    const background = (
        <div className="grid justify-items-start gap-2.5">
            {picture && (
                <BarSelect
                    label="Fit"
                    value={values.fit}
                    options={optionsFor(SOCIAL_FITS)}
                    onChange={(next) => update('fit', next)}
                />
            )}
            <BarSelect
                label="Background"
                value={values.backgroundMode}
                options={optionsFor(SOCIAL_BACKGROUNDS)}
                onChange={(next) => update('backgroundMode', next)}
            />
            <Color
                label="Fill"
                value={values.background}
                change={(next) => update('background', next)}
            />
            {values.backgroundMode === 'gradient' && (
                <>
                    <Color
                        label="Gradient end"
                        value={values.accent}
                        change={(next) => update('accent', next)}
                    />
                    {numeric('angle', 'Angle', 0, 360)}
                </>
            )}
            {picture && (
                <>
                    {numeric('zoom', 'Zoom (%)', 100, 400)}
                    {numeric('x', 'Horizontal (%)', 0, 100)}
                    {numeric('y', 'Vertical (%)', 0, 100)}
                </>
            )}
            {picture && artwork && numeric('overlay', 'Photo dim (%)', 0, 90)}
            {slug === 'profile-picture' && toggle('round', 'Round crop')}
        </div>
    );
    const photo = picture && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3 text-sm dark:border-white/10">
            <span className="flex min-w-0 flex-1 items-center gap-2">
                <HugeiconsIcon icon={File01Icon} size={16} />
                <span className="truncate" title={picture.name}>
                    {picture.name}
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                    {picture.width} × {picture.height}
                </span>
            </span>
            {slug !== 'image-resizer' &&
                (cut ? (
                    <Button variant="outline" size="sm" onClick={() => setCut(undefined)}>
                        Restore background
                    </Button>
                ) : (
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={cutting || cutter.unsupported}
                        onClick={() => void cutOut()}
                    >
                        {cutting && !cutter.downloading ? 'Removing background…' : cutter.label}
                    </Button>
                ))}
            <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                    revision.current++;
                    setPicture(undefined);
                    setError('');
                    setBusy(false);
                }}
            >
                Remove photo
            </Button>
        </div>
    );
    const cutNotice = (cutting || cutError) && (
        <div className="grid gap-2 border-b border-slate-200 p-3 dark:border-white/10">
            <ModelProgress id="cutout" name="background removal" />
            {cutting && <ModelNote id="cutout" />}
            {cutError && <ToolError message={cutError} />}
        </div>
    );
    const errorNotice = error && (
        <div className="p-3">
            <ToolError message={error} />
        </div>
    );
    const drop = !picture && !busy && (
        <div className="flex min-h-64 flex-1 items-center">
            <FileDropZone
                className={WORKSPACE_DROP_ZONE}
                accept="image/*,.svg"
                onChooseFiles={([file]) => void open(file)}
                prompt="Drop a photo here"
                hint={`Up to ${formatImportLimit(MAX_BYTES)}`}
            />
        </div>
    );
    const showGuide = hasGuides && options.guides;
    const preview = (ready || busy) && (
        <Motion motionKey={busy ? 'busy' : layout.width + 'x' + layout.height} className="min-w-0">
            <div className={SOCIAL_STAGE}>
                {renderError && <ToolError message={renderError} />}
                <div className={SOCIAL_FRAME} style={socialFrameSize(layout.width, layout.height)}>
                    {busy ? (
                        <div
                            role="status"
                            aria-label="Reading the image"
                            className="sec-skeleton size-full"
                        >
                            <div aria-hidden className="sk size-full" />
                        </div>
                    ) : (
                        <canvas
                            ref={canvas}
                            role="img"
                            aria-label={SOCIAL_IMAGE_SPECS[slug].label + ' preview'}
                            className="block h-full w-full"
                        />
                    )}
                </div>
                <div className={SOCIAL_PREVIEW_META}>
                    <span className="shrink-0 font-medium tabular-nums">
                        {layout.width} × {layout.height} px
                    </span>
                    {showGuide && (
                        <span>
                            {layout.preset.avatar
                                ? 'Keep important content clear of the dashed avatar outline.'
                                : 'Keep important content inside the dashed safe area.'}
                        </span>
                    )}
                </div>
            </div>
        </Motion>
    );
    return (
        <div
            className="flex h-full min-h-[420px] flex-col"
            data-enter
            onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            onDrop={(event) => {
                const file = event.dataTransfer.files[0];
                if (!file) return;
                event.preventDefault();
                void open(file);
            }}
        >
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={'Import image'}
                into="this workspace"
                accept="image/*,.svg"
                maxBytes={MAX_BYTES}
                onFiles={([file]) => {
                    void open(file);
                }}
            />
            <ModeLayout
                sheet="Settings"
                options={
                    <>
                        {presetSelect}
                        {hasGuides && toggle('guides', 'Show safe areas')}
                        <span className="ml-auto flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="outline"
                                data-guide="social-photo"
                                onClick={() => setImportOpen(true)}
                            >
                                {picture ? 'Replace photo' : 'Add photo'}
                            </Button>
                            {ready && !renderError && (
                                <span
                                    className="flex items-center gap-2"
                                    data-guide="social-image-export"
                                >
                                    <Button variant="outline" size="sm" onClick={copy}>
                                        Copy image
                                    </Button>
                                    <SplitDownload formats={formats} />
                                </span>
                            )}
                        </span>
                    </>
                }
                inspector={
                    <>
                        <InspectorSection title="Size">
                            <KeyValue name="Platform">{layout.preset.label}</KeyValue>
                            <KeyValue name="Pixels">
                                {layout.width} × {layout.height}
                            </KeyValue>
                        </InspectorSection>
                        {allowText && (
                            <InspectorSection title="Text">
                                {textInputs}
                                {textStyle}
                            </InspectorSection>
                        )}
                        {crop && (
                            <InspectorSection title={artwork ? 'Background' : 'Image settings'}>
                                <div data-guide="social-fit">{background}</div>
                            </InspectorSection>
                        )}
                    </>
                }
                status={
                    <>
                        {error || renderError ? (
                            <StatusNote tone="err">{error || renderError}</StatusNote>
                        ) : busy ? (
                            <StatusNote>Reading the image</StatusNote>
                        ) : ready ? (
                            <StatusNote tone="ok">Ready</StatusNote>
                        ) : (
                            <StatusNote>Add a photo to start</StatusNote>
                        )}
                        {showGuide && <span>Safe area shown</span>}
                        <StatusSpacer />
                        <span>
                            {layout.width} × {layout.height} · PNG
                        </span>
                    </>
                }
            >
                <section
                    aria-label="Preview"
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {errorNotice}
                    {preview || drop}
                    {photo}
                    {cutNotice}
                </section>
            </ModeLayout>
        </div>
    );
}
