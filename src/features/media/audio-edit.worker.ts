import type { DesignValues } from '@/features/design/specs';
import { durationOf, encodeWav, type PcmAudio, type WavDepth } from './audio-pcm';
import { transformAudio } from './audio-transform';
import { mediaStamp } from './media-output';
import { mediaString, type MediaWorkflow } from './media-workflows';

export interface AudioEdit {
    slug: MediaWorkflow;
    audio: PcmAudio;
    values: DesignValues;
}

export type AudioEditResult =
    { buffer: Uint8Array<ArrayBuffer>; summary: string } | { error: string };

self.onmessage = ({ data: { slug, audio, values } }: MessageEvent<AudioEdit>) => {
    try {
        const result = transformAudio(slug, audio, values);
        const depth = mediaString(values, 'depth', '16-bit PCM') as WavDepth;
        const buffer = encodeWav(result, depth);
        const summary =
            mediaStamp(durationOf(result)) +
            ' · ' +
            result.sampleRate +
            ' Hz · ' +
            result.channels.length +
            ' ch';
        self.postMessage({ buffer, summary } satisfies AudioEditResult, {
            transfer: [buffer.buffer],
        });
    } catch (cause) {
        self.postMessage({ error: (cause as Error).message } satisfies AudioEditResult);
    }
};
