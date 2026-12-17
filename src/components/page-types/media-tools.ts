export type MediaTool = { title: string; facts: [string, string][] };

export const MEDIA_TOOLS: Record<string, MediaTool> = {
    'video-metadata': {
        title: 'File',
        facts: [
            ['Container', 'MP4 · isom'],
            ['Video', 'H.264 High · 1920 × 1080 · 30 fps · 12.4 Mb/s'],
            ['Audio', 'AAC LC · 48 kHz · stereo · 192 kb/s'],
            ['Created', '14 Dec 2026, 09:41'],
        ],
    },
    'audio-inspector': {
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
    'video-metadata': ['JSON', 'Text'],
    'video-frame-extractor': ['PNG', 'JPEG', 'ZIP of frames'],
    'video-thumbnails': ['JPEG', 'PNG'],
    'video-to-gif': ['GIF'],
    'extract-audio-from-video': ['M4A'],
    'video-converter': ['WebM', 'MP4'],
    'video-metadata-cleaner': ['MP4'],
    'audio-inspector': ['JSON', 'Text'],
    'waveform-viewer': ['PNG', 'SVG'],
    'audio-spectrogram': ['PNG'],
    'audio-to-wav-converter': ['WAV'],
};
