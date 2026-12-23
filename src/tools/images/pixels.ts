export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Rgb = [number, number, number];
type Shade = (color: Float32Array, x: number, y: number) => void;

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

const smooth = (value: number) => {
    const at = clamp(value);
    return at * at * (3 - 2 * at);
};

export function hexRgb(hex: string): Rgb {
    const full = hex.replace('#', '').trim();
    const long = full.length === 3 ? [...full].map((digit) => digit + digit).join('') : full;
    const value = Number.parseInt(long.slice(0, 6), 16);
    return Number.isFinite(value) && long.length >= 6
        ? [(value >> 16) & 255, (value >> 8) & 255, value & 255]
        : [0, 0, 0];
}

export const rgbHex = ([r, g, b]: Rgb) =>
    `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;

export function rgbHsl([r, g, b]: Rgb): Rgb {
    const [red, green, blue] = [r / 255, g / 255, b / 255];
    const high = Math.max(red, green, blue);
    const low = Math.min(red, green, blue);
    const span = high - low;
    const light = (high + low) / 2;
    if (!span) return [0, 0, light * 100];
    const hue =
        high === red
            ? ((green - blue) / span + 6) % 6
            : high === green
              ? (blue - red) / span + 2
              : (red - green) / span + 4;
    return [hue * 60, (span / (1 - Math.abs(2 * light - 1))) * 100, light * 100];
}

export function colorText(color: Rgb, as: string) {
    if (as === 'RGB') return `rgb(${color.map(Math.round).join(', ')})`;
    if (as !== 'HSL') return rgbHex(color);
    const [h, s, l] = rgbHsl(color).map(Math.round);
    return `hsl(${h}, ${s}%, ${l}%)`;
}

export function shade({ width, height, data }: Pixels, change: Shade, strength = 1): Pixels {
    const out = new Uint8ClampedArray(data.length);
    const color = new Float32Array(3);
    for (let y = 0, at = 0; y < height; y++)
        for (let x = 0; x < width; x++, at += 4) {
            const r = data[at] ?? 0;
            const g = data[at + 1] ?? 0;
            const b = data[at + 2] ?? 0;
            color[0] = r;
            color[1] = g;
            color[2] = b;
            change(color, x, y);
            out[at] = mix(r, color[0] ?? 0, strength);
            out[at + 1] = mix(g, color[1] ?? 0, strength);
            out[at + 2] = mix(b, color[2] ?? 0, strength);
            out[at + 3] = data[at + 3] ?? 0;
        }
    return { width, height, data: out };
}

function boxPass(
    from: Float32Array,
    to: Float32Array,
    count: number,
    lines: number,
    step: number,
    jump: number,
    radius: number,
) {
    const size = radius * 2 + 1;
    for (let line = 0; line < lines; line++) {
        const start = line * jump;
        const last = start + (count - 1) * step;
        for (let channel = 0; channel < 4; channel++) {
            const first = from[start + channel] ?? 0;
            const end = from[last + channel] ?? 0;
            let sum = first * (radius + 1);
            for (let at = 1; at <= radius; at++)
                sum += from[start + Math.min(at, count - 1) * step + channel] ?? 0;
            for (let at = 0; at < count; at++) {
                to[start + at * step + channel] = sum / size;
                const next = at + radius + 1;
                const past = at - radius;
                sum += next < count ? (from[start + next * step + channel] ?? 0) : end;
                sum -= past > 0 ? (from[start + past * step + channel] ?? 0) : first;
            }
        }
    }
}

export function blurPixels({ width, height, data }: Pixels, radius: number): Pixels {
    const sigma = Math.max(0.1, radius);
    const box = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    const from = new Float32Array(data.length);
    const to = new Float32Array(data.length);
    for (let at = 0; at < data.length; at += 4) {
        const alpha = (data[at + 3] ?? 0) / 255;
        from[at] = (data[at] ?? 0) * alpha;
        from[at + 1] = (data[at + 1] ?? 0) * alpha;
        from[at + 2] = (data[at + 2] ?? 0) * alpha;
        from[at + 3] = data[at + 3] ?? 0;
    }
    for (let pass = 0; pass < 3; pass++) {
        boxPass(from, to, width, height, 4, width * 4, box);
        boxPass(to, from, height, width, width * 4, 4, box);
    }
    const out = new Uint8ClampedArray(data.length);
    for (let at = 0; at < out.length; at += 4) {
        const alpha = (from[at + 3] ?? 0) / 255;
        out[at] = alpha ? (from[at] ?? 0) / alpha : 0;
        out[at + 1] = alpha ? (from[at + 1] ?? 0) / alpha : 0;
        out[at + 2] = alpha ? (from[at + 2] ?? 0) / alpha : 0;
        out[at + 3] = from[at + 3] ?? 0;
    }
    return { width, height, data: out };
}

function against(source: Pixels, other: Pixels, blend: (a: number, b: number) => number): Pixels {
    const out = new Uint8ClampedArray(source.data);
    for (let at = 0; at < out.length; at++)
        if (at % 4 !== 3) out[at] = blend(source.data[at] ?? 0, other.data[at] ?? 0);
    return { ...source, data: out };
}

export const sharpen = (source: Pixels, amount: number) =>
    against(source, blurPixels(source, 1.2), (a, b) => a + (a - b) * amount * 2);

function kernel(source: Pixels, weights: number[], bias: number, gray: boolean): Pixels {
    const { width, height, data } = source;
    const out = new Uint8ClampedArray(data.length);
    const at = (x: number, y: number) =>
        (clamp(y, 0, height - 1) * width + clamp(x, 0, width - 1)) * 4;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const sum = [bias, bias, bias];
            for (let cell = 0; cell < 9; cell++) {
                const weight = weights[cell] ?? 0;
                if (!weight) continue;
                const from = at(x + (cell % 3) - 1, y + Math.floor(cell / 3) - 1);
                for (let channel = 0; channel < 3; channel++)
                    sum[channel] = (sum[channel] ?? 0) + (data[from + channel] ?? 0) * weight;
            }
            const to = at(x, y);
            const flat = gray ? luma(sum[0] ?? 0, sum[1] ?? 0, sum[2] ?? 0) : 0;
            for (let channel = 0; channel < 3; channel++)
                out[to + channel] = gray ? flat : (sum[channel] ?? 0);
            out[to + 3] = data[to + 3] ?? 0;
        }
    return { width, height, data: out };
}

function blend(source: Pixels, changed: Pixels, strength: number) {
    return strength >= 1 ? changed : against(source, changed, (a, b) => mix(a, b, strength));
}

function edges(source: Pixels) {
    const across = kernel(source, [-1, 0, 1, -2, 0, 2, -1, 0, 1], 128, true);
    const down = kernel(source, [-1, -2, -1, 0, 0, 0, 1, 2, 1], 128, true);
    return against(across, down, (a, b) => Math.hypot(a - 128, b - 128) * 1.6);
}

function sketch(source: Pixels, line: number) {
    const gray = shade(source, (color) => {
        color.fill(luma(color[0] ?? 0, color[1] ?? 0, color[2] ?? 0));
    });
    const inverted = shade(gray, (color) => {
        color.fill(255 - (color[0] ?? 0));
    });
    const radius = Math.max(1.5, (Math.min(source.width, source.height) / 220) * (0.6 + line));
    const dodged = against(gray, blurPixels(inverted, radius), (a, b) =>
        b >= 254 ? 255 : (a * 255) / (255 - b),
    );
    return shade(dodged, (color) => {
        color.fill(255 * Math.pow((color[0] ?? 0) / 255, 0.6 + line * 3.4));
    });
}

function cells(source: Pixels, size: number, paint: (average: Rgb, alpha: number) => Shade) {
    const { width, height, data } = source;
    const out = new Uint8ClampedArray(data.length);
    const color = new Float32Array(3);
    for (let top = 0; top < height; top += size)
        for (let left = 0; left < width; left += size) {
            const right = Math.min(width, left + size);
            const bottom = Math.min(height, top + size);
            const sum = [0, 0, 0, 0];
            for (let y = top; y < bottom; y++)
                for (let x = left; x < right; x++) {
                    const at = (y * width + x) * 4;
                    const alpha = data[at + 3] ?? 0;
                    for (let channel = 0; channel < 3; channel++)
                        sum[channel] = (sum[channel] ?? 0) + (data[at + channel] ?? 0) * alpha;
                    sum[3] = (sum[3] ?? 0) + alpha;
                }
            const weight = sum[3] || 1;
            const alpha = (sum[3] ?? 0) / ((right - left) * (bottom - top));
            const average: Rgb = [
                (sum[0] ?? 0) / weight,
                (sum[1] ?? 0) / weight,
                (sum[2] ?? 0) / weight,
            ];
            const draw = paint(average, alpha);
            for (let y = top; y < bottom; y++)
                for (let x = left; x < right; x++) {
                    const at = (y * width + x) * 4;
                    draw(color, x - left, y - top);
                    out[at] = color[0] ?? 0;
                    out[at + 1] = color[1] ?? 0;
                    out[at + 2] = color[2] ?? 0;
                    out[at + 3] = alpha;
                }
        }
    return { width, height, data: out };
}

export const pixelate = (source: Pixels, size: number) =>
    cells(source, Math.max(1, Math.round(size)), (average) => (color) => color.set(average));

const halftone = (source: Pixels, size: number, ink: Rgb) =>
    cells(source, Math.max(2, Math.round(size)), (average) => {
        const dark = 1 - luma(...average) / 255;
        const radius = Math.sqrt(dark / Math.PI) * size * 1.12;
        const middle = (size - 1) / 2;
        return (color, x, y) => {
            const cover = clamp(radius - Math.hypot(x - middle, y - middle) + 0.5);
            for (let channel = 0; channel < 3; channel++)
                color[channel] = mix(255, ink[channel] ?? 0, cover);
        };
    });

const noise = (seed: number, at: number) => {
    let value = Math.imul(at ^ (seed * 2654435761), 1597334677);
    value = Math.imul(value ^ (value >>> 15), 2246822507);
    return ((value ^ (value >>> 13)) >>> 0) / 4294967296;
};

const grain = (source: Pixels, amount: number, seed: number) =>
    shade(source, (color, x, y) => {
        const shift = (noise(seed, y * source.width + x) - 0.5) * amount * 2.2;
        for (let channel = 0; channel < 3; channel++)
            color[channel] = (color[channel] ?? 0) + shift;
    });

function vignette(source: Pixels, amount: number, clear: number) {
    const { width, height } = source;
    return shade(source, (color, x, y) => {
        const far = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5) / Math.SQRT1_2;
        const fall = smooth((far - clear * 0.7) / Math.max(0.05, 1 - clear * 0.7));
        const to = amount > 0 ? 0 : 255;
        for (let channel = 0; channel < 3; channel++)
            color[channel] = mix(color[channel] ?? 0, to, fall * Math.abs(amount) * 0.9);
    });
}

const saturate = (color: Float32Array, amount: number) => {
    const gray = luma(color[0] ?? 0, color[1] ?? 0, color[2] ?? 0);
    for (let channel = 0; channel < 3; channel++)
        color[channel] = mix(gray, color[channel] ?? 0, amount);
};

const contrast = (value: number, amount: number) =>
    (value - 128) * (amount < 0 ? 1 + amount : 1 + amount * 1.6) + 128;

function rotateHue(source: Pixels, degrees: number) {
    const angle = (degrees * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const third = (1 - cos) / 3;
    const side = Math.sqrt(1 / 3) * sin;
    return shade(source, (color) => {
        const [r = 0, g = 0, b = 0] = color;
        color[0] = r * (cos + third) + g * (third - side) + b * (third + side);
        color[1] = r * (third + side) + g * (cos + third) + b * (third - side);
        color[2] = r * (third - side) + g * (third + side) + b * (cos + third);
    });
}

function sepia(color: Float32Array) {
    const [r = 0, g = 0, b = 0] = color;
    color[0] = 0.393 * r + 0.769 * g + 0.189 * b;
    color[1] = 0.349 * r + 0.686 * g + 0.168 * b;
    color[2] = 0.272 * r + 0.534 * g + 0.131 * b;
}

const between = (color: Float32Array, dark: Rgb, light: Rgb) => {
    const at = luma(color[0] ?? 0, color[1] ?? 0, color[2] ?? 0) / 255;
    for (let channel = 0; channel < 3; channel++)
        color[channel] = mix(dark[channel] ?? 0, light[channel] ?? 0, at);
};

const eachChannel = (change: (value: number) => number): Shade => {
    const table = Float32Array.from({ length: 256 }, (_, value) => change(value));
    return (color) => {
        for (let channel = 0; channel < 3; channel++)
            color[channel] = table[Math.round(color[channel] ?? 0)] ?? 0;
    };
};

export type EffectOptions = {
    dark: string;
    light: string;
    levels: number;
    cutoff: number;
    block: number;
    ink: string;
    line: number;
    color: string;
    size: number;
    amount: number;
    seed: number;
    blur: number;
    gamma: number;
    hue: number;
    level: number;
    strength: number;
};

export function applyEffect(source: Pixels, effect: string, o: EffectOptions): Pixels {
    const strength = o.strength / 100;
    const flat = (change: Shade) => shade(source, change, strength);
    switch (effect) {
        case 'grayscale':
            return flat((color) => saturate(color, 0));
        case 'sepia':
            return flat(sepia);
        case 'invert':
            return flat(eachChannel((value) => 255 - value));
        case 'duotone': {
            const dark = hexRgb(o.dark);
            const light = hexRgb(o.light);
            return flat((color) => between(color, dark, light));
        }
        case 'posterize': {
            const steps = Math.max(2, Math.round(o.levels)) - 1;
            return flat(eachChannel((value) => (Math.round((value / 255) * steps) / steps) * 255));
        }
        case 'threshold':
            return flat((color) =>
                color.fill(luma(color[0] ?? 0, color[1] ?? 0, color[2] ?? 0) >= o.cutoff ? 255 : 0),
            );
        case 'solarize':
            return flat(eachChannel((value) => (value > o.cutoff ? 255 - value : value)));
        case 'gamma':
            return flat(eachChannel((value) => 255 * Math.pow(value / 255, 1 / o.gamma)));
        case 'colorize': {
            const tint = hexRgb(o.color);
            return flat((color) => {
                const at = luma(color[0] ?? 0, color[1] ?? 0, color[2] ?? 0) / 255;
                for (let channel = 0; channel < 3; channel++) {
                    const tone = tint[channel] ?? 0;
                    color[channel] = at < 0.5 ? tone * at * 2 : mix(tone, 255, at * 2 - 1);
                }
            });
        }
        case 'contrast':
            return flat(eachChannel((value) => contrast(value, o.level / 100)));
        case 'saturation':
            return flat((color) => saturate(color, 1 + o.level / 50));
        case 'warmth':
            return flat((color) => {
                color[0] = (color[0] ?? 0) + o.level * 0.5;
                color[2] = (color[2] ?? 0) - o.level * 0.5;
            });
        case 'emboss':
            return blend(
                source,
                kernel(source, [-2, -1, 0, -1, 0, 1, 0, 1, 2], 128, true),
                strength,
            );
        case 'edges':
            return blend(source, edges(source), strength);
        case 'sketch':
            return blend(source, sketch(source, o.line / 100), strength);
        case 'halftone':
            return blend(source, halftone(source, o.block, hexRgb(o.ink)), strength);
        case 'pixelate':
            return blend(source, pixelate(source, o.block), strength);
        case 'vignette':
            return vignette(source, strength, o.size / 100);
        case 'grain':
            return blend(source, grain(source, o.amount, o.seed), strength);
        case 'blur':
            return blend(source, blurPixels(source, o.blur), strength);
        case 'sharpen':
            return sharpen(source, strength);
        case 'hue':
            return blend(source, rotateHue(source, o.hue), strength);
        default:
            return source;
    }
}

export type Adjustments = Record<
    | 'exposure'
    | 'brightness'
    | 'contrast'
    | 'highlights'
    | 'shadows'
    | 'saturation'
    | 'vibrance'
    | 'temperature'
    | 'tint'
    | 'sharpness'
    | 'blur'
    | 'vignette'
    | 'grain',
    number
>;

export function adjust(source: Pixels, a: Adjustments): Pixels {
    let out = source;
    const tone = a.exposure || a.brightness || a.contrast || a.highlights || a.shadows;
    if (tone || a.saturation || a.vibrance || a.temperature || a.tint) {
        const lift = 2 ** (a.exposure / 50);
        const curve = eachChannel((value) => {
            let next = value * lift + a.brightness * 0.8;
            next = contrast(next, a.contrast / 100);
            const at = clamp(next / 255);
            return next + a.shadows * 0.7 * (1 - at) ** 2 * at * 4 + a.highlights * 0.7 * at ** 2;
        });
        out = shade(out, (color) => {
            if (tone) {
                curve(color, 0, 0);
            }
            color[0] = (color[0] ?? 0) + a.temperature * 0.4 + a.tint * 0.15;
            color[1] = (color[1] ?? 0) - a.tint * 0.3;
            color[2] = (color[2] ?? 0) - a.temperature * 0.4 + a.tint * 0.15;
            if (!a.saturation && !a.vibrance) return;
            const [r = 0, g = 0, b = 0] = color;
            const dull = 1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
            saturate(color, Math.max(0, 1 + a.saturation / 100 + (a.vibrance / 100) * dull));
        });
    }
    if (a.blur) out = blurPixels(out, a.blur / 4);
    if (a.sharpness) out = sharpen(out, a.sharpness / 100);
    if (a.vignette) out = vignette(out, a.vignette / 100, 0.45);
    if (a.grain) out = grain(out, a.grain * 0.7, 19);
    return out;
}

const LOOKS: Record<string, Partial<Adjustments> & { gray?: boolean; sepia?: number }> = {
    noir: { gray: true, contrast: 45, vignette: 35 },
    mono: { gray: true },
    sepia: { sepia: 1 },
    warm: { temperature: 28, saturation: 8, brightness: 4 },
    cool: { temperature: -28, saturation: 4 },
    vintage: { sepia: 0.45, contrast: -14, brightness: 6, vignette: 25, grain: 14 },
    fade: { contrast: -28, brightness: 14, saturation: -22 },
    matte: { contrast: -18, shadows: 45, saturation: -12 },
    punch: { contrast: 22, saturation: 34, vibrance: 20 },
    cinematic: { contrast: 18, temperature: 12, tint: -14, saturation: -8, vignette: 22 },
    dramatic: { contrast: 48, shadows: -14, highlights: 12, saturation: -18, sharpness: 25 },
    film: { contrast: 8, shadows: 26, temperature: 8, saturation: -8, grain: 22 },
};

export const noAdjustments: Adjustments = {
    exposure: 0,
    brightness: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    saturation: 0,
    vibrance: 0,
    temperature: 0,
    tint: 0,
    sharpness: 0,
    blur: 0,
    vignette: 0,
    grain: 0,
};

export function applyLook(source: Pixels, name: string, strength: number): Pixels {
    const look = LOOKS[name.toLowerCase()];
    if (!look || !strength) return source;
    const tinted = look.gray
        ? shade(source, (color) => saturate(color, 0))
        : look.sepia
          ? shade(source, sepia, look.sepia)
          : source;
    return blend(source, adjust(tinted, { ...noAdjustments, ...look }), strength);
}

const VISION: Record<string, number[]> = {
    protanopia: [
        0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
    ],
    deuteranopia: [
        0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
    ],
    tritanopia: [
        1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
    ],
    achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};

const toLinear = Float32Array.from({ length: 256 }, (_, value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
});

const fromLinear = (value: number) => {
    const part = clamp(value);
    return 255 * (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055);
};

export function seenAs(vision: string): Shade {
    const matrix = VISION[vision] ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
    return (color) => {
        const parts = [0, 1, 2].map((channel) => toLinear[Math.round(color[channel] ?? 0)] ?? 0);
        for (let row = 0; row < 3; row++)
            color[row] = fromLinear(
                parts.reduce(
                    (sum, part, column) => sum + part * (matrix[row * 3 + column] ?? 0),
                    0,
                ),
            );
    };
}

export function borderColor({ width, height, data }: Pixels): Rgb {
    const counts = new Map<number, [number, number, number, number]>();
    const add = (x: number, y: number) => {
        const at = (y * width + x) * 4;
        if ((data[at + 3] ?? 0) < 128) return;
        const [r = 0, g = 0, b = 0] = data.subarray(at, at + 3);
        const bucket = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const sum = counts.get(bucket) ?? [0, 0, 0, 0];
        counts.set(bucket, [sum[0] + r, sum[1] + g, sum[2] + b, sum[3] + 1]);
    };
    for (let x = 0; x < width; x++) {
        add(x, 0);
        add(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
        add(0, y);
        add(width - 1, y);
    }
    const best = [...counts.values()].sort((a, b) => b[3] - a[3])[0];
    return best ? [best[0] / best[3], best[1] / best[3], best[2] / best[3]] : [255, 255, 255];
}

export type KeyOptions = {
    key: Rgb;
    tolerance: number;
    softness: number;
    edgesOnly: boolean;
    fringe: boolean;
};

export function removeColor(source: Pixels, o: KeyOptions): Pixels {
    const { width, height, data } = source;
    const [kr, kg, kb] = o.key;
    const count = width * height;
    const away = new Float32Array(count);
    for (let at = 0; at < count; at++)
        away[at] =
            Math.hypot(
                (data[at * 4] ?? 0) - kr,
                (data[at * 4 + 1] ?? 0) - kg,
                (data[at * 4 + 2] ?? 0) - kb,
            ) / 441.673;
    const soft = Math.max(0.002, o.softness);
    const reach = o.tolerance + soft;
    const open = new Uint8Array(count);
    if (o.edgesOnly) {
        const queue = new Int32Array(count);
        let tail = 0;
        const visit = (at: number) => {
            if (open[at] || (away[at] ?? 1) > reach) return;
            open[at] = 1;
            if ((away[at] ?? 1) <= o.tolerance) queue[tail++] = at;
        };
        for (let x = 0; x < width; x++) {
            visit(x);
            visit((height - 1) * width + x);
        }
        for (let y = 0; y < height; y++) {
            visit(y * width);
            visit(y * width + width - 1);
        }
        for (let head = 0; head < tail; head++) {
            const at = queue[head] ?? 0;
            const x = at % width;
            if (x > 0) visit(at - 1);
            if (x < width - 1) visit(at + 1);
            if (at >= width) visit(at - width);
            if (at < count - width) visit(at + width);
        }
    } else open.fill(1);
    const out = new Uint8ClampedArray(data);
    for (let at = 0; at < count; at++) {
        if (!open[at]) continue;
        const keep = clamp(((away[at] ?? 1) - o.tolerance) / soft);
        if (keep >= 1) continue;
        const to = at * 4;
        out[to + 3] = (data[to + 3] ?? 0) * keep;
        if (o.fringe && keep > 0)
            for (let channel = 0; channel < 3; channel++)
                out[to + channel] =
                    ((data[to + channel] ?? 0) - (1 - keep) * (o.key[channel] ?? 0)) / keep;
    }
    return { width, height, data: out };
}

export function removeScreen(
    source: Pixels,
    o: { blue: boolean; tolerance: number; softness: number; spill: number },
): Pixels {
    const out = new Uint8ClampedArray(source.data);
    const main = o.blue ? 2 : 1;
    const other = o.blue ? 1 : 2;
    const cutoff = 0.6 * (1 - o.tolerance);
    const soft = Math.max(0.01, o.softness);
    for (let at = 0; at < out.length; at += 4) {
        const screen = out[at + main] ?? 0;
        const rest = Math.max(out[at] ?? 0, out[at + other] ?? 0);
        const excess = screen > 24 ? (screen - rest) / screen : 0;
        out[at + 3] = (out[at + 3] ?? 0) * clamp(1 - (excess - cutoff + soft) / soft);
        if (screen > rest) out[at + main] = mix(screen, rest, o.spill);
    }
    return { ...source, data: out };
}

export function liftInk(
    source: Pixels,
    o: { cutoff: number; softness: number; ink?: Rgb },
): Pixels {
    const paper = blurPixels(source, Math.max(8, Math.min(source.width, source.height) / 8));
    const out = new Uint8ClampedArray(source.data);
    const soft = Math.max(0.01, o.softness);
    for (let at = 0; at < out.length; at += 4) {
        const own = luma(out[at] ?? 0, out[at + 1] ?? 0, out[at + 2] ?? 0);
        const around = luma(paper.data[at] ?? 0, paper.data[at + 1] ?? 0, paper.data[at + 2] ?? 0);
        const share = own / Math.max(1, around);
        out[at + 3] = (out[at + 3] ?? 0) * clamp((o.cutoff - share) / soft);
        if (o.ink) out.set(o.ink, at);
    }
    return { ...source, data: out };
}

export type Swatch = { color: Rgb; share: number };

export function palette({ data }: Pixels, count: number): Swatch[] {
    const step = Math.max(1, Math.floor(data.length / 4 / 60_000)) * 4;
    const all: Rgb[] = [];
    for (let at = 0; at < data.length; at += step)
        if ((data[at + 3] ?? 0) >= 128)
            all.push([data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]);
    if (!all.length) return [];
    const spread = (list: Rgb[]) => {
        const spans = [0, 1, 2].map((channel) => {
            let low = 255;
            let high = 0;
            for (const color of list) {
                const value = color[channel] ?? 0;
                low = Math.min(low, value);
                high = Math.max(high, value);
            }
            return high - low;
        });
        const widest = Math.max(...spans);
        return { channel: spans.indexOf(widest), widest };
    };
    const boxes = [{ list: all, ...spread(all) }];
    while (boxes.length < count) {
        boxes.sort(
            (a, b) => b.widest * Math.sqrt(b.list.length) - a.widest * Math.sqrt(a.list.length),
        );
        const box = boxes[0];
        if (!box?.widest) break;
        const { channel } = box;
        const mean =
            box.list.reduce((sum, color) => sum + (color[channel] ?? 0), 0) / box.list.length;
        const low = box.list.filter((color) => (color[channel] ?? 0) <= mean);
        const high = box.list.filter((color) => (color[channel] ?? 0) > mean);
        boxes.splice(0, 1, { list: low, ...spread(low) }, { list: high, ...spread(high) });
    }
    return boxes
        .map(({ list }) => ({
            color: [0, 1, 2].map(
                (channel) =>
                    list.reduce((sum, color) => sum + (color[channel] ?? 0), 0) / list.length,
            ) as Rgb,
            share: list.length / all.length,
        }))
        .sort((a, b) => b.share - a.share);
}

export function difference(a: Pixels, b: Pixels, threshold: number) {
    const out = new Uint8ClampedArray(a.data.length);
    let changed = 0;
    for (let at = 0; at < out.length; at += 4) {
        const gap = Math.max(
            ...[0, 1, 2, 3].map((part) =>
                Math.abs((a.data[at + part] ?? 0) - (b.data[at + part] ?? 0)),
            ),
        );
        const differs = gap > threshold * 255;
        if (differs) changed += 1;
        const pale =
            255 - (255 - luma(a.data[at] ?? 0, a.data[at + 1] ?? 0, a.data[at + 2] ?? 0)) * 0.25;
        out[at] = differs ? 229 : pale;
        out[at + 1] = differs ? 29 : pale;
        out[at + 2] = differs ? 72 : pale;
        out[at + 3] = 255;
    }
    return {
        pixels: { width: a.width, height: a.height, data: out },
        share: changed / Math.max(1, out.length / 4),
    };
}

type Point = [number, number];

function squareTo(quad: Point[]) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad as [Point, Point, Point, Point];
    const dx1 = x1 - x2;
    const dx2 = x3 - x2;
    const dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2;
    const dy2 = y3 - y2;
    const dy3 = y0 - y1 + y2 - y3;
    const det = dx1 * dy2 - dx2 * dy1;
    const g = (dx3 * dy2 - dx2 * dy3) / det;
    const h = (dx1 * dy3 - dx3 * dy1) / det;
    return [
        x1 - x0 + g * x1,
        x3 - x0 + h * x3,
        x0,
        y1 - y0 + g * y1,
        y3 - y0 + h * y3,
        y0,
        g,
        h,
        1,
    ];
}

function inverse(m: number[]) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = m;
    return [
        e * i - f * h,
        c * h - b * i,
        b * f - c * e,
        f * g - d * i,
        a * i - c * g,
        c * d - a * f,
        d * h - e * g,
        b * g - a * h,
        a * e - b * d,
    ];
}

export function warp(source: Pixels, quad: Point[], width: number, height: number): Pixels {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = inverse(squareTo(quad));
    const out = new Uint8ClampedArray(width * height * 4);
    const from = source.data;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const px = x + 0.5;
            const py = y + 0.5;
            const w = g * px + h * py + i;
            const sx = ((a * px + b * py + c) / w) * source.width - 0.5;
            const sy = ((d * px + e * py + f) / w) * source.height - 0.5;
            if (!(sx > -1 && sy > -1 && sx < source.width && sy < source.height)) continue;
            const left = Math.floor(sx);
            const top = Math.floor(sy);
            const sum = [0, 0, 0, 0];
            for (let corner = 0; corner < 4; corner++) {
                const cx = left + (corner & 1);
                const cy = top + (corner >> 1);
                if (cx < 0 || cy < 0 || cx >= source.width || cy >= source.height) continue;
                const weight =
                    (corner & 1 ? sx - left : 1 - sx + left) *
                    (corner >> 1 ? sy - top : 1 - sy + top);
                const at = (cy * source.width + cx) * 4;
                const alpha = (from[at + 3] ?? 0) * weight;
                for (let channel = 0; channel < 3; channel++)
                    sum[channel] = (sum[channel] ?? 0) + (from[at + channel] ?? 0) * alpha;
                sum[3] = (sum[3] ?? 0) + alpha;
            }
            const alpha = sum[3] ?? 0;
            if (!alpha) continue;
            const to = (y * width + x) * 4;
            for (let channel = 0; channel < 3; channel++)
                out[to + channel] = (sum[channel] ?? 0) / alpha;
            out[to + 3] = alpha;
        }
    return { width, height, data: out };
}

const dot = (r: number, g: number, b: number, a = 255): Pixels => ({
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([r, g, b, a]),
});

const testOptions: EffectOptions = {
    dark: '#000000',
    light: '#ffffff',
    levels: 2,
    cutoff: 128,
    block: 2,
    ink: '#000000',
    line: 50,
    color: '#ff0000',
    size: 60,
    amount: 25,
    seed: 1,
    blur: 2,
    gamma: 2,
    hue: 120,
    level: 0,
    strength: 100,
};
const effectOf = (color: Pixels, name: string, change: Partial<EffectOptions> = {}) =>
    [...applyEffect(color, name, { ...testOptions, ...change }).data].join();

console.assert(
    effectOf(dot(10, 20, 30), 'invert') === '245,235,225,255' &&
        effectOf(dot(255, 0, 0), 'grayscale') === '54,54,54,255' &&
        effectOf(dot(100, 200, 90), 'posterize') === '0,255,0,255' &&
        effectOf(dot(200, 100, 50), 'solarize') === '55,100,50,255' &&
        effectOf(dot(64, 64, 64), 'gamma') === '128,128,128,255' &&
        effectOf(dot(10, 20, 30), 'invert', { strength: 0 }) === '10,20,30,255' &&
        effectOf(dot(255, 0, 0), 'hue') === '0,255,0,255',
    'effects match hand-worked colours',
);
console.assert(
    rgbHsl([255, 0, 0]).join() === '0,100,50' && rgbHex([1, 2, 255]) === '#0102ff',
    'colours convert',
);
const board: Pixels = {
    width: 3,
    height: 3,
    data: new Uint8ClampedArray(
        Array.from({ length: 9 }, (_, at) =>
            at === 4 ? [255, 0, 0, 255] : [255, 255, 255, 255],
        ).flat(),
    ),
};
console.assert(
    [
        ...removeColor(board, {
            key: borderColor(board),
            tolerance: 0.1,
            softness: 0.02,
            edgesOnly: true,
            fringe: true,
        }).data,
    ]
        .filter((_, at) => at % 4 === 3)
        .join() === '0,0,0,0,255,0,0,0,0',
    'the colour around the subject is removed and the subject kept',
);
console.assert(
    [
        ...warp(
            board,
            [
                [0, 0],
                [3, 0],
                [3, 3],
                [0, 3],
            ],
            3,
            3,
        ).data,
    ].join() === [...board.data].join(),
    'a warp to the same corners changes nothing',
);
console.assert(
    palette(board, 2)
        .map((swatch) => rgbHex(swatch.color))
        .join() === '#ffffff,#ff0000' &&
        Math.abs(
            difference(board, { ...board, data: board.data.map((v, at) => (at === 1 ? 0 : v)) }, 0)
                .share -
                1 / 9,
        ) < 1e-9,
    'main colours and changed pixels are counted',
);
