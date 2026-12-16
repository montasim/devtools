export type MediaTool = { title: string; facts: [string, string][] };

export const MEDIA_TOOLS: Record<string, MediaTool> = {
    'media-workflow-video-metadata': {
        title: 'File',
        facts: [
            ['Container', 'MP4 · isom'],
            ['Video', 'H.264 High · 1920 × 1080 · 30 fps · 12.4 Mb/s'],
            ['Audio', 'AAC LC · 48 kHz · stereo · 192 kb/s'],
            ['Created', '14 Dec 2026, 09:41'],
        ],
    },
    'media-workflow-audio-inspector': {
        title: 'File',
        facts: [
            ['Codec', 'MP3 · 192 kb/s CBR'],
            ['Sample rate', '44.1 kHz · mono'],
            ['Peak', '−3.1 dB'],
            ['Loudness', '−16.2 LUFS'],
        ],
    },
};

export const MEDIA_DOWNLOADS: Record<string, string[]> = {
    'media-workflow-video-metadata': ['JSON', 'Text'],
    'media-workflow-video-frames': ['PNG', 'JPEG', 'ZIP of frames'],
    'media-workflow-video-thumbnails': ['JPEG', 'PNG'],
    'media-workflow-video-to-gif': ['GIF'],
    'media-workflow-extract-audio': ['M4A'],
    'media-workflow-video-convert': ['WebM', 'MP4'],
    'video-clean': ['MP4'],
    'media-workflow-audio-inspector': ['JSON', 'Text'],
    'media-workflow-waveform': ['PNG', 'SVG'],
    'media-workflow-spectrogram': ['PNG'],
    'media-workflow-audio-to-wav': ['WAV'],
};
