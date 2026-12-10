import type { DesignValues } from '@/features/design/specs';
import { MAX_FILE_BYTES, uniquePaths } from '@/features/files/file-operations';
import type { Region } from '@/features/security/file-redaction';

import { aiImageJob, IMAGE_MODELS, type OnImageStep } from './ai-image-jobs';
import { canvasAt, encodeCanvas } from './browser-canvas';
import {
    extOf,
    fitSize,
    readPicture,
    render,
    sizeLabel,
    type OutputType,
    type Picture,
} from './image';
import {
    createGif,
    embeddedImages,
    fileFrom,
    gifFrames,
    iconFiles,
    releasePicture,
    withPicture,
    zipImageEntries,
    type ImageEntry,
} from './image-media';
import {
    imageConversion,
    imageEffect,
    isBatch,
    outputType,
    type Effect,
    type ImageWorkflow,
} from './image-workflows';
import {
    combineImages,
    compareImages,
    frameImage,
    frameStyle,
    overlayImage,
    roundImage,
    textOverlay,
    transformed,
} from './photo-composition';
import {
    applyEffect,
    canvasFilter,
    enabled,
    looksFilter,
    number,
    pixelate,
    removeBackground,
    string,
} from './photo-effects';

const PNG = 'image/png';

export interface ImageJob {
    file?: File;
    preview?: File;
    summary: string;
    details?: string[];
    dimensions?: { label: string; value: string }[];
    report?: string;
    empty?: string;
    allowAlternate?: boolean;
}

function imageDimensions(picture: Picture): NonNullable<ImageJob['dimensions']> {
    let a = picture.width;
    let b = picture.height;
    while (b) [a, b] = [b, a % b];
    return [
        { label: 'Width', value: picture.width + ' px' },
        { label: 'Height', value: picture.height + ' px' },
        { label: 'Aspect ratio', value: picture.width / a + ':' + picture.height / a },
        {
            label: 'Megapixels',
            value: ((picture.width * picture.height) / 1_000_000).toLocaleString(undefined, {
                maximumFractionDigits: 6,
            }),
        },
        { label: 'File size', value: sizeLabel(picture.bytes) },
        { label: 'Format', value: picture.type },
    ];
}

const stem = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'image';
const imageName = (file: File, slug: string, type = PNG) =>
    stem(file) + '-' + slug + '.' + extOf(type);

async function outputImage(
    canvas: HTMLCanvasElement,
    name: string,
    allowAlternate = true,
): Promise<ImageJob> {
    const file = fileFrom(await encodeCanvas(canvas, PNG), name);
    return {
        file,
        summary: canvas.width + ' × ' + canvas.height + ' px · ' + sizeLabel(file.size),
        allowAlternate,
    };
}

const framed = [
    'screenshot-studio',
    'frame',
    'browser-frame',
    'macos-frame',
    'windows-frame',
    'phone-frame',
    'laptop-frame',
    'batch-transform',
];
const remove = ['remove-background', 'remove-white', 'signature', 'green-screen'] as const;
type BackgroundMode = (typeof remove)[number];
const backgroundMode = (slug: ImageWorkflow): slug is BackgroundMode =>
    (remove as readonly string[]).includes(slug);

async function drawPhoto(
    slug: ImageWorkflow,
    file: File,
    image: Picture,
    values: DesignValues,
    regions: Region[],
    overlay?: File,
) {
    const crop = slug === 'photo-editor' || slug === 'crop' ? regions.at(-1) : undefined;
    const { canvas, context } = transformed(image, values, crop, slug === 'circle');
    let composed: HTMLCanvasElement | undefined;
    try {
        const effect =
            slug === 'effects'
                ? (string(values, 'effect', 'duotone') as Effect)
                : imageEffect(slug);
        if (effect) applyEffect(context, effect, values);
        if (slug === 'filters' || slug === 'photo-editor') {
            const balance =
                slug === 'photo-editor'
                    ? 'brightness(' +
                      number(values, 'brightness', 100) +
                      '%) contrast(' +
                      number(values, 'contrast', 100) +
                      '%) saturate(' +
                      number(values, 'saturation', 100) +
                      '%) '
                    : '';
            canvasFilter(context, balance + looksFilter(string(values, 'look')));
        }
        if (slug === 'photo-editor' && overlay)
            await withPicture(overlay, async (picture) => overlayImage(context, picture, values));
        if (['photo-editor', 'screenshot-studio', 'add-text', 'watermark'].includes(slug))
            textOverlay(context, values);
        if (slug === 'pixelate-region') {
            for (const region of regions) pixelate(context, number(values, 'block', 12), region);
        }
        if (backgroundMode(slug)) removeBackground(context, slug, values);
        if (slug === 'rounded') composed = roundImage(canvas, number(values, 'radius', 28)).canvas;
        if (framed.includes(slug))
            composed = frameImage(
                canvas,
                frameStyle(slug, values),
                values,
                slug === 'screenshot-studio' ? regions : [],
            ).canvas;
        return await outputImage(
            composed ?? canvas,
            imageName(file, slug),
            slug !== 'rounded' && slug !== 'circle' && !backgroundMode(slug),
        );
    } finally {
        canvas.width = 0;
        if (composed) composed.width = 0;
    }
}

async function gridTiles(file: File, values: DesignValues, signal: AbortSignal): Promise<ImageJob> {
    return withPicture(file, async (image) => {
        const cols = number(values, 'columns', 3),
            rows = number(values, 'rows', 3);
        if (cols > image.width || rows > image.height)
            throw new Error('Use at most one column and row per source pixel.');
        const entries: ImageEntry[] = [];
        let bytes = 0;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                signal.throwIfAborted();
                const left = Math.floor((x * image.width) / cols);
                const top = Math.floor((y * image.height) / rows);
                const w = Math.floor(((x + 1) * image.width) / cols) - left;
                const h = Math.floor(((y + 1) * image.height) / rows) - top;
                const tile = canvasAt(w, h);
                tile.context.drawImage(image.bitmap, left, top, w, h, 0, 0, w, h);
                const blob = await encodeCanvas(tile.canvas, PNG);
                tile.canvas.width = 0;
                bytes += blob.size;
                if (bytes > MAX_FILE_BYTES) throw new Error('The output tiles exceed 160 MB.');
                entries.push({
                    name: 'tile-' + (y + 1) + '-' + (x + 1) + '.png',
                    data: new Uint8Array(await blob.arrayBuffer()),
                });
            }
        }
        return {
            file: await zipImageEntries(entries, stem(file) + '-tiles'),
            summary: entries.length + ' PNG tiles',
        };
    });
}

async function combineJob(
    slug: ImageWorkflow,
    files: File[],
    values: DesignValues,
    signal: AbortSignal,
) {
    const images: Picture[] = [];
    let totalPixels = 0;
    try {
        for (const file of files) {
            signal.throwIfAborted();
            const picture = await readPicture(file);
            images.push(picture);
            totalPixels += picture.width * picture.height;
            if (totalPixels > 24_000_000) throw new Error('Combined inputs exceed 24 megapixels.');
        }
        const { canvas } =
            slug === 'compare'
                ? compareImages(images[0], images[1], values)
                : combineImages(
                      images,
                      slug === 'stitch-vertical' || values.direction === 'Vertical',
                      values,
                  );
        try {
            return await outputImage(canvas, slug + '.png');
        } finally {
            canvas.width = 0;
        }
    } finally {
        images.forEach(releasePicture);
    }
}

async function batchJob(
    slug: ImageWorkflow,
    files: File[],
    values: DesignValues,
    signal: AbortSignal,
): Promise<ImageJob> {
    const conversion = imageConversion(slug);
    const format = conversion?.output ?? outputType(values);
    const lossy = format !== PNG;
    const quality = slug === 'optimize' ? 0.82 : number(values, 'quality', 82) / 100;
    const transform = ['batch-rotate', 'batch-crop', 'batch-transform', 'watermark'].includes(slug);
    const extension = transform ? 'png' : extOf(format);
    const names = uniquePaths(
        files.map(
            (file) =>
                stem(file) + (extension === 'png' && transform ? '-' + slug : '') + '.' + extension,
        ),
    );
    const entries: ImageEntry[] = [];
    const details: string[] = [];
    let single: File | undefined;
    let bytes = 0;
    for (const [index, file] of files.entries()) {
        signal.throwIfAborted();
        const driver = conversion?.input;
        if (
            driver &&
            file.type &&
            file.type !== driver &&
            !new RegExp(
                '\\.' + (conversion.extension === 'jpg' ? 'jpe?g' : conversion.extension) + '$',
                'i',
            ).test(file.name)
        )
            throw new Error(file.name + ' does not match the selected input format.');
        const blob = await withPicture(file, async (image) => {
            if (transform) return (await drawPhoto(slug, file, image, values, [])).file!;
            const [w, h] =
                slug === 'batch-resize'
                    ? fitSize(
                          image.width,
                          image.height,
                          number(values, 'width'),
                          number(values, 'height'),
                          enabled(values, 'lock'),
                      )
                    : [image.width, image.height];
            if (w * h > 24_000_000)
                throw new Error('Each output image must fit within 24 megapixels.');
            return render(image.bitmap, w, h, format, lossy ? quality : 1);
        });
        bytes += blob.size;
        if (bytes > MAX_FILE_BYTES)
            throw new Error('Processed images exceed 160 MB. Use a smaller batch.');
        details.push(names[index] + ' · ' + sizeLabel(file.size) + ' → ' + sizeLabel(blob.size));
        if (files.length === 1) single = fileFrom(blob, names[index]);
        else entries.push({ name: names[index], data: new Uint8Array(await blob.arrayBuffer()) });
    }
    return {
        file: single ?? (await zipImageEntries(entries, slug)),
        summary: files.length === 1 ? '1 processed image' : files.length + ' processed images',
        details,
    };
}

export async function runImageJob(
    slug: ImageWorkflow,
    files: File[],
    values: DesignValues,
    regions: Region[],
    signal: AbortSignal,
    password: string,
    onStep?: OnImageStep,
): Promise<ImageJob> {
    const [first, overlay] = files;
    signal.throwIfAborted();
    if (slug === 'extract-images') {
        const entries = await embeddedImages(first, password, signal);
        return entries.length
            ? {
                  summary:
                      entries.length +
                      (entries.length === 1 ? ' embedded image' : ' embedded images'),
                  details: entries.map((entry) => entry.name),
                  preview: new File([Uint8Array.from(entries[0].data)], entries[0].name, {
                      type: PNG,
                  }),
                  file: await zipImageEntries(entries, 'embedded-pdf-images'),
              }
            : {
                  summary: 'No embedded images',
                  empty: 'The PDF contains no supported embedded raster images. Vector artwork can be exported with PDF to Images.',
              };
    }
    if (slug === 'gif-maker')
        return {
            file: await createGif(files, values, signal),
            summary: files.length + ' animation frames',
        };
    if (slug === 'gif-frames') {
        const { file, count } = await gifFrames(first, signal);
        return { file, summary: count + ' PNG frames and timing.json' };
    }
    if (slug === 'compare' || slug === 'combine' || slug.startsWith('stitch-')) {
        if (files.length < 2) throw new Error('Choose at least two images.');
        return combineJob(slug, files, values, signal);
    }
    if (slug === 'split') return gridTiles(first, values, signal);
    if (isBatch(slug) || slug === 'watermark' || slug === 'optimize')
        return batchJob(slug, files, values, signal);
    if (slug === 'pixelate-region' && !regions.length)
        return {
            summary: 'Mark an area to pixelate',
            empty: 'Draw a rectangle on the source image or use the area controls.',
        };
    return withPicture(first, async (image) => {
        signal.throwIfAborted();
        if (slug === 'dimensions') {
            const dimensions = imageDimensions(image);
            const report = dimensions.map(({ label, value }) => `${label}: ${value}`).join('\n');
            return {
                preview: first,
                file: new File([report + '\n'], 'image-dimensions.txt', { type: 'text/plain' }),
                summary: image.width + ' × ' + image.height + ' px',
                dimensions,
                report,
            };
        }
        if (slug === 'ico' || slug === 'app-icons')
            return {
                file: await iconFiles(image, slug === 'app-icons', signal),
                preview: first,
                summary:
                    slug === 'app-icons'
                        ? 'iOS and Android icon package'
                        : 'Multi-size ICO · 16–256 px',
            };
        if (IMAGE_MODELS[slug]) return aiImageJob(slug, first, image, values, signal, onStep);
        return drawPhoto(slug, first, image, values, regions, overlay);
    });
}

export async function convertOutput(file: File, format: OutputType) {
    const bitmap = await createImageBitmap(file);
    try {
        return await render(bitmap, bitmap.width, bitmap.height, format, 0.92);
    } finally {
        bitmap.close();
    }
}
