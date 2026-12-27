export function toneSamples(wave: string, frequency: number, volume: number, count = 240) {
    const cycles = Math.max(1, Math.min(24, frequency / 110));
    const amp = Math.max(0, Math.min(100, volume)) / 100;
    return Array.from({ length: count }, (_, i) => {
        const phase = ((i / count) * cycles) % 1;
        const value =
            wave === 'Square'
                ? phase < 0.5
                    ? 1
                    : -1
                : wave === 'Sawtooth'
                  ? 2 * phase - 1
                  : wave === 'Triangle'
                    ? 1 - 4 * Math.abs(phase - 0.5)
                    : Math.sin(phase * 2 * Math.PI);
        return value * amp;
    });
}

const BROWN = [[0.998, 0.02]];
const PINK = [
    [0.99886, 0.0555179],
    [0.99332, 0.0750759],
    [0.969, 0.153852],
    [0.8665, 0.3104856],
    [0.55, 0.5329522],
    [-0.7616, -0.016898],
    [0, 0.5362],
];

export function noiseSamples(color: string, seed: number, volume: number, count = 240) {
    let state = Math.max(1, Math.floor(seed)) >>> 0;
    const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return (state / 4294967296) * 2 - 1;
    };
    const amp = Math.max(0, Math.min(100, volume)) / 100;
    const poles = color === 'Brown' ? BROWN : color === 'Pink' ? PINK : [];
    const held = poles.map(() => 0);
    const raw = Array.from({ length: count }, () => {
        const white = random();
        if (!poles.length) return white;
        poles.forEach(([keep = 0, gain = 0], index) => {
            held[index] = (held[index] ?? 0) * keep + white * gain;
        });
        return held.reduce((sum, x) => sum + x, 0);
    });
    const peak = raw.reduce((most, x) => Math.max(most, Math.abs(x)), 0) || 1;
    return raw.map((x) => (x / peak) * amp);
}

console.assert(toneSamples('Square', 440, 100, 8)[0] === 1, 'square starts high');
console.assert(
    Math.abs(toneSamples('Sine', 110, 50, 4)[1] - 0.5) < 1e-9,
    'sine at a quarter cycle is the volume',
);
console.assert(
    noiseSamples('White', 42, 100).every((x) => Math.abs(x) <= 1),
    'noise stays within the volume',
);

export function sweepSamples(
    curve: string,
    low: number,
    high: number,
    volume: number,
    count = 240,
) {
    const amp = Math.max(0, Math.min(100, volume)) / 100;
    const ratio = Math.max(1.01, high / Math.max(1, low));
    let phase = 0;
    return Array.from({ length: count }, (_, i) => {
        const t = i / count;
        const step = curve === 'Linear' ? 1 + (ratio - 1) * t : ratio ** t;
        phase += step * 0.15;
        return Math.sin(phase) * amp;
    });
}

export function binauralSamples(beat: number, volume: number, count = 240, carrier = 220) {
    const amp = Math.max(0, Math.min(100, volume)) / 100;
    const beats = Math.max(1, Math.min(12, beat / 2));
    const cycles = Math.max(4, Math.min(80, carrier / 7.33));
    return Array.from({ length: count }, (_, i) => {
        const t = i / count;
        return Math.sin(t * 2 * Math.PI * cycles) * Math.abs(Math.cos(t * Math.PI * beats)) * amp;
    });
}

export function dtmfSamples(
    digits: string,
    toneMs: number,
    gapMs: number,
    volume: number,
    count = 240,
) {
    const amp = Math.max(0, Math.min(100, volume)) / 100;
    const keys = [...digits].filter((key) => /[0-9*#A-D]/i.test(key));
    const slot = Math.max(1, toneMs) + Math.max(0, gapMs);
    const total = Math.max(1, keys.length * slot);
    return Array.from({ length: count }, (_, i) => {
        const ms = (i / count) * total;
        const key = Math.floor(ms / slot);
        const on = ms - key * slot < toneMs;
        const code = keys[key]?.charCodeAt(0);
        if (code === undefined) return 0;
        return on
            ? (Math.sin(i * (0.9 + (code % 7) * 0.1)) + Math.sin(i * (1.7 + (code % 3) * 0.2))) *
                  0.5 *
                  amp
            : 0;
    });
}

console.assert(
    dtmfSamples('', 180, 100, 50).every((x) => x === 0),
    'no keys, no sound',
);
console.assert(
    sweepSamples('Linear', 80, 6000, 100).every((x) => Math.abs(x) <= 1),
    'sweep stays within the volume',
);

type SignalValues = Record<string, string | number | boolean | undefined>;
const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const RATE = 48_000;

export function noteName(frequency: number) {
    const steps = Math.round(12 * Math.log2(frequency / 440)) + 57;
    return `${NOTES[((steps % 12) + 12) % 12]}${Math.floor(steps / 12)}`;
}

const num = (values: SignalValues, key: string, fallback: number) => {
    const x = Number(values[key]);
    return Number.isFinite(x) ? x : fallback;
};

const wavSize = (seconds: number) => {
    const bytes = 44 + Math.round(seconds * RATE) * 2;
    return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`;
};

const DTMF_ROWS = [697, 770, 852, 941];
const DTMF_COLUMNS = [1209, 1336, 1477, 1633];
const DTMF_KEYS = ['123A', '456B', '789C', '*0#D'];

function dtmfPair(key: string) {
    const row = DTMF_KEYS.findIndex((keys) => keys.includes(key.toUpperCase()));
    if (row < 0) return undefined;
    return [
        DTMF_ROWS[row] ?? 697,
        DTMF_COLUMNS[DTMF_KEYS[row]?.indexOf(key.toUpperCase()) ?? 0] ?? 1209,
    ];
}

function dtmfPlan(values: SignalValues) {
    const keys = [...String(values.digits ?? '123#')].filter((key) => dtmfPair(key));
    const toneMs = Math.min(1000, Math.max(40, num(values, 'toneMs', 180)));
    const gapMs = Math.min(1000, Math.max(0, num(values, 'gapMs', 100)));
    const seconds = Math.max(0.1, (keys.length * (toneMs + gapMs)) / 1000);
    return { keys, toneMs, gapMs, seconds };
}

export function signalFacts(kind: string, values: SignalValues) {
    const seconds = Math.min(30, Math.max(0.1, num(values, 'duration', 3)));
    if (kind === 'sweep') {
        const curve = String(values.curve ?? 'Logarithmic');
        const low = Math.min(20_000, Math.max(1, num(values, 'low', 80)));
        const high = Math.min(20_000, Math.max(1, num(values, 'high', 6000)));
        return {
            seconds,
            status: `${curve} sweep · ${low} → ${high} Hz · ${seconds} s · ${wavSize(seconds)} WAV`,
            facts: [
                ['Start note', noteName(low)],
                ['End note', noteName(high)],
                ['Sample rate', '48 kHz'],
            ] as [string, string][],
        };
    }
    if (kind === 'binaural') {
        const carrier = Math.min(1200, Math.max(40, num(values, 'frequency', 220)));
        const beat = Math.min(80, Math.max(0.1, num(values, 'beat', 8)));
        return {
            seconds,
            status: `${carrier} Hz left · ${+(carrier + beat).toFixed(2)} Hz right · ${beat} Hz beat · ${seconds} s`,
            facts: [
                ['Channels', 'Stereo'],
                ['Use', 'Headphones'],
                ['Sample rate', '48 kHz'],
            ] as [string, string][],
        };
    }
    if (kind === 'dtmf') {
        const plan = dtmfPlan(values);
        return {
            seconds: plan.seconds,
            status: plan.keys.length
                ? `${plan.keys.length} keys · ${plan.keys.join('')} · ${plan.seconds.toFixed(2)} s`
                : 'No keypad keys: use 0–9, *, # or A–D',
            facts: [
                ['Tones', 'Two per key, row and column'],
                ['Sample rate', '48 kHz'],
            ] as [string, string][],
        };
    }
    if (kind === 'noise') {
        const color = String(values.noise ?? 'White');
        return {
            seconds,
            status: `${color} noise · ${seconds} s · ${wavSize(seconds)} WAV`,
            facts: [
                [
                    'Spectrum',
                    color === 'Brown'
                        ? 'Falls 6 dB per octave'
                        : color === 'Pink'
                          ? 'Falls 3 dB per octave'
                          : 'Flat',
                ],
                ['Seed', `${num(values, 'seed', 42)} · same seed, same sound`],
                ['Sample rate', '48 kHz'],
            ] as [string, string][],
        };
    }
    const frequency = Math.min(20_000, Math.max(1, num(values, 'frequency', 440)));
    return {
        seconds,
        status: `${String(values.wave ?? 'Sine')} · ${seconds} s · ${wavSize(seconds)} WAV`,
        facts: [
            ['Note', noteName(frequency)],
            ['Period', `${(1000 / frequency).toFixed(2)} ms`],
            ['Sample rate', '48 kHz'],
        ] as [string, string][],
    };
}

function sine(count: number, amp: number, hz: (i: number) => number) {
    let phase = 0;
    return Float32Array.from({ length: count }, (_, i) => {
        phase += (2 * Math.PI * hz(i)) / RATE;
        const fade = Math.min(1, i / 480, (count - i) / 480);
        return Math.sin(phase) * amp * fade;
    });
}

export function signalStereo(kind: string, values: SignalValues) {
    if (kind !== 'binaural') return undefined;
    const { seconds } = signalFacts(kind, values);
    const carrier = Math.min(1200, Math.max(40, num(values, 'frequency', 220)));
    const beat = Math.min(80, Math.max(0.1, num(values, 'beat', 8)));
    const amp = Math.min(100, Math.max(1, num(values, 'volume', 30))) / 100;
    return sine(Math.round(seconds * RATE), amp, () => carrier + beat);
}

export function signalAudio(kind: string, values: SignalValues) {
    const { seconds } = signalFacts(kind, values);
    const count = Math.round(seconds * RATE);
    const volume = Math.min(100, Math.max(1, num(values, 'volume', 30)));
    const amp = volume / 100;
    if (kind === 'sweep') {
        const low = Math.min(20_000, Math.max(1, num(values, 'low', 80)));
        const high = Math.min(20_000, Math.max(1, num(values, 'high', 6000)));
        const linear = String(values.curve ?? 'Logarithmic') === 'Linear';
        return sine(count, amp, (i) =>
            linear ? low + ((high - low) * i) / count : low * (high / low) ** (i / count),
        );
    }
    if (kind === 'binaural')
        return sine(count, amp, () => Math.min(1200, Math.max(40, num(values, 'frequency', 220))));
    if (kind === 'dtmf') {
        const plan = dtmfPlan(values);
        const slot = ((plan.toneMs + plan.gapMs) / 1000) * RATE;
        const tone = (plan.toneMs / 1000) * RATE;
        return Float32Array.from({ length: count }, (_, i) => {
            const index = Math.floor(i / slot);
            const within = i - index * slot;
            const pair = dtmfPair(plan.keys[index] ?? '');
            if (!pair || within >= tone) return 0;
            const t = i / RATE;
            return (
                ((Math.sin(2 * Math.PI * (pair[0] ?? 0) * t) +
                    Math.sin(2 * Math.PI * (pair[1] ?? 0) * t)) /
                    2) *
                amp
            );
        });
    }
    if (kind === 'noise')
        return Float32Array.from(
            noiseSamples(String(values.noise ?? 'White'), num(values, 'seed', 42), volume, count),
        );
    const frequency = Math.min(20_000, Math.max(1, num(values, 'frequency', 440)));
    const wave = String(values.wave ?? 'Sine');
    return Float32Array.from({ length: count }, (_, i) => {
        const phase = ((i * frequency) / RATE) % 1;
        const fade = Math.min(1, i / 480, (count - i) / 480);
        const value =
            wave === 'Square'
                ? phase < 0.5
                    ? 1
                    : -1
                : wave === 'Sawtooth'
                  ? 2 * phase - 1
                  : wave === 'Triangle'
                    ? 1 - 4 * Math.abs(phase - 0.5)
                    : Math.sin(phase * 2 * Math.PI);
        return value * amp * fade;
    });
}

export function clickTrack(values: SignalValues) {
    const bpm = Math.min(260, Math.max(30, num(values, 'bpm', 120)));
    const beats = Math.min(12, Math.max(1, Math.round(num(values, 'beats', 4))));
    const bars = Math.min(4, Math.max(1, Math.round(num(values, 'bars', 2))));
    const amp = Math.min(100, Math.max(1, num(values, 'volume', 30))) / 100;
    const accent = values.accent !== 'Off' && values.accent !== false;
    const step = (60 / bpm) * RATE;
    return Float32Array.from({ length: Math.round(step * beats * bars) }, (_, i) => {
        const beat = Math.floor(i / step);
        const t = (i - beat * step) / RATE;
        const hz = accent && beat % beats === 0 ? 1500 : 1000;
        return t < 0.06 ? Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * 80) * amp : 0;
    });
}

console.assert(clickTrack({ bpm: 120, beats: 4, bars: 2 }).length === 192_000, 'two bars are 4 s');
console.assert(noteName(440) === 'A4' && noteName(261.63) === 'C4', 'note names');
console.assert(signalAudio('tone', { duration: 0.5 }).length === 24_000, 'half a second at 48 kHz');
console.assert(dtmfPair('5')?.join() === '770,1336', 'key 5 is 770 and 1336 Hz');
console.assert(
    signalFacts('dtmf', { digits: '12', toneMs: 200, gapMs: 100 }).seconds === 0.6,
    'two keys of 300 ms',
);
