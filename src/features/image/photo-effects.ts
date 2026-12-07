import type { DesignValues } from '@/features/design/specs';
import type { Region } from '@/features/security/file-redaction';

import { canvasAt } from './browser-canvas';
import type { Effect } from './image-workflows';

export const number = (values: DesignValues, key: string, fallback = 0) =>
    typeof values[key] === 'number' ? values[key] : fallback;
export const string = (values: DesignValues, key: string, fallback = '') =>
    typeof values[key] === 'string' ? values[key] : fallback;
export const enabled = (values: DesignValues, key: string) => values[key] === 'On';
const mix = (a: number, b: number, fraction: number) => a + (b - a) * fraction;
const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const rgb = (hex: string) =>
    [1, 3, 5].map((from) => Number.parseInt(hex.slice(from, from + 2), 16));
const copy = (source: HTMLCanvasElement) => {
    const result = canvasAt(source.width, source.height);
    result.context.drawImage(source, 0, 0);
    return result;
};

export function looksFilter(look: string) {
    switch (look) {
        case 'Noir':
            return 'grayscale(100%) contrast(145%)';
        case 'Warm':
            return 'sepia(33%) saturate(125%) brightness(105%)';
        case 'Matte':
            return 'contrast(75%) saturate(85%) brightness(108%)';
        case 'Cool':
            return 'sepia(25%) hue-rotate(158deg) saturate(100%)';
        case 'Vintage':
            return 'sepia(65%) contrast(86%) brightness(106%)';
        case 'Punch':
            return 'contrast(127%) saturate(148%)';
        default:
            return '';
    }
}

export function canvasFilter(context: CanvasRenderingContext2D, filter: string) {
    if (!filter) return;
    const snapshot = copy(context.canvas);
    try {
        context.save();
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);
        context.filter = filter;
        context.drawImage(snapshot.canvas, 0, 0);
    } finally {
        context.restore();
        snapshot.canvas.width = 0;
    }
}

export function pixelate(context: CanvasRenderingContext2D, block: number, region?: Region) {
    const { canvas } = context;
    const x = Math.floor((region?.x ?? 0) * canvas.width);
    const y = Math.floor((region?.y ?? 0) * canvas.height);
    const w = Math.min(canvas.width - x, Math.ceil((region?.width ?? 1) * canvas.width));
    const h = Math.min(canvas.height - y, Math.ceil((region?.height ?? 1) * canvas.height));
    if (w < 1 || h < 1) return;
    const preview = canvasAt(Math.max(1, Math.ceil(w / block)), Math.max(1, Math.ceil(h / block)));
    preview.context.drawImage(
        canvas,
        x,
        y,
        w,
        h,
        0,
        0,
        preview.canvas.width,
        preview.canvas.height,
    );
    context.save();
    context.imageSmoothingEnabled = false;
    context.clearRect(x, y, w, h);
    context.drawImage(preview.canvas, x, y, w, h);
    context.restore();
    preview.canvas.width = 0;
}

function convolution(context: CanvasRenderingContext2D, effect: Effect, strength: number) {
    const { width, height } = context.canvas;
    const source = context.getImageData(0, 0, width, height);
    const target = context.createImageData(width, height);
    const pixels = source.data;
    const out = target.data;
    const level = (x: number, y: number) => {
        const i =
            (Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) *
            4;
        return luminance(pixels[i], pixels[i + 1], pixels[i + 2]);
    };
    const sample = (x: number, y: number, channel: number) =>
        pixels[
            (Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) *
                4 +
                channel
        ];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            if (effect === 'sharpen') {
                for (let c = 0; c < 3; c++) {
                    const center = pixels[i + c];
                    const total =
                        sample(x - 1, y, c) +
                        sample(x + 1, y, c) +
                        sample(x, y - 1, c) +
                        sample(x, y + 1, c);
                    out[i + c] = center + (4 * center - total) * strength;
                }
            } else {
                let shade: number;
                if (effect === 'emboss') {
                    shade = 128 + (level(x + 1, y + 1) - level(x - 1, y - 1)) * strength * 2;
                } else {
                    const nw = level(x - 1, y - 1);
                    const sw = level(x - 1, y + 1);
                    const ne = level(x + 1, y - 1);
                    const se = level(x + 1, y + 1);
                    const gx = ne + 2 * level(x + 1, y) + se - nw - 2 * level(x - 1, y) - sw;
                    const gy = sw + 2 * level(x, y + 1) + se - nw - 2 * level(x, y - 1) - ne;
                    const edge = Math.min(255, Math.hypot(gx, gy) * strength);
                    shade = effect === 'sketch' ? 255 - edge : edge;
                }
                out[i] = shade;
                out[i + 1] = shade;
                out[i + 2] = shade;
            }
            out[i + 3] = pixels[i + 3];
        }
    }
    context.putImageData(target, 0, 0);
}

export function applyEffect(
    context: CanvasRenderingContext2D,
    effect: Effect,
    values: DesignValues,
) {
    const strength = number(values, 'strength', 65) / 100;
    const { width, height } = context.canvas;
    if (effect === 'pixelate') return pixelate(context, number(values, 'block', 12));
    if (effect === 'blur')
        return canvasFilter(context, 'blur(' + number(values, 'blur', 6) + 'px)');
    if (effect === 'hue')
        return canvasFilter(context, 'hue-rotate(' + number(values, 'hue', 70) + 'deg)');
    if (effect === 'contrast') return canvasFilter(context, 'contrast(' + (1 + strength) + ')');
    if (effect === 'saturation') return canvasFilter(context, 'saturate(' + (1 + strength) + ')');
    if (effect === 'emboss' || effect === 'edges' || effect === 'sketch' || effect === 'sharpen')
        return convolution(context, effect, strength);
    if (effect === 'halftone') {
        const step = number(values, 'block', 12);
        const small = canvasAt(Math.ceil(width / step), Math.ceil(height / step));
        small.context.drawImage(context.canvas, 0, 0, small.canvas.width, small.canvas.height);
        const pixels = small.context.getImageData(
            0,
            0,
            small.canvas.width,
            small.canvas.height,
        ).data;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.fillStyle = string(values, 'ink', '#172033');
        context.beginPath();
        for (let y = 0; y < small.canvas.height; y++) {
            for (let x = 0; x < small.canvas.width; x++) {
                const i = (y * small.canvas.width + x) * 4;
                const radius =
                    Math.sqrt(1 - luminance(pixels[i], pixels[i + 1], pixels[i + 2]) / 255) *
                    (step / 2) *
                    (pixels[i + 3] / 255);
                if (radius <= 0) continue;
                const cx = (x + 0.5) * step;
                const cy = (y + 0.5) * step;
                context.moveTo(cx + radius, cy);
                context.arc(cx, cy, radius, 0, 2 * Math.PI);
            }
        }
        context.fill();
        small.canvas.width = 0;
        return;
    }
    const image = context.getImageData(0, 0, width, height);
    const data = image.data;
    const cutoff = number(values, 'cutoff', 128);
    const steps = number(values, 'levels', 4) - 1;
    const dark = rgb(string(values, 'dark', '#26134e'));
    const light = rgb(string(values, 'light', '#fbbf24'));
    const tint = rgb(string(values, 'color', '#c05bfb'));
    const gamma = 1 / number(values, 'gamma', 1.4);
    const gammaTable = Array.from({ length: 256 }, (_, index) => 255 * (index / 255) ** gamma);
    let seed = number(values, 'seed', 19) >>> 0;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
        const l = luminance(r, g, b);
        const pixel = i / 4;
        const shading =
            effect === 'vignette'
                ? 1 -
                  strength *
                      Math.min(
                          1,
                          Math.hypot(
                              ((pixel % width) / width - 0.5) * 2,
                              (Math.floor(pixel / width) / height - 0.5) * 2,
                          ) **
                              2 /
                              1.4,
                      )
                : 1;
        let noise = 0;
        if (effect === 'grain') {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            noise = (seed / 4294967296 - 0.5) * strength * 110;
        }
        for (let c = 0; c < 3; c++) {
            const source = data[i + c];
            let result = source;
            switch (effect) {
                case 'grayscale':
                    result = mix(source, l, strength);
                    break;
                case 'sepia': {
                    const value =
                        c === 0
                            ? 0.393 * r + 0.769 * g + 0.189 * b
                            : c === 1
                              ? 0.349 * r + 0.686 * g + 0.168 * b
                              : 0.272 * r + 0.534 * g + 0.131 * b;
                    result = mix(source, Math.min(255, value), strength);
                    break;
                }
                case 'invert':
                    result = mix(source, 255 - source, strength);
                    break;
                case 'duotone':
                    result = mix(dark[c], light[c], l / 255);
                    break;
                case 'colorize':
                    result = mix(source, (tint[c] * l) / 255, strength);
                    break;
                case 'posterize':
                    result = (255 * Math.round((source * steps) / 255)) / steps;
                    break;
                case 'threshold':
                    result = l >= cutoff ? 255 : 0;
                    break;
                case 'solarize':
                    result = source >= cutoff ? 255 - source : source;
                    break;
                case 'gamma':
                    result = gammaTable[source];
                    break;
                case 'vignette':
                    result = source * shading;
                    break;
                case 'grain':
                    result = source + noise;
                    break;
            }
            data[i + c] = result;
        }
    }
    context.putImageData(image, 0, 0);
}

export function removeBackground(
    context: CanvasRenderingContext2D,
    mode: 'remove-background' | 'remove-white' | 'signature' | 'green-screen',
    values: DesignValues,
) {
    const image = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
    const data = image.data;
    const sample = enabled(values, 'sample');
    const key = sample ? [data[0], data[1], data[2]] : rgb(string(values, 'key', '#ffffff'));
    const ink = rgb(string(values, 'ink', '#161616'));
    const tolerance = number(values, 'tolerance', 40);
    const softness = Math.max(1, number(values, 'softness', 35));
    const blue = values.screen === 'Blue';
    const cutoff = number(values, 'cutoff', 210);
    const spill = number(values, 'spill', 75) / 100;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
        if (mode === 'signature') {
            const weight = Math.max(0, 1 - luminance(r, g, b) / cutoff);
            data.set(ink, i);
            data[i + 3] *= weight;
        } else if (mode === 'green-screen') {
            const index = blue ? 2 : 1;
            const other = Math.max(r, blue ? g : b);
            const difference = data[i + index] - other;
            const opacity = 1 - Math.max(0, Math.min(1, (difference - 0.6 * tolerance) / softness));
            data[i + 3] *= opacity;
            data[i + index] -= Math.max(0, difference) * spill * (1 - 0.5 * opacity);
        } else {
            const distance = Math.max(
                Math.abs(r - key[0]),
                Math.abs(g - key[1]),
                Math.abs(b - key[2]),
            );
            data[i + 3] *= Math.max(0, Math.min(1, (distance - tolerance) / softness));
        }
    }
    context.putImageData(image, 0, 0);
}
