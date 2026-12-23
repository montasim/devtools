import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import { defineTool, ToolError, type RunContext } from '@/tools/define';
import { imageOptions } from '@/tools/images/options';
import { SPEECH_NEED, transcribe } from '@/tools/media/speech';
import type { MediaMade } from '@/tools/media/report';
import { runInWorker } from '@/tools/worker-pool';

export const mediaJob = (id: string) => `media:${id}`;

export const SOUND_JOB = 'media:save-sound';

export const VIDEO_EDITS = [
    'trim-video',
    'crop-video',
    'compress-video',
    'resize-video',
    'rotate-video',
    'change-video-speed',
    'video-converter',
    'remove-audio-from-video',
    'video-to-gif',
];

const VIDEO_READS = [
    'video-frame-extractor',
    'video-thumbnails',
    'video-metadata',
    'video-metadata-cleaner',
    'extract-audio-from-video',
];

const AUDIO = [
    'audio-inspector',
    'waveform-viewer',
    'audio-spectrogram',
    'audio-trimmer',
    'change-audio-volume',
    'audio-fade',
    'change-audio-speed',
    'change-tempo',
    'pitch-shifter',
    'reverse-audio',
    'normalize-audio',
    'remove-silence',
    'stereo-to-mono',
    'audio-to-wav-converter',
    'audio-joiner',
];

export const SPEECH_JOB = 'media:speech-sound';

export const MEDIA_TOOL_IDS = [...VIDEO_EDITS, ...VIDEO_READS, ...AUDIO];

export const isMediaTool = (id: string) => MEDIA_TOOL_IDS.includes(id) || id === 'speech-to-text';

const HEARS_FILMS = new Set(['audio-inspector', 'audio-joiner', 'speech-to-text']);

export const takesFilms = (id: string) =>
    VIDEO_EDITS.includes(id) || VIDEO_READS.includes(id) || HEARS_FILMS.has(id);

export const takesSounds = (id: string) => AUDIO.includes(id) || id === 'speech-to-text';

const DOWNLOADS: Record<string, string[]> = {
    'video-to-gif': ['GIF'],
    'video-frame-extractor': ['PNG', 'JPEG'],
    'video-thumbnails': ['JPEG'],
    'video-metadata': ['JSON', 'Text'],
    'audio-inspector': ['JSON', 'Text'],
    'waveform-viewer': ['PNG', 'SVG'],
    'audio-spectrogram': ['PNG'],
    'extract-audio-from-video': ['WAV', 'MP3', 'M4A'],
    'speech-to-text': ['TXT', 'SRT', 'VTT'],
};

const madeText = (made: MediaMade) =>
    [
        ...(made.text ? [made.text] : [made.status.join(' · ')]),
        ...made.files.map((file) => file.name),
        ...made.facts.map(([label, value]) => `${label}: ${value}`),
    ].join('\n');

type Run = (
    files: File[],
    values: Record<string, unknown>,
    context: RunContext,
) => Promise<MediaMade>;

const speechToText: Run = async (files, values, context) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a recording', 'Choose the recording to turn into text.');
    const mono = (await runInWorker(SPEECH_JOB, [file], {}, context)) as Float32Array;
    return transcribe(file, mono, String(values.language), context);
};

export const mediaTools = [...MEDIA_TOOL_IDS, 'speech-to-text'].map((id) =>
    defineTool<ReturnType<typeof imageOptions>, File[], MediaMade>({
        id,
        description: (DESCRIPTIONS as Record<string, string>)[id] ?? '',
        input: 'files',
        output: takesSounds(id) ? 'audio' : 'video',
        options: imageOptions(id),
        run:
            id === 'speech-to-text'
                ? speechToText
                : async (files, values, context) =>
                      (await runInWorker(mediaJob(id), files, values, context)) as MediaMade,
        summary: (made) => made.status,
        downloads: DOWNLOADS[id] ?? (AUDIO.includes(id) ? ['WAV', 'MP3', 'M4A'] : ['MP4', 'WebM']),
        emailText: madeText,
        effects: 'none',
        runsIn: 'page',
        varies: true,
        ...(id === 'speech-to-text' ? { models: () => [SPEECH_NEED] } : {}),
        examples: [],
    }),
);

export const saveSound = async (wav: Blob, format: 'MP3' | 'M4A', context: RunContext) =>
    (await runInWorker(SOUND_JOB, [wav], { format }, context)) as Blob;
