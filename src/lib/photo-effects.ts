export type SceneBlock = 'backdrop' | 'left' | 'right' | 'body' | 'face' | 'laptop';

export type SceneColour = { color: string; alpha: number };

export type Scene = Record<SceneBlock, SceneColour>;

export type PhotoSvg = {
    matrix?: number[];
    kernel?: number[];
    bias?: number;
    table?: { type: 'discrete' | 'table' | 'gamma'; values?: number[]; exponent?: number };
    mosaic?: number;
    noise?: { seed: number; amount: number };
};

export const SCENE_AREAS: [SceneBlock, string, number][] = [
    ['right', '#fac775', 40],
    ['backdrop', '#9fe1cb', 26],
    ['left', '#854f0b', 22],
    ['body', '#444441', 6],
    ['laptop', '#c4c2b8', 4],
    ['face', '#d6a27a', 2],
];

const PREVIEW_RATIO = 290 / 460;

export const PHOTO_SIZE = { width: 1290, height: 2796, bytes: 3.2 * 1024 * 1024 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function rgb(hex: string) {
    const text = hex.replace('#', '');
    const full =
        text.length === 3
            ? text
                  .split('')
                  .map((part) => part + part)
                  .join('')
            : text.padEnd(6, '0').slice(0, 6);
    const value = Number.parseInt(full, 16);
    const safe = Number.isFinite(value) ? value : 0;
    return [(safe >> 16) & 255, (safe >> 8) & 255, safe & 255] as const;
}

export function hex(channels: readonly number[]) {
    return `#${channels
        .map((part) =>
            Math.round(clamp(part, 0, 255))
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;
}

const luminance = (color: string) => {
    const [r, g, b] = rgb(color);
    return 0.299 * r + 0.587 * g + 0.114 * b;
};

export function scene(backdrop?: string): Scene {
    const result = {} as Scene;
    for (const [block, color] of SCENE_AREAS) {
        const plain = backdrop && ['backdrop', 'left', 'right'].includes(block);
        result[block] = { color: plain ? backdrop : color, alpha: 1 };
    }
    return result;
}

export function keyOut(base: Scene, key: string, tolerance: number, softness: number): Scene {
    const target = rgb(key);
    const result = {} as Scene;
    for (const [block, part] of Object.entries(base) as [SceneBlock, SceneColour][]) {
        const own = rgb(part.color);
        const distance = Math.max(
            ...own.map((channel, index) => Math.abs(channel - (target[index] ?? 0))),
        );
        const alpha =
            distance <= tolerance
                ? 0
                : softness > 0 && distance < tolerance + softness
                  ? (distance - tolerance) / softness
                  : 1;
        result[block] = { color: part.color, alpha: Math.min(part.alpha, alpha) };
    }
    return result;
}

export function suppressSpill(base: Scene, screen: 'Green' | 'Blue', amount: number): Scene {
    const result = {} as Scene;
    for (const [block, part] of Object.entries(base) as [SceneBlock, SceneColour][]) {
        const [r, g, b] = rgb(part.color);
        const channel = screen === 'Green' ? g : b;
        const others = screen === 'Green' ? Math.max(r, b) : Math.max(r, g);
        const cut = channel > others ? (channel - others) * amount : 0;
        result[block] = {
            alpha: part.alpha,
            color: hex(screen === 'Green' ? [r, g - cut, b] : [r, g, b - cut]),
        };
    }
    return result;
}

export function inkOnly(base: Scene, cutoff: number, ink: string): Scene {
    const result = {} as Scene;
    for (const [block, part] of Object.entries(base) as [SceneBlock, SceneColour][]) {
        const paper = luminance(part.color) > cutoff;
        result[block] = { color: paper ? part.color : ink, alpha: paper ? 0 : part.alpha };
    }
    return result;
}

const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

const GREY = [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114];

export const VISION: Record<string, number[]> = {
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
    achromatopsia: GREY,
};

export function visionMatrix(vision: string, strength: number) {
    const target = VISION[vision] ?? IDENTITY;
    const mix = clamp(strength, 0, 1);
    return target.map((value, index) => (IDENTITY[index] ?? 0) * (1 - mix) + value * mix);
}

export function simulate(color: string, matrix: number[]) {
    const [r, g, b] = rgb(color);
    return hex(
        [0, 1, 2].map(
            (row) =>
                r * (matrix[row * 3] ?? 0) +
                g * (matrix[row * 3 + 1] ?? 0) +
                b * (matrix[row * 3 + 2] ?? 0),
        ),
    );
}

const asFilterMatrix = (matrix: number[]) => [
    ...matrix.slice(0, 3),
    0,
    0,
    ...matrix.slice(3, 6),
    0,
    0,
    ...matrix.slice(6, 9),
    0,
    0,
    0,
    0,
    0,
    1,
    0,
];

const mixKernel = (kernel: number[], strength: number) =>
    kernel.map((value, index) => (index === 4 ? 1 : 0) * (1 - strength) + value * strength);

const EDGE = [-1, -1, -1, -1, 8, -1, -1, -1, -1];

const steps = (count: number, pick: (level: number) => number) =>
    Array.from({ length: count }, (_, index) => Number(pick(index / (count - 1)).toFixed(3)));

export type EffectParams = {
    strength: number;
    levels: number;
    cutoff: number;
    block: number;
    gamma: number;
    seed: number;
    vision: string;
};

export function effectSvg(effect: string, params: EffectParams): PhotoSvg | undefined {
    const strength = clamp(params.strength / 100, 0, 1);
    const cut = clamp(params.cutoff, 0, 255) / 255;
    switch (effect) {
        case 'posterize': {
            const levels = Math.round(clamp(params.levels, 2, 32));
            return { table: { type: 'discrete', values: steps(levels, (level) => level) } };
        }
        case 'threshold':
            return {
                matrix: asFilterMatrix(GREY),
                table: { type: 'discrete', values: steps(256, (level) => (level >= cut ? 1 : 0)) },
            };
        case 'solarize':
            return {
                table: {
                    type: 'table',
                    values: steps(256, (level) => (level >= cut ? 1 - level : level)),
                },
            };
        case 'gamma':
            return { table: { type: 'gamma', exponent: 1 / clamp(params.gamma, 0.1, 4) } };
        case 'emboss':
            return { kernel: mixKernel([-2, -1, 0, -1, 1, 1, 0, 1, 2], strength) };
        case 'edges':
            return { kernel: mixKernel(EDGE, strength) };
        case 'sharpen':
            return {
                kernel: [0, -strength, 0, -strength, 1 + 4 * strength, -strength, 0, -strength, 0],
            };
        case 'sketch':
            return {
                matrix: asFilterMatrix(GREY),
                kernel: EDGE.map(
                    (value, index) => (index === 4 ? 1 - strength : 0) - value * strength,
                ),
                bias: strength,
            };
        case 'pixelate':
            return { mosaic: Math.round(clamp(params.block, 2, 96) / 2) };
        case 'grain':
            return { noise: { seed: Math.round(params.seed), amount: strength * 0.8 } };
        case 'colorblind':
            return { matrix: asFilterMatrix(visionMatrix(params.vision, strength)) };
        default:
            return undefined;
    }
}

export type CropBox = { left: number; top: number; width: number; height: number };

export function ratioOf(ratio: string) {
    const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(ratio.trim());
    return match ? Number(match[1]) / Number(match[2]) : undefined;
}

export function cropBox(ratio: number | undefined, anchorX = 50, anchorY = 50): CropBox {
    const photo = PREVIEW_RATIO;
    const width = !ratio || ratio <= photo ? (ratio ? ratio / photo : 1) * 100 : 100;
    const height = !ratio || ratio <= photo ? 100 : (photo / ratio) * 100;
    const inner = (size: number) => size * 0.94;
    return {
        width: inner(width),
        height: inner(height),
        left: 3 + ((100 - width) * 0.94 * clamp(anchorX, 0, 100)) / 100,
        top: 3 + ((100 - height) * 0.94 * clamp(anchorY, 0, 100)) / 100,
    };
}

export function pixelBox(x: number, y: number, width: number, height: number): CropBox {
    const full = PHOTO_SIZE;
    const left = clamp(x, 0, full.width - 1);
    const top = clamp(y, 0, full.height - 1);
    return {
        left: (left / full.width) * 100,
        top: (top / full.height) * 100,
        width: (clamp(width, 1, full.width - left) / full.width) * 100,
        height: (clamp(height, 1, full.height - top) / full.height) * 100,
    };
}

export function cropSize(ratio: number | undefined) {
    const { width, height } = PHOTO_SIZE;
    if (!ratio) return [width, height] as const;
    return ratio >= width / height
        ? ([width, Math.round(width / ratio)] as const)
        : ([Math.round(height * ratio), height] as const);
}

export function turnedSize(width: number, height: number, angle: number) {
    const turn = (Math.abs(angle) % 180) * (Math.PI / 180);
    return [
        Math.round(Math.abs(width * Math.cos(turn)) + Math.abs(height * Math.sin(turn))),
        Math.round(Math.abs(width * Math.sin(turn)) + Math.abs(height * Math.cos(turn))),
    ] as const;
}

export function megabytes(bytes: number) {
    return bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function palette(count: number) {
    const total = SCENE_AREAS.reduce((sum, [, , area]) => sum + area, 0);
    return SCENE_AREAS.slice(0, Math.max(1, count)).map(([, color, area]) => ({
        color,
        share: Math.round((area / total) * 100),
    }));
}

export function paletteText(count: number, as: string) {
    const list = palette(count);
    if (as === 'CSS')
        return [
            ':root {',
            ...list.map((entry, index) => `  --color-${index + 1}: ${entry.color};`),
            '}',
        ];
    if (as === 'Tailwind')
        return [
            'colors: {',
            ...list.map((entry, index) => `  brand${index + 1}: '${entry.color}',`),
            '}',
        ];
    if (as === 'JSON') return [JSON.stringify(list.map((entry) => entry.color))];
    return list.map((entry) => `${entry.color}  ${entry.share}%`);
}

console.assert(
    rgb('#ff8000').join() === '255,128,0' && hex([255, 128, 0]) === '#ff8000',
    'hex round trip',
);
console.assert(
    keyOut(scene('#ffffff'), '#ffffff', 40, 0).backdrop.alpha === 0 &&
        keyOut(scene('#ffffff'), '#ffffff', 40, 0).body.alpha === 1,
    'keying removes the backdrop only',
);
console.assert(
    inkOnly(scene('#f4f1e8'), 210, '#161616').body.color === '#161616',
    'ink replaces dark parts',
);
console.assert(
    effectSvg('posterize', {
        strength: 0,
        levels: 3,
        cutoff: 0,
        block: 0,
        gamma: 1,
        seed: 0,
        vision: '',
    })?.table?.values?.join() === '0,0.5,1',
    'posterize levels',
);
console.assert(
    simulate('#ffffff', visionMatrix('deuteranopia', 1)) === '#ffffff',
    'white stays white',
);
console.assert(
    Math.round(cropBox(1).width) === 94 && cropBox(undefined).height === 94,
    'crop box fits',
);
console.assert(
    cropSize(1).join() === '1290,1290' && cropSize(0.25)[1] === 2796,
    'crop size by ratio',
);
console.assert(turnedSize(100, 50, 90).join() === '50,100', 'quarter turn swaps sides');
console.assert(paletteText(2, 'JSON')[0] === '["#fac775","#9fe1cb"]', 'palette as JSON');
