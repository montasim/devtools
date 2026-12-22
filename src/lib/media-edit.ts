export type MediaValues = Record<string, string | number | boolean | undefined>;

export type VideoLook = {
    aspect: number;
    rotate: number;
    flipX: boolean;
    flipY: boolean;
    soft: number;
    label?: string;
    crop?: { left: number; top: number; width: number; height: number; x: number; y: number };
    sheet?: { columns: number; count: number; stamps: string[] };
};

export type MediaResult = {
    status: string;
    file: string;
    length: number;
    range?: [number, number];
    at: number;
    look?: VideoLook;
    levels: (x: number) => number;
    density: number;
    tint?: string;
    ground?: string;
    spectrum?: number[][];
    rate?: number;
    muted?: boolean;
};

export type MediaFacts = {
    name?: string;
    seconds?: number;
    width?: number;
    height?: number;
    mb?: number;
};

const VIDEO = { name: 'interview', seconds: 134, width: 1920, height: 1080, mb: 212, audio: 192 };
const AUDIO = { name: 'voice-note', seconds: 185, kbps: 192, peak: -3.1 };
const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const JOINED = [32, 408, 22];
const PAUSES = [
    { at: 0, length: 1.6, level: -60 },
    { at: 22, length: 0.8, level: -48 },
    { at: 41, length: 0.35, level: -52 },
    { at: 63, length: 1.2, level: -55 },
    { at: 88, length: 0.6, level: -38 },
    { at: 104, length: 2.1, level: -58 },
    { at: 131, length: 0.5, level: -45 },
    { at: 150, length: 0.9, level: -50 },
    { at: 183, length: 2, level: -62 },
];

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const flat = () => 1;

function num(values: MediaValues, key: string, fallback: number) {
    const x = Number(values[key]);
    return values[key] === '' || !Number.isFinite(x) ? fallback : x;
}

function on(values: MediaValues, key: string, fallback = false) {
    const value = values[key];
    if (value === undefined) return fallback;
    return value === true || value === 'On' || value === 'true';
}

export function clock(seconds: number, decimals = 0) {
    const s = Math.max(0, seconds);
    const minutes = Math.floor(s / 60);
    const rest = s - minutes * 60;
    const text = decimals ? rest.toFixed(decimals) : String(Math.floor(rest));
    return `${minutes}:${text.padStart(decimals ? 3 + decimals : 2, '0')}`;
}

export function megabytes(bytes: number) {
    if (bytes < 1e6) return `≈ ${Math.max(1, Math.round(bytes / 1000))} KB`;
    const mb = bytes / 1e6;
    return `≈ ${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

function signed(x: number, digits = 1) {
    const text = Math.abs(x).toFixed(digits);
    return x > 0 ? `+${text}` : x < 0 ? `−${text}` : text;
}

function span(values: MediaValues, seconds: number): [number, number] {
    const start = clamp(num(values, 'start', 0), 0, Math.max(0, seconds - 1));
    const end = num(values, 'end', 0);
    return [start, end > start ? Math.min(end, seconds) : seconds];
}

function fades(values: MediaValues, length: number, curve = 'Linear') {
    const fadeIn = clamp(num(values, 'fadeIn', 0), 0, length / 2);
    const fadeOut = clamp(num(values, 'fadeOut', 0), 0, length / 2);
    const shape = (x: number) => (curve === 'Equal power' ? Math.sin((x * Math.PI) / 2) : x);
    return {
        fadeIn,
        fadeOut,
        levels: (x: number) => {
            const t = x * length;
            const rise = fadeIn ? Math.min(1, t / fadeIn) : 1;
            const fall = fadeOut ? Math.min(1, (length - t) / fadeOut) : 1;
            return shape(clamp(Math.min(rise, fall), 0, 1));
        },
    };
}

function container(values: MediaValues) {
    const format = String(values.format ?? 'Auto');
    return format === 'WebM' ? { label: 'WebM', ext: 'webm' } : { label: 'MP4', ext: 'mp4' };
}

const frameLook = (aspect = 16 / 9): VideoLook => ({
    aspect,
    rotate: 0,
    flipX: false,
    flipY: false,
    soft: 0,
});

function even(x: number) {
    return Math.max(2, Math.round(x / 2) * 2);
}

function videoBase(id: string, values: MediaValues, V: typeof VIDEO): MediaResult {
    const whole = V.seconds;
    const [start, end] = span(values, whole);
    const length = end - start;
    const kind = container(values);
    const base = { length: whole, at: start / whole, levels: flat, density: 1 };
    const file = (suffix: string, ext = kind.ext) => `${V.name}-${suffix}.${ext}`;
    if (id === 'video-metadata')
        return {
            ...base,
            status: 'Read on this device · the file is not changed',
            file: `${V.name}.mp4`,
            look: frameLook(V.width / V.height),
        };
    if (id === 'video-frame-extractor') {
        const format = String(values.imageFormat ?? 'PNG');
        const ext = format === 'JPEG' ? 'jpg' : 'png';
        if (values.mode === 'Every interval') {
            const every = clamp(num(values, 'interval', 2), 0.1, 600);
            const count = Math.floor(length / every) + 1;
            return {
                ...base,
                range: [start, end],
                status: `${count} frames · every ${every} s · ${format} in a ZIP`,
                file: file('frames', 'zip'),
                look: { ...frameLook(V.width / V.height), label: `${count} × ${format}` },
            };
        }
        return {
            ...base,
            status: `Frame at ${clock(start, 2)} · ${format} · ${V.width} × ${V.height}`,
            file: file(clock(start).replace(':', '-'), ext),
            look: { ...frameLook(V.width / V.height), label: format },
        };
    }
    if (id === 'video-thumbnails') {
        const count = Math.round(clamp(num(values, 'frames', 12), 2, 48));
        const columns = Math.round(clamp(num(values, 'columns', 4), 1, 8));
        const rows = Math.ceil(count / columns);
        const step = length / count;
        const stamps = Array.from({ length: count }, (_, i) => clock(start + step * (i + 0.5)));
        return {
            ...base,
            range: [start, end],
            status: `${count} thumbnails · ${columns} × ${rows} · one every ${step.toFixed(1)} s`,
            file: file('sheet', 'jpg'),
            look: {
                ...frameLook(clamp((columns * 16) / (rows * 9), 0.6, 3)),
                sheet: { columns, count, stamps: on(values, 'timestamps', true) ? stamps : [] },
            },
        };
    }
    if (id === 'video-to-gif') {
        const width = Math.round(clamp(num(values, 'width', 360), 64, 800));
        const height = even((width * V.height) / V.width);
        const fps = Math.round(clamp(num(values, 'fps', 8), 2, 20));
        const frames = Math.max(1, Math.round(length * fps));
        const loops = on(values, 'loop', true);
        return {
            ...base,
            range: [start, end],
            status: `GIF · ${width} × ${height} · ${fps} fps · ${frames} frames · ${megabytes(width * height * frames * 0.18)} · ${loops ? 'loops' : 'plays once'}`,
            file: file('clip', 'gif'),
            look: { ...frameLook(V.width / V.height), label: `${width} × ${height}` },
        };
    }
    if (id === 'extract-audio-from-video') {
        const fade = fades(values, length);
        return {
            ...base,
            range: [start, end],
            levels: (x) => {
                const t = x * whole;
                return t < start || t > end ? 0.08 : fade.levels((t - start) / length);
            },
            status: `AAC · ${clock(length)} · ${megabytes((length * V.audio * 1000) / 8)} · fade in ${fade.fadeIn} s, out ${fade.fadeOut} s`,
            file: `${V.name}.m4a`,
            look: frameLook(V.width / V.height),
        };
    }
    if (id === 'crop-video') {
        const ratio = String(values.ratio ?? '9:16');
        const [rw = 9, rh = 16] = ratio.split(':').map(Number);
        const wide = rw / rh >= V.width / V.height;
        const width = wide ? V.width : even((V.height * rw) / rh);
        const height = wide ? even((V.width * rh) / rw) : V.height;
        const x = clamp(num(values, 'x', 50), 0, 100);
        const y = clamp(num(values, 'y', 50), 0, 100);
        const left = Math.round(((V.width - width) * x) / 100);
        const top = Math.round(((V.height - height) * y) / 100);
        return {
            ...base,
            status: `Crop ${ratio} · ${width} × ${height} from ${left}, ${top} · ${kind.label}`,
            file: file('crop'),
            look: {
                ...frameLook(V.width / V.height),
                crop: {
                    left: (left / V.width) * 100,
                    top: (top / V.height) * 100,
                    width: (width / V.width) * 100,
                    height: (height / V.height) * 100,
                    x,
                    y,
                },
            },
        };
    }
    if (id === 'compress-video' || id === 'resize-video') {
        const givenW = Math.round(clamp(num(values, 'width', 960), 0, 2560));
        const givenH = Math.round(clamp(num(values, 'height', 0), 0, 1440));
        const lock = id === 'resize-video' && on(values, 'lock', true);
        const fit = lock && givenW && givenH ? Math.min(givenW / V.width, givenH / V.height) : 0;
        const width = fit
            ? even(V.width * fit)
            : givenW || (givenH ? even((givenH * V.width) / V.height) : V.width);
        const height = fit
            ? even(V.height * fit)
            : givenW && !givenH
              ? even((givenW * V.height) / V.width)
              : givenH || V.height;
        const size = `${width} × ${height}`;
        if (id === 'resize-video') {
            const scale = (width * height) / (V.width * V.height);
            return {
                ...base,
                status: `${V.width} × ${V.height} → ${size} · aspect ${lock ? 'locked' : 'free'} · ${megabytes(V.mb * 1e6 * scale)} · ${kind.label}`,
                file: file(`${width}x${height}`),
                look: { ...frameLook(width / height), label: size },
            };
        }
        const bitrate = Math.round(clamp(num(values, 'bitrate', 850), 150, 16000));
        const bits = (bitrate * 1000) / (width * height * 30);
        return {
            ...base,
            status: `${megabytes(V.mb * 1e6).replace('≈ ', '')} → ${megabytes(((bitrate + 128) * 1000 * whole) / 8)} · ${size} · ${bitrate} kb/s · ${kind.label}`,
            file: file('small'),
            look: {
                ...frameLook(width / height),
                soft: Number(clamp((0.1 - bits) * 30, 0, 3).toFixed(1)),
                label: size,
            },
        };
    }
    if (id === 'remove-audio-from-video')
        return {
            ...base,
            levels: () => 0,
            muted: true,
            status: `Audio removed · ${kind.label === 'WebM' ? 'video re-encoded to WebM' : 'video copied'} · ${megabytes(V.mb * 1e6 - (whole * V.audio * 1000) / 8)}`,
            file: file('muted'),
            look: frameLook(V.width / V.height),
        };
    if (id === 'rotate-video') {
        const rotate = parseInt(String(values.rotation ?? '90°'), 10) || 0;
        const flipX = on(values, 'mirrorX');
        const flipY = on(values, 'mirrorY');
        const turned = rotate % 180 !== 0;
        const mirror =
            flipX && flipY
                ? 'mirrored both ways'
                : flipX
                  ? 'mirrored horizontally'
                  : flipY
                    ? 'mirrored vertically'
                    : 'not mirrored';
        const [w, h] = turned ? [V.height, V.width] : [V.width, V.height];
        return {
            ...base,
            status: `Rotated ${rotate}° · ${mirror} · ${w} × ${h} · ${kind.label}`,
            file: file('rotated'),
            look: { ...frameLook(w / h), rotate, flipX, flipY },
        };
    }
    if (id === 'change-video-speed') {
        const speed = clamp(num(values, 'speed', 1.5), 0.5, 2);
        const out = whole / speed;
        return {
            ...base,
            length: out,
            at: 0,
            density: speed,
            rate: speed,
            status: `${speed}× · ${clock(whole)} → ${clock(out)} · ${kind.label}`,
            file: file(`${speed}x`),
            look: { ...frameLook(V.width / V.height), label: `${speed}×` },
        };
    }
    if (id === 'video-converter') {
        const webm = String(values.format ?? 'WebM') === 'WebM';
        const bitrate = Math.round(clamp(num(values, 'bitrate', 1800), 150, 16000));
        return {
            ...base,
            status: `MP4 → ${webm ? 'WebM · VP9 + Opus' : 'MP4 · H.264 + AAC'} · ${bitrate} kb/s · ${megabytes(((bitrate + 128) * 1000 * whole) / 8)}`,
            file: `${V.name}.${webm ? 'webm' : 'mp4'}`,
            look: frameLook(V.width / V.height),
        };
    }
    if (id === 'video-metadata-cleaner') {
        const removed = ['GPS location', 'device make', 'device model', 'software'];
        if (on(values, 'clearDates', true)) removed.push('created date', 'modified date');
        const tracks = on(values, 'removeMetadataTracks', true);
        const fonts = on(values, 'keepFonts', true);
        return {
            ...base,
            status: `${removed.length} fields removed${tracks ? ' · 1 metadata track removed' : ''} · fonts ${fonts ? 'kept' : 'removed'} · streams copied`,
            file: `${V.name}-clean.mp4`,
            look: frameLook(V.width / V.height),
        };
    }
    return {
        ...base,
        range: [start, end],
        status: `${clock(start)} → ${clock(end)} · ${clock(length)} · ${megabytes((V.mb * 1e6 * length) / whole)} ${kind.label}`,
        file: file('trim'),
        look: frameLook(V.width / V.height),
    };
}

function spectrum(values: MediaValues) {
    const fft = Number(values.fft ?? 1024) || 1024;
    const log = String(values.scale ?? 'Log') !== 'Linear';
    const top = Math.min(22050, clamp(num(values, 'maxFrequency', 8000), 100, 24000));
    const rows = Math.round(clamp(Math.log2(fft) * 3 - 16, 8, 32));
    const columns = Math.round(48 * Math.sqrt(1024 / fft));
    return Array.from({ length: rows }, (_, r) => {
        const part = (rows - r - 0.5) / rows;
        const hz = log ? 20 * (top / 20) ** part : top * part;
        const voice = Math.abs(Math.cos((Math.PI * hz) / 180)) ** 6;
        return Array.from({ length: columns }, (_, c) => {
            const loud = Math.abs(Math.sin(c * 0.37 * (1024 / fft) + 2) * Math.cos(c * 0.11));
            return Number(
                clamp(loud * (0.2 + 0.8 * voice) * Math.exp(-hz / 3000), 0, 1).toFixed(2),
            );
        });
    });
}

function audioBase(id: string, values: MediaValues, A: typeof AUDIO): MediaResult {
    const whole = A.seconds;
    const base = { length: whole, at: 0.38, levels: flat, density: 1 };
    const mp3 = (seconds: number) => megabytes((seconds * A.kbps * 1000) / 8);
    const wav = (seconds: number) => megabytes(44 + seconds * 44100 * 2);
    const file = (suffix: string, ext = 'mp3') => `${A.name}-${suffix}.${ext}`;
    if (id === 'audio-inspector' || id === 'speech-to-text')
        return {
            ...base,
            status: 'Read on this device · the file is not changed',
            file: `${A.name}.m4a`,
        };
    if (id === 'waveform-viewer') {
        const width = Math.round(clamp(num(values, 'width', 1200), 320, 2400));
        const height = Math.round(clamp(num(values, 'height', 360), 120, 900));
        return {
            ...base,
            status: `Waveform image · ${width} × ${height}`,
            file: file('waveform', 'png'),
            tint: String(values.color ?? '#22c55e'),
            ground: String(values.background ?? '#152138'),
        };
    }
    if (id === 'audio-spectrogram') {
        const fft = Number(values.fft ?? 1024) || 1024;
        const top = clamp(num(values, 'maxFrequency', 8000), 100, 24000);
        const shown = Math.min(22050, top);
        return {
            ...base,
            status: `FFT ${fft} · ${(44100 / fft).toFixed(1)} Hz rows · ${String(values.scale ?? 'Log').toLowerCase()} · up to ${(shown / 1000).toFixed(shown % 1000 ? 2 : 0)} kHz${top > 22050 ? ' (the file’s limit)' : ''}`,
            file: file('spectrogram', 'png'),
            spectrum: spectrum(values),
        };
    }
    if (id === 'change-audio-volume') {
        const gain = clamp(num(values, 'gain', 6), -60, 24);
        const fade = fades(values, whole);
        const peak = A.peak + gain;
        return {
            ...base,
            levels: (x) => fade.levels(x) * 10 ** (gain / 20),
            status: `${signed(gain)} dB · peak ${signed(peak)} dB · ${peak > 0 ? 'clips above 0 dB' : 'no clipping'}${fade.fadeIn || fade.fadeOut ? ` · fades ${fade.fadeIn} s / ${fade.fadeOut} s` : ''}`,
            file: file('louder'),
        };
    }
    if (id === 'audio-fade') {
        const curve = String(values.curve ?? 'Linear');
        const fade = fades(values, whole, curve);
        return {
            ...base,
            levels: fade.levels,
            status: `Fade in ${fade.fadeIn} s · fade out ${fade.fadeOut} s · ${curve.toLowerCase()}`,
            file: file('faded'),
        };
    }
    if (id === 'change-audio-speed' || id === 'change-tempo') {
        const speed = clamp(num(values, 'speed', 1.25), 0.25, 4);
        const out = whole / speed;
        const tempo = id === 'change-tempo';
        return {
            ...base,
            length: out,
            density: speed,
            rate: speed,
            status: `${speed}×${tempo ? ' tempo' : ''} · ${clock(whole)} → ${clock(out)} · ${tempo ? 'pitch kept' : `pitch ${signed(12 * Math.log2(speed))} semitones`}`,
            file: file(`${speed}x`),
        };
    }
    if (id === 'pitch-shifter') {
        const steps = Math.round(clamp(num(values, 'semitones', 3), -12, 12));
        const ratio = 2 ** (steps / 12);
        return {
            ...base,
            density: ratio,
            status: `${signed(steps, 0)} semitones · C → ${NOTES[((steps % 12) + 12) % 12]} · ×${ratio.toFixed(3)} frequency · length kept`,
            file: file('pitched'),
        };
    }
    if (id === 'reverse-audio')
        return {
            ...base,
            at: 0.62,
            levels: (x) => 0.6 + 0.4 * x,
            status: `Reversed · ${clock(whole)} · ${mp3(whole)}`,
            file: file('reversed'),
        };
    if (id === 'normalize-audio') {
        const target = clamp(num(values, 'target', -1), -40, 0);
        const gain = target - A.peak;
        return {
            ...base,
            levels: () => 10 ** (gain / 20),
            status: `Peak ${signed(A.peak)} dB → ${signed(target)} dB · ${signed(gain)} dB`,
            file: file('normalized'),
        };
    }
    if (id === 'remove-silence') {
        const threshold = clamp(num(values, 'threshold', -42), -75, -10);
        const minimum = clamp(num(values, 'minimum', 0.45), 0.05, 10);
        const padding = clamp(num(values, 'padding', 0.04), 0, 1);
        const edges = values.mode === 'Start and end';
        const cut = PAUSES.filter(
            (pause) =>
                pause.level < threshold &&
                pause.length >= minimum &&
                (!edges || pause.at === 0 || pause.at + pause.length >= whole),
        ).map((pause) => ({ ...pause, cut: Math.max(0, pause.length - 2 * padding) }));
        const removed = cut.reduce((sum, pause) => sum + pause.cut, 0);
        return {
            ...base,
            levels: (x) =>
                cut.some(
                    (pause) =>
                        x * whole >= pause.at - 1 && x * whole <= pause.at + pause.length + 1,
                )
                    ? 0.05
                    : 1,
            status: cut.length
                ? `${cut.length} pause${cut.length === 1 ? '' : 's'} below ${threshold} dB removed · ${removed.toFixed(1)} s · ${clock(whole)} → ${clock(whole - removed)} · ${padding} s kept at each cut`
                : `Nothing removed: no ${edges ? 'leading or trailing ' : ''}pause below ${threshold} dB lasts ${minimum} s · ${padding} s would be kept at cuts`,
            length: whole - removed,
            file: file('tight'),
        };
    }
    if (id === 'stereo-to-mono') {
        const mode = String(values.mode ?? 'Mix to mono');
        const text: Record<string, string> = {
            'Mix to mono': 'Stereo → mono · left and right averaged',
            'Duplicate to stereo': 'Mono → stereo · the same sound on both sides',
            'Swap left/right': 'Stereo · left and right swapped',
            'Extract left': 'Left channel only · mono',
            'Extract right': 'Right channel only · mono',
        };
        const stereo = mode === 'Duplicate to stereo' || mode === 'Swap left/right';
        return {
            ...base,
            status: `${text[mode] ?? mode} · ${mp3(stereo ? whole : whole / 2)}`,
            file: file(stereo ? 'stereo' : 'mono'),
        };
    }
    if (id === 'audio-to-wav-converter') {
        const rate = Math.round(clamp(num(values, 'sampleRate', 44100), 8000, 192000));
        const depth = String(values.depth ?? '16-bit PCM');
        const bytes = depth.startsWith('24') ? 3 : depth.startsWith('32') ? 4 : 2;
        return {
            ...base,
            status: `WAV · ${rate} Hz · ${depth} · ${megabytes(44 + whole * rate * bytes)}`,
            file: `${A.name}.wav`,
        };
    }
    if (id === 'audio-joiner') {
        const gap = clamp(num(values, 'gap', 0), 0, 10);
        const crossfade = clamp(num(values, 'crossfade', 0), 0, 5);
        const total = JOINED.reduce((sum, part) => sum + part, 0) + 2 * gap - 2 * crossfade;
        let at = 0;
        const joins = JOINED.slice(0, -1).map((part) => (at += part + gap - crossfade));
        return {
            ...base,
            length: total,
            levels: (x) => (joins.some((join) => Math.abs(x * total - join) < gap / 2) ? 0 : 1),
            status: `3 files · ${clock(total)} · gaps ${gap} s · crossfades ${crossfade} s`,
            file: file('joined'),
        };
    }
    const [start, end] = span(values, whole);
    return {
        ...base,
        range: [start, end],
        status: `WAV · ${clock(start, 1)} → ${clock(end, 1)} · ${clock(end - start)} kept · ${wav(end - start)}`,
        file: file('trim', 'wav'),
    };
}

function backwards(values: MediaValues) {
    const end = num(values, 'end', 0);
    return 'end' in values && end > 0 && end <= num(values, 'start', 0);
}

const BACKWARDS = ' · End is not after Start, so it runs to the end';

export function videoResult(id: string, values: MediaValues, source: MediaFacts = {}): MediaResult {
    const result = videoBase(id, values, { ...VIDEO, ...known(source) });
    return backwards(values) ? { ...result, status: result.status + BACKWARDS } : result;
}

export function audioResult(id: string, values: MediaValues, source: MediaFacts = {}): MediaResult {
    const result = audioBase(id, values, { ...AUDIO, ...known(source) });
    return backwards(values) ? { ...result, status: result.status + BACKWARDS } : result;
}

console.assert(clock(65.5, 1) === '1:05.5' && clock(134) === '2:14', 'clock formats minutes');
console.assert(
    videoResult('crop-video', { ratio: '1:1' }).status.includes('1080 × 1080'),
    'square crop of 1080p is 1080 square',
);
console.assert(
    videoResult('rotate-video', { rotation: '90°' }).status.includes('1080 × 1920'),
    'quarter turn swaps the size',
);
console.assert(
    audioResult('audio-to-wav-converter', {}).status.includes('16 MB'),
    'three minutes of 16-bit 44.1 kHz mono is about 16 MB',
);
console.assert(
    audioResult('remove-silence', { threshold: -75 }).status.startsWith('Nothing'),
    'nothing is quieter than the lowest threshold',
);

function known(source: MediaFacts): MediaFacts {
    return Object.fromEntries(Object.entries(source).filter(([, value]) => value));
}

console.assert(
    audioResult('audio-trimmer', {}, { name: 'tone', seconds: 2, mb: 0 }).file ===
        'tone-trim.wav' &&
        audioResult('audio-trimmer', {}, { seconds: 2 }).status.startsWith('WAV ·') &&
        audioResult('audio-trimmer', {}, { seconds: 2 }).range?.[1] === 2,
    'a real file sets the name and length',
);
