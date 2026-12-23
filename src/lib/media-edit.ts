export type MediaValues = Record<string, unknown>;

export type VideoLook = {
    aspect: number;
    rotate: number;
    flipX: boolean;
    flipY: boolean;
    label?: string;
    crop?: { left: number; top: number; width: number; height: number; x: number; y: number };
};

export type MediaView = {
    range?: [number, number];
    look?: VideoLook;
    rate?: number;
    muted?: boolean;
};

const numberOf = (values: MediaValues, key: string, fallback: number) => {
    const value = Number(values[key]);
    return values[key] === '' || !Number.isFinite(value) ? fallback : value;
};

const isOn = (value: unknown) => value === true || value === 'On' || value === 'true';

export function clock(seconds: number, decimals = 0) {
    const s = Math.max(0, seconds);
    const minutes = Math.floor(s / 60);
    const rest = s - minutes * 60;
    const text = decimals ? rest.toFixed(decimals) : String(Math.floor(rest));
    return `${minutes}:${text.padStart(decimals ? 3 + decimals : 2, '0')}`;
}

const RANGED = new Set([
    'trim-video',
    'video-to-gif',
    'video-thumbnails',
    'video-frame-extractor',
    'extract-audio-from-video',
    'audio-trimmer',
]);

function cropLook(values: MediaValues, wide: number): VideoLook['crop'] {
    const [across = 9, down = 16] = String(values.ratio ?? '9:16')
        .split(':')
        .map(Number);
    const share = across / down / wide;
    const width = Math.min(1, share) * 100;
    const height = Math.min(1, 1 / share) * 100;
    const x = numberOf(values, 'x', 50);
    const y = numberOf(values, 'y', 50);
    return {
        left: ((100 - width) * x) / 100,
        top: ((100 - height) * y) / 100,
        width,
        height,
        x,
        y,
    };
}

export function originalView(
    id: string,
    values: MediaValues,
    source: { seconds: number; width: number; height: number },
): MediaView {
    const { seconds, width, height } = source;
    const wide = width && height ? width / height : 16 / 9;
    const look: VideoLook = { aspect: wide, rotate: 0, flipX: false, flipY: false };
    const start = Math.min(numberOf(values, 'start', 0), seconds);
    const end = numberOf(values, 'end', 0);
    const single = id === 'video-frame-extractor' && values.mode !== 'Every interval';
    const range: [number, number] | undefined =
        RANGED.has(id) && seconds
            ? [start, single ? start : end > start ? Math.min(end, seconds) : seconds]
            : undefined;
    if (id === 'crop-video') return { look: { ...look, crop: cropLook(values, wide) } };
    if (id === 'rotate-video') {
        const rotate = parseInt(String(values.rotation ?? '90°'), 10) || 0;
        return {
            look: {
                aspect: rotate % 180 ? 1 / wide : wide,
                rotate,
                flipX: isOn(values.mirrorX),
                flipY: isOn(values.mirrorY),
            },
        };
    }
    if (id === 'change-video-speed') {
        const rate = Math.min(2, Math.max(0.5, numberOf(values, 'speed', 1.5)));
        return { rate, look: { ...look, label: `${rate}×` } };
    }
    return { look, range, muted: id === 'remove-audio-from-video' };
}

console.assert(clock(65.25, 2) === '1:05.25', 'clock shows minutes and seconds');
console.assert(
    Math.round(
        originalView('crop-video', { ratio: '1:1' }, { seconds: 1, width: 1920, height: 1080 }).look
            ?.crop?.width ?? 0,
    ) === 56,
    'a square crop takes 56% of a wide picture',
);
console.assert(
    originalView(
        'trim-video',
        { start: 2, end: 0 },
        { seconds: 9, width: 0, height: 0 },
    ).range?.join() === '2,9',
    'an empty end keeps the rest',
);
