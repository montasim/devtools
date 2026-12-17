import {
    cropBox,
    effectSvg,
    inkOnly,
    keyOut,
    pixelBox,
    ratioOf,
    scene,
    suppressSpill,
    type CropBox,
    type PhotoSvg,
    type Scene,
} from '@/lib/photo-effects';
import type { SettingField } from '@/lib/tool-settings';

type Value = string | number | boolean;

export type PhotoText = {
    text: string;
    placeholder: boolean;
    font: string;
    size: number;
    color: string;
    outline: string;
    outlineWidth: number;
    x: number;
    y: number;
    opacity: number;
    repeat: boolean;
};

export type PhotoLook = {
    transform?: string;
    filter?: string;
    opacity?: number;
    frame?: number;
    frameColor?: string;
    radius?: number;
    pad?: number;
    padColor?: string;
    shadow?: number;
    caption?: string;
    crop?: string;
    redact?: string;
    marks?: number;
    depth?: { blur: number; focus: number };
    ai?: string;
    svg?: PhotoSvg;
    tints?: { color: string; blend: 'color' | 'lighten' | 'multiply'; alpha: number }[];
    vignette?: number;
    dots?: { size: number; ink: string };
    text?: PhotoText;
    marker?: { size: number; color: string };
    cropBox?: CropBox;
    round?: boolean;
    block?: number;
    scene?: Scene;
    chrome?: { style: string; title: string; address?: string };
    device?: { kind: 'phone' | 'laptop'; color: string };
    compare?: { mode: string; at: number };
    scale?: number;
};

const LOOKS: Record<string, string> = {
    Noir: 'grayscale(1) contrast(1.3)',
    Warm: 'sepia(0.3) saturate(1.3)',
    Matte: 'contrast(0.85) brightness(1.08) saturate(0.8)',
    Cool: 'hue-rotate(-14deg) saturate(1.1) brightness(1.04)',
    Vintage: 'sepia(0.5) contrast(0.9) brightness(1.05)',
    Punch: 'contrast(1.25) saturate(1.5)',
};

const EFFECT_DEFAULTS: Record<string, number> = {
    strength: 65,
    levels: 4,
    cutoff: 128,
    block: 12,
    gamma: 1.4,
    seed: 19,
    blur: 6,
    hue: 70,
};

const CHROME: Record<string, string> = {
    'browser-frame': 'Browser',
    'macos-frame': 'macOS',
    'windows-frame': 'Windows',
};

const BACKDROPS: Record<string, string> = {
    'remove-background': '#ffffff',
    'remove-white': '#ffffff',
    'green-screen': '#1fae4b',
    signature: '#f4f1e8',
};

export function markCount(value: Value | undefined) {
    const text = String(value ?? '').trim();
    try {
        const list: unknown = JSON.parse(text);
        if (Array.isArray(list)) return list.length;
    } catch {
        return text.split('\n').filter((line) => line.trim() && line.trim() !== '[]').length;
    }
    return 0;
}

const on = (value: Value | undefined) => value === true || value === 'On' || value === 'true';

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function photoKind(toolId: string) {
    if (toolId === 'color-blindness-simulator') return 'colorblind';
    if (toolId === 'edit-image') return 'edit';
    return toolId.replace(/^image-(workflow-)?/, '');
}

export function photoLook(
    fields: SettingField[],
    values: Record<string, Value>,
    kind = '',
): PhotoLook {
    const keys = new Set(fields.map((field) => field.key));
    const start = (key: string) => fields.find((field) => field.key === key)?.i;
    const raw = (key: string) => (key in values ? values[key] : start(key));
    const num = (key: string) => {
        const value = Number(raw(key));
        return Number.isFinite(value) ? value : 0;
    };
    const has = (key: string) => keys.has(key) || key in values;
    const text = (key: string) => {
        const value = raw(key);
        return typeof value === 'string' && value.trim() ? value : undefined;
    };
    const defined = (key: string) => raw(key) !== undefined && raw(key) !== '';
    const param = (names: string[], name: string) => {
        const key = names.find(defined);
        return key ? num(key) : (EFFECT_DEFAULTS[name] ?? 0);
    };
    const colour = (names: string[], fallback: string) =>
        names.map(text).find((value) => value?.startsWith('#')) ?? fallback;
    const look: PhotoLook = {};
    const turns: string[] = [];
    if (has('angle')) turns.push(`rotate(${num('angle')}deg)`);
    if (on(raw('flipX'))) turns.push('scaleX(-1)');
    if (on(raw('flipY'))) turns.push('scaleY(-1)');
    if (turns.length) look.transform = turns.join(' ');
    const filters: string[] = [];
    for (const [key, name] of [
        ['brightness', 'brightness'],
        ['contrast', 'contrast'],
        ['saturation', 'saturate'],
    ] as const) {
        if (!has(key)) continue;
        const base = Number(start(key)) === 100 ? 0 : 100;
        filters.push(`${name}(${Math.max(0, (num(key) + base) / 100)})`);
    }
    if (has('focus'))
        look.depth = {
            blur: clamp(num('blur'), 0, 40) / 2,
            focus: clamp(num('focus'), 5, 95),
        };
    const effect = kind === 'effects' ? String(raw('effect') ?? '') : kind;
    if (kind !== 'effects') {
        for (const key of ['blur', 'blur-radius']) {
            if (!look.depth && has(key) && num(key) > 0)
                filters.push(`blur(${Math.min(num(key), 40) / 3}px)`);
        }
        for (const key of ['hue', 'hue-rotation']) {
            if (has(key) && num(key)) filters.push(`hue-rotate(${num(key)}deg)`);
        }
    } else if (effect === 'blur')
        filters.push(`blur(${Math.min(param(['blur-radius'], 'blur'), 40) / 3}px)`);
    else if (effect === 'hue') filters.push(`hue-rotate(${param(['hue-rotation'], 'hue')}deg)`);
    if (on(raw('invert'))) filters.push('invert(1)');
    const strength = param(['strength'], 'strength');
    const share = clamp(strength, 0, 100) / 100;
    if (effect === 'grayscale') filters.push(`grayscale(${share})`);
    if (effect === 'sepia') filters.push(`sepia(${share})`);
    if (effect === 'invert') filters.push(`invert(${share})`);
    if (effect === 'contrast') filters.push(`contrast(${1 + share})`);
    if (effect === 'saturation') filters.push(`saturate(${1 + share * 2})`);
    if (effect === 'duotone' || effect === 'halftone') filters.push('grayscale(1)');
    const preset = LOOKS[String(raw('look') ?? '')];
    if (preset) filters.push(preset);
    if (filters.length) look.filter = filters.join(' ');
    look.svg = effectSvg(effect, {
        strength,
        levels: param(['levels', 'color-levels'], 'levels'),
        cutoff: param(['cutoff'], 'cutoff'),
        block: param(['block', 'block-size'], 'block'),
        gamma: param(['gamma'], 'gamma'),
        seed: param(['seed'], 'seed'),
        vision: String(raw('vision') ?? ''),
    });
    if (effect === 'duotone')
        look.tints = [
            { color: colour(['dark'], '#26134e'), blend: 'lighten', alpha: 1 },
            { color: colour(['light'], '#fbbf24'), blend: 'multiply', alpha: 1 },
        ];
    if (effect === 'colorize')
        look.tints = [
            { color: colour(['color', 'tint-color'], '#c05bfb'), blend: 'color', alpha: share },
        ];
    if (effect === 'vignette') look.vignette = share;
    if (effect === 'halftone')
        look.dots = {
            size: clamp(param(['block', 'block-size'], 'block'), 2, 96) / 2,
            ink: colour(['ink', 'ink-color'], '#172033'),
        };
    const writes = has('text') && (has('anchorX') || kind === 'watermark');
    if (has('opacity') && !writes)
        look.opacity = Math.min(1, num('opacity') > 1 ? num('opacity') / 100 : num('opacity'));
    for (const key of writes ? ['border'] : ['border', 'outlineWidth']) {
        if (has(key) && num(key) > 0) look.frame = Math.min(num(key) / 2, 24);
    }
    if (look.frame)
        look.frameColor = text('borderColor') ?? text('outline') ?? text('color') ?? '#ffffff';
    if (has('radius')) look.radius = Math.min(num('radius'), 60);
    if (has('padding') && num('padding') > 0) {
        look.pad = Math.min(num('padding') / 2, 40);
        look.padColor = text('background') ?? '#ffffff';
    }
    if (has('shadow') && num('shadow') > 0) look.shadow = Math.min(num('shadow'), 60);
    if (writes) {
        const typed = text('text');
        look.text = {
            text: typed ?? 'Your text',
            placeholder: !typed,
            font: text('font') ?? 'system-ui',
            size: has('fontSize') ? num('fontSize') : 36,
            color: colour(['color'], '#ffffff'),
            outline: colour(['outline'], '#172033'),
            outlineWidth: has('outlineWidth') ? num('outlineWidth') : 0,
            x: has('anchorX') ? num('anchorX') : 50,
            y: has('anchorY') ? num('anchorY') : 50,
            opacity: has('opacity') ? clamp(num('opacity'), 0, 100) / 100 : 1,
            repeat: on(raw('repeat')),
        };
    } else look.caption = text('text') ?? text('label');
    if (has('markerSize'))
        look.marker = { size: num('markerSize'), color: colour(['markerColor'], '#ff3b63') };
    if (has('ratio')) look.crop = String(raw('ratio') ?? '');
    if (look.crop || kind === 'circle') {
        const ratio = kind === 'circle' ? 1 : ratioOf(look.crop ?? '');
        look.cropBox = cropBox(
            ratio,
            has('anchorX') ? num('anchorX') : 50,
            has('anchorY') ? num('anchorY') : 50,
        );
        look.round = kind === 'circle';
    }
    if (kind === 'edit') {
        const side = (key: string, full: number) => {
            const value = Number(raw(key));
            return Number.isFinite(value) && value > 0 ? value : full;
        };
        look.cropBox = pixelBox(num('x'), num('y'), side('width', 1290), side('height', 2796));
    }
    if (kind === 'pixelate-region') {
        look.redact = 'Pixelate faces';
        look.block = clamp(param(['block'], 'block'), 2, 96);
    }
    const style = CHROME[kind] ?? (kind === 'screenshot-studio' ? String(raw('frame') ?? '') : '');
    if (style && style !== 'Plain')
        look.chrome = {
            style,
            title: text('title') ?? '',
            address: style === 'Browser' ? (text('address') ?? '') : undefined,
        };
    if (kind === 'phone-frame' || kind === 'laptop-frame')
        look.device = {
            kind: kind === 'phone-frame' ? 'phone' : 'laptop',
            color: raw('device') === 'Light' ? '#e5e5ea' : '#1c1c1e',
        };
    if (kind === 'compare')
        look.compare = {
            mode: String(raw('mode') ?? 'Slider'),
            at: clamp(has('position') ? num('position') : 50, 0, 100),
        };
    const backdrop = BACKDROPS[kind];
    if (backdrop) {
        const base = scene(backdrop);
        const tolerance = has('tolerance') ? num('tolerance') : 40;
        const softness = has('softness') ? num('softness') : 0;
        if (kind === 'signature')
            look.scene = inkOnly(
                base,
                has('cutoff') ? num('cutoff') : 210,
                colour(['ink'], '#161616'),
            );
        else if (kind === 'green-screen') {
            const screen = raw('screen') === 'Blue' ? 'Blue' : 'Green';
            look.scene = suppressSpill(
                keyOut(base, screen === 'Green' ? '#00b140' : '#0047bb', tolerance, softness),
                screen,
                clamp(num('spill'), 0, 100) / 100,
            );
        } else {
            const key =
                kind === 'remove-white'
                    ? '#ffffff'
                    : on(raw('sample'))
                      ? base.left.color
                      : colour(['key'], '#ffffff');
            look.scene = keyOut(base, key, tolerance, softness);
        }
    }
    const zoom = raw('zoom');
    if (kind === 'viewer' && typeof zoom === 'string' && /^\d+(\.\d+)?%?$/.test(zoom.trim()))
        look.scale = Number.parseFloat(zoom) / 100;
    const redact = text('redact');
    if (redact && redact !== 'Off') look.redact = redact;
    if (has('regions')) {
        look.redact = text('mode') === 'Blur' ? 'Blur faces' : 'Solid black';
        look.marks = markCount(raw('regions'));
    }
    const ai = text('ai');
    if (ai && ai !== 'None') look.ai = ai;
    if (look.ai === 'Auto enhance')
        look.filter = [look.filter, 'contrast(1.12) saturate(1.25)'].filter(Boolean).join(' ');
    return look;
}

const field = (key: string, k: string, i?: Value): SettingField => ({ key, l: key, k, i });
console.assert(
    photoLook([field('angle', 'number', 0)], { angle: 90 }).transform === 'rotate(90deg)',
    'angle turns the photo',
);
console.assert(
    photoLook([field('brightness', 'number', 0)], { brightness: 20 }).filter === 'brightness(1.2)',
    'brightness offsets from zero',
);
console.assert(
    photoLook([field('brightness', 'number', 100)], { brightness: 50 }).filter ===
        'brightness(0.5)',
    'brightness as a percentage',
);
console.assert(
    photoLook([field('flipX', 'switch', false)], {}).transform === undefined,
    'no flip by default',
);
console.assert(
    photoLook([], { padding: 40, background: '#000' }).pad === 20,
    'padding frames the photo',
);
console.assert(
    photoLook([field('blur', 'number', 14), field('focus', 'number', 50)], { focus: 80 }).depth
        ?.focus === 80 &&
        photoLook([field('blur', 'number', 14), field('focus', 'number', 50)], {}).filter ===
            undefined,
    'portrait blur keeps the subject sharp',
);
console.assert(
    photoLook([field('mode', 'choice', 'Solid black'), field('regions', 'list', '[]')], {
        mode: 'Blur',
        regions: '[{"x":1},{"x":2}]',
    }).marks === 2,
    'redaction counts the marked areas',
);
console.assert(markCount('[] Zed') === 1 && markCount('[]') === 0, 'typed marks count by line');
console.assert(
    photoLook([field('strength', 'number', 100)], { strength: 40 }, 'grayscale').filter ===
        'grayscale(0.4)',
    'grayscale follows strength',
);
console.assert(
    photoLook([field('effect', 'choice', 'duotone')], {}, 'effects').tints?.length === 2,
    'effects default to duotone',
);
console.assert(
    photoLook([field('text', 'text', 'Hi'), field('opacity', 'number', 45)], {}, 'watermark').text
        ?.opacity === 0.45 && photoLook([field('opacity', 'number', 45)], {}).opacity === 0.45,
    'watermark opacity belongs to the text',
);
console.assert(
    photoLook([field('tolerance', 'number', 40)], {}, 'remove-white').scene?.backdrop.alpha === 0,
    'white backdrop is removed',
);
