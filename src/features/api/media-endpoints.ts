import { z } from 'zod';
import { GENERATOR_RATE, synthesizeAudio } from '@/features/media/audio-generators';
import { durationOf, encodeWav, framesOf } from '@/features/media/audio-pcm';
import {
    MEDIA_GENERATORS,
    mediaFields,
    mediaLabel,
    mediaValues,
} from '@/features/media/media-workflows';
import type { Endpoint } from './endpoint';
import { carrying, dataOf } from './generators-endpoints';

const exampleOptions: Record<
    (typeof MEDIA_GENERATORS)[number],
    { options: Record<string, string | number>; seconds: number; channels: number }
> = {
    tone: { options: { duration: 0.1 }, seconds: 0.1, channels: 1 },
    noise: { options: { duration: 0.1 }, seconds: 0.1, channels: 1 },
    sweep: { options: { duration: 0.1 }, seconds: 0.1, channels: 1 },
    binaural: { options: { duration: 0.1 }, seconds: 0.1, channels: 2 },
    dtmf: { options: { digits: '1', toneMs: 100 }, seconds: 0.1, channels: 1 },
    metronome: { options: { beats: 1, bars: 1 }, seconds: 0.5, channels: 1 },
};

export const MEDIA_ENDPOINTS: Endpoint[] = MEDIA_GENERATORS.map((slug): Endpoint => {
    const filename = slug + '.wav';
    const info = (durationSeconds: number, channels: number, sampleFrames: number) => ({
        filename,
        durationSeconds,
        sampleRate: GENERATOR_RATE,
        channels,
        sampleFrames,
    });
    const example = exampleOptions[slug];
    return {
        slug,
        task: `media-workflow-${slug}`,
        summary: mediaLabel(slug),
        description: 'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
        input: 'none',
        output: 'json',
        options: z.strictObject(
            Object.fromEntries(
                mediaFields(slug).map((field) => {
                    if (field.kind === 'number') {
                        const number =
                            field.step && field.step !== 1 ? z.number() : z.number().int();
                        return [
                            field.key,
                            number
                                .min(field.min)
                                .max(field.max)
                                .default(field.initial)
                                .describe(field.label),
                        ];
                    }
                    const string =
                        field.kind === 'choice'
                            ? z.enum(field.choices)
                            : z.string().max(field.max ?? 100);
                    return [field.key, string.default(field.initial).describe(field.label)];
                }),
            ),
        ),
        run: (options) => {
            const audio = synthesizeAudio(
                slug,
                mediaValues(slug, options as Record<string, string | number>),
            );
            const meta = info(durationOf(audio), audio.channels.length, framesOf(audio));
            return carrying(
                JSON.stringify(meta, null, 2),
                filename,
                { meta, audio },
                'application/json',
            );
        },
        shape: (ran) => dataOf<{ meta: ReturnType<typeof info> }>(ran).meta,
        raw: (ran) => ({
            body: encodeWav(dataOf<{ audio: ReturnType<typeof synthesizeAudio> }>(ran).audio),
            mime: 'audio/wav',
        }),
        example: {
            body: { options: example.options },
            result: info(example.seconds, example.channels, example.seconds * GENERATOR_RATE),
        },
    };
});
