import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import type { PathFile } from '@/lib/file-paths';
import { defineTool, ToolError, type RunContext } from '@/tools/define';
import {
    CUTOUT_NEED,
    DEPTH_NEED,
    FACE_NEED,
    OBJECT_NEED,
    READER_NEED,
    UPSCALE_NEED,
} from '@/tools/images/model-needs';
import { areaAround, NO_ACTION, pickedOf, pickKind } from '@/tools/images/object-edits';
import { findObjects } from '@/tools/images/object-finder';
import { imageJob, imageOptions, picksSchema, reading } from '@/tools/images/options';
import {
    findFaces,
    imagesInPdf,
    pdfToImages,
    rasterised,
    readText,
    svgToPng,
} from '@/tools/images/page-engines';
import {
    altText,
    count,
    objectFacts,
    resultText,
    type ImageResult,
    type MadeFile,
} from '@/tools/images/report';
import { runInWorker } from '@/tools/worker-pool';

export type ImageInput = File | PathFile;

type Values = Record<string, unknown>;
type Run = (files: File[], values: Values, context: RunContext) => Promise<ImageResult>;

const inWorker =
    (id: string): Run =>
    async (files, values, context) =>
        (await runInWorker(
            imageJob(id),
            await Promise.all(files.map(rasterised)),
            values,
            context,
        )) as ImageResult;

export async function openPicture(file: File, context: RunContext): Promise<MadeFile> {
    const drawable = await rasterised(file);
    const bitmap = await createImageBitmap(drawable).catch(() => undefined);
    if (bitmap) {
        const { width, height } = bitmap;
        bitmap.close();
        return { name: file.name, blob: drawable, width, height };
    }
    const [shown] = (await inWorker('open-image')([file], {}, context)).files;
    if (!shown) throw new ToolError('This image can’t be opened', 'Save it as JPG and try again.');
    return shown;
}

export async function saveImages(files: MadeFile[], format: string, context: RunContext) {
    const sources = files.map((file) => new File([file.blob], file.name, { type: file.blob.type }));
    const values = { format, quality: format === 'AVIF' ? 70 : 92, suffix: '' };
    return (await inWorker('save-as')(sources, values, context)).files;
}

const redact: Run = async (files, values, context) => {
    if (values.faces !== true) return inWorker('blur-and-redact')(files, values, context);
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose the photo to hide faces in.');
    const shown = await openPicture(file, context);
    const faces = await findFaces(shown.blob, 'blur-and-redact');
    const marked = Array.isArray(values.regions) ? (values.regions as unknown[]) : [];
    const result = await inWorker('blur-and-redact')(
        [file],
        { ...values, regions: [...marked, ...faces] },
        context,
    );
    const found = faces.length
        ? `${faces.length} face${faces.length === 1 ? '' : 's'} covered`
        : 'No faces found';
    return {
        ...result,
        status: [marked.length ? `${found} and ${marked.length} marked` : found, result.status[1]],
        tone: faces.length ? 'success' : 'warning',
        sections: [
            {
                title: 'Faces',
                facts: [
                    ['Found', String(faces.length)],
                    [
                        'Check',
                        'Look over the picture: small, turned or covered faces can be missed. Mark those by hand.',
                    ],
                ],
            },
            ...result.sections,
        ],
    };
};

const view: Run = async (files, values, context) => {
    const result = await inWorker('image-viewer')(files, values, context);
    if (values.objects !== true) return result;
    const looked: MadeFile[] = [];
    for (const file of result.files) {
        context.signal.throwIfAborted();
        const found = await findObjects(file.blob, file.blob, 'image-viewer', context);
        looked.push({ ...file, found });
        if (result.files.length > 1) context.progress(looked.length, result.files.length);
    }
    const all = looked.flatMap(({ name, found }) => (found ? [{ name, found }] : []));
    const total = all.reduce((sum, { found }) => sum + found.objects.length, 0);
    return {
        ...result,
        files: looked,
        status: [total ? `${count(total, 'object')} found` : 'No objects found', result.status[1]],
        tone: total ? 'success' : 'warning',
        sections: [
            ...all.map(({ name, found }) => ({
                title: all.length > 1 ? `Objects · ${name}` : 'Objects',
                facts: objectFacts(found).length
                    ? objectFacts(found)
                    : [['Found', '0'] as [string, string]],
            })),
            ...result.sections,
        ],
        texts: [
            ...(result.texts ?? []),
            {
                label: 'Objects (.json)',
                name: 'objects.json',
                type: 'application/json',
                content: JSON.stringify(
                    all.map(({ name, found }) => ({ file: name, ...found })),
                    null,
                    2,
                ),
            },
            {
                label: 'Alt text drafts (.txt)',
                name: 'alt-text.txt',
                type: 'text/plain',
                content: all.map(({ name, found }) => `${name}: ${altText(found)}`).join('\n'),
            },
        ],
    };
};

const editPhoto: Run = async (files, values, context) => {
    const action = values.objectAction ?? NO_ACTION;
    const [file] = files;
    if (action === NO_ACTION || !file) return inWorker('photo-editor')(files, values, context);
    const { blob } = await openPicture(file, context);
    const found = await findObjects(file, blob, 'photo-editor', context);
    const list = found[pickKind(action)];
    const picks = picksSchema.catch({}).parse(values.picks);
    const things = pickedOf(found, action, picks).flatMap((index) => list[index] ?? []);
    const marked = Array.isArray(values.regions) && values.regions.length > 0;
    const crop = action === 'Crop to object' && !marked ? { regions: areaAround(things) } : {};
    const result = await inWorker('photo-editor')([file], { ...values, things, ...crop }, context);
    const what = pickKind(action) === 'words' ? 'word' : 'object';
    return {
        ...result,
        found,
        status: [
            things.length
                ? `Edited · ${count(things.length, what)} picked`
                : list.length
                  ? `Pick ${what}s in the side panel`
                  : `No ${what}s found`,
            result.status[1],
        ],
        tone: things.length ? 'success' : 'warning',
    };
};

const toText: Run = async (files, _values, context) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose the image with the text.');
    return readText(await openPicture(file, context), context);
};

const PAGE_RUNS: Record<string, Run> = {
    'blur-and-redact': redact,
    'image-to-text': toText,
    'image-viewer': view,
    'photo-editor': editPhoto,
    'svg-to-png': (files, values) => svgToPng(files, reading(values)),
    'pdf-to-images': (files, values, context) => pdfToImages(files, reading(values), context),
    'extract-pdf-images': (files, values, context) => imagesInPdf(files, reading(values), context),
    'image-to-base64': async (files, values, context) =>
        (await runInWorker(imageJob('image-to-base64'), files, values, context)) as ImageResult,
};

const needsFor = (id: string) => {
    if (id === 'remove-background') return () => [CUTOUT_NEED];
    if (id === 'portrait-background-blur') return () => [DEPTH_NEED];
    if (id === 'upscale-image') return () => [UPSCALE_NEED];
    if (id === 'image-to-text') return () => [READER_NEED];
    if (id === 'image-viewer')
        return (options: Values) => (options.objects === true ? [OBJECT_NEED] : []);
    if (id === 'photo-editor')
        return (options: Values) =>
            (options.objectAction ?? NO_ACTION) === NO_ACTION ? [] : [OBJECT_NEED];
    if (id === 'blur-and-redact')
        return (options: Values) => (options.faces === true ? [FACE_NEED] : []);
    return undefined;
};

const MADE_FILES = ['PNG', 'JPEG', 'WebP', 'AVIF', 'ZIP'];

export const IMAGE_TOOL_IDS = [
    'photo-editor',
    'screenshot-studio',
    'image-cropper',
    'image-rotator',
    'image-flipper',
    'edit-image',
    'add-text-to-image',
    'add-border-and-frame',
    'rounded-corners',
    'circle-crop',
    'image-filters',
    'image-effects',
    'grayscale-image',
    'sepia-filter',
    'invert-colors',
    'duotone-effect',
    'posterize-image',
    'black-and-white-threshold',
    'emboss-effect',
    'edge-detection',
    'photo-to-pencil-sketch',
    'halftone-generator',
    'pixelate-image',
    'colorize-image',
    'vignette',
    'film-grain',
    'blur-image',
    'sharpen-image',
    'gamma-correction',
    'hue-shift',
    'solarize',
    'color-blindness-simulator',
    'browser-mockup',
    'macos-window-frame',
    'windows-window-frame',
    'phone-mockup',
    'laptop-mockup',
    'image-watermark',
    'image-watermark-remover',
    'blur-and-redact',
    'pixelate-area',
    'remove-background',
    'remove-solid-background',
    'remove-white-background',
    'green-screen-remover',
    'signature-extractor',
    'portrait-background-blur',
    'upscale-image',
    'image-to-text',
    'image-color-extractor',
    'image-dimensions',
    'image-viewer',
    'image-compare',
    'exif-viewer',
    'exif-remover',
    'image-compressor',
    'image-converter',
    'image-resizer',
    'image-optimizer',
    'batch-resize',
    'batch-converter',
    'batch-compressor',
    'batch-image-processor',
    'batch-rotate-flip-crop',
    'batch-rotate',
    'batch-crop-to-ratio',
    'jpg-to-png',
    'png-to-jpg',
    'jpg-to-webp',
    'png-to-webp',
    'webp-to-jpg',
    'webp-to-png',
    'avif-to-jpg',
    'avif-to-png',
    'heic-to-jpg',
    'bmp-to-png',
    'gif-to-png',
    'svg-to-png',
    'image-splitter',
    'image-combiner',
    'stitch-screenshots',
    'stitch-images-side-by-side',
    'contact-sheet',
    'gif-maker',
    'gif-frame-extractor',
    'favicon-generator',
    'image-to-ico',
    'app-icon-generator',
    'sprite-sheet-generator',
    'extract-pdf-images',
    'pdf-to-images',
    'images-to-pdf',
    'image-to-ascii-art',
    'image-to-base64',
];

const fileOf = (item: ImageInput) => (item instanceof File ? item : item.file);

export const imageTools = IMAGE_TOOL_IDS.map((id) => {
    const run = PAGE_RUNS[id] ?? inWorker(id);
    return defineTool<ReturnType<typeof imageOptions>, ImageInput[], ImageResult>({
        id,
        description: (DESCRIPTIONS as Record<string, string>)[id] ?? '',
        input: 'files',
        output: 'image',
        options: imageOptions(id),
        run: (input, values, context) => run(input.map(fileOf), values, context),
        summary: (result) => result.status.filter(Boolean),
        downloads: MADE_FILES,
        emailText: resultText,
        effects: 'none',
        runsIn: 'page',
        varies: true,
        ...(needsFor(id) ? { models: needsFor(id) } : {}),
        examples: [],
    });
});

const IDS = new Set(imageTools.map((tool) => tool.id));

export const isImageTool = (id: string) => IDS.has(id);
