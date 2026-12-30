import { ToolError } from '@/tools/define';
import { imageKind } from '@/tools/images/metadata';
import { hexRgb, type Pixels } from '@/tools/images/pixels';

export type Canvas = OffscreenCanvas;
export type Pen = OffscreenCanvasRenderingContext2D;
export type Format = 'PNG' | 'JPEG' | 'WebP' | 'AVIF';

export const MIME: Record<Format, string> = {
    PNG: 'image/png',
    JPEG: 'image/jpeg',
    WebP: 'image/webp',
    AVIF: 'image/avif',
};

export const EXTENSION: Record<Format, string> = {
    PNG: 'png',
    JPEG: 'jpg',
    WebP: 'webp',
    AVIF: 'avif',
};

const MOST_PIXELS = 100_000_000;
const LONGEST_SIDE = 16_384;

export const fitsCanvas = (w: number, h: number) =>
    w <= LONGEST_SIDE && h <= LONGEST_SIDE && w * h <= MOST_PIXELS;

export function canvasOf(width: number, height: number): [Canvas, Pen] {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (!fitsCanvas(w, h))
        throw new ToolError(
            'The result would be too large',
            `It would be ${w} × ${h} pixels. Browsers can draw up to ${LONGEST_SIDE} pixels a side and 100 megapixels. Use a smaller size.`,
        );
    const canvas = new OffscreenCanvas(w, h);
    const pen = canvas.getContext('2d', { willReadFrequently: false });
    if (!pen)
        throw new ToolError(
            'This browser can’t draw images',
            'Close other tabs to free memory, or use a newer browser.',
        );
    pen.imageSmoothingQuality = 'high';
    return [canvas, pen];
}

export const penOf = (canvas: Canvas) => {
    const pen = canvas.getContext('2d');
    if (!pen) throw new ToolError('This browser can’t draw images', 'Use a newer browser.');
    return pen;
};

export function pixelsOf(canvas: Canvas): Pixels {
    const { width, height, data } = penOf(canvas).getImageData(0, 0, canvas.width, canvas.height);
    return { width, height, data };
}

export function canvasFrom({ width, height, data }: Pixels): Canvas {
    const [canvas, pen] = canvasOf(width, height);
    pen.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
    return canvas;
}

export function copyOf(source: Canvas, width = source.width, height = source.height): Canvas {
    let from = source;
    while (from.width > width * 2 && from.height > height * 2) {
        const [half, pen] = canvasOf(from.width / 2, from.height / 2);
        pen.drawImage(from, 0, 0, half.width, half.height);
        from = half;
    }
    const [canvas, pen] = canvasOf(width, height);
    pen.drawImage(from, 0, 0, canvas.width, canvas.height);
    return canvas;
}

type HeifImage = {
    get_width: () => number;
    get_height: () => number;
    display: (target: ImageData, done: (shown: ImageData | null) => void) => void;
    free: () => void;
};
type Heif = {
    HeifDecoder: new () => { decode: (bytes: Uint8Array) => HeifImage[] };
    ready?: Promise<unknown>;
};

let heif: Promise<Heif> | undefined;

const loadHeif = () =>
    (heif ??= import('libheif-js/libheif-wasm/libheif-bundle.mjs').then(async (module) => {
        const library = module.default() as Heif;
        await library.ready;
        return library;
    })).catch((error: unknown) => {
        heif = undefined;
        throw error;
    });

async function decodeHeic(file: Blob): Promise<Canvas> {
    const library = await loadHeif();
    const image = new library.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()))[0];
    if (!image) throw new Error('No picture in the file');
    const target = new ImageData(image.get_width(), image.get_height());
    const shown = await new Promise<ImageData | null>((resolve) => image.display(target, resolve));
    image.free();
    if (!shown) throw new Error('The picture could not be decoded');
    return canvasFrom(shown);
}

export type Opened = { file: File; canvas: Canvas; kind?: string; alpha: boolean };

const kept = new Map<string, Opened>();
const KEPT = 3;
const KEPT_PIXELS = 30_000_000;

const keyOf = (file: File) => `${file.name}|${file.size}|${file.lastModified}|${file.type}`;

export const kindOf = async (file: Blob) =>
    imageKind(new Uint8Array(await file.slice(0, 32).arrayBuffer()));

export async function openImage(file: File): Promise<Opened> {
    const key = keyOf(file);
    const known = file.lastModified ? kept.get(key) : undefined;
    if (known) return known;
    const kind = await kindOf(file);
    let canvas: Canvas;
    try {
        const bitmap = await createImageBitmap(file);
        const [drawn, pen] = canvasOf(bitmap.width, bitmap.height);
        pen.drawImage(bitmap, 0, 0);
        bitmap.close();
        canvas = drawn;
    } catch (error) {
        if (error instanceof ToolError) throw error;
        canvas = await (kind === 'heic' ? decodeHeic(file) : Promise.reject(error as Error)).catch(
            (): never => {
                throw new ToolError(
                    `${file.name} can’t be opened`,
                    kind
                        ? `It looks like a ${kind.toUpperCase()} image, but it is damaged or uses a variant this browser can’t read. Save it again and try the new copy.`
                        : 'It isn’t an image this browser can read. Use JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC.',
                );
            },
        );
    }
    const opened: Opened = {
        file,
        canvas,
        kind,
        alpha: kind !== 'jpeg' && kind !== 'bmp' && hasAlpha(canvas),
    };
    if (canvas.width * canvas.height <= KEPT_PIXELS) {
        kept.set(key, opened);
        const oldest = kept.keys().next().value;
        if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
    }
    return opened;
}

export function hasAlpha(canvas: Canvas) {
    const { data } = pixelsOf(canvas);
    for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return true;
    return false;
}

export function onColor(canvas: Canvas, color: string): Canvas {
    const [flat, pen] = canvasOf(canvas.width, canvas.height);
    pen.fillStyle = color;
    pen.fillRect(0, 0, flat.width, flat.height);
    pen.drawImage(canvas, 0, 0);
    return flat;
}

export async function encode(
    canvas: Canvas,
    format: Format,
    quality = 92,
    background = '#ffffff',
): Promise<Blob> {
    if (format === 'AVIF') {
        const { default: encodeAvif } = await import('@jsquash/avif/encode.js');
        const buffer = await encodeAvif(pixelsOf(canvas) as ImageData, { quality, speed: 8 });
        return new Blob([buffer], { type: MIME.AVIF });
    }
    const drawn = format === 'JPEG' ? onColor(canvas, background) : canvas;
    const blob = await drawn.convertToBlob({ type: MIME[format], quality: quality / 100 });
    if (blob.type !== MIME[format])
        throw new ToolError(
            `This browser can’t save ${format}`,
            'Pick PNG or JPEG, or use a newer Chrome, Edge or Firefox.',
        );
    return blob;
}

export const colorOf = (hex: string, alpha = 1) => {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
