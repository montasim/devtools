import { wav } from '@/lib/file-formats';

export type CaptureKind = 'screen' | 'camera' | 'voice' | 'photo';

const TYPES: Record<string, string[]> = {
    WebM: ['video/webm;codecs=vp9,opus', 'video/webm'],
    MP4: ['video/mp4', 'video/webm'],
    Auto: ['video/webm', 'video/mp4'],
    'audio:WebM': ['audio/webm;codecs=opus', 'audio/webm'],
    'audio:M4A': ['audio/mp4', 'audio/webm'],
    'audio:WAV': ['audio/webm', 'audio/mp4'],
};

export function recordingType(
    format: string,
    audio: boolean,
    supported: (type: string) => boolean,
) {
    const options = TYPES[audio ? `audio:${format}` : format] ?? TYPES.Auto ?? [];
    return options.find(supported) ?? '';
}

console.assert(
    recordingType('MP4', false, (type) => type === 'video/webm') === 'video/webm',
    'an unsupported format falls back to one the browser can record',
);

export function extensionOf(type: string) {
    if (type.includes('mp4')) return type.startsWith('audio') ? 'm4a' : 'mp4';
    if (type.includes('wav')) return 'wav';
    if (type.includes('jpeg')) return 'jpg';
    return 'webm';
}

console.assert(
    extensionOf('audio/mp4') === 'm4a' && extensionOf('video/webm;codecs=vp9') === 'webm',
    'extensions',
);

export function clockText(seconds: number) {
    const whole = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

console.assert(clockText(72.6) === '01:12', 'the clock shows minutes and seconds');

export function bytesText(bytes: number) {
    if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
    return `${Number((bytes / 1e6).toFixed(1))} MB`;
}

console.assert(bytesText(240_000) === '240 KB' && bytesText(31_400_000) === '31.4 MB', 'sizes');

export function mixSound(sources: MediaStream[]) {
    const heard = sources.filter((source) => source.getAudioTracks().length);
    if (heard.length < 2) return { media: heard[0] ?? new MediaStream(), close: () => undefined };
    const context = new AudioContext();
    const mixed = context.createMediaStreamDestination();
    const close = () => {
        mixed.stream.getTracks().forEach((track) => track.stop());
        void context.close();
    };
    try {
        for (const source of heard) context.createMediaStreamSource(source).connect(mixed);
    } catch (problem) {
        close();
        throw problem;
    }
    void context.resume();
    return { media: mixed.stream, close };
}

export async function toWav(blob: Blob) {
    const context = new AudioContext();
    try {
        const audio = await context.decodeAudioData(await blob.arrayBuffer());
        const mixed = new Float32Array(audio.length);
        for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
            const data = audio.getChannelData(channel);
            data.forEach((sample, index) => {
                mixed[index] = (mixed[index] ?? 0) + sample / audio.numberOfChannels;
            });
        }
        return wav(mixed, audio.sampleRate);
    } finally {
        void context.close();
    }
}

export function captureError(error: unknown, kind: CaptureKind) {
    const name = error instanceof DOMException ? error.name : '';
    const device = kind === 'voice' ? 'microphone' : kind === 'screen' ? 'screen' : 'camera';
    if (name === 'NotAllowedError')
        return `The browser didn’t allow the ${device}. Allow it for this site in the browser’s settings, then try again.`;
    if (name === 'NotFoundError') return `No ${device} was found on this device.`;
    if (name === 'NotReadableError')
        return `Another app is using the ${device}. Close it, then try again.`;
    return error instanceof Error ? error.message : `The ${device} couldn’t be started.`;
}
