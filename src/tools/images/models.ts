import type { ProgressInfo, RawImage } from '@huggingface/transformers';

import { keepLargeFiles } from '@/lib/model-cache';
import { noteRun } from '@/lib/model-runs';
import { ToolError, type RunContext } from '@/tools/define';
import {
    canvasFrom,
    canvasOf,
    copyOf,
    fitsCanvas,
    hasAlpha,
    penOf,
    pixelsOf,
    type Canvas,
} from '@/tools/images/canvas';
import { CUTOUT_MODEL, DEPTH_MODEL, UPSCALE_MODEL } from '@/tools/images/model-needs';
import { blurPixels, clamp } from '@/tools/images/pixels';

type Task = 'background-removal' | 'depth-estimation' | 'image-to-image';
type Device = 'webgpu' | 'wasm';
type Run = (image: RawImage) => Promise<unknown>;
type Model = { task: Task; model: string; dtype: 'q8' | 'fp32'; gpu?: boolean };
type Progress = Pick<RunContext, 'progress'>;
type Ready = { run: Run; device: Device };

const CUTOUT: Model = { task: 'background-removal', model: CUTOUT_MODEL, dtype: 'q8' };
const DEPTH: Model = { task: 'depth-estimation', model: DEPTH_MODEL, dtype: 'q8' };
const UPSCALE: Model = { task: 'image-to-image', model: UPSCALE_MODEL, dtype: 'fp32', gpu: true };

const loaded = new Map<string, Promise<Ready>>();

const hasGpu = async () => {
    const { gpu } = navigator as { gpu?: { requestAdapter: () => Promise<unknown> } };
    return Boolean(await gpu?.requestAdapter().catch(() => null));
};

async function start(
    { task, model, dtype }: Model,
    device: Device,
    context: Progress,
): Promise<Ready> {
    const { env, pipeline } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    keepLargeFiles(env);
    const onnx = env.backends.onnx;
    const version = onnx.versions?.web;
    if (onnx.wasm && version) {
        const build = (await hasGpu()) ? '.asyncify' : '';
        const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${version}/dist/ort-wasm-simd-threaded${build}`;
        onnx.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
    }
    const run = (await pipeline(task, model, {
        dtype,
        device,
        progress_callback: (info: ProgressInfo) => {
            if (info.status === 'progress_total') context.progress(info.loaded, info.total);
        },
    })) as unknown as Run;
    return { run, device };
}

function keep(model: Model, ready: Promise<Ready>) {
    loaded.set(model.model, ready);
    ready.catch(() => loaded.delete(model.model));
    return ready;
}

const onProcessor = (model: Model, context: Progress) => keep(model, start(model, 'wasm', context));

const load = (model: Model, context: Progress) =>
    loaded.get(model.model) ??
    keep(
        model,
        (async () => {
            if (!model.gpu || !(await hasGpu())) return start(model, 'wasm', context);
            return start(model, 'webgpu', context).catch(() => start(model, 'wasm', context));
        })(),
    );

export async function loadImageModel(id: string, progress: RunContext['progress']) {
    const model = [CUTOUT, DEPTH, UPSCALE].find((one) => one.model === id);
    if (model) await load(model, { progress });
}

async function ask(model: Model, canvas: Canvas, context: RunContext, spent: { ms: number }) {
    const { RawImage: Raw } = await import('@huggingface/transformers');
    const image = () => new Raw(pixelsOf(canvas).data, canvas.width, canvas.height, 4);
    const { run, device } = await load(model, context);
    context.signal.throwIfAborted();
    let started = performance.now();
    const out = await run(image()).catch(async (cause: unknown) => {
        if (device === 'wasm') throw cause;
        const slower = await onProcessor(model, context);
        started = performance.now();
        return slower.run(image());
    });
    spent.ms += performance.now() - started;
    const first = (Array.isArray(out) ? out[0] : out) as RawImage | { depth: RawImage };
    return 'depth' in first ? first.depth : first;
}

const answers = new Map<string, WeakMap<Canvas, RawImage>>();

async function askOnce(model: Model, place: string, canvas: Canvas, context: RunContext) {
    const known = answers.get(model.model) ?? new WeakMap<Canvas, RawImage>();
    answers.set(model.model, known);
    const before = known.get(canvas);
    if (before) return before;
    const spent = { ms: 0 };
    const made = await ask(model, canvas, context, spent);
    void noteRun({ model: model.model, place, ...spent });
    known.set(canvas, made);
    return made;
}

function canvasOfRaw(raw: RawImage) {
    const { width, height, channels, data } = raw;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let to = 0, from = 0; to < pixels.length; to += 4, from += channels) {
        pixels[to] = data[from] ?? 0;
        pixels[to + 1] = data[channels >= 3 ? from + 1 : from] ?? 0;
        pixels[to + 2] = data[channels >= 3 ? from + 2 : from] ?? 0;
        pixels[to + 3] = channels === 4 ? (data[from + 3] ?? 0) : 255;
    }
    return canvasFrom({ width, height, data: pixels });
}

export async function cutOutSubject(source: Canvas, context: RunContext): Promise<Canvas> {
    const cut = canvasOfRaw(await askOnce(CUTOUT, 'remove-background', source, context));
    const out = copyOf(source);
    const pen = penOf(out);
    pen.globalCompositeOperation = 'destination-in';
    pen.drawImage(cut, 0, 0, out.width, out.height);
    return out;
}

export async function blurBehind(source: Canvas, blur: number, focus: number, context: RunContext) {
    const depth = await askOnce(DEPTH, 'portrait-background-blur', source, context);
    let low = 255;
    let high = 0;
    for (const value of depth.data) {
        low = Math.min(low, value);
        high = Math.max(high, value);
    }
    const cut = low + (high - low) * focus;
    const soft = Math.max(1, (high - low) * 0.08);
    const mask = new Uint8ClampedArray(depth.width * depth.height * 4);
    for (let at = 0; at < depth.width * depth.height; at++) {
        const near = clamp(((depth.data[at * depth.channels] ?? 0) - cut + soft) / (2 * soft));
        mask[at * 4 + 3] = near * near * (3 - 2 * near) * 255;
    }
    const sharp = copyOf(source);
    const pen = penOf(sharp);
    pen.globalCompositeOperation = 'destination-in';
    pen.drawImage(
        canvasFrom({ width: depth.width, height: depth.height, data: mask }),
        0,
        0,
        sharp.width,
        sharp.height,
    );
    const out = canvasFrom(blurPixels(pixelsOf(source), blur));
    penOf(out).drawImage(sharp, 0, 0);
    return out;
}

const TILE = 256;
const OVERLAP = 16;

export function tilesFor(width: number, height: number) {
    const step = TILE - OVERLAP * 2;
    const starts = (size: number) =>
        Array.from({ length: Math.max(1, Math.ceil(size / step)) }, (_, index) => index * step);
    return starts(height).flatMap((y) =>
        starts(width).map((x) => {
            const left = Math.max(0, x - OVERLAP);
            const top = Math.max(0, y - OVERLAP);
            const w = Math.min(step, width - x);
            const h = Math.min(step, height - y);
            return {
                x,
                y,
                width: w,
                height: h,
                left,
                top,
                wide: Math.min(width, x + w + OVERLAP) - left,
                tall: Math.min(height, y + h + OVERLAP) - top,
            };
        }),
    );
}

export async function doubleSize(source: Canvas, context: RunContext) {
    if (!fitsCanvas(source.width * 2, source.height * 2))
        throw new ToolError(
            'This image is already large',
            `It is ${source.width} × ${source.height} pixels, and twice that is more than a browser can draw. Crop it to the part you need first.`,
            { tool: 'image-cropper' },
        );
    const [out, pen] = canvasOf(source.width * 2, source.height * 2);
    const spent = { ms: 0 };
    const tiles = tilesFor(source.width, source.height);
    let shown = '';
    for (const [index, tile] of tiles.entries()) {
        if (!globalThis.document?.hidden) await new Promise((resolve) => setTimeout(resolve));
        context.signal.throwIfAborted();
        const minutes = Math.ceil(((spent.ms / index) * (tiles.length - index)) / 60_000);
        const label =
            index > 2 && minutes > 1
                ? `Enlarging the image, about ${minutes} minutes left`
                : 'Enlarging the image';
        if (label !== shown) context.stage?.(label);
        shown = label;
        context.progress(index, tiles.length);
        const [part, ink] = canvasOf(tile.wide, tile.tall);
        ink.drawImage(source, -tile.left, -tile.top);
        const big = canvasOfRaw(await ask(UPSCALE, part, context, spent));
        pen.drawImage(
            big,
            (tile.x - tile.left) * 2,
            (tile.y - tile.top) * 2,
            tile.width * 2,
            tile.height * 2,
            tile.x * 2,
            tile.y * 2,
            tile.width * 2,
            tile.height * 2,
        );
    }
    void noteRun({ model: UPSCALE.model, place: 'upscale-image', ...spent });
    if (!hasAlpha(source)) return out;
    const alpha = copyOf(source, out.width, out.height);
    pen.globalCompositeOperation = 'destination-in';
    pen.drawImage(alpha, 0, 0);
    return out;
}

const tiles = tilesFor(500, 300);
console.assert(
    tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0) === 150_000 &&
        tiles.every((tile) => tile.wide <= TILE && tile.tall <= TILE),
    'parts cover the whole image once and fit the model',
);
