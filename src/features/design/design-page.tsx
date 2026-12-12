import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon, Moon02Icon, Sun03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { SOCIAL_WRITING_LAYOUT } from '@/features/social/editor-layout';
import { FileDropZone } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { ToolError } from '@/features/security/components/security-results';
import {
    Empty,
    Motion,
    SplitDownload,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { StatusNote } from '@/features/security/components/split-mode';
import { InspectorSection, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { toSwiftUI, toTailwind } from './shadow-code';
import { CodeView } from '@/features/json/components/result/code-view';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';

import {
    faviconZip,
    rasterGradient,
    rasterSvg,
    simulateImage,
    spriteAtlas,
    spriteZip,
    svgUrl,
    type SpriteAtlas,
} from './browser';
import { DesignResultView } from './design-result';
import { readDesignValues, runDesign, type DesignResult } from './engine';
import { Setting } from './setting';
import {
    defaultsFor,
    DESIGN_SPECS,
    designSlug,
    type DesignSlug,
    type DesignTaskId,
    type DesignValues,
    type Field,
} from './specs';

const mime = { css: 'text/css', text: 'text/plain', xml: 'image/svg+xml' };
const extension = { css: 'css', text: 'txt', xml: 'svg' };
const ACCEPT = {
    font: '.ttf,.otf,.woff,.woff2',
    svg: '.svg,image/svg+xml',
    image: 'image/*',
    images: 'image/*',
};

interface Media {
    url?: string;
    blob?: Blob;
    atlas?: SpriteAtlas;
    font?: string;
    error?: string;
    key: string;
}

function getFormats(
    slug: DesignSlug,
    result: DesignResult | undefined,
    media: Media | undefined,
): DownloadFormat[] {
    const asset = (
        label: string,
        ext: string,
        type: string,
        build: () => string | Blob | Promise<Blob>,
        isDefault = false,
    ): DownloadFormat => ({
        id: ext,
        group: type.startsWith('image/') ? 'Images' : 'Data',
        label,
        icon: File01Icon,
        hint: label,
        file: (slug === 'sprite-sheet' ? 'sprites' : slug) + '.' + ext,
        isDefault,
        build: async () => ({ data: await build(), mime: type }),
    });
    if (media?.atlas) {
        const atlas = media.atlas;
        return [
            asset(
                'Sprite sheet and coordinates',
                'zip',
                'application/zip',
                () => spriteZip(atlas),
                true,
            ),
            asset('PNG image', 'png', 'image/png', () => atlas.image),
            asset('Sprite coordinates', 'json', 'application/json', () => atlas.json),
            asset('Sprite CSS', 'css', 'text/css', () => atlas.css),
        ];
    }
    if (media?.blob) {
        const image = media.blob;
        return [asset('PNG image', 'png', 'image/png', () => image, true)];
    }
    if (!result || slug === 'font-preview' || slug === 'sprite-sheet' || slug === 'svg-to-png')
        return [];
    const formats = [
        asset(
            result.language === 'xml'
                ? 'SVG image'
                : result.language === 'css'
                  ? 'CSS file'
                  : 'Text report',
            extension[result.language],
            mime[result.language],
            () => result.output,
            (!result.svg && !result.gradient) || slug === 'svg-inspector',
        ),
    ];
    if (result.gradient) {
        const gradient = result.gradient;
        formats.unshift(
            asset('PNG image', 'png', 'image/png', () => rasterGradient(gradient), true),
        );
    }
    const svg = result.svg;
    if (svg && slug !== 'svg-inspector') {
        if (slug === 'letter-favicon')
            formats.unshift(
                asset('Favicon package', 'zip', 'application/zip', () => faviconZip(svg), true),
            );
        const png = asset(
            'PNG image',
            'png',
            'image/png',
            () => rasterSvg(svg),
            slug !== 'letter-favicon',
        );
        if (slug === 'letter-favicon') formats.push(png);
        else formats.unshift(png);
        if (result.language !== 'xml')
            formats.push(asset('SVG image', 'svg', 'image/svg+xml', () => svg));
        if (['placeholder', 'mesh-gradient', 'background'].includes(slug)) {
            formats.push(
                asset('JPEG image', 'jpg', 'image/jpeg', () =>
                    rasterSvg(svg, undefined, undefined, 'contain', 'image/jpeg'),
                ),
            );
            if (slug === 'placeholder')
                formats.push(
                    asset('WebP image', 'webp', 'image/webp', () =>
                        rasterSvg(svg, undefined, undefined, 'contain', 'image/webp'),
                    ),
                );
        }
    }
    return formats;
}

export default function DesignPage({
    task,
    operation,
}: {
    task: DesignTaskId;
    operation: Operation;
}) {
    const slug = designSlug(task);
    const spec = DESIGN_SPECS[slug];
    const sourceField = spec.fields.find((field) => field.kind === 'multiline');
    const controls = spec.fields.filter((field) => field.kind !== 'multiline');
    const [settings, setSettings] = useState(() => ({
        ...defaultsFor(slug),
        // Settings chosen in the AI Workspace (Open in tool): only this page's own fields
        ...Object.fromEntries(
            Object.entries(operation.initialSettings ?? {}).filter(
                (entry): entry is [string, string | number] =>
                    (typeof entry[1] === 'string' || typeof entry[1] === 'number') &&
                    spec.fields.some((field) => field.key === entry[0]),
            ),
        ),
        ...(sourceField && operation.initialInput
            ? { [sourceField.key]: operation.initialInput }
            : {}),
    }));
    const [files, setFiles] = useState<File[]>([]);
    const [fileError, setFileError] = useState('');
    const [media, setMedia] = useState<Media>();
    const [fileRevision, setFileRevision] = useState(0);
    const [importOpen, setImportOpen] = useState(false);
    // Shadow pages: the preview's stage, light or dark (the page's own theme is left alone)
    const [previewDark, setPreviewDark] = useState(false);
    const shadowSlug = slug === 'shadow' || slug === 'text-shadow';
    const selection = useRef(0);
    const deferred = useDeferredValue(settings);
    const source = sourceField ? String(settings[sourceField.key]) : '';
    const update = (key: string, value: DesignValues[string]) =>
        setSettings((old) => ({ ...old, [key]: value }));
    const calculation = useMemo(() => {
        if (sourceField && !String(deferred[sourceField.key] ?? '').trim()) return {};
        try {
            const values = readDesignValues(slug, deferred);
            return { result: runDesign(slug, values), values };
        } catch (error) {
            return { error: (error as Error).message };
        }
    }, [deferred, slug, sourceField]);
    const { result, values, error } = calculation;
    const mediaInput = spec.local === 'font' || spec.local === 'image' || spec.local === 'images';
    const needsMedia = (mediaInput && files.length > 0) || (slug === 'svg-to-png' && !!result?.svg);
    const svgForRaster = slug === 'svg-to-png' ? result?.svg : undefined;
    const outputWidth = Number(values?.width),
        outputHeight = Number(values?.height);
    const fit = String(values?.fit ?? 'contain');
    const columns = Number(values?.columns),
        padding = Number(values?.padding);
    const vision = String(values?.vision ?? ''),
        strength = Number(values?.strength);
    const mediaKey =
        needsMedia && values
            ? JSON.stringify([
                  fileRevision,
                  svgForRaster,
                  outputWidth,
                  outputHeight,
                  fit,
                  columns,
                  padding,
                  vision,
                  strength,
              ])
            : '';
    useEffect(() => {
        if (!mediaKey) return;
        let closed = false;
        let url: string | undefined;
        let font: FontFace | undefined;
        const draw = async () => {
            if (spec.local === 'font') {
                if (files[0].size > 20 * 1024 * 1024)
                    throw new Error('Choose a font smaller than 20 MB.');
                const name = 'devtools-font-' + crypto.randomUUID();
                font = await new FontFace(name, await files[0].arrayBuffer()).load();
                if (closed) return;
                document.fonts.add(font);
                setMedia({ key: mediaKey, font: name });
                return;
            }
            let atlas: SpriteAtlas | undefined;
            let blob: Blob;
            if (slug === 'sprite-sheet') {
                atlas = await spriteAtlas(files, columns, padding);
                blob = atlas.image;
            } else if (svgForRaster) {
                blob = await rasterSvg(svgForRaster, outputWidth, outputHeight, fit);
            } else {
                blob = await simulateImage(files[0], vision, strength);
            }
            if (!closed) {
                url = URL.createObjectURL(blob);
                setMedia({ key: mediaKey, url, blob, atlas });
            }
        };
        void draw().catch((cause: unknown) => {
            if (!closed)
                setMedia({
                    key: mediaKey,
                    error: cause instanceof Error ? cause.message : 'The file could not be read.',
                });
        });
        return () => {
            closed = true;
            if (url) URL.revokeObjectURL(url);
            if (font) document.fonts.delete(font);
        };
    }, [
        files,
        mediaKey,
        slug,
        spec.local,
        columns,
        padding,
        svgForRaster,
        outputWidth,
        outputHeight,
        fit,
        vision,
        strength,
    ]);
    const displayed = media?.key === mediaKey && mediaKey ? media : undefined;
    const busy = !!mediaKey && !displayed;
    const { publish } = operation;
    const output = displayed?.atlas?.css ?? result?.output;
    useEffect(() => {
        publish(
            output && !error && !busy && !displayed?.error && slug !== 'sprite-sheet'
                ? {
                      cards: result?.rows?.map(([label, value]) => ({ label, text: value })) ?? [
                          { label: spec.label, text: output },
                      ],
                      text: output,
                      title: spec.label,
                  }
                : undefined,
        );
    }, [busy, displayed?.error, error, output, publish, result?.rows, slug, spec.label]);

    const choose = async (picked: File[]) => {
        if (!picked.length) return;
        const next = ++selection.current;
        setFileError('');
        if (spec.local === 'svg') {
            if (picked[0].size > 250000) {
                setFileError('Choose an SVG smaller than 250 KB.');
                return;
            }
            try {
                const text = await picked[0].text();
                if (next === selection.current) update('source', text);
            } catch {
                if (next === selection.current) setFileError('The SVG file could not be opened.');
            }
        } else {
            setFileRevision(next);
            setFiles(spec.local === 'images' ? picked : picked.slice(0, 1));
        }
    };
    useIncomingFile(task, (file) => void choose([file]));
    const control = (field: Field) => (
        <Setting
            key={field.key}
            field={field}
            value={settings[field.key]}
            set={(value) => update(field.key, value)}
        />
    );
    const formats = getFormats(slug, result, displayed);
    const randomize = () => {
        const colors = spec.fields.filter(({ kind }) => kind === 'color');
        const numbers = crypto.getRandomValues(new Uint32Array(colors.length));
        setSettings((previous) => ({
            ...previous,
            ...Object.fromEntries(
                colors.map((field, index) => [
                    field.key,
                    '#' + (numbers[index] & 0xffffff).toString(16).padStart(6, '0'),
                ]),
            ),
        }));
    };
    const fileControl = spec.local && (
        <>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                stayInTool
                title={spec.local === 'images' ? 'Import images' : 'Import source file'}
                into={'the design workspace'}
                accept={ACCEPT[spec.local]}
                multiple={spec.local === 'images'}
                maxBytes={
                    spec.local === 'svg' ? 250000 : spec.local === 'font' ? 20 * 1024 * 1024 : null
                }
                onFiles={choose}
            />
            {spec.local !== 'svg' && (
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                    {spec.local === 'images' ? 'Choose images' : 'Import file'}
                </Button>
            )}
            {!!files.length && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        selection.current++;
                        setFiles([]);
                    }}
                >
                    Clear {files.length > 1 ? 'files' : 'file'}
                </Button>
            )}
        </>
    );

    const resultActions = (
        <>
            {slug === 'code-image' && result?.svg ? (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
                            toast.error('Image clipboard is unavailable. Use the PNG download.');
                            return;
                        }
                        void navigator.clipboard
                            .write([
                                new ClipboardItem({
                                    'image/png': rasterSvg(result.svg as string),
                                }),
                            ])
                            .then(
                                () => toast.success('Copied PNG'),
                                () => toast.error('Could not copy the image.'),
                            );
                    }}
                >
                    Copy image
                </Button>
            ) : (
                output &&
                !busy &&
                !error &&
                slug !== 'font-preview' &&
                slug !== 'svg-to-png' && <CopyChip text={output} what="result" />
            )}
            <SplitDownload formats={formats} disabled={busy || !!error || !!displayed?.error} />
        </>
    );
    const activePreset = SHADOW_PRESETS.find(({ values }) =>
        Object.entries(values).every(([key, value]) => settings[key] === value),
    )?.name;
    const stripTools = (
        <>
            {fileControl}
            {slug === 'shadow' && (
                <span className="flex items-center gap-2">
                    <span className="text-subtle">Presets</span>
                    {SHADOW_PRESETS.map((preset) => (
                        <Button
                            key={preset.name}
                            variant="outline"
                            size="sm"
                            aria-pressed={activePreset === preset.name}
                            className={cn(
                                activePreset === preset.name &&
                                    'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
                            )}
                            onClick={() => setSettings((old) => ({ ...old, ...preset.values }))}
                        >
                            {preset.name}
                        </Button>
                    ))}
                </span>
            )}
            {slug === 'contrast' && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        setSettings((old) => ({
                            ...old,
                            foreground: old.background,
                            background: old.foreground,
                        }))
                    }
                >
                    Swap colors
                </Button>
            )}
            {['gradient', 'background', 'mesh-gradient'].includes(slug) && (
                <Button variant="outline" size="sm" onClick={randomize}>
                    Randomize colors
                </Button>
            )}
        </>
    );
    const previewUrl =
        displayed?.url ?? (result?.svg && slug !== 'svg-to-png' ? svgUrl(result.svg) : '');
    const body = (
        <Motion
            className="panel-scroll min-h-0 flex-1 overflow-auto"
            motionKey={busy ? 'busy' : (displayed?.url ?? output ?? error ?? 'empty')}
        >
            <div
                className="flex min-h-full flex-col"
                onDragOver={(event) => {
                    if (spec.local) event.preventDefault();
                }}
                onDrop={(event) => {
                    if (!spec.local) return;
                    event.preventDefault();
                    void choose(Array.from(event.dataTransfer.files));
                }}
            >
                {fileError || error || displayed?.error ? (
                    <div className="p-4">
                        <ToolError message={fileError || error || displayed?.error || ''} />
                    </div>
                ) : busy ? (
                    <WorkSkeleton kind="report" label="Preparing the preview" />
                ) : !files.length && (spec.local === 'font' || spec.local === 'images') ? (
                    <FileDropZone
                        className="m-4"
                        accept={ACCEPT[spec.local]}
                        multiple={spec.local === 'images'}
                        onChooseFiles={(files) => void choose(files)}
                        prompt={
                            spec.local === 'font' ? 'Drop a font here' : 'Drop sprite images here'
                        }
                        hint={
                            spec.local === 'font'
                                ? 'TTF, OTF, WOFF and WOFF2 · up to 20 MB'
                                : undefined
                        }
                    />
                ) : !result || (['sprite-sheet', 'font-preview'].includes(slug) && !displayed) ? (
                    <Empty task={task} title="Your result will appear here">
                        {sourceField
                            ? 'Type or paste the source in the input panel.'
                            : 'Choose a local file to get started.'}
                    </Empty>
                ) : (
                    <div className={cn('flex min-w-0 flex-col gap-3 p-4', shadowSlug && 'flex-1')}>
                        {!!files.length && (
                            <p
                                className="truncate text-xs text-slate-500"
                                title={files.map(({ name }) => name).join(', ')}
                            >
                                {files.map(({ name }) => name).join(', ')}
                            </p>
                        )}
                        <DesignResultView
                            result={result}
                            previewUrl={previewUrl}
                            label={spec.label}
                            font={displayed?.font}
                            css={displayed?.atlas?.css}
                            imageClass={
                                slug === 'code-image'
                                    ? 'max-h-[58vh] max-w-full object-contain'
                                    : undefined
                            }
                            showRows={slug !== 'sprite-sheet' && slug !== 'font-preview'}
                            showSource={slug !== 'font-preview' && !shadowSlug}
                            fill={shadowSlug}
                            stageStyle={
                                shadowSlug
                                    ? { background: previewDark ? '#0f172a' : '#e2e8f0' }
                                    : undefined
                            }
                        />
                    </div>
                )}
            </div>
        </Motion>
    );
    const problem = fileError || error || displayed?.error;
    // Shadow pages: each generated layer, split at the commas between layers (not inside rgba())
    const layerShadow = result?.style?.boxShadow ?? result?.style?.textShadow;
    const layerList =
        'layers' in settings && typeof layerShadow === 'string'
            ? layerShadow.split(/,\s*(?![^()]*\))/)
            : undefined;
    // The spec's design mode: tools and result actions in the strip, the preview with its code on
    // the canvas, every setting in the inspector, and the state in the status bar
    const page = (
        <ModeLayout
            sheet="Settings"
            options={
                <>
                    {stripTools}
                    <span className="ml-auto flex items-center gap-2">
                        {shadowSlug && (
                            <Segmented
                                variant="spec"
                                ariaLabel="Preview background"
                                className="shrink-0"
                                value={previewDark ? 'dark' : 'light'}
                                onChange={(value) => setPreviewDark(value === 'dark')}
                                items={[
                                    {
                                        value: 'light',
                                        label: <HugeiconsIcon icon={Sun03Icon} size={15} />,
                                        title: 'Preview on light',
                                    },
                                    {
                                        value: 'dark',
                                        label: <HugeiconsIcon icon={Moon02Icon} size={15} />,
                                        title: 'Preview on dark',
                                    },
                                ]}
                            />
                        )}
                        {resultActions}
                    </span>
                </>
            }
            inspector={
                controls.length > 0 && (
                    <>
                        <InspectorSection title="Settings">
                            <div className="grid justify-items-start gap-2.5">
                                {controls.map(control)}
                            </div>
                        </InspectorSection>
                        {layerList && (
                            <InspectorSection title="Layers">
                                <ol className="m-0 grid w-full min-w-0 list-none grid-cols-1 gap-1 p-0">
                                    {layerList.map((layer, index) => (
                                        <li
                                            key={index}
                                            className="flex min-w-0 items-center gap-2 rounded-md border border-line px-2 py-1 text-xs"
                                        >
                                            <span className="shrink-0 font-medium">
                                                Layer {index + 1}
                                            </span>
                                            <code
                                                className="min-w-0 flex-1 truncate text-[11px] text-subtle"
                                                title={layer}
                                            >
                                                {layer}
                                            </code>
                                            {/* Layers come from one set of settings, so only the last one can go */}
                                            {layerList.length > 1 &&
                                                index === layerList.length - 1 && (
                                                    <button
                                                        type="button"
                                                        aria-label={`Remove layer ${index + 1}`}
                                                        className="text-subtle hover:text-ink"
                                                        onClick={() =>
                                                            update('layers', layerList.length - 1)
                                                        }
                                                    >
                                                        ×
                                                    </button>
                                                )}
                                        </li>
                                    ))}
                                </ol>
                                <Button
                                    size="sm"
                                    className="mt-2 w-fit"
                                    disabled={layerList.length >= 12}
                                    onClick={() => update('layers', layerList.length + 1)}
                                >
                                    Add layer
                                </Button>
                            </InspectorSection>
                        )}
                    </>
                )
            }
            status={
                <>
                    {problem ? (
                        <StatusNote tone="err">{problem}</StatusNote>
                    ) : busy ? (
                        <StatusNote>Preparing the preview</StatusNote>
                    ) : result ? (
                        <StatusNote tone="ok">Ready</StatusNote>
                    ) : (
                        <StatusNote>
                            {sourceField ? 'Paste the source on the left' : 'Choose a file'}
                        </StatusNote>
                    )}
                    {shadowSlug && layerList ? (
                        <span>
                            {layerList.length} {layerList.length === 1 ? 'layer' : 'layers'}
                        </span>
                    ) : (
                        controls.length > 0 && (
                            <span>
                                {controls.length} {controls.length === 1 ? 'setting' : 'settings'}
                            </span>
                        )
                    )}
                    <StatusSpacer />
                    <span>
                        {shadowSlug
                            ? previewDark
                                ? 'Preview on dark'
                                : 'Preview on light'
                            : 'Updates as you change it'}
                    </span>
                </>
            }
        >
            {sourceField ? (
                <div
                    className={cn(
                        slug === 'code-image' ? SOCIAL_WRITING_LAYOUT : SPLIT,
                        'h-auto min-h-0 flex-1',
                    )}
                >
                    <TextPane
                        title={sourceField.label}
                        text={source}
                        setText={(value) => {
                            setFileError('');
                            update(sourceField.key, value);
                        }}
                        placeholder={slug === 'code-image' ? 'Paste your code' : 'Paste SVG markup'}
                        onImportFile={spec.local === 'svg' ? () => setImportOpen(true) : undefined}
                        onFileDrop={(file) => {
                            if (spec.local === 'svg') void choose([file]);
                            else {
                                const max =
                                    'max' in sourceField ? (sourceField.max ?? 15000) : 15000;
                                if (file.size > max) setFileError('Choose a smaller code file.');
                                else
                                    void file.text().then(
                                        (text) => update(sourceField.key, text),
                                        () => setFileError('The file could not be opened.'),
                                    );
                            }
                        }}
                    />
                    <section
                        data-workspace-panel
                        aria-label="Result"
                        className="flex min-h-0 min-w-0 flex-col bg-surface"
                    >
                        {body}
                    </section>
                </div>
            ) : (
                <>
                    {body}
                    {shadowSlug && result?.output && !busy && !problem && (
                        <ShadowCode css={result.output} text={slug === 'text-shadow'} />
                    )}
                </>
            )}
        </ModeLayout>
    );
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            {page}
        </div>
    );
}

/** The shadow generator's presets: each sets the page's own settings. */
const SHADOW_PRESETS: { name: string; values: Record<string, string | number> }[] = [
    {
        name: 'Soft',
        values: { x: 0, y: 4, blur: 16, spread: 0, opacity: 15, layers: 2, placement: 'outside' },
    },
    {
        name: 'Lifted',
        values: { x: 0, y: 14, blur: 28, spread: 0, opacity: 25, layers: 2, placement: 'outside' },
    },
    {
        name: 'Sharp',
        values: { x: 6, y: 6, blur: 0, spread: 0, opacity: 35, layers: 1, placement: 'outside' },
    },
    {
        name: 'Inner',
        values: { x: 0, y: 4, blur: 12, spread: 0, opacity: 30, layers: 1, placement: 'inset' },
    },
    {
        name: 'Glow',
        values: {
            x: 0,
            y: 0,
            blur: 32,
            spread: 4,
            opacity: 45,
            layers: 2,
            placement: 'outside',
            ink: '#16a34a',
        },
    },
];

/** The shadow as CSS, Tailwind or SwiftUI, docked under the preview with Copy. */
function ShadowCode({ css, text }: { css: string; text: boolean }) {
    const [lang, setLang] = useState<'css' | 'tailwind' | 'swiftui'>('css');
    const value = css.match(/(?:box|text)-shadow:\s*([^;]+);/)?.[1] ?? '';
    const code =
        lang === 'css' ? css : lang === 'tailwind' ? toTailwind(value, text) : toSwiftUI(value);
    return (
        <section aria-label="Code" className="shrink-0 border-t border-line bg-surface">
            <div className="flex h-11 items-center gap-2 px-3">
                <Segmented
                    variant="spec"
                    ariaLabel="Code language"
                    value={lang}
                    onChange={setLang}
                    items={[
                        { value: 'css', label: 'CSS' },
                        { value: 'tailwind', label: 'Tailwind' },
                        { value: 'swiftui', label: 'SwiftUI' },
                    ]}
                />
                <span className="ml-auto">
                    <CopyChip text={code} what="code" />
                </span>
            </div>
            <div className="max-h-40 overflow-auto border-t border-line">
                <CodeView text={code} language={lang === 'css' ? 'css' : 'text'} wrap />
            </div>
        </section>
    );
}
