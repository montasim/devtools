import type { SettingField } from '@/lib/tool-settings';

type Value = string | number | boolean;

export type SocialLook = {
    background?: string;
    color?: string;
    fontFamily?: string;
    fontSize?: number;
    textAlign?: 'left' | 'center' | 'right';
    alignItems?: 'flex-start' | 'center' | 'flex-end';
    justifyContent?: 'flex-start' | 'center' | 'flex-end';
    textTransform?: 'uppercase';
    borderRadius?: string;
    boxShadow?: string;
};

const FONTS: Record<string, string> = {
    'sans-serif': 'ui-sans-serif, system-ui, sans-serif',
    georgia: 'Georgia, serif',
    monospace: 'ui-monospace, monospace',
    impact: 'Impact, "Arial Black", sans-serif',
};
const ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;
const PLACE = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;

const on = (value: Value | undefined) => value === true || value === 'On' || value === 'true';

export function socialLook(fields: SettingField[], values: Record<string, Value>): SocialLook {
    const start = (key: string) => fields.find((field) => field.key === key)?.i;
    const raw = (key: string) => (key in values ? values[key] : start(key));
    const word = (key: string) => String(raw(key) ?? '').toLowerCase();
    const look: SocialLook = {};
    const fill = raw('background');
    const accent = raw('accent');
    if (typeof fill === 'string' && fill) {
        look.background =
            word('backgroundMode') === 'gradient' && typeof accent === 'string' && accent
                ? `linear-gradient(${Number(raw('angle')) || 0}deg, ${fill}, ${accent})`
                : fill;
    }
    const color = raw('foreground');
    if (typeof color === 'string' && color) look.color = color;
    const font = FONTS[word('font')];
    if (font) look.fontFamily = font;
    const scale = Number(raw('scale'));
    if (scale > 0) look.fontSize = Math.round(scale * 4.2);
    const align = word('alignment');
    if (align in ALIGN) {
        look.textAlign = align as SocialLook['textAlign'];
        look.alignItems = ALIGN[align as keyof typeof ALIGN];
    }
    const place = word('position');
    if (place in PLACE) look.justifyContent = PLACE[place as keyof typeof PLACE];
    if (on(raw('uppercase'))) look.textTransform = 'uppercase';
    if (on(raw('round'))) look.borderRadius = '50%';
    if (word('fit') === 'contain')
        look.boxShadow = 'inset 0 56px 0 rgb(0 0 0 / 0.45), inset 0 -56px 0 rgb(0 0 0 / 0.45)';
    return look;
}

const sample: SettingField[] = [
    { key: 'alignment', l: 'Alignment', k: 'choice', i: 'Left' },
    { key: 'scale', l: 'Text size', k: 'number', i: 9 },
];
console.assert(
    socialLook(sample, {}).alignItems === 'flex-start',
    'left alignment starts the text',
);
console.assert(socialLook(sample, { scale: 10 }).fontSize === 42, 'text size scales the heading');
console.assert(
    socialLook([], { background: '#000', accent: '#fff', backgroundMode: 'Gradient', angle: 90 })
        .background === 'linear-gradient(90deg, #000, #fff)',
    'gradient uses both colours',
);
console.assert(
    socialLook([], { fit: 'Contain' }).boxShadow !== undefined,
    'contain shows letterbox bars',
);

const PRESET_PIXELS: Record<string, string> = {
    'Instagram post': '1080 × 1080',
    'Instagram story': '1080 × 1920',
    'X / Twitter post image': '1600 × 900',
    'X / Twitter header': '1500 × 500',
    'LinkedIn post': '1200 × 1200',
    'LinkedIn banner': '1584 × 396',
    'YouTube thumbnail': '1280 × 720',
    'YouTube banner': '2560 × 1440',
    'Open Graph image': '1200 × 630',
    'Profile picture maker': '800 × 800',
    'Instagram portrait': '1080 × 1350',
    'TikTok cover': '1080 × 1920',
    'Facebook post': '1200 × 630',
    'Pinterest pin': '1000 × 1500',
};

export type SocialPhoto = { left: string; top: string; height: string; transform: string };

export type SocialFrame = {
    platform?: string;
    pixels?: string;
    badge?: string;
    safe?: boolean;
    photo?: SocialPhoto;
    dim: number;
};

export function socialFrame(fields: SettingField[], values: Record<string, Value>): SocialFrame {
    const has = (key: string) => fields.some((field) => field.key === key);
    const raw = (key: string) =>
        key in values ? values[key] : fields.find((field) => field.key === key)?.i;
    const num = (key: string, fallback: number) => {
        const value = Number(raw(key));
        return raw(key) === undefined || !Number.isFinite(value) ? fallback : value;
    };
    const frame: SocialFrame = { dim: 0 };
    const preset = String(raw('preset') ?? '');
    if (has('preset') && PRESET_PIXELS[preset]) {
        frame.platform = preset;
        frame.pixels = PRESET_PIXELS[preset];
    }
    const badge = raw('marker');
    if (typeof badge === 'string' && badge.trim()) frame.badge = badge.trim();
    for (const key of ['guides', 'show-safe-areas']) if (has(key)) frame.safe = on(raw(key));
    if (has('photo')) {
        const zoom = Math.min(Math.max(num('zoom', 100), 10), 400) / 100;
        const fit = String(raw('fit') ?? '').toLowerCase();
        const stretch = fit === 'stretch' ? 1.4 : 1;
        frame.photo = {
            left: `${Math.min(Math.max(num('x', 50), 0), 100)}%`,
            top: `${Math.min(Math.max(num('y', 50), 0), 100)}%`,
            height: fit === 'contain' ? '58%' : '82%',
            transform: `translate(-50%, -50%) scale(${zoom * stretch}, ${zoom})`,
        };
        if (has('overlay')) frame.dim = Math.min(Math.max(num('overlay', 0), 0), 90) / 100;
    }
    return frame;
}

const photoFields: SettingField[] = [
    { key: 'photo', l: 'Photo', k: 'button' },
    { key: 'zoom', l: 'Zoom', k: 'number', i: 100 },
    { key: 'overlay', l: 'Photo dim', k: 'number', i: 20 },
];
console.assert(
    socialFrame(photoFields, { zoom: 200 }).photo?.transform ===
        'translate(-50%, -50%) scale(2, 2)',
    'zoom scales the photo',
);
console.assert(socialFrame(photoFields, {}).dim === 0.2, 'photo dim follows the overlay');
console.assert(
    socialFrame([{ key: 'preset', l: 'Size', k: 'choice', i: 'Instagram post' }], {
        preset: 'Pinterest pin',
    }).pixels === '1000 × 1500',
    'preset picks the size',
);
console.assert(socialFrame([], {}).photo === undefined, 'no photo without a photo setting');
