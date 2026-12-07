import type { DesignValues } from '@/features/design/specs';

import {
    durationOf,
    framesOf,
    gainForDb,
    sampleSpeed,
    stretchAudio,
    type PcmAudio,
} from './audio-pcm';
import { mediaNumber, mediaString, type MediaWorkflow } from './media-workflows';
function trim(audio: PcmAudio, values: DesignValues) {
    const start = Math.round(mediaNumber(values, 'start') * audio.sampleRate);
    const end = Math.min(
        framesOf(audio),
        Math.round((mediaNumber(values, 'end') || durationOf(audio)) * audio.sampleRate),
    );
    if (start >= end)
        throw new Error('Choose an end after the start and within the audio duration.');
    return { ...audio, channels: audio.channels.map((channel) => channel.slice(start, end)) };
}

function volume(
    audio: PcmAudio,
    values: DesignValues,
    gain = gainForDb(mediaNumber(values, 'gain')),
) {
    const fadeIn = Math.round(mediaNumber(values, 'fadeIn') * audio.sampleRate);
    const fadeOut = Math.round(mediaNumber(values, 'fadeOut') * audio.sampleRate);
    const equalPower = mediaString(values, 'curve') === 'Equal power';
    for (const channel of audio.channels) {
        for (let i = 0; i < channel.length; i++) {
            const level = Math.min(
                1,
                fadeIn ? i / fadeIn : 1,
                fadeOut ? (channel.length - 1 - i) / fadeOut : 1,
            );
            channel[i] *= gain * (equalPower ? Math.sin((level * Math.PI) / 2) : level);
        }
    }
    return audio;
}

function filterSilence(audio: PcmAudio, values: DesignValues) {
    const frames = framesOf(audio);
    const blockSize = Math.max(1, Math.round(audio.sampleRate * 0.01));
    const limit = gainForDb(mediaNumber(values, 'threshold')) ** 2;
    const minimum = mediaNumber(values, 'minimum') * audio.sampleRate;
    const padding = Math.round(mediaNumber(values, 'padding') * audio.sampleRate);
    const all = mediaString(values, 'mode') === 'All pauses';
    const cuts: [number, number][] = [];
    let quietStart = -1;
    for (let i = 0; i < frames; i += blockSize) {
        const end = Math.min(frames, i + blockSize);
        let energy = 0;
        for (const channel of audio.channels)
            for (let j = i; j < end; j++) energy += channel[j] ** 2;
        if (i < end && energy < limit * (end - i) * audio.channels.length) {
            if (quietStart < 0) quietStart = i;
        } else if (quietStart >= 0) {
            if (i - quietStart >= minimum && (all || quietStart === 0))
                cuts.push([quietStart + (quietStart ? padding : 0), i - padding]);
            quietStart = -1;
        }
    }
    if (quietStart >= 0 && frames - quietStart >= minimum)
        cuts.push([quietStart + (quietStart ? padding : 0), frames]);
    const valid = cuts.filter(([a, b]) => b > a);
    const length = frames - valid.reduce((sum, [a, b]) => sum + b - a, 0);
    if (!length)
        throw new Error(
            'The entire file falls below this threshold. Lower the threshold to keep quieter audio.',
        );
    return {
        ...audio,
        channels: audio.channels.map((channel) => {
            const output = new Float32Array(length);
            let read = 0;
            let write = 0;
            for (const [start, end] of valid) {
                output.set(channel.subarray(read, start), write);
                write += start - read;
                read = end;
            }
            output.set(channel.subarray(read), write);
            return output;
        }),
    };
}

function editChannels(audio: PcmAudio, mode: string) {
    const [left, right] = audio.channels;
    if (mode === 'Mix to mono') {
        const mono = new Float32Array(left.length);
        for (const channel of audio.channels)
            for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / audio.channels.length;
        return { ...audio, channels: [mono] };
    }
    if (mode === 'Duplicate to stereo' && !right) return { ...audio, channels: [left, left] };
    if (mode === 'Extract left') return { ...audio, channels: [left] };
    if (!right) throw new Error('Choose audio with a right channel or select Duplicate to stereo.');
    if (mode === 'Duplicate to stereo') return { ...audio, channels: [left, right] };
    return {
        ...audio,
        channels: mode === 'Extract right' ? [right] : [right, left, ...audio.channels.slice(2)],
    };
}

export function transformAudio(slug: MediaWorkflow, audio: PcmAudio, values: DesignValues) {
    const speed = mediaNumber(values, 'speed', 1);
    switch (slug) {
        case 'audio-trim':
            audio = trim(audio, values);
            break;
        case 'extract-audio':
            audio = volume(trim(audio, values), values);
            break;
        case 'audio-volume':
        case 'audio-fade':
            audio = volume(audio, values);
            break;
        case 'audio-reverse':
            audio.channels.forEach((channel) => channel.reverse());
            break;
        case 'normalize': {
            let peak = 0;
            for (const channel of audio.channels)
                for (const sample of channel) peak = Math.max(peak, Math.abs(sample));
            if (peak)
                audio = volume(audio, values, gainForDb(mediaNumber(values, 'target')) / peak);
            break;
        }
        case 'audio-speed':
            audio = sampleSpeed(audio, speed);
            break;
        case 'tempo':
            audio = stretchAudio(audio, speed);
            break;
        case 'pitch': {
            const ratio = 2 ** (mediaNumber(values, 'semitones') / 12);
            if (ratio !== 1)
                audio = stretchAudio(sampleSpeed(audio, ratio), 1 / ratio, framesOf(audio));
            break;
        }
        case 'remove-silence':
            audio = filterSilence(audio, values);
            break;
        case 'channels':
            audio = editChannels(audio, mediaString(values, 'mode'));
            break;
    }
    return audio;
}
