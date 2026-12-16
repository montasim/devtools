import {
    PHOTO_SIZE,
    cropSize,
    megabytes,
    paletteText,
    ratioOf,
    simulate,
    turnedSize,
    visionMatrix,
} from '@/lib/photo-effects';
import type { HistorySeed } from '@/lib/tool-history';
import { pretty, valueText, type SettingField } from '@/lib/tool-settings';
import type { WorkPlan } from '@/hooks/use-work-progress';

type Value = string | number | boolean;

const BYTES_PER_PIXEL: Record<string, number> = { PNG: 0.89, JPEG: 0.32, WebP: 0.24, AVIF: 0.17 };

const CHROME_HEIGHT: Record<string, number> = { Browser: 88, macOS: 56, Windows: 64 };

export type PhotoResult = {
    width: number;
    height: number;
    status: string;
    result: string;
    text?: string[];
    textTitle?: string;
};

const usable = (field: SettingField) =>
    !['button', 'file', 'canvas', 'list'].includes(field.k) && !field.view;

export function settingText(field: SettingField, value: Value | undefined) {
    if (field.k === 'switch')
        return `${field.l} ${value === true || value === 'On' ? 'on' : 'off'}`;
    const shown = valueText(value);
    return `${field.l} ${shown ? pretty(shown) : '—'}${shown && field.u ? field.u : ''}`;
}

export function photoResult(
    kind: string,
    fields: SettingField[],
    values: Record<string, Value>,
): PhotoResult {
    const raw = (key: string) =>
        key in values ? values[key] : fields.find((field) => field.key === key)?.i;
    const has = (key: string) => fields.some((field) => field.key === key);
    const num = (key: string, fallback = 0) => {
        const value = Number(raw(key));
        return has(key) && Number.isFinite(value) ? value : fallback;
    };
    const on = (key: string) => raw(key) === true || raw(key) === 'On';
    let [width, height] = has('ratio')
        ? cropSize(ratioOf(String(raw('ratio') ?? '')))
        : [PHOTO_SIZE.width, PHOTO_SIZE.height];
    const notes: string[] = [];
    if (kind === 'photo-editor' && has('width')) {
        width = Math.max(1, Math.round(num('width', width)));
        height = Math.max(1, Math.round(num('height', height)));
    }
    if (kind === 'edit') {
        const side = (key: string, full: number) => {
            const value = Number(raw(key));
            return Number.isFinite(value) && value > 0 ? Math.min(value, full) : undefined;
        };
        const x = Math.min(Math.max(num('x'), 0), PHOTO_SIZE.width - 1);
        const y = Math.min(Math.max(num('y'), 0), PHOTO_SIZE.height - 1);
        const cropWidth = side('width', PHOTO_SIZE.width - x);
        const cropHeight = side('height', PHOTO_SIZE.height - y);
        width = cropWidth ?? PHOTO_SIZE.width - x;
        height = cropHeight ?? PHOTO_SIZE.height - y;
        for (const [key, value] of [
            ['width', cropWidth],
            ['height', cropHeight],
        ] as const) {
            const typed = raw(key);
            if (
                value === undefined &&
                typed !== undefined &&
                !/^image (width|height)$/.test(String(typed).trim())
            )
                notes.push(`Crop ${key} must be a number of pixels`);
        }
        notes.push(`From ${x}, ${y}`);
    }
    if (kind === 'circle') width = height = Math.min(width, height);
    if (has('angle')) [width, height] = turnedSize(width, height, num('angle'));
    const pad = num('padding') + num('border');
    width += pad * 2;
    height += pad * 2;
    const frame =
        kind === 'screenshot-studio'
            ? String(raw('frame') ?? '')
            : ({ 'browser-frame': 'Browser', 'macos-frame': 'macOS', 'windows-frame': 'Windows' }[
                  kind
              ] ?? '');
    height += CHROME_HEIGHT[frame] ?? 0;
    if (kind === 'phone-frame') [width, height] = [width + 120, height + 240];
    if (kind === 'laptop-frame') [width, height] = [Math.round(height * 1.6), height + 360];
    const format = String(raw('type') ?? raw('format') ?? 'PNG').replace('Original format', 'PNG');
    const quality = Math.min(Math.max(num('quality', 85), 1), 100) / 100;
    const lossy = format !== 'PNG';
    const bytes = width * height * (BYTES_PER_PIXEL[format] ?? 0.89) * (lossy ? 0.3 + quality : 1);
    const size = `${width} × ${height}`;
    const echo = fields
        .filter(usable)
        .slice(0, 3)
        .map((field) => settingText(field, raw(field.key)));
    const own = NOTES[kind]?.(raw, on);
    const result: PhotoResult = {
        width,
        height,
        status: [`Result ${size} px`, ...notes, ...(own ?? echo)].join(' · '),
        result: `${size} · ${megabytes(bytes)}${lossy ? ` · ${format}` : ''}`,
    };
    if (kind === 'palette') {
        const count = Math.max(1, Number(raw('count') ?? 6));
        const as = String(raw('as') ?? 'Swatches');
        const lines = paletteText(count, as);
        result.status = `${Math.min(count, 6)} of ${count} colours found · ${as}`;
        result.textTitle = as === 'Swatches' ? 'Palette' : `Palette · ${as}`;
        result.text = lines;
        result.result = `${Math.min(count, 6)} colours`;
    }
    if (kind === 'colorblind') {
        const vision = String(raw('vision') ?? 'deuteranopia');
        const matrix = visionMatrix(vision, num('strength', 100) / 100);
        const colours = String(raw('palette') ?? '').match(/#[0-9a-f]{3,6}\b/gi) ?? [];
        result.textTitle = 'Palette as seen';
        result.text = colours.length
            ? colours.map((colour) => `${colour.toLowerCase()}  →  ${simulate(colour, matrix)}`)
            : ['Type colours like #ef4444, #22c55e to compare them'];
    }
    if (kind === 'metadata-clean') {
        const keep = format === 'PNG' && raw('format') !== 'PNG';
        result.result = `${size} · ${megabytes(bytes)} · no metadata`;
        result.status = [
            `IMG_0160-clean.${keep ? 'png' : format.toLowerCase().replace('jpeg', 'jpg')}`,
            keep
                ? `colour profile ${on('keepColorProfile') ? 'kept' : 'removed'} · orientation ${on('keepOrientation') ? 'kept' : 'removed'}`
                : `re-encoded at ${Math.round(quality * 100)}%`,
            'GPS removed',
        ].join(' · ');
    }
    return result;
}

const NOTES: Record<
    string,
    (raw: (key: string) => Value | undefined, on: (key: string) => boolean) => string[]
> = {
    'green-screen': (raw) => [
        `${String(raw('screen') ?? 'Green')} removed within ${String(raw('tolerance'))}`,
        `${String(raw('softness'))} px soft edge`,
        `spill ${String(raw('spill'))}%`,
    ],
    'remove-background': (raw, on) => [
        `${on('sample') ? 'Top-left colour' : String(raw('key'))} removed within ${String(raw('tolerance'))}`,
        `${String(raw('softness'))} px soft edge`,
    ],
    'remove-white': (raw) => [
        `White removed within ${String(raw('tolerance'))}`,
        `${String(raw('softness'))} px soft edge`,
    ],
    signature: (raw) => [
        `Paper above ${String(raw('cutoff'))} removed`,
        `ink ${String(raw('ink'))}`,
        'transparent PNG',
    ],
    edit: (raw) => [String(raw('type') ?? 'PNG')],
    dimensions: () => ['3.6 megapixels', 'aspect 0.46, close to 9:19.5'],
    viewer: (raw) => {
        const zoom = String(raw('zoom') ?? '100%').trim();
        return [
            /^\d+(\.\d+)?%?$/.test(zoom)
                ? `Zoom ${Number.parseFloat(zoom)}%`
                : 'Zoom must be a percentage, like 150%',
        ];
    },
    'photo-editor': (raw) => [`Ratio ${String(raw('ratio') ?? 'Original')}`],
};

export function photoHistory(name: string, fields: SettingField[]): HistorySeed[] {
    const first = fields.find(usable);
    return [
        { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 34 },
        ...(first
            ? [{ label: settingText(first, first.i), kind: 'setting' as const, minutesAgo: 31 }]
            : []),
        { label: `${name} · download PNG`, kind: 'export', minutesAgo: 29 },
    ];
}

export function photoWork(name: string): WorkPlan {
    return {
        title: `${name}: working`,
        steps: [
            { label: 'Read IMG_0160.png', seconds: 1 },
            { label: name, seconds: 2 },
            { label: 'Write the PNG', seconds: 1 },
        ],
    };
}

const field = (key: string, k: string, i?: Value): SettingField => ({ key, l: key, k, i });
console.assert(
    photoResult('crop', [field('ratio', 'choice', '1:1')], {}).status.startsWith(
        'Result 1290 × 1290 px',
    ),
    'crop result follows the ratio',
);
console.assert(
    photoResult('rotate', [field('angle', 'number', 90)], {}).width === 2796,
    'a quarter turn swaps the sides',
);
console.assert(
    photoResult('frame', [field('padding', 'number', 40)], {}).width === 1370,
    'padding grows the result',
);
console.assert(
    photoResult(
        'palette',
        [field('count', 'choice', '4'), field('as', 'choice', 'JSON')],
        {},
    ).text?.[0]?.startsWith('['),
    'palette follows the format',
);
