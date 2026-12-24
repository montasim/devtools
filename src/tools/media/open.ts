import {
    ALL_FORMATS,
    AudioSample,
    AudioSampleSink,
    AudioSampleSource,
    BlobSource,
    BufferTarget,
    canEncodeAudio,
    Input,
    Mp3OutputFormat,
    Mp4OutputFormat,
    Output,
    Quality,
    type InputAudioTrack,
} from 'mediabunny';

import { ToolError, type RunContext } from '@/tools/define';
import { atRate, framesOf, roomFor, type Pcm } from '@/tools/media/pcm';

export const openMedia = (file: Blob) =>
    new Input({ source: new BlobSource(file), formats: ALL_FORMATS });

const nameOf = (file: Blob) => (file instanceof File ? file.name : 'This file');

export async function tracksOf(file: Blob) {
    const input = openMedia(file);
    try {
        return {
            input,
            format: await input.getFormat(),
            video: await input.getPrimaryVideoTrack(),
            audio: await input.getPrimaryAudioTrack(),
        };
    } catch {
        throw new ToolError(
            'This file can’t be read',
            `${nameOf(file)} isn’t audio or video this page knows, or it is damaged. Try MP4, WebM, MP3, WAV, M4A, OGG or FLAC.`,
        );
    }
}

async function samplesOf(
    track: InputAudioTrack,
    context: RunContext,
    start: number,
    end: number | undefined,
): Promise<Pcm> {
    const sampleRate = await track.getSampleRate();
    const count = await track.getNumberOfChannels();
    const length = (await track.computeDuration()) - start;
    const pieces: { at: number; channels: Float32Array[] }[] = [];
    let frames = 0;
    for await (const sample of new AudioSampleSink(track).samples(start, end)) {
        const from = Math.round((sample.timestamp - start) * sampleRate);
        const skip = Math.min(sample.numberOfFrames, Math.max(0, -from));
        const size = sample.numberOfFrames - skip;
        if (size > 0) {
            const channels = Array.from({ length: count }, (_, planeIndex) => {
                const data = new Float32Array(size);
                sample.copyTo(data, { planeIndex, format: 'f32-planar', frameOffset: skip });
                return data;
            });
            pieces.push({ at: from + skip, channels });
            frames = Math.max(frames, from + skip + size);
        }
        context.progress(Math.min(length, sample.timestamp - start), length);
        sample.close();
        roomFor(Math.max(1, frames), count);
    }
    const total =
        end === undefined ? frames : Math.min(frames, Math.round((end - start) * sampleRate));
    if (total < 1)
        throw new ToolError(
            'No sound in this part',
            'Choose a start and end inside the recording.',
        );
    return {
        sampleRate,
        channels: Array.from({ length: count }, (_, c) => {
            const whole = new Float32Array(total);
            for (const { at, channels } of pieces)
                if (at < total) whole.set(channels[c].subarray(0, total - at), at);
            return whole;
        }),
    };
}

export async function decodeSound(
    file: Blob,
    context: RunContext,
    { start = 0, end }: { start?: number; end?: number } = {},
) {
    const { input, audio } = await tracksOf(file);
    try {
        if (!audio)
            throw new ToolError(
                'No sound found',
                `${nameOf(file)} has no sound track, so there’s nothing to work on here.`,
            );
        if (!(await audio.canDecode()))
            throw new ToolError(
                'This browser can’t read this sound',
                `It uses ${(await audio.getCodec()) ?? 'an unknown codec'}. Try Chrome or Edge, or save it as MP3 or WAV first.`,
            );
        return await samplesOf(audio, context, start, end);
    } finally {
        input.dispose();
    }
}

const RATES = [48_000, 44_100, 32_000];

const encodable = (audio: Pcm): Pcm => {
    const ready = RATES.includes(audio.sampleRate) ? audio : atRate(audio, 48_000);
    return ready.channels.length > 2 ? { ...ready, channels: ready.channels.slice(0, 2) } : ready;
};

export async function addSound(source: AudioSampleSource, audio: Pcm, context: RunContext) {
    const frames = framesOf(audio);
    for (let from = 0; from < frames; from += audio.sampleRate) {
        const size = Math.min(audio.sampleRate, frames - from);
        const data = new Float32Array(size * audio.channels.length);
        audio.channels.forEach((channel, c) =>
            data.set(channel.subarray(from, from + size), c * size),
        );
        const sample = new AudioSample({
            data,
            format: 'f32-planar',
            numberOfChannels: audio.channels.length,
            sampleRate: audio.sampleRate,
            timestamp: from / audio.sampleRate,
        });
        await source.add(sample);
        sample.close();
        context.progress(from + size, frames);
    }
    source.close();
}

export type SoundFormat = 'MP3' | 'M4A';

export async function encodeSound(given: Pcm, format: SoundFormat, context: RunContext) {
    const audio = encodable(given);
    const codec = format === 'MP3' ? 'mp3' : 'aac';
    if (codec === 'mp3' && !(await canEncodeAudio('mp3'))) {
        const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
        registerMp3Encoder();
    }
    if (codec === 'aac' && !(await canEncodeAudio('aac')))
        throw new ToolError(
            'This browser can’t write M4A',
            'Download MP3 or WAV instead, or use Chrome, Edge or Safari on Windows or Mac.',
        );
    const target = new BufferTarget();
    const output = new Output({
        format: codec === 'mp3' ? new Mp3OutputFormat() : new Mp4OutputFormat(),
        target,
    });
    const source = new AudioSampleSource({
        codec,
        quality: new Quality({ bitrate: 96_000 * audio.channels.length }),
    });
    output.addAudioTrack(source);
    await output.start();
    await addSound(source, audio, context);
    await output.finalize();
    if (!target.buffer) throw new ToolError('The file could not be written', 'Try WAV instead.');
    return new Blob([target.buffer], { type: codec === 'mp3' ? 'audio/mpeg' : 'audio/mp4' });
}
