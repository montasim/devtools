import { useMemo } from 'react';

import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { useImageUrl } from '@/features/image/image-viewer';

import { durationOf, encodeWav, type PcmAudio } from './audio-pcm';
import { mediaStamp } from './media-output';

/** An image, video or audio result, playable in place (the media pages and the chat). */
export function Preview({ file, video, loop }: { file?: File; video?: boolean; loop?: boolean }) {
    const url = useImageUrl(file);
    if (!url) return null;
    if (file?.type.startsWith('image/'))
        return (
            <img
                alt="Media result"
                src={url}
                className="max-h-[50vh] w-full rounded-lg object-contain"
            />
        );
    if (video || file?.type.startsWith('video/'))
        return (
            <video
                aria-label="Video preview"
                controls
                playsInline
                preload="metadata"
                src={url}
                className="max-h-[48vh] w-full rounded-lg bg-slate-950"
            />
        );
    return (
        <audio
            aria-label="Audio preview"
            controls
            loop={loop}
            preload="metadata"
            src={url}
            className="w-full"
        />
    );
}

/** "0:02 · 48000 Hz · 1 ch": what a generated sound is. */
export const audioSummary = (audio: PcmAudio) =>
    `${mediaStamp(durationOf(audio))} · ${audio.sampleRate} Hz · ${audio.channels.length} ch`;

/** Chat: the generator endpoint's sound with the page's player (a metronome loops, as there). */
export default function GeneratedAudioChatView({
    data,
}: ChatViewProps<{ meta: { filename: string }; audio: PcmAudio }>) {
    const { audio, meta } = data;
    const file = useMemo(
        () => new File([encodeWav(audio)], meta.filename, { type: 'audio/wav' }),
        [audio, meta.filename],
    );
    return (
        <div className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-900">
            <p role="status" className="text-sm font-medium">
                {audioSummary(audio)}
            </p>
            <Preview file={file} loop={meta.filename === 'metronome.wav'} />
        </div>
    );
}
