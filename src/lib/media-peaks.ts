import { normalized, peaks } from '@/lib/audio-peaks';

export const PEAK_BARS = 1200;
const CHUNK = 60;

const cache = new WeakMap<File, Promise<number[] | null>>();

const pause = () => new Promise((resolve) => setTimeout(resolve));

async function decode(file: File) {
    const context = new OfflineAudioContext(1, 1, 44100);
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
        audio.getChannelData(i),
    );
    const out: number[] = [];
    for (let from = 0; from < PEAK_BARS; from += CHUNK) {
        out.push(...peaks(channels, PEAK_BARS, from, Math.min(PEAK_BARS, from + CHUNK)));
        await pause();
    }
    return normalized(out);
}

export function filePeaks(file: File) {
    const known = cache.get(file);
    if (known) return known;
    const job = decode(file).catch(() => null);
    cache.set(file, job);
    return job;
}

export function barsOf(values: number[], bars: number) {
    return peaks([values], bars);
}

export function fileFacts(
    file: File | undefined,
    clock: { duration: number; width: number; height: number },
) {
    if (!file) return undefined;
    return {
        name: file.name.replace(/\.[^.]+$/, '') || file.name,
        seconds: clock.duration,
        width: clock.width,
        height: clock.height,
        mb: file.size / 1e6,
    };
}

export function extensionOf(file: File) {
    return /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? '';
}

export function playError(file: File, formats: string) {
    const ext = extensionOf(file);
    return {
        title: ext ? `This browser can’t play .${ext} files` : 'This browser can’t play this file',
        detail: `${file.name} didn’t open here. Convert it to ${formats} first, or try another browser.`,
        action: 'Choose another',
    };
}
