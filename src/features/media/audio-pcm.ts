export interface PcmAudio {
    channels: Float32Array[];
    sampleRate: number;
}

export type WavDepth = '16-bit PCM' | '24-bit PCM' | '32-bit float';
export const MAX_AUDIO_FRAMES = 28_800_000;
export const clip = (value: number, low: number, high: number) =>
    Math.max(low, Math.min(high, value));
export const gainForDb = (db: number) => 10 ** (db / 20);
export const framesOf = (audio: PcmAudio) => audio.channels[0]?.length ?? 0;
export const durationOf = (audio: PcmAudio) => framesOf(audio) / audio.sampleRate;
export const pcmCopy = (audio: PcmAudio) => ({
    ...audio,
    channels: audio.channels.map((channel) => channel.slice()),
});

export function assertAudioSize(frames: number, channels: number) {
    if (
        !Number.isSafeInteger(frames) ||
        frames < 1 ||
        channels < 1 ||
        frames * channels > MAX_AUDIO_FRAMES
    )
        throw new Error(
            'The decoded audio is too short or exceeds the workspace limit. Use a shorter recording or fewer channels.',
        );
}

export function encodeWav(
    audio: PcmAudio,
    depth: WavDepth = '16-bit PCM',
): Uint8Array<ArrayBuffer> {
    const frames = framesOf(audio);
    const count = audio.channels.length;
    assertAudioSize(frames, count);
    const bits = depth === '32-bit float' ? 32 : depth === '24-bit PCM' ? 24 : 16;
    const stride = bits / 8;
    const block = stride * count;
    const length = frames * block;
    const bytes = new Uint8Array(44 + length + (length % 2));
    const view = new DataView(bytes.buffer);
    const tag = (offset: number, text: string) => bytes.set(new TextEncoder().encode(text), offset);
    tag(0, 'RIFF');
    view.setUint32(4, bytes.length - 8, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, depth === '32-bit float' ? 3 : 1, true);
    view.setUint16(22, count, true);
    view.setUint32(24, audio.sampleRate, true);
    view.setUint32(28, audio.sampleRate * block, true);
    view.setUint16(32, block, true);
    view.setUint16(34, bits, true);
    tag(36, 'data');
    view.setUint32(40, length, true);
    let cursor = 44;
    for (let index = 0; index < frames; index++) {
        for (const channel of audio.channels) {
            const sample = Number.isFinite(channel[index]) ? channel[index] : 0;
            if (bits === 32) view.setFloat32(cursor, sample, true);
            else {
                const max = bits === 16 ? 32768 : 8388608;
                const value = Math.round(clip(sample * max, -max, max - 1));
                if (bits === 16) view.setInt16(cursor, value, true);
                else {
                    bytes[cursor] = value & 255;
                    bytes[cursor + 1] = (value >> 8) & 255;
                    bytes[cursor + 2] = (value >> 16) & 255;
                }
            }
            cursor += stride;
        }
    }
    return bytes;
}

export function readPcmWav(buffer: ArrayBuffer): PcmAudio | undefined {
    if (buffer.byteLength < 44) return;
    const view = new DataView(buffer);
    if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57415645) return;
    let format = 0,
        bits = 0,
        channels = 0,
        sampleRate = 0,
        stride = 0,
        start = 0,
        length = 0;
    for (let offset = 12; offset + 8 <= view.byteLength;) {
        const id = view.getUint32(offset);
        const size = view.getUint32(offset + 4, true);
        const body = offset + 8;
        if (body + size > view.byteLength) return;
        if (id === 0x666d7420 && size >= 16) {
            format = view.getUint16(body, true);
            channels = view.getUint16(body + 2, true);
            sampleRate = view.getUint32(body + 4, true);
            stride = view.getUint16(body + 12, true);
            bits = view.getUint16(body + 14, true);
            if (format === 0xfffe && size >= 40) format = view.getUint16(body + 24, true);
        } else if (id === 0x64617461) {
            start = body;
            length = size;
            break;
        }
        offset = body + size + (size % 2);
    }
    if (!((format === 1 && [8, 16, 24, 32].includes(bits)) || (format === 3 && bits === 32)))
        return;
    const size = bits / 8;
    if (
        !start ||
        !sampleRate ||
        sampleRate > 384000 ||
        !channels ||
        channels > 16 ||
        stride !== size * channels
    )
        return;
    const frames = Math.floor(length / stride);
    assertAudioSize(frames, channels);
    const result = Array.from({ length: channels }, () => new Float32Array(frames));
    for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
            const at = start + i * stride + c * size;
            const value =
                format === 3
                    ? view.getFloat32(at, true)
                    : bits === 8
                      ? (view.getUint8(at) - 128) / 128
                      : bits === 16
                        ? view.getInt16(at, true) / 32768
                        : bits === 24
                          ? (view.getUint8(at) |
                                (view.getUint8(at + 1) << 8) |
                                (view.getInt8(at + 2) << 16)) /
                            8388608
                          : view.getInt32(at, true) / 2147483648;
            result[c][i] = Number.isFinite(value) ? value : 0;
        }
    }
    return { channels: result, sampleRate };
}

/** Windowed-sinc interpolation. The filter narrows when downsampling to limit aliasing. */
export function sampleSpeed(
    audio: PcmAudio,
    ratio: number,
    sampleRate = audio.sampleRate,
): PcmAudio {
    if (ratio === 1 && sampleRate === audio.sampleRate) return audio;
    const total = Math.max(1, Math.round(framesOf(audio) / ratio));
    assertAudioSize(total, audio.channels.length);
    const lowPass = Math.min(1, 1 / ratio);
    const radius = 8;
    // Quantized phases keep coefficient calculation out of the sample loop.
    const phases = Array.from({ length: 128 }, (_, phase) => {
        const coefficients = new Float64Array(2 * radius);
        let sum = 0;
        for (let k = 0; k < coefficients.length; k++) {
            const x = k - radius + 1 - phase / 128;
            const y = x * lowPass;
            const sinc = Math.abs(y) < 1e-9 ? 1 : Math.sin(Math.PI * y) / (Math.PI * y);
            coefficients[k] =
                Math.abs(x) < radius
                    ? lowPass * sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / radius))
                    : 0;
            sum += coefficients[k];
        }
        return coefficients.map((value) => value / sum);
    });
    return {
        sampleRate,
        channels: audio.channels.map((src) => {
            const output = new Float32Array(total);
            for (let i = 0; i < total; i++) {
                const pos = i * ratio,
                    index = Math.floor(pos);
                const coefficients = phases[Math.min(127, Math.floor((pos - index) * 128))];
                let value = 0;
                for (let k = 0; k < coefficients.length; k++)
                    value += src[clip(index + k - radius + 1, 0, src.length - 1)] * coefficients[k];
                output[i] = value;
            }
            return output;
        }),
    };
}

/** Waveform-similarity overlap-add. Select one time alignment for every channel. */
export function stretchAudio(audio: PcmAudio, speed: number, requestedFrames?: number): PcmAudio {
    const length = framesOf(audio);
    const frames = requestedFrames ?? Math.max(1, Math.round(length / speed));
    assertAudioSize(frames, audio.channels.length);
    if (length === frames) return pcmCopy(audio);
    if (length < 32) return sampleSpeed(audio, length / frames);
    const window = Math.min(length, Math.round(audio.sampleRate * 0.046));
    const overlap = Math.max(8, Math.round(window * 0.38));
    const hop = window - overlap;
    const search = Math.round(audio.sampleRate * 0.014);
    const output = audio.channels.map(() => new Float32Array(frames));
    const stride = Math.max(1, Math.floor(audio.sampleRate / 4000));
    const correlation = (at: number, offset: number) => {
        let xy = 0,
            xx = 0,
            yy = 0;
        for (let i = 0; i < overlap && offset + i < frames; i += stride) {
            for (let c = 0; c < Math.min(audio.channels.length, 2); c++) {
                const a = output[c][offset + i],
                    b = audio.channels[c][at + i];
                xy += a * b;
                xx += a * a;
                yy += b * b;
            }
        }
        return xx * yy > 1e-13 ? xy / Math.sqrt(xx * yy) : 0;
    };
    for (let offset = 0; offset < frames; offset += hop) {
        const ideal = clip(Math.round(offset * speed), 0, length - window);
        let best = ideal;
        if (offset) {
            let score = correlation(ideal, offset);
            for (
                let at = Math.max(0, ideal - search);
                at <= Math.min(length - window, ideal + search);
                at += stride
            ) {
                const value =
                    correlation(at, offset) - (0.012 * Math.abs(at - ideal)) / Math.max(1, search);
                if (value > score) {
                    score = value;
                    best = at;
                }
            }
        }
        const count = Math.min(window, frames - offset);
        for (let channel = 0; channel < output.length; channel++) {
            const dst = output[channel],
                src = audio.channels[channel];
            for (let i = 0; i < count; i++) {
                const blend =
                    offset && i < overlap ? 0.5 - 0.5 * Math.cos((Math.PI * i) / overlap) : 1;
                dst[offset + i] = dst[offset + i] * (1 - blend) + src[best + i] * blend;
            }
        }
    }
    return { sampleRate: audio.sampleRate, channels: output };
}
