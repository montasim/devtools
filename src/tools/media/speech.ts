import { inModelCache, type ModelNeed } from '@/lib/model-consent';
import { noteRun } from '@/lib/model-runs';
import { plainAdvice } from '@/lib/plain-reason';
import { hearPiece, loadVoiceModel, SPEECH_RATE, type HeardPart } from '@/lib/voice-model';
import { ToolError, type RunContext } from '@/tools/define';
import { clockText, stemOf, type MediaMade } from '@/tools/media/report';

const SPEECH_MODEL = 'onnx-community/whisper-tiny';
const MOST_SECONDS = 30 * 60;
const PIECE_SECONDS = 28;
const SEARCH_SECONDS = 4;

export const SPEECH_NEED: ModelNeed = {
    id: SPEECH_MODEL,
    name: 'speech model (Whisper tiny)',
    size: 'about 41 MB',
    present: () => inModelCache(`/${SPEECH_MODEL}/`),
};

export function pausePieces(mono: Float32Array, rate = SPEECH_RATE) {
    const most = PIECE_SECONDS * rate;
    const step = Math.round(rate / 20);
    const pieces: [number, number][] = [];
    for (let start = 0; start < mono.length;) {
        let end = Math.min(start + most, mono.length);
        if (end < mono.length) {
            const last = end;
            let quietest = Infinity;
            for (let at = last - step; at >= last - SEARCH_SECONDS * rate; at -= step) {
                const energy = mono
                    .subarray(at, at + step)
                    .reduce((sum, sample) => sum + sample * sample, 0);
                if (energy >= quietest) continue;
                quietest = energy;
                end = at + Math.floor(step / 2);
            }
        }
        pieces.push([start, end]);
        start = end;
    }
    return pieces;
}

const stamp = (seconds: number, mark: string) => {
    const ms = Math.round(seconds * 1000);
    const two = (value: number) => String(value).padStart(2, '0');
    return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${mark}${String(ms % 1000).padStart(3, '0')}`;
};

type Line = { from: number; to: number; text: string };

export const toSrt = (lines: Line[]) =>
    lines
        .map(
            ({ from, to, text }, index) =>
                `${index + 1}\n${stamp(from, ',')} --> ${stamp(to, ',')}\n${text}\n`,
        )
        .join('\n');

export const toVtt = (lines: Line[]) =>
    `WEBVTT\n\n${lines
        .map(({ from, to, text }) => `${stamp(from, '.')} --> ${stamp(to, '.')}\n${text}\n`)
        .join('\n')}`;

const languageName = (code: string) =>
    new Intl.DisplayNames('en', { type: 'language' }).of(code) ?? code;

const linesOf = (parts: HeardPart[], text: string, from: number, to: number): Line[] =>
    (parts.length ? parts : [{ text, time: [0, null] } as HeardPart])
        .map((part) => ({
            from: Math.min(to, from + part.time[0]),
            to: Math.min(to, from + (part.time[1] ?? to - from)),
            text: part.text.trim(),
        }))
        .filter((line) => line.text);

export async function transcribe(
    file: File,
    mono: Float32Array,
    chosen: string,
    context: RunContext,
): Promise<MediaMade> {
    const seconds = mono.length / SPEECH_RATE;
    if (seconds > MOST_SECONDS)
        throw new ToolError(
            `This recording is ${clockText(seconds, 0)} long`,
            'Up to 30 minutes fit at once. Cut it into parts with the audio trimmer first.',
            { tool: 'audio-trimmer', values: { start: 0, end: 25 * 60 } },
        );
    context.stage?.('Getting the speech model');
    await loadVoiceModel(context.progress, SPEECH_MODEL).catch((cause: unknown) => {
        throw new ToolError(
            'The speech model could not be downloaded',
            `${plainAdvice(cause instanceof Error ? cause.message : String(cause))} It is needed only once.`,
        );
    });
    context.stage?.('Listening');
    const auto = chosen === 'Auto-detect';
    let language = auto ? undefined : chosen.toLowerCase();
    const lines: Line[] = [];
    let ms = 0;
    let tokens = 0;
    for (const [from, to] of pausePieces(mono)) {
        if (context.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        context.progress(from, mono.length);
        const loud = mono.subarray(from, to).some((sample) => Math.abs(sample) > 0.004);
        if (!loud) continue;
        const heard = await hearPiece(SPEECH_MODEL, mono.slice(from, to), {
            return_timestamps: true,
            ...(language ? { language } : { detect: true }),
        });
        language ??= heard.language;
        ms += heard.ms ?? 0;
        tokens += heard.tokens ?? 0;
        lines.push(...linesOf(heard.parts, heard.text, from / SPEECH_RATE, to / SPEECH_RATE));
    }
    if (ms) void noteRun({ model: SPEECH_MODEL, place: 'speech-to-text', ms, tokens });
    const text = lines.map((line) => line.text).join(' ');
    if (!/[\p{L}\p{N}]/u.test(text))
        throw new ToolError(
            'No speech found',
            `${file.name} has no words this model can hear. Check that the right recording is open.`,
        );
    const words = text.split(/\s+/).length;
    const stem = stemOf(file.name);
    return {
        kind: 'text',
        files: [],
        status: [
            `${words.toLocaleString('en-US')} word${words === 1 ? '' : 's'} · ${auto ? `${languageName(language ?? 'en')}, detected` : chosen}`,
            'Check names and numbers: a small model can mishear them',
        ],
        facts: [],
        text: lines.map((line) => `${clockText(line.from, 0)}  ${line.text}`).join('\n'),
        texts: [
            { label: 'Text (.txt)', name: `${stem}.txt`, type: 'text/plain', content: `${text}\n` },
            {
                label: 'SRT subtitles (.srt)',
                name: `${stem}.srt`,
                type: 'application/x-subrip',
                content: toSrt(lines),
            },
            {
                label: 'VTT subtitles (.vtt)',
                name: `${stem}.vtt`,
                type: 'text/vtt',
                content: toVtt(lines),
            },
        ],
    };
}

console.assert(
    toSrt([{ from: 1.5, to: 3661.25, text: 'Hi' }]) === '1\n00:00:01,500 --> 01:01:01,250\nHi\n',
    'subtitles use hours, minutes, seconds and thousandths',
);
console.assert(
    pausePieces(new Float32Array(SPEECH_RATE * 60)).length === 3,
    'long speech is read in pieces of at most 28 seconds',
);
