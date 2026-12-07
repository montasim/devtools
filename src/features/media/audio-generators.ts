import type { DesignValues } from '@/features/design/specs';

import { assertAudioSize, type PcmAudio } from './audio-pcm';
import { mediaEnabled, mediaNumber, mediaString, type MediaGenerator } from './media-workflows';

export const GENERATOR_RATE = 48000;
const TAU = 2 * Math.PI;
const dtmfRows = [697, 770, 852, 941],
    dtmfCols = [1209, 1336, 1477, 1633];
const keypad = ['123A', '456B', '789C', '*0#D'];
const edge = (i: number, n: number, fade: number) => Math.min(1, i / fade, (n - 1 - i) / fade);

function oscillator(phase: number, wave: string) {
    const cycle = phase - Math.floor(phase);
    if (wave === 'Square') return cycle < 0.5 ? 1 : -1;
    if (wave === 'Sawtooth') return 2 * cycle - 1;
    if (wave === 'Triangle') return 1 - 4 * Math.abs(cycle - 0.5);
    return Math.sin(phase * TAU);
}

export function synthesizeAudio(slug: MediaGenerator, values: DesignValues): PcmAudio {
    const sampleRate = GENERATOR_RATE;
    const gain = mediaNumber(values, 'volume', 30) / 100;
    const frequency = mediaNumber(values, 'frequency', 440);
    const duration = mediaNumber(values, 'duration', 3);
    const digits = mediaString(values, 'digits', '123#').replace(/\s/g, '').toUpperCase();
    if (slug === 'dtmf' && !/^[0-9A-D*#]{1,20}$/.test(digits))
        throw new Error('Enter 1–20 keypad characters: 0–9, A–D, * or #.');
    const toneFrames = Math.round((mediaNumber(values, 'toneMs', 180) * sampleRate) / 1000);
    const gapFrames = Math.round((mediaNumber(values, 'gapMs', 100) * sampleRate) / 1000);
    const bpm = mediaNumber(values, 'bpm', 120),
        beats = mediaNumber(values, 'beats', 4),
        bars = mediaNumber(values, 'bars', 2);
    const samples =
        slug === 'metronome'
            ? Math.round(((sampleRate * 60) / bpm) * beats * bars)
            : slug === 'dtmf'
              ? digits.length * (toneFrames + gapFrames) - gapFrames
              : Math.round(duration * sampleRate);
    const stereo = slug === 'binaural';
    assertAudioSize(samples, stereo ? 2 : 1);
    const left = new Float32Array(samples),
        right = stereo ? new Float32Array(samples) : undefined;
    const start = mediaNumber(values, 'low', 80),
        stop = mediaNumber(values, 'high', 6000);
    const factor = Math.log(stop / start),
        sweepLog = values.curve === 'Logarithmic' && Math.abs(factor) > 1e-8;
    const difference = mediaNumber(values, 'beat', 8);
    const wave = mediaString(values, 'wave', 'Sine');
    const colored = mediaString(values, 'noise', 'White');
    let seed = mediaNumber(values, 'seed', 42) >>> 0,
        brown = 0,
        pink0 = 0,
        pink1 = 0,
        pink2 = 0;
    for (let i = 0; i < samples; i++) {
        const time = i / sampleRate;
        let value: number;
        if (slug === 'noise') {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const white = seed / 2147483648 - 1;
            if (colored === 'Brown') {
                brown = (brown + 0.025 * white) / 1.01;
                value = brown * 3;
            } else if (colored === 'Pink') {
                pink0 = 0.99765 * pink0 + 0.099046 * white;
                pink1 = 0.963 * pink1 + 0.2965164 * white;
                pink2 = 0.57 * pink2 + 1.0526913 * white;
                value = (pink0 + pink1 + pink2 + 0.1848 * white) * 0.17;
            } else value = white;
        } else if (slug === 'sweep') {
            const phase = sweepLog
                ? (start * duration * Math.expm1((factor * time) / duration)) / factor
                : start * time + ((stop - start) * time * time) / (2 * duration);
            value = oscillator(phase, 'Sine');
        } else if (slug === 'binaural') {
            const fade = edge(i, samples, sampleRate * 0.01);
            left[i] = Math.sin(TAU * (frequency - difference / 2) * time) * gain * fade;
            right![i] = Math.sin(TAU * (frequency + difference / 2) * time) * gain * fade;
            continue;
        } else if (slug === 'dtmf') {
            const pos = i % (toneFrames + gapFrames);
            const index = Math.floor(i / (toneFrames + gapFrames));
            const row = keypad.findIndex((line) => line.includes(digits[index]));
            const col = keypad[row].indexOf(digits[index]);
            value =
                pos >= toneFrames
                    ? 0
                    : 0.5 *
                      (Math.sin((TAU * dtmfRows[row] * pos) / sampleRate) +
                          Math.sin((TAU * dtmfCols[col] * pos) / sampleRate)) *
                      edge(pos, toneFrames, sampleRate * 0.004);
        } else if (slug === 'metronome') {
            const beat = Math.floor((time * bpm) / 60 + 1e-10),
                t = time - (beat * 60) / bpm;
            const accent = mediaEnabled(values, 'accent') && beat % beats === 0;
            value =
                t > 0.075
                    ? 0
                    : Math.sin(TAU * (accent ? 1650 : 1100) * t) *
                      Math.exp(-66 * t) *
                      (accent ? 1 : 0.7);
        } else value = oscillator(time * frequency, wave);
        left[i] =
            Math.max(-1, Math.min(1, value)) *
            gain *
            edge(i, samples, sampleRate * (slug === 'metronome' ? 0.0005 : 0.005));
    }
    return { sampleRate, channels: right ? [left, right] : [left] };
}
