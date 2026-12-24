import { byteLabel } from '@/lib/text-counts';
import { ToolError, type RunContext } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { decodeSound, tracksOf } from '@/tools/media/open';
import {
    atRate,
    averageLevel,
    dbOf,
    encodeWav,
    framesOf,
    frequencies,
    gainOf,
    joined,
    mono,
    peakOf,
    resample,
    secondsOf,
    shaped,
    stretch,
    withoutSilence,
    type Pcm,
    type WavDepth,
} from '@/tools/media/pcm';
import { clockText, reportTexts, stemOf, type MediaMade } from '@/tools/media/report';

export type MediaEngine = (
    files: File[],
    options: Options,
    context: RunContext,
) => Promise<MediaMade>;

const signed = (value: number, digits = 1) =>
    `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(digits)}`;
const level = (value: number) => (value > 0 ? `${signed(dbOf(value))} dB` : 'silent');
const channelText = (audio: Pcm) =>
    audio.channels.length === 1
        ? 'mono'
        : audio.channels.length === 2
          ? 'stereo'
          : `${audio.channels.length} channels`;

export const firstOf = (files: File[]) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a file', 'Choose the recording to work on.');
    return file;
};

export function rangeOf(options: Options, seconds: number): [number, number] {
    const start = options.n('start');
    const end = options.n('end') || seconds;
    if (start >= seconds)
        throw new ToolError(
            'Start is after the end of the file',
            `It is ${clockText(seconds)} long. Choose an earlier start.`,
        );
    if (end <= start)
        throw new ToolError('End is before Start', 'Choose a later end, or 0 for the whole file.');
    return [start, Math.min(end, seconds)];
}

export function soundMade(
    audio: Pcm,
    name: string,
    status: string,
    depth?: WavDepth,
    warning?: string,
): MediaMade {
    const blob = encodeWav(audio, depth);
    const seconds = secondsOf(audio);
    return {
        kind: 'audio',
        files: [{ name: `${name}.wav`, blob }],
        status: [
            status,
            `${clockText(seconds)} · ${channelText(audio)} · ${byteLabel(blob.size)} WAV`,
        ],
        facts: [
            ['Length', `${seconds.toFixed(2)} s`],
            ['Sample rate', `${audio.sampleRate.toLocaleString('en-US')} Hz`],
            ['Channels', channelText(audio)],
            ['Peak', level(peakOf(audio))],
            ['WAV size', byteLabel(blob.size)],
        ],
        ...(warning ? { warning } : {}),
    };
}

const edit =
    (
        suffix: string,
        change: (audio: Pcm, options: Options) => [Pcm, string, string?],
    ): MediaEngine =>
    async (files, options, context) => {
        const file = firstOf(files);
        const [audio, status, warning] = change(await decodeSound(file, context), options);
        return soundMade(audio, `${stemOf(file.name)}-${suffix}`, status, undefined, warning);
    };

const fadeText = (fadeIn: number, fadeOut: number) =>
    fadeIn || fadeOut ? ` · fade in ${fadeIn} s, out ${fadeOut} s` : '';

const trim: MediaEngine = async (files, options, context) => {
    const file = firstOf(files);
    const audio = await decodeSound(file, context);
    const [start, end] = rangeOf(options, secondsOf(audio));
    const cut = {
        ...audio,
        channels: audio.channels.map((channel) =>
            channel.slice(Math.round(start * audio.sampleRate), Math.round(end * audio.sampleRate)),
        ),
    };
    return soundMade(
        cut,
        `${stemOf(file.name)}-trim`,
        `${clockText(start)} → ${clockText(end)} kept`,
    );
};

const volume = edit('volume', (audio, options) => {
    const gain = options.n('gain');
    const [fadeIn, fadeOut] = [options.n('fadeIn'), options.n('fadeOut')];
    const made = shaped(audio, gainOf(gain), fadeIn, fadeOut);
    const peak = peakOf(made);
    return [
        made,
        `${signed(gain)} dB · peak ${level(peak)}${fadeText(fadeIn, fadeOut)}`,
        peak > 1
            ? `The loudest parts are ${signed(dbOf(peak))} dB over the limit and will sound distorted. Lower the volume by that much.`
            : undefined,
    ];
});

const fade = edit('faded', (audio, options) => {
    const [fadeIn, fadeOut] = [options.n('fadeIn'), options.n('fadeOut')];
    const curve = options.s('curve');
    return [
        shaped(audio, 1, fadeIn, fadeOut, curve === 'Equal power'),
        `Fade in ${fadeIn} s · fade out ${fadeOut} s · ${curve.toLowerCase()}`,
    ];
});

const speed = edit('speed', (audio, options) => {
    const by = options.n('speed');
    const made = resample(audio, by);
    return [
        made,
        `${by}× · ${clockText(secondsOf(audio))} → ${clockText(secondsOf(made))} · pitch ${signed(12 * Math.log2(by))} semitones`,
    ];
});

const tempo = edit('tempo', (audio, options) => {
    const by = options.n('speed');
    const made = stretch(audio, by);
    return [
        made,
        `${by}× · ${clockText(secondsOf(audio))} → ${clockText(secondsOf(made))} · pitch kept`,
    ];
});

const pitch = edit('pitch', (audio, options) => {
    const steps = options.n('semitones');
    const ratio = 2 ** (steps / 12);
    return [
        ratio === 1 ? audio : stretch(resample(audio, ratio), 1 / ratio, framesOf(audio)),
        `${signed(steps, 0)} semitones · ×${ratio.toFixed(3)} frequency · length kept`,
    ];
});

const reverse = edit('reversed', (audio) => [
    { ...audio, channels: audio.channels.map((channel) => channel.slice().reverse()) },
    'Plays backwards',
]);

const normalize = edit('normalized', (audio, options) => {
    const target = options.n('target');
    const peak = peakOf(audio);
    if (!peak) throw new ToolError('This recording is silent', 'There is no sound to make louder.');
    const gain = target - dbOf(peak);
    return [
        shaped(audio, gainOf(gain), 0, 0),
        `Peak ${level(peak)} → ${signed(target)} dB · ${signed(gain)} dB`,
    ];
});

const silence = edit('tight', (audio, options) => {
    const threshold = options.n('threshold');
    const all = options.s('mode') !== 'Start and end';
    const made = withoutSilence(audio, {
        threshold,
        minimum: options.n('minimum'),
        padding: options.n('padding'),
        all,
    });
    return [
        made.audio,
        made.cuts
            ? `${made.cuts} pause${made.cuts === 1 ? '' : 's'} removed · ${made.removed.toFixed(1)} s shorter`
            : `No ${all ? '' : 'leading or trailing '}pause under ${threshold} dB lasts ${options.n('minimum')} s, so nothing was removed`,
    ];
});

const channels = edit('channels', (audio, options) => {
    const mode = options.s('mode');
    const [left, right] = audio.channels;
    const was = channelText(audio);
    if (mode === 'Mix to mono') return [mono(audio), `${was} → mono`];
    if (mode === 'Extract left') return [{ ...audio, channels: [left] }, 'Left channel only'];
    if (mode === 'Duplicate to stereo') {
        const one = mono(audio).channels[0];
        return [{ ...audio, channels: [one, one] }, `${was} → the same sound on both sides`];
    }
    if (!right)
        throw new ToolError(
            'This recording is mono',
            'It has one channel, so there is no right side to take or swap. Choose Duplicate to stereo instead.',
        );
    return mode === 'Extract right'
        ? [{ ...audio, channels: [right] }, 'Right channel only']
        : [
              { ...audio, channels: [right, left, ...audio.channels.slice(2)] },
              'Left and right swapped',
          ];
});

const toWav: MediaEngine = async (files, options, context) => {
    const file = firstOf(files);
    const audio = await decodeSound(file, context);
    const rate = Math.round(options.n('sampleRate'));
    const depth = options.s('depth') as WavDepth;
    return soundMade(
        rate === audio.sampleRate ? audio : atRate(audio, rate),
        stemOf(file.name),
        `${rate.toLocaleString('en-US')} Hz · ${depth}`,
        depth,
    );
};

const join: MediaEngine = async (files, options, context) => {
    const first = firstOf(files);
    if (files.length < 2)
        throw new ToolError('Add another file', 'Joining needs at least two recordings.');
    const tracks: Pcm[] = [];
    for (const file of files) {
        const track = await decodeSound(file, { ...context, progress: () => undefined });
        const rate = tracks[0]?.sampleRate ?? track.sampleRate;
        tracks.push(track.sampleRate === rate ? track : atRate(track, rate));
        context.progress(tracks.length, files.length);
    }
    const gap = options.n('gap');
    const crossfade = options.n('crossfade');
    const between = gap ? `${gap} s gaps` : crossfade ? `${crossfade} s crossfades` : 'no gaps';
    return soundMade(
        joined(tracks, gap, crossfade),
        `${stemOf(first.name)}-joined`,
        `${files.length} files joined · ${between}`,
        undefined,
        gap && crossfade
            ? 'A crossfade needs the recordings to touch, so it is off while there is a gap. Set Gap to 0 to use it.'
            : undefined,
    );
};

const fromVideo: MediaEngine = async (files, options, context) => {
    const file = firstOf(files);
    const audio = await decodeSound(file, context);
    const [start, end] = rangeOf(options, secondsOf(audio));
    const cut = {
        ...audio,
        channels: audio.channels.map((channel) =>
            channel.slice(Math.round(start * audio.sampleRate), Math.round(end * audio.sampleRate)),
        ),
    };
    const [fadeIn, fadeOut] = [options.n('fadeIn'), options.n('fadeOut')];
    return soundMade(
        shaped(cut, 1, fadeIn, fadeOut),
        stemOf(file.name),
        `Sound ${clockText(start)} → ${clockText(end)}${fadeText(fadeIn, fadeOut)}`,
    );
};

const inspect: MediaEngine = async (files, _options, context) => {
    const file = firstOf(files);
    const { input, format, audio: track } = await tracksOf(file);
    try {
        const audio = await decodeSound(file, context);
        const tags = await input.getMetadataTags();
        const stats = await track?.computePacketStats(500);
        const facts: [string, string][] = [
            ['File', file.name],
            ['Size', byteLabel(file.size)],
            ['Container', format.name],
            ['Codec', (await track?.getCodecParameterString()) ?? (await track?.getCodec()) ?? '—'],
            ['Length', `${secondsOf(audio).toFixed(2)} s`],
            ['Bitrate', stats ? `${Math.round(stats.averageBitrate / 1000)} kb/s` : '—'],
            ['Sample rate', `${audio.sampleRate.toLocaleString('en-US')} Hz`],
            ['Channels', channelText(audio)],
            ['Peak', level(peakOf(audio))],
            ['Average level', level(averageLevel(audio))],
            ...(
                [
                    ['Title', tags.title],
                    ['Artist', tags.artist],
                    ['Album', tags.album],
                    ['Track', tags.trackNumber],
                    ['Genre', tags.genre],
                    ['Date', tags.date?.toISOString().slice(0, 10)],
                    ['Comment', tags.comment],
                    ['Cover image', tags.images?.length ? 'Yes' : undefined],
                ] as [string, string | number | undefined][]
            )
                .filter(([, value]) => value !== undefined && value !== '')
                .map(([label, value]): [string, string] => [label, String(value)]),
        ];
        return {
            kind: 'facts',
            files: [],
            status: [
                `Peak ${level(peakOf(audio))} · average ${level(averageLevel(audio))}`,
                'Read on this device · the file is not changed',
            ],
            facts,
            texts: reportTexts(stemOf(file.name), facts),
        };
    } finally {
        input.dispose();
    }
};

function wavePath(audio: Pcm, width: number, height: number) {
    const frames = framesOf(audio);
    const band = height / audio.channels.length;
    return audio.channels
        .map((channel, index) => {
            const middle = (index + 0.5) * band;
            return Array.from({ length: width }, (_, x) => {
                const from = Math.floor((x * frames) / width);
                const to = Math.max(from + 1, Math.floor(((x + 1) * frames) / width));
                let low = 0;
                let high = 0;
                for (let i = from; i < to && i < frames; i++) {
                    low = Math.min(low, channel[i]);
                    high = Math.max(high, channel[i]);
                }
                return `M${x + 0.5} ${(middle - high * band * 0.46).toFixed(1)}V${(middle - low * band * 0.46 + 0.5).toFixed(1)}`;
            }).join('');
        })
        .join('');
}

const penFor = (width: number, height: number) => {
    const canvas = new OffscreenCanvas(width, height);
    const pen = canvas.getContext('2d');
    if (!pen) throw new ToolError('No drawing surface', 'This browser can’t draw the picture.');
    return { canvas, pen };
};

const waveform: MediaEngine = async (files, options, context) => {
    const file = firstOf(files);
    const audio = await decodeSound(file, context);
    const width = Math.round(options.n('width'));
    const height = Math.round(options.n('height'));
    const [ink, ground] = [options.s('color'), options.s('background')];
    const path = wavePath(audio, width, height);
    const { canvas, pen } = penFor(width, height);
    pen.fillStyle = ground;
    pen.fillRect(0, 0, width, height);
    pen.strokeStyle = ink;
    pen.stroke(new Path2D(path));
    const name = `${stemOf(file.name)}-waveform`;
    return {
        kind: 'image',
        files: [{ name: `${name}.png`, blob: await canvas.convertToBlob(), width, height }],
        status: [
            `Waveform · ${width} × ${height}`,
            `${clockText(secondsOf(audio))} · ${channelText(audio)}`,
        ],
        facts: [
            ['Length', `${secondsOf(audio).toFixed(2)} s`],
            ['Channels', channelText(audio)],
            ['Peak', level(peakOf(audio))],
        ],
        texts: [
            {
                label: 'SVG',
                name: `${name}.svg`,
                type: 'image/svg+xml',
                content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${ground}"/><path stroke="${ink}" d="${path}"/></svg>`,
            },
        ],
    };
};

const PLOT = { left: 64, top: 16, width: 1120, height: 520 };

const spectrogram: MediaEngine = async (files, options, context) => {
    const file = firstOf(files);
    const audio = mono(await decodeSound(file, context));
    const [sound] = audio.channels;
    const size = Number(options.s('fft'));
    const top = Math.min(options.n('maxFrequency'), audio.sampleRate / 2);
    const log = options.s('scale') !== 'Linear';
    const hertz = (part: number) => (log ? 20 * (top / 20) ** part : top * part);
    const { left, top: head, width, height } = PLOT;
    const { canvas, pen } = penFor(left + width + 16, head + height + 34);
    pen.fillStyle = '#152138';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    const heat = pen.createImageData(width, height);
    const totals = new Float64Array(size / 2);
    const curve = Float32Array.from(
        { length: size },
        (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)),
    );
    const rows = Array.from({ length: height }, (_, y) =>
        Math.min(size / 2 - 1, Math.round((hertz(1 - y / (height - 1)) * size) / audio.sampleRate)),
    );
    for (let x = 0; x < width; x++) {
        const from = Math.round((x * (sound.length - 1)) / (width - 1) - size / 2);
        const bins = frequencies(curve.map((weight, i) => weight * (sound[from + i] ?? 0)));
        bins.forEach((value, i) => (totals[i] += value));
        rows.forEach((bin, y) => {
            const db = dbOf(Math.max(1e-8, (bins[bin] * 4) / size));
            const bright = Math.max(0, Math.min(1, (db + 78) / 78));
            const at = (y * width + x) * 4;
            heat.data[at] = 10 + 245 * bright ** 2;
            heat.data[at + 1] = 17 + 212 * bright;
            heat.data[at + 2] = 34 + 170 * Math.sin((bright * Math.PI) / 2);
            heat.data[at + 3] = 255;
        });
        if (x % 64 === 0) context.progress(x, width);
    }
    pen.putImageData(heat, left, head);
    pen.font = '13px sans-serif';
    pen.fillStyle = '#e2e8f0';
    pen.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
        const hz = hertz(1 - i / 4);
        const text = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
        pen.fillText(text, left - 6, Math.min(head + height, head + 12 + (i * (height - 12)) / 4));
    }
    pen.fillText(clockText(secondsOf(audio)), left + width, head + height + 22);
    pen.textAlign = 'left';
    pen.fillText('0:00.0', left, head + height + 22);
    const loudest = totals.reduce((best, value, i) => (value > totals[best] ? i : best), 0);
    const main = loudest
        ? `${Math.round((loudest * audio.sampleRate) / size).toLocaleString('en-US')} Hz`
        : 'No sound';
    return {
        kind: 'image',
        files: [
            {
                name: `${stemOf(file.name)}-spectrogram.png`,
                blob: await canvas.convertToBlob(),
                width: canvas.width,
                height: canvas.height,
            },
        ],
        status: [
            `Strongest frequency ${main}`,
            `FFT ${size} · ${(audio.sampleRate / size).toFixed(1)} Hz rows · up to ${(top / 1000).toFixed(1)} kHz`,
        ],
        facts: [
            ['Strongest frequency', main],
            ['Length', `${secondsOf(audio).toFixed(2)} s`],
            ['Shown up to', `${(top / 1000).toFixed(1)} kHz`],
        ],
    };
};

export const AUDIO_ENGINES: Record<string, MediaEngine> = {
    'audio-inspector': inspect,
    'waveform-viewer': waveform,
    'audio-spectrogram': spectrogram,
    'audio-trimmer': trim,
    'change-audio-volume': volume,
    'audio-fade': fade,
    'change-audio-speed': speed,
    'change-tempo': tempo,
    'pitch-shifter': pitch,
    'reverse-audio': reverse,
    'normalize-audio': normalize,
    'remove-silence': silence,
    'stereo-to-mono': channels,
    'audio-to-wav-converter': toWav,
    'audio-joiner': join,
    'extract-audio-from-video': fromVideo,
};
