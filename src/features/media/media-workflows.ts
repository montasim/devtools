import { numberField, type DesignValues, type Field } from '@/features/design/specs';

const labels = {
    'audio-inspector': 'Audio Inspector',
    transcribe: 'Speech to Text',
    waveform: 'Waveform Viewer',
    'audio-trim': 'Audio Trimmer',
    'video-metadata': 'Video Metadata',
    'video-frames': 'Video Frame Extractor',
    'video-thumbnails': 'Video Thumbnails',
    'video-to-gif': 'Video to GIF',
    spectrogram: 'Audio Spectrogram',
    'extract-audio': 'Extract Audio from Video',
    'audio-volume': 'Change Audio Volume',
    'audio-fade': 'Audio Fade In / Out',
    'video-trim': 'Trim Video',
    'video-crop': 'Crop Video',
    'video-compress': 'Compress Video',
    'video-resize': 'Resize Video',
    'video-mute': 'Remove Audio from Video',
    'screen-recorder': 'Screen Recorder',
    'webcam-recorder': 'Webcam Recorder',
    'voice-recorder': 'Voice Recorder',
    'audio-speed': 'Change Audio Speed',
    tempo: 'Change Tempo (Keep Pitch)',
    pitch: 'Pitch Shifter',
    'audio-reverse': 'Reverse Audio',
    normalize: 'Normalize Audio',
    'remove-silence': 'Remove Silence',
    channels: 'Stereo ↔ Mono',
    'audio-to-wav': 'Audio to WAV Converter',
    'audio-join': 'Audio Joiner',
    tone: 'Tone Generator',
    noise: 'White / Pink / Brown Noise',
    sweep: 'Frequency Sweep',
    binaural: 'Binaural Beats',
    dtmf: 'DTMF Tone Generator',
    metronome: 'Metronome',
    'video-rotate': 'Rotate / Flip Video',
    'video-speed': 'Change Video Speed',
    'video-convert': 'Video Converter (WebM / MP4)',
} as const;
export type MediaWorkflow = keyof typeof labels;
export type MediaTask = `media-workflow-${MediaWorkflow}`;
const prefix = 'media-workflow-';
export const MEDIA_TASKS = (Object.keys(labels) as MediaWorkflow[]).map(
    (slug) => `media-workflow-${slug}` as const,
);
export const mediaSlug = (task: MediaTask) => task.slice(prefix.length) as MediaWorkflow;
export const isMediaTask = (task: string): task is MediaTask =>
    task.startsWith(prefix) && Object.hasOwn(labels, task.slice(prefix.length));
export const mediaLabel = (slug: MediaWorkflow) => labels[slug];

export const MEDIA_GENERATORS = [
    'tone',
    'noise',
    'sweep',
    'binaural',
    'dtmf',
    'metronome',
] as const;
export type MediaGenerator = (typeof MEDIA_GENERATORS)[number];
export const isMediaGenerator = (slug: MediaWorkflow): slug is MediaGenerator =>
    (MEDIA_GENERATORS as readonly MediaWorkflow[]).includes(slug);
export const RECORDERS = ['screen-recorder', 'webcam-recorder', 'voice-recorder'] as const;
export type MediaRecorderTool = (typeof RECORDERS)[number];
export const isRecorder = (slug: MediaWorkflow): slug is MediaRecorderTool =>
    (RECORDERS as readonly MediaWorkflow[]).includes(slug);
export const VIDEO_VISUAL: readonly MediaWorkflow[] = [
    'video-metadata',
    'video-frames',
    'video-thumbnails',
    'video-to-gif',
];
export const VIDEO_TRANSCODE: readonly MediaWorkflow[] = [
    'video-trim',
    'video-crop',
    'video-compress',
    'video-resize',
    'video-mute',
    'video-rotate',
    'video-speed',
    'video-convert',
];
export const isVideoWorkflow = (slug: MediaWorkflow) =>
    VIDEO_VISUAL.includes(slug) || VIDEO_TRANSCODE.includes(slug);
export const AUDIO_TASKS: readonly MediaWorkflow[] = [
    'audio-inspector',
    'transcribe',
    'waveform',
    'spectrogram',
    'audio-trim',
    'extract-audio',
    'audio-volume',
    'audio-fade',
    'audio-speed',
    'tempo',
    'pitch',
    'audio-reverse',
    'normalize',
    'remove-silence',
    'channels',
    'audio-to-wav',
    'audio-join',
];
export const VIDEO_AUDIO: readonly MediaWorkflow[] = [
    'transcribe',
    'audio-speed',
    'tempo',
    'pitch',
    'audio-reverse',
    'normalize',
    'remove-silence',
    'channels',
    'audio-to-wav',
];
export const MEDIA_GROUPS = [
    { name: 'Audio', slugs: AUDIO_TASKS },
    { name: 'Video', slugs: [...VIDEO_VISUAL, ...VIDEO_TRANSCODE] },
    { name: 'Record', slugs: RECORDERS },
    { name: 'Generate audio', slugs: MEDIA_GENERATORS },
] as const;

/** Whisper's languages offered in Speech to Text. */
export const SPEECH_LANGUAGES = [
    'Auto-detect',
    'English',
    'Spanish',
    'French',
    'German',
    'Italian',
    'Portuguese',
    'Dutch',
    'Russian',
    'Arabic',
    'Hindi',
    'Bengali',
    'Urdu',
    'Chinese',
    'Japanese',
    'Korean',
    'Turkish',
    'Indonesian',
] as const;

const n = numberField;
const c = (key: string, label: string, initial: string, choices: readonly string[]): Field => ({
    kind: 'choice',
    key,
    label,
    initial,
    choices,
});
const t = (key: string, label: string, initial: string, max = 120): Field => ({
    kind: 'text',
    key,
    label,
    initial,
    max,
});
const h = (key: string, label: string, initial: string): Field => ({
    kind: 'color',
    key,
    label,
    initial,
});
const yes = (key: string, label: string, initial = 'Off') => c(key, label, initial, ['Off', 'On']);
const duration = n('duration', 'Duration (seconds)', 3, 0.1, 30, 0.1);
const volume = n('volume', 'Volume (%)', 30, 1, 100);
const wave = c('wave', 'Waveform', 'Sine', ['Sine', 'Square', 'Sawtooth', 'Triangle']);
const freq = n('frequency', 'Frequency (Hz)', 440, 1, 20000, 0.1);
const audioRate = n('sampleRate', 'Sample rate (Hz)', 44100, 8000, 192000);
const startEnd = [
    n('start', 'Start (seconds)', 0, 0, 21600, 0.01),
    n('end', 'End (0 = file end)', 0, 0, 21600, 0.01),
];
const fades = [
    n('fadeIn', 'Fade in (seconds)', 0, 0, 30, 0.1),
    n('fadeOut', 'Fade out (seconds)', 0, 0, 30, 0.1),
];
const rate = n('speed', 'Speed multiplier', 1.25, 0.25, 4, 0.05);
const width = n('width', 'Width (px)', 960, 0, 2560);
const height = n('height', 'Height (px)', 0, 0, 1440);
const videoFormat = c('format', 'Video format', 'Auto', ['Auto', 'WebM', 'MP4']);
const bitRate = n('bitrate', 'Video bitrate (kbps)', 1800, 150, 16000);
const visualStyle = [
    h('color', 'Waveform color', '#22c55e'),
    h('background', 'Background color', '#152138'),
];
const fields: Record<MediaWorkflow, readonly Field[]> = {
    'audio-inspector': [],
    transcribe: [c('language', 'Language', 'Auto-detect', SPEECH_LANGUAGES)],
    waveform: [
        ...visualStyle,
        n('width', 'Image width (px)', 1200, 320, 2400),
        n('height', 'Image height (px)', 360, 120, 900),
    ],
    'audio-trim': startEnd,
    'video-metadata': [],
    'video-frames': [
        ...startEnd,
        c('mode', 'Capture mode', 'Single frame', ['Single frame', 'Every interval']),
        n('interval', 'Interval (seconds)', 2, 0.1, 600, 0.1),
        c('imageFormat', 'Image format', 'PNG', ['PNG', 'JPEG']),
    ],
    'video-thumbnails': [
        ...startEnd,
        n('frames', 'Thumbnail count', 12, 2, 48),
        n('columns', 'Columns', 4, 1, 8),
        yes('timestamps', 'Show timestamps', 'On'),
    ],
    'video-to-gif': [
        startEnd[0],
        n('end', 'End (0 = five-second clip)', 0, 0, 21600, 0.01),
        n('width', 'GIF width (px)', 360, 64, 800),
        n('fps', 'Frames per second', 8, 2, 20),
        yes('loop', 'Loop animation', 'On'),
    ],
    spectrogram: [
        c('fft', 'FFT size', '1024', ['256', '512', '1024', '2048', '4096']),
        c('scale', 'Frequency scale', 'Log', ['Log', 'Linear']),
        n('maxFrequency', 'Highest frequency (Hz)', 8000, 100, 24000),
    ],
    'extract-audio': [...startEnd, ...fades],
    'audio-volume': [n('gain', 'Gain (dB)', 6, -60, 24, 0.1), ...fades],
    'audio-fade': [
        n('fadeIn', 'Fade in (seconds)', 1, 0, 30, 0.1),
        n('fadeOut', 'Fade out (seconds)', 1, 0, 30, 0.1),
        c('curve', 'Fade curve', 'Linear', ['Linear', 'Equal power']),
    ],
    'video-trim': [...startEnd, videoFormat],
    'video-crop': [
        c('ratio', 'Crop ratio', '9:16', ['1:1', '9:16', '4:5', '16:9']),
        n('x', 'Horizontal focus (%)', 50),
        n('y', 'Vertical focus (%)', 50),
        videoFormat,
    ],
    'video-compress': [
        width,
        height,
        n('bitrate', 'Video bitrate (kbps)', 850, 150, 16000),
        videoFormat,
    ],
    'video-resize': [width, height, yes('lock', 'Keep aspect ratio', 'On'), videoFormat],
    'video-mute': [videoFormat],
    'screen-recorder': [
        videoFormat,
        yes('mic', 'Microphone'),
        yes('systemAudio', 'Include screen audio', 'On'),
    ],
    'webcam-recorder': [videoFormat, yes('mic', 'Microphone', 'On')],
    'voice-recorder': [c('format', 'Recording format', 'WAV', ['WAV', 'WebM', 'M4A'])],
    'audio-speed': [rate],
    tempo: [rate],
    pitch: [n('semitones', 'Semitones', 3, -12, 12, 0.1)],
    'audio-reverse': [],
    normalize: [n('target', 'Target peak (dBFS)', -1, -40, 0, 0.1)],
    'remove-silence': [
        n('threshold', 'Silence threshold (dBFS)', -42, -75, -10, 1),
        n('minimum', 'Minimum pause (seconds)', 0.45, 0.05, 10, 0.05),
        n('padding', 'Keep at cuts (seconds)', 0.04, 0, 1, 0.01),
        c('mode', 'Remove', 'All pauses', ['All pauses', 'Start and end']),
    ],
    channels: [
        c('mode', 'Channel operation', 'Mix to mono', [
            'Mix to mono',
            'Duplicate to stereo',
            'Swap left/right',
            'Extract left',
            'Extract right',
        ]),
    ],
    'audio-to-wav': [
        audioRate,
        c('depth', 'Bit depth', '16-bit PCM', ['16-bit PCM', '24-bit PCM', '32-bit float']),
    ],
    'audio-join': [
        n('gap', 'Gap (seconds)', 0, 0, 10, 0.1),
        n('crossfade', 'Crossfade (seconds)', 0, 0, 5, 0.05),
    ],
    tone: [wave, freq, duration, volume],
    noise: [
        c('noise', 'Noise color', 'White', ['White', 'Pink', 'Brown']),
        duration,
        volume,
        n('seed', 'Random seed', 42, 0, 2147483647),
    ],
    sweep: [
        c('curve', 'Sweep curve', 'Logarithmic', ['Logarithmic', 'Linear']),
        n('low', 'Start frequency (Hz)', 80, 1, 20000, 0.1),
        n('high', 'End frequency (Hz)', 6000, 1, 20000, 0.1),
        duration,
        volume,
    ],
    binaural: [
        n('frequency', 'Carrier frequency (Hz)', 220, 40, 1200, 0.1),
        n('beat', 'Beat difference (Hz)', 8, 0.1, 80, 0.1),
        duration,
        volume,
    ],
    dtmf: [
        t('digits', 'Keypad sequence', '123#', 20),
        n('toneMs', 'Tone length (ms)', 180, 40, 1000),
        n('gapMs', 'Gap (ms)', 100, 0, 1000),
        volume,
    ],
    metronome: [
        n('bpm', 'Tempo (BPM)', 120, 30, 260),
        n('beats', 'Beats per bar', 4, 1, 12),
        n('bars', 'Bars', 2, 1, 4),
        yes('accent', 'Accent first beat', 'On'),
        volume,
    ],
    'video-rotate': [
        c('rotation', 'Rotation', '90°', ['0°', '90°', '180°', '270°']),
        yes('mirrorX', 'Mirror horizontally'),
        yes('mirrorY', 'Mirror vertically'),
        videoFormat,
    ],
    'video-speed': [n('speed', 'Playback speed', 1.5, 0.5, 2, 0.05), videoFormat],
    'video-convert': [c('format', 'Video format', 'WebM', ['WebM', 'MP4']), bitRate],
};
export const mediaFields = (slug: MediaWorkflow) => fields[slug];
export const mediaDefaults = (slug: MediaWorkflow): DesignValues =>
    Object.fromEntries(fields[slug].map(({ key, initial }) => [key, initial]));
export function mediaValues(slug: MediaWorkflow, values: DesignValues) {
    return Object.fromEntries(
        fields[slug].map((field) => {
            const value = values[field.key];
            if (field.kind === 'number') {
                const chosen =
                    typeof value === 'number' && Number.isFinite(value) ? value : field.initial;
                return [
                    field.key,
                    Math.max(
                        field.min,
                        Math.min(
                            field.max,
                            !field.step || field.step === 1 ? Math.round(chosen) : chosen,
                        ),
                    ),
                ];
            }
            if (field.kind === 'choice')
                return [
                    field.key,
                    typeof value === 'string' && field.choices.includes(value)
                        ? value
                        : field.initial,
                ];
            if (field.kind === 'color') {
                if (typeof value === 'string' && !/^#[0-9a-f]{6}$/i.test(value))
                    throw new Error('Use a six-digit color for ' + field.label + '.');
                return [field.key, value ?? field.initial];
            }
            return [
                field.key,
                typeof value === 'string' ? value.slice(0, field.max ?? 100) : field.initial,
            ];
        }),
    );
}
export const mediaNumber = (values: DesignValues, key: string, fallback = 0): number =>
    typeof values[key] === 'number' ? Number(values[key]) : fallback;
export const mediaString = (values: DesignValues, key: string, fallback = ''): string =>
    typeof values[key] === 'string' ? String(values[key]) : fallback;
export const mediaEnabled = (values: DesignValues, key: string) => values[key] === 'On';
const descriptions: Record<MediaWorkflow, string> = {
    'audio-inspector': 'Read audio properties and tags and preview the waveform.',
    waveform: 'Draw a waveform and save it as PNG or SVG.',
    'audio-trim': 'Cut a time range from an audio file and save it as WAV.',
    'video-metadata': 'Read video duration, dimensions and tags and export a preview frame.',
    'video-frames': 'Save a specific frame or extract frames at regular intervals.',
    'video-thumbnails': 'Arrange evenly spaced video frames in a thumbnail grid.',
    'video-to-gif': 'Turn a short video clip into an animated GIF.',
    spectrogram: 'Plot frequencies over time and identify the strongest frequency.',
    transcribe:
        'Turn speech in audio or video into text and SRT subtitles with an on-device model.',
    'extract-audio': 'Extract a video soundtrack as WAV with optional trimming and fades.',
    'audio-volume': 'Raise or lower the level of an audio file.',
    'audio-fade': 'Apply a fade at the start or end of an audio file.',
    'video-trim': 'Re-encode a selected time range from a video.',
    'video-crop': 'Crop a video to a chosen aspect ratio and focal position.',
    'video-compress': 'Reduce video resolution or bitrate to make a smaller file.',
    'video-resize': 'Change a video’s pixel dimensions during export.',
    'video-mute': 'Export a video without its audio track.',
    'screen-recorder': 'Capture a screen, window or tab with optional microphone and system audio.',
    'webcam-recorder': 'Record video from your camera with optional microphone audio.',
    'voice-recorder': 'Record from your microphone and save as WAV, WebM or M4A.',
    'audio-speed': 'Speed up or slow down a recording and shift pitch with it.',
    tempo: 'Change the tempo of audio while preserving its pitch.',
    pitch: 'Shift audio pitch in semitones while preserving its length.',
    'audio-reverse': 'Reverse the sample order of an audio recording.',
    normalize: 'Adjust an audio recording to a target peak level.',
    'remove-silence': 'Remove quiet starts, ends or pauses based on a volume threshold.',
    channels: 'Mix to mono, duplicate to stereo, or swap and extract channels.',
    'audio-to-wav':
        'Convert an audio file or soundtrack to WAV at a chosen sample rate and bit depth.',
    'audio-join': 'Combine audio files in order with optional gaps or crossfades.',
    tone: 'Generate sine, square, sawtooth or triangle tones.',
    noise: 'Generate white, pink or brown noise from a repeatable seed.',
    sweep: 'Generate a tone that moves between two frequencies.',
    binaural: 'Generate slightly different frequencies in the left and right channels.',
    dtmf: 'Generate telephone keypad tones from a sequence of keys.',
    metronome: 'Generate an accented click track that repeats in the preview.',
    'video-rotate': 'Rotate a video in 90-degree steps or mirror it.',
    'video-speed': 'Change video playback speed and retain audio pitch.',
    'video-convert': 'Re-encode a video as WebM or MP4.',
};
export const mediaDescription = (slug: MediaWorkflow) => descriptions[slug];
