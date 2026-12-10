import type { DesignValues } from '@/features/design/specs';
import { runModel, type ModelId, type RawPixels } from '@/features/ai/models';

import { canvasAt, encodeCanvas } from './browser-canvas';
import { sizeLabel, type Picture } from './image';
import type { ImageJob } from './image-jobs';
import { fileFrom } from './image-media';
import type { ImageWorkflow } from './image-workflows';
import { number } from './photo-effects';
import { fitPixels, upscaleTiles } from './upscale-tiles';

/** Image tasks that run an on-device model, and the model each needs. */
export const IMAGE_MODELS: Partial<Record<ImageWorkflow, ModelId>> = {
    cutout: 'cutout',
    upscale: 'upscale',
    'portrait-blur': 'depth',
    ocr: 'ocr',
};
/** Swin2SR takes about 0.3 ms a pixel on one CPU thread: two to three minutes at this size on a laptop. Larger images are reduced to it first. */
export const UPSCALE_MAX_PIXELS = 500_000;

export type OnImageStep = (step: { label: string; done?: number }) => void;

const stem = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'image';

/** Plain model pixels (1, 3 or 4 channels) as an RGBA canvas. */
function canvasOf(px: RawPixels) {
    const { canvas, context } = canvasAt(px.width, px.height);
    const rgba = new Uint8ClampedArray(px.width * px.height * 4);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += px.channels) {
        rgba[i] = px.data[j];
        rgba[i + 1] = px.data[px.channels >= 3 ? j + 1 : j];
        rgba[i + 2] = px.data[px.channels >= 3 ? j + 2 : j];
        rgba[i + 3] = px.channels === 4 ? px.data[j + 3] : 255;
    }
    context.putImageData(new ImageData(rgba, px.width, px.height), 0, 0);
    return { canvas, context };
}

async function png(canvas: HTMLCanvasElement, file: File, slug: string): Promise<ImageJob> {
    const out = fileFrom(await encodeCanvas(canvas, 'image/png'), `${stem(file)}-${slug}.png`);
    canvas.width = 0;
    return {
        file: out,
        summary: `${sizeLabel(out.size)} PNG`,
        allowAlternate: slug !== 'cutout',
    };
}

/** The subject sharp, the rest blurred: the depth map decides what is near. */
function portrait(picture: Picture, depth: RawPixels, values: DesignValues) {
    const { width, height, bitmap } = picture;
    const blur = number(values, 'blur', 14);
    const focus = number(values, 'focus', 50) / 100;

    let lo = 255;
    let hi = 0;
    for (const d of depth.data) {
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
    }
    const cut = lo + (hi - lo) * focus;
    const soft = Math.max(1, (hi - lo) * 0.08);
    const mask = new Uint8ClampedArray(depth.width * depth.height * 4);
    for (let i = 0; i < depth.width * depth.height; i++) {
        // Depth Anything is brighter for nearer pixels: those stay sharp
        const t = Math.min(
            1,
            Math.max(0, (depth.data[i * depth.channels] - (cut - soft)) / (2 * soft)),
        );
        mask[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    const maskCanvas = canvasAt(depth.width, depth.height);
    maskCanvas.context.putImageData(new ImageData(mask, depth.width, depth.height), 0, 0);

    const sharp = canvasAt(width, height);
    sharp.context.drawImage(bitmap, 0, 0);
    sharp.context.globalCompositeOperation = 'destination-in';
    sharp.context.drawImage(maskCanvas.canvas, 0, 0, width, height);

    const out = canvasAt(width, height);
    // Blur a slightly larger copy so the edges don't fade to transparent
    out.context.filter = `blur(${blur}px)`;
    out.context.drawImage(bitmap, -blur, -blur, width + blur * 2, height + blur * 2);
    out.context.filter = 'none';
    out.context.drawImage(sharp.canvas, 0, 0);
    maskCanvas.canvas.width = 0;
    sharp.canvas.width = 0;
    return out.canvas;
}

/** 2× in parts, so any size works, progress is real and Cancel stops between parts. */
async function upscale(
    file: File,
    picture: Picture,
    signal: AbortSignal,
    onStep: OnImageStep,
): Promise<ImageJob> {
    const { width, height } = fitPixels(picture.width, picture.height, UPSCALE_MAX_PIXELS);
    const reduced = width !== picture.width || height !== picture.height;
    const source = canvasAt(width, height);
    source.context.drawImage(picture.bitmap, 0, 0, width, height);
    const out = canvasAt(width * 2, height * 2);
    const tiles = upscaleTiles(width, height);
    try {
        for (const [i, t] of tiles.entries()) {
            signal.throwIfAborted();
            onStep({
                label:
                    tiles.length > 1
                        ? `Upscaling part ${i + 1} of ${tiles.length}`
                        : 'Upscaling 2×',
                done: i / tiles.length,
            });
            const part = canvasAt(t.sw, t.sh);
            part.context.drawImage(source.canvas, t.sx, t.sy, t.sw, t.sh, 0, 0, t.sw, t.sh);
            const blob = await encodeCanvas(part.canvas, 'image/png');
            part.canvas.width = 0;
            const big = canvasOf(await runModel<RawPixels>('upscale', blob)).canvas;
            // The model may pad its output on the right and bottom: take only this part's area
            out.context.drawImage(
                big,
                (t.x - t.sx) * 2,
                (t.y - t.sy) * 2,
                t.w * 2,
                t.h * 2,
                t.x * 2,
                t.y * 2,
                t.w * 2,
                t.h * 2,
            );
            big.width = 0;
        }
    } finally {
        source.canvas.width = 0;
    }
    signal.throwIfAborted();
    onStep({ label: 'Saving the image', done: 1 });
    const job = await png(out.canvas, file, 'upscaled-2x');
    return {
        ...job,
        summary:
            (reduced
                ? `Reduced to ${width} × ${height} first, the largest size upscaled on this device · `
                : '') +
            `${picture.width} × ${picture.height} → ${width * 2} × ${height * 2} px · ${job.summary}`,
    };
}

export async function aiImageJob(
    slug: ImageWorkflow,
    file: File,
    picture: Picture,
    values: DesignValues,
    signal: AbortSignal,
    onStep: OnImageStep = () => {},
): Promise<ImageJob> {
    switch (slug) {
        case 'cutout': {
            const out = await runModel<RawPixels | RawPixels[]>('cutout', file);
            const cut = Array.isArray(out) ? out[0] : out;
            signal.throwIfAborted();
            const job = await png(canvasOf(cut).canvas, file, slug);
            return { ...job, summary: `${cut.width} × ${cut.height} px · ${job.summary}` };
        }
        case 'upscale':
            return upscale(file, picture, signal, onStep);
        case 'portrait-blur': {
            const depth = await runModel<RawPixels>('depth', file);
            signal.throwIfAborted();
            const job = await png(portrait(picture, depth, values), file, slug);
            return { ...job, summary: `${picture.width} × ${picture.height} px · ${job.summary}` };
        }
        case 'ocr': {
            const { readText } = await import('@/features/ai/ocr');
            const { text, confidence } = await readText(file);
            signal.throwIfAborted();
            if (!text)
                return {
                    summary: 'No text found',
                    empty: 'The reader found no English text. Try a sharper image, or crop to the text.',
                };
            const words = text.split(/\s+/).filter(Boolean).length;
            return {
                preview: file,
                file: new File([text + '\n'], `${stem(file)}-text.txt`, { type: 'text/plain' }),
                summary: `${words} ${words === 1 ? 'word' : 'words'} · ${confidence}% confidence`,
                report: text,
            };
        }
        default:
            throw new Error('No model for ' + slug);
    }
}

/** The picture with its background removed (transparent), for pages that draw photos (social images). */
export async function cutOutPicture(picture: Picture): Promise<Picture> {
    const { readPicture } = await import('./image');
    const { canvas, context } = canvasAt(picture.width, picture.height);
    try {
        // through a PNG: SVG sources have no file the model can read
        context.drawImage(picture.bitmap, 0, 0);
        const out = await runModel<RawPixels | RawPixels[]>(
            'cutout',
            await encodeCanvas(canvas, 'image/png'),
        );
        const cut = canvasOf(Array.isArray(out) ? out[0] : out).canvas;
        const png = await encodeCanvas(cut, 'image/png');
        return {
            ...(await readPicture(new File([png], picture.name + '.png'))),
            name: picture.name,
        };
    } finally {
        canvas.width = 0;
    }
}
