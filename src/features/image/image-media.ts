import type { DesignValues } from '@/features/design/specs';
import { openPdf } from '@/features/pdf/pdf-render';

import { canvasAt, encodeCanvas } from './browser-canvas';
import { ico, readPicture, zip, type Picture } from './image';
import { enabled, number, string } from './photo-effects';

export type ImageEntry = { name: string; data: Uint8Array };
const PNG = 'image/png';
export const fileFrom = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });
export async function zipImageEntries(entries: ImageEntry[], name: string) {
    return fileFrom(await zip(entries), name + '.zip');
}
async function pngEntry(canvas: HTMLCanvasElement, name: string) {
    return { name, data: new Uint8Array(await (await encodeCanvas(canvas, PNG)).arrayBuffer()) };
}

export function releasePicture(picture: Picture) {
    picture.bitmap.close();
    URL.revokeObjectURL(picture.url);
}

export async function withPicture<T>(file: File, run: (picture: Picture) => Promise<T>) {
    const picture = await readPicture(file).catch(() => {
        throw new Error('Could not open ' + file.name + ' as an image.');
    });
    try {
        return await run(picture);
    } finally {
        releasePicture(picture);
    }
}

export async function createGif(files: File[], values: DesignValues, signal: AbortSignal) {
    const [{ encode }, { default: workerUrl }] = await Promise.all([
        import('modern-gif'),
        import('modern-gif/worker?url'),
    ]);
    if (files.length > 80) throw new Error('Choose up to 80 frames.');
    const width = number(values, 'width', 480);
    const height = await withPicture(files[0], async (picture) =>
        Math.max(1, Math.min(1024, Math.round((width * picture.height) / picture.width))),
    );
    if (width * height * files.length > 20_000_000)
        throw new Error('Reduce the GIF width or choose fewer frames.');
    const frames = [];
    const { canvas, context } = canvasAt(width, height);
    try {
        for (const file of files) {
            signal.throwIfAborted();
            frames.push(
                await withPicture(file, async (picture) => {
                    const scale = Math.min(width / picture.width, height / picture.height);
                    const w = picture.width * scale;
                    const h = picture.height * scale;
                    context.fillStyle = string(values, 'background', '#eef2ff');
                    context.fillRect(0, 0, width, height);
                    context.drawImage(picture.bitmap, (width - w) / 2, (height - h) / 2, w, h);
                    return {
                        data: context.getImageData(0, 0, width, height).data,
                        delay: number(values, 'delay', 150),
                    };
                }),
            );
        }
        signal.throwIfAborted();
        const data = await encode({
            width,
            height,
            frames,
            looped: enabled(values, 'loop'),
            loopCount: 0,
            workerUrl,
        });
        return new File([data], 'animation.gif', { type: 'image/gif' });
    } finally {
        canvas.width = 0;
    }
}

export async function gifFrames(file: File, signal: AbortSignal) {
    const [{ decode, decodeFrames }, { default: workerUrl }] = await Promise.all([
        import('modern-gif'),
        import('modern-gif/worker?url'),
    ]);
    const data = await file.arrayBuffer();
    if (!/^GIF8[79]a$/.test(new TextDecoder().decode(data.slice(0, 6))))
        throw new Error('Choose a valid GIF image.');
    const info = decode(data);
    if (!info.frames.length) throw new Error('There are no frames in this GIF.');
    const framePixels = info.frames.reduce(
        (sum, frame) => sum + Math.max(info.width * info.height, frame.width * frame.height),
        0,
    );
    if (info.frames.length > 240 || framePixels > 20_000_000)
        throw new Error('Choose a GIF with up to 240 frames and 20 million total frame pixels.');
    const frames = await decodeFrames(data, { gif: info, workerUrl });
    const entries: ImageEntry[] = [];
    for (const [index, frame] of frames.entries()) {
        signal.throwIfAborted();
        const { canvas, context } = canvasAt(frame.width, frame.height);
        context.putImageData(
            new ImageData(Uint8ClampedArray.from(frame.data), frame.width, frame.height),
            0,
            0,
        );
        entries.push(
            await pngEntry(canvas, 'frame-' + String(index + 1).padStart(3, '0') + '.png'),
        );
        canvas.width = 0;
    }
    entries.push({
        name: 'timing.json',
        data: new TextEncoder().encode(
            JSON.stringify(
                frames.map((frame, index) => ({ file: entries[index].name, delayMs: frame.delay })),
                null,
                2,
            ),
        ),
    });
    return { count: frames.length, file: await zipImageEntries(entries, 'gif-frames') };
}

export async function iconFiles(picture: Picture, app: boolean, signal: AbortSignal) {
    const ios = [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024];
    const android = [
        ['mdpi', 48],
        ['hdpi', 72],
        ['xhdpi', 96],
        ['xxhdpi', 144],
        ['xxxhdpi', 192],
    ] as const;
    const sizes = app
        ? [...new Set([...ios, ...android.map(([, size]) => size), 512])]
        : [16, 24, 32, 48, 64, 128, 256];
    const packed = [];
    const files = new Map<number, Uint8Array>();
    for (const size of sizes) {
        signal.throwIfAborted();
        const { canvas, context } = canvasAt(size, size);
        if (app) {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, size, size);
        }
        const scale = Math.min(size / picture.width, size / picture.height);
        const w = picture.width * scale,
            h = picture.height * scale;
        context.drawImage(picture.bitmap, (size - w) / 2, (size - h) / 2, w, h);
        const data = new Uint8Array(await (await encodeCanvas(canvas, PNG)).arrayBuffer());
        files.set(size, data);
        packed.push({ size, png: data });
        canvas.width = 0;
    }
    if (!app)
        return new File([Uint8Array.from(ico(packed))], 'image.ico', { type: 'image/x-icon' });
    const entries = [
        ...ios.map((size) => ({ name: 'ios/icon-' + size + '.png', data: files.get(size)! })),
        { name: 'ios/AppIcon.appiconset/icon-1024.png', data: files.get(1024)! },
        {
            name: 'ios/AppIcon.appiconset/Contents.json',
            data: new TextEncoder().encode(
                JSON.stringify(
                    {
                        images: [
                            {
                                filename: 'icon-1024.png',
                                idiom: 'universal',
                                platform: 'ios',
                                size: '1024x1024',
                            },
                        ],
                        info: { author: 'xcode', version: 1 },
                    },
                    null,
                    2,
                ),
            ),
        },
        ...android.map(([density, size]) => ({
            name: 'android/mipmap-' + density + '/ic_launcher.png',
            data: files.get(size)!,
        })),
        { name: 'android/play-store-512.png', data: files.get(512)! },
    ];
    return zipImageEntries(entries, 'app-icons');
}

interface PdfRaster {
    width: number;
    height: number;
    kind?: number;
    bitmap?: ImageBitmap;
    data?: Uint8Array | Uint8ClampedArray;
}

interface PdfImageStore {
    has: (id: string) => boolean;
    get: (id: string, received?: (image: PdfRaster | null) => void) => PdfRaster | null;
}

function readPdfImage(store: PdfImageStore, id: string, signal: AbortSignal) {
    if (store.has(id)) return Promise.resolve(store.get(id));
    // PDF.js publishes the page's instructions before finishing its image decodes.
    return new Promise<PdfRaster | null>((resolve, reject) => {
        signal.throwIfAborted();
        const finish = () => {
            window.clearTimeout(timer);
            signal.removeEventListener('abort', abort);
        };
        const abort = () => {
            finish();
            reject(signal.reason);
        };
        const timer = window.setTimeout(() => {
            finish();
            reject(new Error('A PDF image did not finish decoding.'));
        }, 10_000);
        signal.addEventListener('abort', abort, { once: true });
        store.get(id, (image) => {
            finish();
            resolve(image);
        });
    });
}

function pdfRasterCanvas(
    source: PdfRaster,
    kinds: { GRAYSCALE_1BPP: number; RGB_24BPP: number; RGBA_32BPP: number },
) {
    if (!source.bitmap && !source.data) return;
    if (!source.width || !source.height || source.width * source.height > 20_000_000) return;
    const { canvas, context } = canvasAt(source.width, source.height);
    if (source.bitmap) {
        context.drawImage(source.bitmap, 0, 0);
        return canvas;
    }
    const input = source.data!;
    const image = context.createImageData(source.width, source.height);
    if (source.kind === kinds.RGBA_32BPP && input.length === image.data.length)
        image.data.set(input);
    else if (source.kind === kinds.RGB_24BPP && input.length === source.width * source.height * 3) {
        for (let i = 0, j = 0; j < image.data.length; i += 3, j += 4) {
            image.data[j] = input[i];
            image.data[j + 1] = input[i + 1];
            image.data[j + 2] = input[i + 2];
            image.data[j + 3] = 255;
        }
    } else if (source.kind === kinds.GRAYSCALE_1BPP) {
        const stride = Math.ceil(source.width / 8);
        if (input.length !== stride * source.height) return;
        for (let y = 0; y < source.height; y++) {
            for (let x = 0; x < source.width; x++) {
                const i = (y * source.width + x) * 4;
                const shade = input[y * stride + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0;
                image.data[i] = shade;
                image.data[i + 1] = shade;
                image.data[i + 2] = shade;
                image.data[i + 3] = 255;
            }
        }
    } else return;
    context.putImageData(image, 0, 0);
    return canvas;
}

export async function embeddedImages(file: File, password: string, signal: AbortSignal) {
    const [{ OPS, ImageKind }, pdf] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        file.arrayBuffer().then((bytes) => openPdf(new Uint8Array(bytes), password || undefined)),
    ]);
    const entries: ImageEntry[] = [];
    const global = new Set<string>();
    let bytes = 0;
    try {
        if (pdf.numPages > 100) throw new Error('Choose a PDF with no more than 100 pages.');
        for (let index = 1; index <= pdf.numPages; index++) {
            signal.throwIfAborted();
            const page = await pdf.getPage(index);
            const ops = await page.getOperatorList();
            const local = new Set<string>();
            let count = 0;
            for (const [i, op] of ops.fnArray.entries()) {
                signal.throwIfAborted();
                const [value] = ops.argsArray[i] ?? [];
                let source: PdfRaster | null | undefined;
                if (op === OPS.paintImageXObject || op === OPS.paintImageXObjectRepeat) {
                    if (typeof value !== 'string') continue;
                    const shared = value.startsWith('g_');
                    const seen = shared ? global : local;
                    if (seen.has(value)) continue;
                    seen.add(value);
                    const store = shared ? page.commonObjs : page.objs;
                    source = await readPdfImage(store, value, signal);
                } else if (op === OPS.paintInlineImageXObject) source = value as PdfRaster;
                if (!source) continue;
                const canvas = pdfRasterCanvas(source, ImageKind);
                if (!canvas) continue;
                const output = await pngEntry(
                    canvas,
                    'page-' + index + '-image-' + ++count + '.png',
                );
                canvas.width = 0;
                entries.push(output);
                bytes += output.data.length;
                if (entries.length >= 250 || bytes > 100 * 1024 * 1024)
                    throw new Error(
                        'The embedded images exceed the export limit of 249 files or 100 MB.',
                    );
            }
            page.cleanup();
        }
    } finally {
        await pdf.loadingTask.destroy();
    }
    return entries;
}
