import { ImportDialog } from '@/features/json/components/import-dialog';
import { File01Icon, Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { SOCIAL_WRITING_LAYOUT } from '@/features/social/editor-layout';
import { FileDropZone } from '@/features/library/file-drop-zone';
import { useIncomingFile } from '@/features/library/file-handoff';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    Card,
    Empty,
    Motion,
    SplitDownload,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { ValueRows } from '@/features/utilities/components/kit';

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
        ...(sourceField && operation.initialInput
            ? { [sourceField.key]: operation.initialInput }
            : {}),
    }));
    const [files, setFiles] = useState<File[]>([]);
    const [fileError, setFileError] = useState('');
    const [media, setMedia] = useState<Media>();
    const [fileRevision, setFileRevision] = useState(0);
    const [importOpen, setImportOpen] = useState(false);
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

    const settingsBar = (
        <Bar
            actions={
                <>
                    {slug === 'code-image' && result?.svg ? (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                if (
                                    !navigator.clipboard?.write ||
                                    typeof ClipboardItem === 'undefined'
                                ) {
                                    toast.error(
                                        'Image clipboard is unavailable. Use the PNG download.',
                                    );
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
                    <SplitDownload
                        formats={formats}
                        disabled={busy || !!error || !!displayed?.error}
                    />
                </>
            }
        >
            {fileControl}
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
            {controls.slice(0, controls.length > 5 ? 4 : 5).map(control)}
            {controls.length > 5 && (
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="outline" size="sm">
                            <HugeiconsIcon icon={Settings02Icon} size={14} />
                            More settings
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        align="start"
                        className="max-h-[65dvh] w-[min(22rem,calc(100vw-2rem))] overflow-auto"
                    >
                        <div className="grid gap-2">{controls.slice(4).map(control)}</div>
                    </PopoverContent>
                </Popover>
            )}
        </Bar>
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
                    <div className="flex min-w-0 flex-col gap-3 p-4">
                        {!!files.length && (
                            <p
                                className="truncate text-xs text-slate-500"
                                title={files.map(({ name }) => name).join(', ')}
                            >
                                {files.map(({ name }) => name).join(', ')}
                            </p>
                        )}
                        {previewUrl && (
                            <div className="grid min-h-40 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-zinc-950">
                                <img
                                    alt={spec.label + ' preview'}
                                    src={previewUrl}
                                    className={
                                        slug === 'code-image'
                                            ? 'max-h-[58vh] max-w-full object-contain'
                                            : 'max-h-80 max-w-full object-contain'
                                    }
                                />
                            </div>
                        )}
                        {result.swatches && (
                            <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
                                {result.swatches.map(({ original, simulated }, index) => (
                                    <div
                                        key={index}
                                        className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10"
                                    >
                                        <div className="flex h-12">
                                            <span
                                                className="w-1/2"
                                                style={{ background: original }}
                                            />
                                            <span
                                                className="w-1/2"
                                                style={{ background: simulated }}
                                            />
                                        </div>
                                        <p className="px-2 py-1 font-mono text-xs">
                                            {original} → {simulated}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                        {!previewUrl && result.style && (
                            <div
                                className="grid min-h-44 place-items-center rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-zinc-950"
                                style={result.stage}
                            >
                                {result.button ? (
                                    <button
                                        type="button"
                                        className="max-w-full break-words hover:brightness-95 active:translate-y-px focus-visible:outline focus-visible:outline-offset-4"
                                        style={result.style}
                                    >
                                        {result.text}
                                    </button>
                                ) : (
                                    <div
                                        className={
                                            result.text || result.heading
                                                ? 'max-w-full rounded-lg p-4 text-center break-words'
                                                : 'h-28 w-48 max-w-full'
                                        }
                                        style={{
                                            ...result.style,
                                            ...(displayed?.font && { fontFamily: displayed.font }),
                                        }}
                                    >
                                        {result.heading && (
                                            <p style={result.headingStyle}>{result.heading}</p>
                                        )}
                                        {result.text}
                                    </div>
                                )}
                            </div>
                        )}
                        {result.rows && slug !== 'sprite-sheet' && slug !== 'font-preview' && (
                            <ValueRows
                                rows={result.rows.map(([label, value]) => ({ label, value }))}
                            />
                        )}
                        {output &&
                            slug !== 'font-preview' &&
                            (result.language !== 'text' || displayed?.atlas) && (
                                <details
                                    open={result.language === 'css' && !previewUrl}
                                    className="rounded-lg border border-slate-200 dark:border-white/10"
                                >
                                    <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
                                        {displayed?.atlas
                                            ? 'Sprite CSS'
                                            : result.language === 'xml'
                                              ? 'SVG source'
                                              : 'CSS'}
                                    </summary>
                                    <CodeView
                                        text={output}
                                        language={displayed?.atlas ? 'css' : result.language}
                                        wrap
                                        numbers={false}
                                    />
                                </details>
                            )}
                    </div>
                )}
            </div>
        </Motion>
    );
    const resultCard = (
        <Card label="Result">
            {settingsBar}
            {body}
        </Card>
    );
    return sourceField ? (
        <div data-enter-group className={slug === 'code-image' ? SOCIAL_WRITING_LAYOUT : SPLIT}>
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
                        const max = 'max' in sourceField ? (sourceField.max ?? 15000) : 15000;
                        if (file.size > max) setFileError('Choose a smaller code file.');
                        else
                            void file.text().then(
                                (text) => update(sourceField.key, text),
                                () => setFileError('The file could not be opened.'),
                            );
                    }
                }}
            />
            {resultCard}
        </div>
    ) : (
        resultCard
    );
}
