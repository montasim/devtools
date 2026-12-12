import type { DesignValues } from '@/features/design/specs';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';

import type { AudioEdit, AudioEditResult } from './audio-edit.worker';
import {
    assertAudioSize,
    clip,
    durationOf,
    encodeWav,
    framesOf,
    readPcmWav,
    sampleSpeed,
    type PcmAudio,
    type WavDepth,
} from './audio-pcm';
import { mediaStamp, reportFiles, type MediaOutput, type OnMediaStep } from './media-output';
import { SPEECH_RATE, transcribe } from './transcribe';
import { mediaNumber, mediaString, type MediaWorkflow } from './media-workflows';

export async function decodeAudio(file: Blob, rate?: number): Promise<PcmAudio> {
    const buffer = await file.arrayBuffer();
    const wav = readPcmWav(buffer);
    if (wav)
        return rate && rate !== wav.sampleRate
            ? sampleSpeed(wav, wav.sampleRate / rate, rate)
            : wav;
    const metadata = rate ? undefined : await inspectAudio(file);
    const sampleRate = rate ?? metadata?.tags.format.sampleRate ?? 48000;
    let decoded: AudioBuffer;
    try {
        decoded = await new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(buffer);
    } catch {
        const inspection = rate ? await inspectAudio(file) : metadata;
        if (inspection?.videoWithoutAudio)
            throw new Error(
                'This video has no audio track. Choose a recording with sound or a separate audio file.',
            );
        throw new Error(
            'Could not decode this audio in your browser. Choose a supported audio or video file with an audio track.',
        );
    }
    assertAudioSize(decoded.length, decoded.numberOfChannels);
    return {
        sampleRate: decoded.sampleRate,
        channels: Array.from({ length: decoded.numberOfChannels }, (_, index) =>
            decoded.getChannelData(index),
        ),
    };
}

async function inspectAudio(file: Blob) {
    try {
        const { parseBlob, TrackType } = await import('music-metadata');
        const tags = await parseBlob(file, { skipCovers: true });
        const tracks = tags.format.trackInfo;
        const videoWithoutAudio =
            tracks.some(({ type }) => type === TrackType.video) &&
            tracks.every(({ type }) => type !== undefined && type !== TrackType.audio);
        return { tags, videoWithoutAudio };
    } catch {
        return undefined;
    }
}

export function wavFile(audio: PcmAudio, name: string, depth?: WavDepth) {
    return new File([encodeWav(audio, depth)], name + '.wav', { type: 'audio/wav' });
}

async function renderEditedAudio(
    slug: MediaWorkflow,
    audio: PcmAudio,
    values: DesignValues,
    signal: AbortSignal,
): Promise<MediaOutput> {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./audio-edit.worker.ts', import.meta.url), {
        type: 'module',
    });
    let abort: () => void = () => {};
    try {
        const { buffer, summary } = await new Promise<
            Extract<AudioEditResult, { buffer: Uint8Array }>
        >((resolve, reject) => {
            abort = () => reject(signal.reason);
            signal.addEventListener('abort', abort, { once: true });
            worker.onmessage = ({ data }: MessageEvent<AudioEditResult>) => {
                if ('error' in data) reject(new Error(data.error));
                else resolve(data);
            };
            worker.onerror = () =>
                reject(new Error('The browser could not finish processing the audio.'));
            const transfer = [...new Set(audio.channels.map(({ buffer }) => buffer))];
            worker.postMessage({ slug, audio, values } satisfies AudioEdit, transfer);
        });
        const file = new File([buffer], slug + '.wav', { type: 'audio/wav' });
        return { summary, files: [file], preview: file };
    } finally {
        signal.removeEventListener('abort', abort);
        worker.terminate();
    }
}

async function joinAudio(files: File[], values: DesignValues, signal: AbortSignal) {
    const tracks: PcmAudio[] = [];
    let totalSamples = 0;
    for (const file of files) {
        signal.throwIfAborted();
        const track = await decodeAudio(file, tracks[0]?.sampleRate);
        totalSamples += framesOf(track) * track.channels.length;
        assertAudioSize(totalSamples, 1);
        tracks.push(track);
    }
    const { sampleRate } = tracks[0];
    const count = Math.max(...tracks.map((track) => track.channels.length));
    const gap = Math.round(mediaNumber(values, 'gap') * sampleRate);
    const fade = Math.round(mediaNumber(values, 'crossfade') * sampleRate);
    const offsets = tracks.map((track, i) =>
        i && !gap
            ? Math.min(
                  fade,
                  Math.floor(framesOf(tracks[i - 1]) / 2),
                  Math.floor(framesOf(track) / 2),
              )
            : 0,
    );
    const frames = tracks.reduce(
        (sum, track, i) => sum + framesOf(track) - offsets[i] + (i ? gap : 0),
        0,
    );
    assertAudioSize(frames, count);
    const channels = Array.from({ length: count }, () => new Float32Array(frames));
    let position = 0;
    tracks.forEach((track, index) => {
        const overlap = offsets[index];
        if (index) position += gap - overlap;
        channels.forEach((dest, c) => {
            const source =
                track.channels[c] ?? (track.channels.length === 1 ? track.channels[0] : undefined);
            if (!source) return;
            for (let i = 0; i < overlap; i++) {
                const mix = (i + 1) / (overlap + 1);
                dest[position + i] = dest[position + i] * (1 - mix) + source[i] * mix;
            }
            dest.set(source.subarray(overlap), position + overlap);
        });
        position += framesOf(track);
    });
    return { sampleRate, channels };
}

function waveformPath(audio: PcmAudio, width: number, height: number) {
    const frames = framesOf(audio);
    const band = height / audio.channels.length;
    return audio.channels
        .map((channel, index) =>
            Array.from({ length: width }, (_, x) => {
                const start = Math.floor((x * frames) / width);
                const end = Math.max(start + 1, Math.floor(((x + 1) * frames) / width));
                let low = 0;
                let high = 0;
                for (let i = start; i < end; i++) {
                    low = Math.min(low, channel[i]);
                    high = Math.max(high, channel[i]);
                }
                const center = (index + 0.5) * band;
                return (
                    'M' +
                    (x + 0.5) +
                    ' ' +
                    (center - high * band * 0.46).toFixed(1) +
                    'V' +
                    (center - low * band * 0.46 + 0.5).toFixed(1)
                );
            }).join(''),
        )
        .join('');
}

async function renderWaveform(audio: PcmAudio, values: DesignValues) {
    const width = mediaNumber(values, 'width', 1200);
    const height = mediaNumber(values, 'height', 360);
    const color = mediaString(values, 'color', '#22c55e');
    const background = mediaString(values, 'background', '#152138');
    const path = waveformPath(audio, width, height);
    const { canvas, context } = canvasAt(width, height);
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = color;
    context.stroke(new Path2D(path));
    return [
        new File([await encodeCanvas(canvas, 'image/png')], 'waveform.png', { type: 'image/png' }),
        new File(
            [
                `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${background}"/><path stroke="${color}" d="${path}"/></svg>`,
            ],
            'waveform.svg',
            { type: 'image/svg+xml' },
        ),
    ];
}

export function spectrum(real: Float32Array) {
    const imaginary = new Float32Array(real.length);
    for (let i = 1, j = 0; i < real.length; i++) {
        let bit = real.length >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) [real[i], real[j]] = [real[j], real[i]];
    }
    for (let size = 2; size <= real.length; size *= 2) {
        const half = size / 2;
        for (let j = 0; j < half; j++) {
            const angle = (-2 * Math.PI * j) / size;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            for (let i = j; i < real.length; i += size) {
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
    return real.subarray(0, real.length / 2).map((value, i) => Math.hypot(value, imaginary[i]));
}

async function renderSpectrum(audio: PcmAudio, values: DesignValues) {
    const size = Number(mediaString(values, 'fft'));
    const max = Math.min(mediaNumber(values, 'maxFrequency'), audio.sampleRate / 2);
    const { canvas, context } = canvasAt(800, 390);
    const width = 740;
    const height = 340;
    const heat = context.createImageData(width, height);
    const bins = new Float64Array(size / 2);
    const log = mediaString(values, 'scale') === 'Log';
    const frequency = (ratio: number) => (log ? 20 * (max / 20) ** ratio : max * ratio);
    const highestBin = Math.min(bins.length - 1, Math.ceil((max * size) / audio.sampleRate));
    for (let x = 0; x < width; x++) {
        const start = Math.round((x * (framesOf(audio) - 1)) / (width - 1) - size / 2);
        const window = Float32Array.from({ length: size }, (_, i) => {
            const sample =
                audio.channels.reduce((sum, channel) => sum + (channel[start + i] ?? 0), 0) /
                audio.channels.length;
            return sample * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
        });
        const result = spectrum(window);
        for (let i = 1; i <= highestBin; i++) bins[i] += result[i];
        for (let y = 0; y < height; y++) {
            const bin = Math.round((frequency(1 - y / (height - 1)) * size) / audio.sampleRate);
            const db =
                20 *
                Math.log10(
                    Math.max(1e-8, ((result[Math.min(result.length - 1, bin)] ?? 0) * 4) / size),
                );
            const level = clip((db + 78) / 78, 0, 1);
            heat.data.set(
                [
                    Math.round(10 + 245 * level ** 2),
                    Math.round(17 + 212 * level),
                    Math.round(34 + 170 * Math.sin((level * Math.PI) / 2)),
                    255,
                ],
                (y * width + x) * 4,
            );
        }
    }
    const dominant = bins.reduce((best, value, index) => (value > bins[best] ? index : best), 0);
    context.fillStyle = '#152138';
    context.fillRect(0, 0, 800, 390);
    context.putImageData(heat, 43, 12);
    context.font = '11px sans-serif';
    context.fillStyle = '#e2e8f0';
    context.textAlign = 'right';
    for (let i = 0; i <= 4; i++)
        context.fillText(
            Math.round(frequency(1 - i / 4)) + ' Hz',
            39,
            Math.min(354, 20 + (i * (height - 8)) / 4),
        );
    context.fillText(mediaStamp(durationOf(audio)), 783, 371);
    context.textAlign = 'left';
    context.fillText('0 s', 43, 371);
    return {
        file: new File([await encodeCanvas(canvas, 'image/png')], 'spectrogram.png', {
            type: 'image/png',
        }),
        dominant: Math.round((dominant * audio.sampleRate) / size),
    };
}

export async function processAudio(
    slug: MediaWorkflow,
    files: File[],
    values: DesignValues,
    signal: AbortSignal,
    onStep: OnMediaStep = () => {},
): Promise<MediaOutput> {
    const source = files[0];
    onStep({ label: files.length > 1 ? `Reading ${files.length} files` : 'Reading the audio' });
    const audio =
        slug === 'audio-join'
            ? await joinAudio(files, values, signal)
            : await decodeAudio(
                  source,
                  slug === 'audio-to-wav'
                      ? mediaNumber(values, 'sampleRate')
                      : slug === 'transcribe'
                        ? SPEECH_RATE
                        : undefined,
              );
    signal.throwIfAborted();
    switch (slug) {
        case 'transcribe':
            return transcribe(audio, values, source, signal, onStep);
        case 'audio-inspector': {
            const tags = (await inspectAudio(source))?.tags;
            const rows = [
                { label: 'File', value: source.name },
                { label: 'Size', value: new Intl.NumberFormat().format(source.size) + ' bytes' },
                { label: 'Duration', value: mediaStamp(durationOf(audio)) },
                { label: 'Sample rate', value: audio.sampleRate + ' Hz' },
                { label: 'Channels', value: String(audio.channels.length) },
                ...Object.entries({
                    Container: tags?.format.container,
                    Codec: tags?.format.codec,
                    Bitrate: tags?.format.bitrate
                        ? Math.round(tags.format.bitrate / 1000) + ' kbps'
                        : undefined,
                    'Bits per sample': tags?.format.bitsPerSample,
                    Title: tags?.common.title,
                    Artist: tags?.common.artist,
                    Album: tags?.common.album,
                    Year: tags?.common.year,
                })
                    .filter(([, value]) => value !== undefined)
                    .map(([label, value]) => ({ label, value: String(value) })),
            ];
            const images = await renderWaveform(audio, values);
            return {
                summary: 'Audio properties',
                files: [...reportFiles('audio-properties', rows), ...images],
                preview: images[0],
                rows,
            };
        }
        case 'waveform': {
            const files = await renderWaveform(audio, values);
            return {
                summary: 'Waveform · ' + mediaStamp(durationOf(audio)),
                preview: files[0],
                files,
            };
        }
        case 'spectrogram': {
            const { file, dominant } = await renderSpectrum(audio, values);
            return {
                summary: 'Spectrogram · ' + mediaStamp(durationOf(audio)),
                files: [file],
                preview: file,
                rows: [
                    {
                        label: 'Dominant frequency',
                        value: dominant ? dominant + ' Hz' : 'No energy detected',
                    },
                ],
            };
        }
    }
    return renderEditedAudio(slug, audio, values, signal);
}
