import { ToolError } from '@/tools/define';

export type Pcm = { channels: Float32Array[]; sampleRate: number };
export type WavDepth = '16-bit PCM' | '24-bit PCM' | '32-bit float';

const MAX_SAMPLES = 160_000_000;

export const framesOf = (audio: Pcm) => audio.channels[0]?.length ?? 0;
export const secondsOf = (audio: Pcm) => framesOf(audio) / audio.sampleRate;
export const gainOf = (db: number) => 10 ** (db / 20);
export const dbOf = (level: number) => 20 * Math.log10(level);
const within = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function roomFor(frames: number, channels: number) {
    if (frames < 1) throw new ToolError('Nothing left to save', 'Keep a longer part of the sound.');
    if (frames * channels > MAX_SAMPLES)
        throw new ToolError(
            'This recording is too long to work on here',
            'Up to about 27 minutes of stereo sound fits. Trim it into parts first.',
            { tool: 'audio-trimmer', values: { start: 0, end: 25 * 60 } },
        );
}

export function encodeWav(audio: Pcm, depth: WavDepth = '16-bit PCM') {
    const frames = framesOf(audio);
    const count = audio.channels.length;
    roomFor(frames, count);
    const bits = depth === '32-bit float' ? 32 : depth === '24-bit PCM' ? 24 : 16;
    const step = bits / 8;
    const block = step * count;
    const length = frames * block;
    const bytes = new Uint8Array(44 + length + (length % 2));
    const view = new DataView(bytes.buffer);
    const tag = (at: number, text: string) => bytes.set(new TextEncoder().encode(text), at);
    tag(0, 'RIFF');
    view.setUint32(4, bytes.length - 8, true);
    tag(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, bits === 32 ? 3 : 1, true);
    view.setUint16(22, count, true);
    view.setUint32(24, audio.sampleRate, true);
    view.setUint32(28, audio.sampleRate * block, true);
    view.setUint16(32, block, true);
    view.setUint16(34, bits, true);
    tag(36, 'data');
    view.setUint32(40, length, true);
    const top = bits === 16 ? 32_768 : 8_388_608;
    audio.channels.forEach((channel, index) => {
        let at = 44 + index * step;
        for (const sample of channel) {
            if (bits === 32) view.setFloat32(at, sample, true);
            else {
                const value = Math.round(within(sample * top, -top, top - 1));
                if (bits === 16) view.setInt16(at, value, true);
                else {
                    view.setUint16(at, value & 0xffff, true);
                    view.setInt8(at + 2, value >> 16);
                }
            }
            at += block;
        }
    });
    return new Blob([bytes], { type: 'audio/wav' });
}

const RADIUS = 8;

export function resample(audio: Pcm, ratio: number, sampleRate = audio.sampleRate): Pcm {
    if (ratio === 1) return { ...audio, sampleRate };
    const total = Math.max(1, Math.round(framesOf(audio) / ratio));
    roomFor(total, audio.channels.length);
    const lowPass = Math.min(1, 1 / ratio);
    const radius = Math.ceil(RADIUS / lowPass);
    const phases = Array.from({ length: 128 }, (_, phase) => {
        const weights = Float64Array.from({ length: 2 * radius }, (_, k) => {
            const x = k - radius + 1 - phase / 128;
            const y = x * lowPass;
            const sinc = Math.abs(y) < 1e-9 ? 1 : Math.sin(Math.PI * y) / (Math.PI * y);
            return Math.abs(x) < radius ? sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / radius)) : 0;
        });
        const sum = weights.reduce((all, weight) => all + weight, 0);
        return weights.map((weight) => weight / sum);
    });
    return {
        sampleRate,
        channels: audio.channels.map((source) => {
            const last = source.length - 1;
            return Float32Array.from({ length: total }, (_, i) => {
                const position = i * ratio;
                const index = Math.floor(position);
                const weights = phases[Math.min(127, Math.floor((position - index) * 128))];
                let value = 0;
                for (let k = 0; k < weights.length; k++)
                    value += source[within(index + k - radius + 1, 0, last)] * weights[k];
                return value;
            });
        }),
    };
}

export const atRate = (audio: Pcm, rate: number) => resample(audio, audio.sampleRate / rate, rate);

export function stretch(audio: Pcm, speed: number, wanted?: number): Pcm {
    const length = framesOf(audio);
    const frames = wanted ?? Math.max(1, Math.round(length / speed));
    roomFor(frames, audio.channels.length);
    if (length === frames) return audio;
    if (length < 32) return resample(audio, length / frames);
    const window = Math.min(length, Math.round(audio.sampleRate * 0.046));
    const overlap = Math.max(8, Math.round(window * 0.38));
    const search = Math.round(audio.sampleRate * 0.014);
    const stride = Math.max(1, Math.floor(audio.sampleRate / 4000));
    const output = audio.channels.map(() => new Float32Array(frames));
    const alike = (at: number, offset: number) => {
        let xy = 0;
        let xx = 0;
        let yy = 0;
        for (let i = 0; i < overlap && offset + i < frames; i += stride)
            for (let c = 0; c < Math.min(audio.channels.length, 2); c++) {
                const a = output[c][offset + i];
                const b = audio.channels[c][at + i];
                xy += a * b;
                xx += a * a;
                yy += b * b;
            }
        return xx * yy > 1e-13 ? xy / Math.sqrt(xx * yy) : 0;
    };
    for (let offset = 0; offset < frames; offset += window - overlap) {
        const ideal = within(Math.round(offset * speed), 0, length - window);
        let best = ideal;
        if (offset) {
            let score = alike(ideal, offset);
            const to = Math.min(length - window, ideal + search);
            for (let at = Math.max(0, ideal - search); at <= to; at += stride) {
                const value = alike(at, offset) - (0.012 * Math.abs(at - ideal)) / search;
                if (value <= score) continue;
                score = value;
                best = at;
            }
        }
        const count = Math.min(window, frames - offset);
        output.forEach((target, c) => {
            const source = audio.channels[c];
            for (let i = 0; i < count; i++) {
                const blend =
                    offset && i < overlap ? 0.5 - 0.5 * Math.cos((Math.PI * i) / overlap) : 1;
                target[offset + i] = target[offset + i] * (1 - blend) + source[best + i] * blend;
            }
        });
    }
    return { sampleRate: audio.sampleRate, channels: output };
}

export function peakOf(audio: Pcm) {
    let peak = 0;
    for (const channel of audio.channels)
        for (const sample of channel) if (Math.abs(sample) > peak) peak = Math.abs(sample);
    return peak;
}

export function averageLevel(audio: Pcm) {
    let energy = 0;
    for (const channel of audio.channels) for (const sample of channel) energy += sample * sample;
    return Math.sqrt(energy / Math.max(1, framesOf(audio) * audio.channels.length));
}

export function shaped(
    audio: Pcm,
    gain: number,
    fadeIn: number,
    fadeOut: number,
    equalPower = false,
): Pcm {
    const length = framesOf(audio);
    const rise = Math.round(fadeIn * audio.sampleRate);
    const fall = Math.round(fadeOut * audio.sampleRate);
    return {
        ...audio,
        channels: audio.channels.map((channel) =>
            channel.map((sample, i) => {
                const level = Math.min(1, rise ? i / rise : 1, fall ? (length - 1 - i) / fall : 1);
                return sample * gain * (equalPower ? Math.sin((level * Math.PI) / 2) : level);
            }),
        ),
    };
}

export type Silence = { threshold: number; minimum: number; padding: number; all: boolean };

export function withoutSilence(audio: Pcm, { threshold, minimum, padding, all }: Silence) {
    const frames = framesOf(audio);
    const block = Math.max(1, Math.round(audio.sampleRate * 0.01));
    const limit = gainOf(threshold) ** 2;
    const least = minimum * audio.sampleRate;
    const keep = Math.round(padding * audio.sampleRate);
    const cuts: [number, number][] = [];
    let quiet = -1;
    const close = (end: number) => {
        const edge = quiet === 0 || end === frames;
        if (quiet >= 0 && end - quiet >= least && (all || edge)) {
            const from = quiet ? quiet + keep : 0;
            const to = end === frames ? end : end - keep;
            if (to > from) cuts.push([from, to]);
        }
        quiet = -1;
    };
    for (let i = 0; i < frames; i += block) {
        const end = Math.min(frames, i + block);
        let energy = 0;
        for (const channel of audio.channels)
            for (let j = i; j < end; j++) energy += channel[j] ** 2;
        if (energy >= limit * (end - i) * audio.channels.length) close(i);
        else if (quiet < 0) quiet = i;
    }
    close(frames);
    const removed = cuts.reduce((sum, [from, to]) => sum + to - from, 0);
    if (removed === frames)
        throw new ToolError(
            'The whole recording is quieter than the threshold',
            'Lower the threshold, such as −60 dB, to keep quieter sound.',
        );
    const channels = audio.channels.map((channel) => {
        const output = new Float32Array(frames - removed);
        let read = 0;
        let write = 0;
        for (const [from, to] of [...cuts, [frames, frames]]) {
            output.set(channel.subarray(read, from), write);
            write += from - read;
            read = to;
        }
        return output;
    });
    return {
        audio: { ...audio, channels } as Pcm,
        cuts: cuts.length,
        removed: removed / audio.sampleRate,
    };
}

export function mono(audio: Pcm): Pcm {
    const [first] = audio.channels;
    if (audio.channels.length < 2 || !first) return audio;
    return {
        ...audio,
        channels: [
            first.map(
                (_, i) =>
                    audio.channels.reduce((sum, channel) => sum + channel[i], 0) /
                    audio.channels.length,
            ),
        ],
    };
}

export function joined(tracks: Pcm[], gap: number, crossfade: number): Pcm {
    const [first] = tracks;
    if (!first) throw new ToolError('Add audio files', 'Choose at least two to join.');
    const { sampleRate } = first;
    const space = Math.round(gap * sampleRate);
    const fade = Math.round(crossfade * sampleRate);
    const overlaps = tracks.map((track, i) =>
        i && !space
            ? Math.min(
                  fade,
                  Math.floor(framesOf(tracks[i - 1]) / 2),
                  Math.floor(framesOf(track) / 2),
              )
            : 0,
    );
    const frames = tracks.reduce(
        (sum, track, i) => sum + framesOf(track) - overlaps[i] + (i ? space : 0),
        0,
    );
    const count = Math.max(...tracks.map((track) => track.channels.length));
    roomFor(frames, count);
    const channels = Array.from({ length: count }, () => new Float32Array(frames));
    let at = 0;
    tracks.forEach((track, index) => {
        const overlap = overlaps[index];
        if (index) at += space - overlap;
        channels.forEach((target, c) => {
            const source = track.channels[c] ?? track.channels[0];
            for (let i = 0; i < overlap; i++) {
                const mix = (i + 1) / (overlap + 1);
                target[at + i] = target[at + i] * (1 - mix) + source[i] * mix;
            }
            target.set(source.subarray(overlap), at + overlap);
        });
        at += framesOf(track);
    });
    return { sampleRate, channels };
}

export function frequencies(real: Float32Array) {
    const size = real.length;
    const imaginary = new Float32Array(size);
    for (let i = 1, j = 0; i < size; i++) {
        let bit = size >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) [real[i], real[j]] = [real[j], real[i]];
    }
    for (let span = 2; span <= size; span *= 2) {
        const half = span / 2;
        for (let j = 0; j < half; j++) {
            const angle = (-2 * Math.PI * j) / span;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            for (let i = j; i < size; i += span) {
                const k = i + half;
                const re = real[k] * cos - imaginary[k] * sin;
                const im = real[k] * sin + imaginary[k] * cos;
                real[k] = real[i] - re;
                imaginary[k] = imaginary[i] - im;
                real[i] += re;
                imaginary[i] += im;
            }
        }
    }
    return real.subarray(0, size / 2).map((value, i) => Math.hypot(value, imaginary[i]));
}

const TONE: Pcm = {
    sampleRate: 8000,
    channels: [
        Float32Array.from({ length: 8000 }, (_, i) => Math.sin((2 * Math.PI * 500 * i) / 8000)),
    ],
};
const loudest = (audio: Pcm) => {
    const bins = frequencies(audio.channels[0].slice(2048, 4096));
    return (bins.indexOf(Math.max(...bins)) * audio.sampleRate) / 2048;
};
console.assert(
    Math.abs(loudest(stretch(TONE, 1.5)) - 500) < 8 && framesOf(stretch(TONE, 2)) === 4000,
    'a new tempo keeps the pitch',
);
console.assert(Math.abs(loudest(resample(TONE, 2)) - 1000) < 8, 'double speed is an octave up');
console.assert(
    framesOf(joined([TONE, TONE], 0.5, 0)) === 20_000 &&
        framesOf(joined([TONE, TONE], 0, 0.5)) === 12_000,
    'gaps add time and crossfades take it',
);
console.assert(
    withoutSilence(joined([TONE, TONE], 0.5, 0), {
        threshold: -40,
        minimum: 0.3,
        padding: 0.1,
        all: true,
    }).removed === 0.3,
    'a pause is cut down to its padding',
);
