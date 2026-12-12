import { useEffect, useRef, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';

import { framesOf, type PcmAudio } from './audio-pcm';
import { decodeAudio, spectrum } from './audio-processing';

/** The audio of a file, decoded at a low rate: enough to draw, quick to read. */
export function useTrackAudio(file?: File) {
    const [state, setState] = useState<{ file: File; audio?: PcmAudio }>();
    useEffect(() => {
        if (!file) return;
        let live = true;
        decodeAudio(file, 8000).then(
            (audio) => live && setState({ file, audio }),
            // No track to draw (or a codec the browser can't read): the plain timeline stays
            () => live && setState({ file }),
        );
        return () => {
            live = false;
        };
    }, [file]);
    return state && state.file === file ? state.audio : undefined;
}

const W = 1200;
const H = 240;

function draw(canvas: HTMLCanvasElement, audio: PcmAudio, mode: 'waveform' | 'spectrogram') {
    const context = canvas.getContext('2d');
    if (!context) return;
    const frames = framesOf(audio);
    const mono = (i: number) =>
        audio.channels.reduce((sum, channel) => sum + (channel[i] ?? 0), 0) / audio.channels.length;
    context.clearRect(0, 0, W, H);
    if (mode === 'waveform') {
        // One column per pixel: the loudest sample in its stretch, drawn up and down from the middle
        context.fillStyle = getComputedStyle(canvas).color;
        for (let x = 0; x < W; x++) {
            const from = Math.floor((x * frames) / W);
            const to = Math.max(from + 1, Math.floor(((x + 1) * frames) / W));
            let peak = 0;
            for (let i = from; i < to; i += Math.max(1, Math.floor((to - from) / 64)))
                peak = Math.max(peak, Math.abs(mono(i)));
            const h = Math.max(1, peak * (H - 4));
            context.fillRect(x, (H - h) / 2, 1, h);
        }
        return;
    }
    // Spectrogram: a 256-point FFT per column, low notes at the bottom, louder is brighter
    const size = 256;
    const image = context.createImageData(W, H);
    for (let x = 0; x < W; x++) {
        const start = Math.round((x * Math.max(0, frames - size)) / (W - 1));
        const bins = spectrum(
            Float32Array.from(
                { length: size },
                (_, i) => mono(start + i) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1))),
            ),
        );
        for (let y = 0; y < H; y++) {
            const bin = Math.max(1, Math.round(((H - 1 - y) / (H - 1)) * (bins.length - 1)));
            const db = 20 * Math.log10(Math.max(1e-8, (bins[bin] * 4) / size));
            const level = Math.min(1, Math.max(0, (db + 72) / 72));
            image.data.set(
                [
                    Math.round(10 + 245 * level ** 2),
                    Math.round(17 + 212 * level),
                    Math.round(34 + 170 * Math.sin((level * Math.PI) / 2)),
                    255,
                ],
                (y * W + x) * 4,
            );
        }
    }
    context.putImageData(image, 0, 0);
}

/** The timeline's track: the sound as a waveform or a spectrogram, stretched to the track. */
export function AudioTrack({ audio, mode }: { audio: PcmAudio; mode: 'waveform' | 'spectrogram' }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        if (canvas.current) draw(canvas.current, audio, mode);
    }, [audio, mode]);
    return (
        <canvas
            ref={canvas}
            width={W}
            height={H}
            aria-label={mode === 'waveform' ? 'Waveform' : 'Spectrogram'}
            className="absolute inset-0 size-full text-brand-600/70 dark:text-brand-300/70"
        />
    );
}

/** Waveform · Spectrogram, for the strip of a page with an audio timeline. */
export function TrackSwitch({
    value,
    onChange,
}: {
    value: 'waveform' | 'spectrogram';
    onChange: (value: 'waveform' | 'spectrogram') => void;
}) {
    return (
        <Segmented
            variant="spec"
            ariaLabel="Track"
            className="shrink-0"
            value={value}
            onChange={onChange}
            items={[
                { value: 'waveform', label: 'Waveform' },
                { value: 'spectrogram', label: 'Spectrogram' },
            ]}
        />
    );
}
