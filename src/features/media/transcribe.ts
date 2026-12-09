import type { DesignValues } from '@/features/design/specs';
import { ensureModel, runModel } from '@/features/ai/models';
import { clock } from '@/lib/utils';

import type { PcmAudio } from './audio-pcm';
import { mediaStamp, type MediaOutput, type OnMediaStep } from './media-output';
import { mediaString } from './media-workflows';
import { speechPieces } from './speech-pieces';

/** Whisper reads 16 kHz mono. */
export const SPEECH_RATE = 16_000;
/** Whisper tiny takes about 0.6 s a second of audio on one CPU thread: keep the wait under ~10 minutes. */
const MAX_SECONDS = 15 * 60;

interface Speech {
    text: string;
    chunks?: { timestamp: [number, number | null]; text: string }[];
}

const srtTime = (seconds: number) => {
    const ms = Math.round(seconds * 1000);
    const pad = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

/** SubRip subtitles from Whisper's timed chunks. */
export function toSrt(chunks: NonNullable<Speech['chunks']>, duration: number) {
    return chunks
        .filter((c) => c.text.trim())
        .map((c, i) => {
            const [start, end] = c.timestamp;
            return `${i + 1}\n${srtTime(Math.min(start, duration))} --> ${srtTime(Math.min(end ?? duration, duration))}\n${c.text.trim()}\n`;
        })
        .join('\n');
}

export async function transcribe(
    audio: PcmAudio,
    values: DesignValues,
    source: File,
    signal: AbortSignal,
    onStep: OnMediaStep = () => {},
): Promise<MediaOutput> {
    const frames = audio.channels[0]?.length ?? 0;
    const duration = frames / audio.sampleRate;
    if (duration > MAX_SECONDS)
        throw new Error(
            `Use a recording of at most 15 minutes (this one is ${mediaStamp(duration)}). Trim it first with Audio Trimmer.`,
        );
    const mono = new Float32Array(frames);
    for (const channel of audio.channels)
        for (let i = 0; i < frames; i++) mono[i] += channel[i] / audio.channels.length;

    const language = mediaString(values, 'language', 'Auto-detect');
    onStep({ label: 'Getting the speech model ready' });
    await ensureModel('speech');
    signal.throwIfAborted();

    // One piece at a time, so the page can show how far along it is and Cancel stops between pieces
    const out: Required<Speech> = { text: '', chunks: [] };
    for (const [from, to] of speechPieces(mono, SPEECH_RATE)) {
        const at = from / SPEECH_RATE;
        onStep({
            label: `Transcribing ${clock(at)} of ${clock(duration)}`,
            done: at / duration,
        });
        // A copy: the worker takes ownership of what it is sent, which would detach the whole recording
        const piece = await runModel<Speech>('speech', mono.slice(from, to), {
            task: 'transcribe',
            return_timestamps: true,
            ...(language === 'Auto-detect' ? {} : { language: language.toLowerCase() }),
        });
        signal.throwIfAborted();
        out.text += ' ' + piece.text;
        for (const c of piece.chunks ?? [])
            out.chunks.push({
                text: c.text,
                timestamp: [
                    c.timestamp[0] + at,
                    c.timestamp[1] == null ? to / SPEECH_RATE : c.timestamp[1] + at,
                ],
            });
    }
    onStep({ label: 'Writing the transcript', done: 1 });
    const text = out.text.replace(/\s+/g, ' ').trim();
    if (!text)
        return {
            summary: 'No speech found',
            files: [],
            rows: [{ label: 'Duration', value: mediaStamp(duration) }],
        };
    const stem = source.name.replace(/\.[^.]+$/, '') || 'transcript';
    const words = text.split(/\s+/).length;
    return {
        summary: `${words} ${words === 1 ? 'word' : 'words'} · ${mediaStamp(duration)}`,
        text,
        files: [
            new File([text + '\n'], stem + '.txt', { type: 'text/plain' }),
            new File([toSrt(out.chunks, duration)], stem + '.srt', {
                type: 'application/x-subrip',
            }),
        ],
    };
}
