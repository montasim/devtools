import {
    AudioSampleSource,
    BufferTarget,
    CanvasSink,
    Conversion,
    getFirstEncodableAudioCodec,
    getFirstEncodableVideoCodec,
    Mp4OutputFormat,
    Output,
    Quality,
    VideoSampleSink,
    VideoSampleSource,
    WebMOutputFormat,
    type ConversionAudioOptions,
    type ConversionVideoOptions,
    type InputVideoTrack,
} from 'mediabunny';

import { byteLabel } from '@/lib/text-counts';
import { ToolError, type RunContext } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { firstOf, rangeOf, type MediaEngine } from '@/tools/media/audio';
import { blobSource } from '@/tools/media/meta/byte-source';
import type { MetadataFinding } from '@/tools/media/meta/findings';
import { cleanVideo, inspectVideo, type VideoInspection } from '@/tools/media/meta/video-metadata';
import { addSound, decodeSound, tracksOf } from '@/tools/media/open';
import { stretch } from '@/tools/media/pcm';
import { clockText, reportTexts, stemOf, type MediaMade } from '@/tools/media/report';

type Opened = Awaited<ReturnType<typeof tracksOf>>;
type Clip = Opened & { video: InputVideoTrack; seconds: number; width: number; height: number };

const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
const MAX_GIF_FRAMES = 600;
const MAX_FRAMES = 300;

async function openClip(file: File): Promise<Clip> {
    const opened = await tracksOf(file);
    const { input, video } = opened;
    if (!video)
        throw new ToolError(
            'No picture found',
            `${file.name} holds only sound. Use the audio tools for it.`,
            { tool: 'audio-inspector' },
        );
    if (!(await video.canDecode()))
        throw new ToolError(
            'This video’s codec isn’t supported',
            `${file.name} uses ${(await video.getCodec()) ?? 'an unknown codec'}, which this browser can’t read. Try Chrome or Edge, or convert it first.`,
        );
    return {
        ...opened,
        video,
        seconds: await input.computeDuration(),
        width: await video.getDisplayWidth(),
        height: await video.getDisplayHeight(),
    };
}

const isWebm = (file: File, options: Options) => {
    const wanted = options.s('format');
    return wanted === 'WebM' || (wanted !== 'MP4' && /\.webm$/i.test(file.name));
};

const formatOf = (webm: boolean) =>
    webm ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' });

const madeBlob = (target: BufferTarget, webm: boolean) => {
    if (!target.buffer)
        throw new ToolError('The video could not be written', 'Try the other video format.');
    return new Blob([target.buffer], { type: webm ? 'video/webm' : 'video/mp4' });
};

async function converted(
    file: File,
    clip: Clip,
    options: Options,
    context: RunContext,
    change: {
        video?: ConversionVideoOptions;
        audio?: ConversionAudioOptions;
        trim?: { start: number; end: number };
    },
) {
    const webm = isWebm(file, options);
    const target = new BufferTarget();
    const conversion = await Conversion.init({
        input: clip.input,
        output: new Output({ format: formatOf(webm), target }),
        tracks: 'primary',
        ...change,
        showWarnings: false,
    });
    const lost = conversion.discardedTracks.filter(
        ({ reason }) => reason !== 'discarded_by_user' && !reason.startsWith('max_track'),
    );
    if (!conversion.isValid || lost.some(({ track }) => track.isVideoTrack()))
        throw new ToolError(
            `This browser can’t write this video as ${webm ? 'WebM' : 'MP4'}`,
            'Choose the other video format, or a smaller size.',
        );
    conversion.onProgress = (part) => context.progress(Math.round(part * 1000), 1000);
    await conversion.execute();
    return {
        blob: madeBlob(target, webm),
        webm,
        warning: lost.length
            ? 'The sound could not be converted by this browser, so the new video is silent.'
            : undefined,
    };
}

async function videoMade(
    file: File,
    clip: Clip,
    suffix: string,
    status: string,
    made: { blob: Blob; webm: boolean; warning?: string },
): Promise<MediaMade> {
    const fresh = await tracksOf(made.blob);
    try {
        const seconds = await fresh.input.computeDuration();
        const width = (await fresh.video?.getDisplayWidth()) ?? clip.width;
        const height = (await fresh.video?.getDisplayHeight()) ?? clip.height;
        const codecs = [await fresh.video?.getCodec(), await fresh.audio?.getCodec()].filter(
            Boolean,
        );
        const share = Math.round((1 - made.blob.size / file.size) * 100);
        return {
            kind: 'video',
            files: [
                {
                    name: `${stemOf(file.name)}${suffix}.${made.webm ? 'webm' : 'mp4'}`,
                    blob: made.blob,
                    width,
                    height,
                },
            ],
            status: [
                status,
                `${byteLabel(file.size)} → ${byteLabel(made.blob.size)}${share > 0 ? `, ${share}% smaller` : share < 0 ? `, ${-share}% larger` : ''}`,
            ],
            facts: [
                ['Picture', `${width} × ${height}`],
                ['Length', `${seconds.toFixed(2)} s`],
                ['Format', `${made.webm ? 'WebM' : 'MP4'} · ${codecs.join(' + ')}`],
                ['Sound', fresh.audio ? 'Yes' : 'None'],
                ['File', byteLabel(made.blob.size)],
            ],
            ...(made.warning ? { warning: made.warning } : {}),
        };
    } finally {
        fresh.input.dispose();
    }
}

const withClip =
    (work: (file: File, clip: Clip, options: Options, context: RunContext) => Promise<MediaMade>) =>
    async (files: File[], options: Options, context: RunContext) => {
        const file = firstOf(files);
        const clip = await openClip(file);
        try {
            return await work(file, clip, options, context);
        } finally {
            clip.input.dispose();
        }
    };

const steady = (width: number, height: number): ConversionVideoOptions => ({
    quality: new Quality({
        bitrate: Math.round(Math.min(16e6, Math.max(500_000, width * height * 30 * 0.12))),
    }),
});

const trim = withClip(async (file, clip, options, context) => {
    const [start, end] = rangeOf(options, clip.seconds);
    const made = await converted(file, clip, options, context, {
        trim: { start, end },
        video: start > 0 ? { ...steady(clip.width, clip.height), forceTranscode: true } : {},
    });
    return videoMade(file, clip, '-trim', `${clockText(start)} → ${clockText(end)} kept`, made);
});

export function cropBox(width: number, height: number, ratio: string, x: number, y: number) {
    const [across = 1, down = 1] = ratio.split(':').map(Number);
    const wide = across / down >= width / height;
    const w = wide ? width : Math.min(width, even((height * across) / down));
    const h = wide ? Math.min(height, even((width * down) / across)) : height;
    return {
        left: Math.round(((width - w) * x) / 100),
        top: Math.round(((height - h) * y) / 100),
        width: w,
        height: h,
    };
}

const crop = withClip(async (file, clip, options, context) => {
    const ratio = options.s('ratio');
    const box = cropBox(clip.width, clip.height, ratio, options.n('x'), options.n('y'));
    const made = await converted(file, clip, options, context, {
        video: { ...steady(box.width, box.height), crop: box },
    });
    return videoMade(file, clip, '-crop', `Cropped to ${ratio}`, made);
});

export function newSize(
    from: { width: number; height: number },
    width: number,
    height: number,
    lock: boolean,
) {
    if (!width && !height) return from;
    if (width && height && !lock) return { width: even(width), height: even(height) };
    const scale = Math.min(
        width ? width / from.width : Infinity,
        height ? height / from.height : Infinity,
    );
    return { width: even(from.width * scale), height: even(from.height * scale) };
}

const resize = withClip(async (file, clip, options, context) => {
    const size = newSize(clip, options.n('width'), options.n('height'), options.b('lock'));
    const made = await converted(file, clip, options, context, {
        video: { ...steady(size.width, size.height), ...size, fit: 'fill' },
    });
    return videoMade(
        file,
        clip,
        `-${size.width}x${size.height}`,
        `${clip.width} × ${clip.height} → ${size.width} × ${size.height}`,
        made,
    );
});

const compress = withClip(async (file, clip, options, context) => {
    const size = newSize(clip, options.n('width'), options.n('height'), true);
    const kept = size.width > clip.width ? { width: clip.width, height: clip.height } : size;
    const bitrate = options.n('bitrate');
    const made = await converted(file, clip, options, context, {
        video: {
            width: even(kept.width),
            height: even(kept.height),
            fit: 'fill',
            quality: new Quality({ bitrate: bitrate * 1000 }),
            forceTranscode: true,
        },
        audio: { quality: new Quality({ bitrate: 96_000 }) },
    });
    const result = await videoMade(file, clip, '-small', `${bitrate} kb/s video`, made);
    return made.blob.size < file.size
        ? result
        : {
              ...result,
              warning:
                  'The new file is not smaller: the original already uses fewer bits. Lower the bitrate or the width.',
          };
});

const convert = withClip(async (file, clip, options, context) => {
    const bitrate = options.n('bitrate');
    const made = await converted(file, clip, options, context, {
        video: { quality: new Quality({ bitrate: bitrate * 1000 }), forceTranscode: true },
    });
    const result = await videoMade(
        file,
        clip,
        '',
        `${clip.format.name} → ${made.webm ? 'WebM' : 'MP4'} at ${bitrate} kb/s`,
        made,
    );
    const [first] = result.files;
    return first?.name === file.name
        ? {
              ...result,
              files: [
                  {
                      ...first,
                      name: `${stemOf(file.name)}-converted.${made.webm ? 'webm' : 'mp4'}`,
                  },
              ],
          }
        : result;
});

export function turnOf(rotation: number, mirrorX: boolean, mirrorY: boolean) {
    const turn = (rotation + (mirrorY ? 180 : 0)) % 360;
    const flip = mirrorX !== mirrorY;
    return { rotate: (flip ? (360 - turn) % 360 : turn) as 0 | 90 | 180 | 270, flip };
}

const rotate = withClip(async (file, clip, options, context) => {
    const rotation = parseInt(options.s('rotation'), 10) || 0;
    const [mirrorX, mirrorY] = [options.b('mirrorX'), options.b('mirrorY')];
    const made = await converted(file, clip, options, context, {
        video: {
            ...steady(clip.width, clip.height),
            ...turnOf(rotation, mirrorX, mirrorY),
            allowTransformationMetadata: false,
        },
    });
    const mirror = [mirrorX ? 'horizontally' : '', mirrorY ? 'vertically' : '']
        .filter(Boolean)
        .join(' and ');
    return videoMade(
        file,
        clip,
        '-rotated',
        `Rotated ${rotation}°${mirror ? `, mirrored ${mirror}` : ''}`,
        made,
    );
});

const mute = withClip(async (file, clip, options, context) => {
    const made = await converted(file, clip, options, context, { audio: { discard: true } });
    return videoMade(
        file,
        clip,
        '-muted',
        clip.audio ? 'Sound removed' : 'This video had no sound to remove',
        made,
    );
});

const speed = withClip(async (file, clip, options, context) => {
    const by = options.n('speed');
    const webm = isWebm(file, options);
    const format = formatOf(webm);
    const { width, height } = clip;
    const codec = await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), {
        width: even(width),
        height: even(height),
    });
    if (!codec)
        throw new ToolError(
            `This browser can’t write this video as ${webm ? 'WebM' : 'MP4'}`,
            'Choose the other video format.',
        );
    const sound = clip.audio
        ? stretch(await decodeSound(file, { ...context, progress: () => undefined }), by)
        : undefined;
    const soundCodec = sound
        ? await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), {
              numberOfChannels: sound.channels.length,
              sampleRate: sound.sampleRate,
          })
        : undefined;
    const target = new BufferTarget();
    const output = new Output({ format, target });
    const picture = new VideoSampleSource({
        codec,
        ...steady(width, height),
        sizeChangeBehavior: 'fill',
        transform: { width: even(width), height: even(height), fit: 'fill' },
    });
    output.addVideoTrack(picture);
    const voice =
        sound && soundCodec
            ? new AudioSampleSource({
                  codec: soundCodec,
                  quality: new Quality({ bitrate: 128_000 }),
              })
            : undefined;
    if (voice) output.addAudioTrack(voice);
    await output.start();
    const drawFrames = async () => {
        for await (const sample of new VideoSampleSink(clip.video).samples()) {
            const at = Math.max(0, sample.timestamp);
            sample.setTimestamp(at / by);
            sample.setDuration(sample.duration / by);
            await picture.add(sample);
            sample.close();
            context.progress(Math.min(at, clip.seconds), clip.seconds);
        }
        picture.close();
    };
    await Promise.all([
        drawFrames(),
        voice && sound
            ? addSound(voice, sound, { ...context, progress: () => undefined })
            : undefined,
    ]);
    await output.finalize();
    return videoMade(
        file,
        clip,
        `-${by}x`,
        `${by}× · ${clockText(clip.seconds)} → ${clockText(clip.seconds / by)}`,
        {
            blob: madeBlob(target, webm),
            webm,
            ...(sound && !voice
                ? { warning: 'This browser can’t write the sound, so the new video is silent.' }
                : {}),
        },
    );
});

const drawn = (canvas: HTMLCanvasElement | OffscreenCanvas) => {
    if (canvas instanceof OffscreenCanvas) return canvas;
    throw new ToolError('No drawing surface', 'This browser can’t draw the frames.');
};

async function* framesAt(
    clip: Clip,
    times: number[],
    size: { width: number; height: number },
    context: RunContext,
) {
    const sink = new CanvasSink(clip.video, { ...size, fit: 'fill', poolSize: 1 });
    const first = await clip.video.getFirstTimestamp();
    let index = 0;
    for await (const frame of sink.canvasesAtTimestamps(
        times.map((time) => Math.max(first, time)),
    )) {
        if (frame) yield { canvas: drawn(frame.canvas), time: times[index] ?? 0, index };
        index += 1;
        context.progress(index, times.length);
    }
}

const gif = withClip(async (file, clip, options, context) => {
    const [start, end] = rangeOf(options, clip.seconds);
    const fps = options.n('fps');
    const count = Math.max(1, Math.round((end - start) * fps));
    if (count > MAX_GIF_FRAMES)
        throw new ToolError(
            `This GIF would have ${count.toLocaleString('en-US')} frames`,
            `Up to ${MAX_GIF_FRAMES} fit. Set End so the clip is about ${Math.floor(MAX_GIF_FRAMES / fps)} seconds or less, or lower the frames per second.`,
            {
                label: `Use ${Math.floor(MAX_GIF_FRAMES / fps)} seconds`,
                values: { end: start + Math.floor(MAX_GIF_FRAMES / fps) },
            },
        );
    const width = Math.round(options.n('width'));
    const height = Math.max(1, Math.round((width * clip.height) / clip.width));
    const { encode } = await import('modern-gif');
    const frames: { data: Uint8ClampedArray<ArrayBuffer>; delay: number }[] = [];
    const times = Array.from({ length: count }, (_, i) => start + i / fps);
    for await (const { canvas } of framesAt(clip, times, { width, height }, context)) {
        const pen = canvas.getContext('2d');
        if (pen)
            frames.push({
                data: pen.getImageData(0, 0, width, height).data,
                delay: Math.round(1000 / fps),
            });
    }
    if (!frames.length) throw new ToolError('No frames found', 'Choose another part of the video.');
    const blob = new Blob(
        [
            await encode({
                width,
                height,
                frames,
                maxColors: 255,
                looped: options.b('loop'),
                loopCount: 0,
                format: 'blob',
            }),
        ],
        { type: 'image/gif' },
    );
    return {
        kind: 'image',
        files: [{ name: `${stemOf(file.name)}.gif`, blob, width, height }],
        status: [
            `${frames.length} frames at ${fps} a second${options.b('loop') ? ', loops' : ', plays once'}`,
            `${width} × ${height} · ${byteLabel(blob.size)}`,
        ],
        facts: [
            ['Picture', `${width} × ${height}`],
            ['Length', `${(frames.length / fps).toFixed(1)} s`],
            ['File', byteLabel(blob.size)],
        ],
    };
});

const imageType = (options: Options) =>
    options.s('imageFormat') === 'JPEG'
        ? { type: 'image/jpeg', ext: 'jpg', quality: 0.92 }
        : { type: 'image/png', ext: 'png', quality: undefined };

const stamp = (seconds: number) => clockText(seconds, 2).replace(':', 'm').replace('.', 's');

const frames = withClip(async (file, clip, options, context) => {
    const [start, end] = rangeOf(options, clip.seconds);
    const every = options.s('mode') === 'Every interval' ? options.n('interval') : 0;
    const count = every ? Math.max(1, Math.ceil((end - start) / every - 1e-6)) : 1;
    if (count > MAX_FRAMES)
        throw new ToolError(
            `That would save ${count.toLocaleString('en-US')} frames`,
            `Up to ${MAX_FRAMES} fit at once. Choose a longer interval or a shorter part.`,
            {
                label: `Take one every ${Math.ceil((end - start) / MAX_FRAMES)} s`,
                values: { interval: Math.ceil((end - start) / MAX_FRAMES) },
            },
        );
    const { type, ext, quality } = imageType(options);
    const { width, height } = clip;
    const files: MediaMade['files'] = [];
    const times = Array.from({ length: count }, (_, i) => start + i * every);
    for await (const { canvas, time } of framesAt(clip, times, { width, height }, context))
        files.push({
            name: `${stemOf(file.name)}-${stamp(time)}.${ext}`,
            blob: await canvas.convertToBlob({ type, quality }),
            width,
            height,
        });
    if (!files.length) throw new ToolError('No frame here', 'Choose another time in the video.');
    const bytes = files.reduce((sum, one) => sum + one.blob.size, 0);
    return {
        kind: 'image',
        files,
        status: [
            every
                ? `${files.length} frame${files.length === 1 ? '' : 's'}, one every ${every} s`
                : `Frame at ${clockText(start, 2)}`,
            `${width} × ${height} · ${byteLabel(bytes)}`,
        ],
        facts: [
            ['Frames', String(files.length)],
            ['Picture', `${width} × ${height}`],
            ['Size', byteLabel(bytes)],
        ],
    };
});

const thumbnails = withClip(async (file, clip, options, context) => {
    const [start, end] = rangeOf(options, clip.seconds);
    const count = Math.round(options.n('frames'));
    const columns = Math.min(count, Math.round(options.n('columns')));
    const rows = Math.ceil(count / columns);
    const width = 320;
    const height = Math.max(1, Math.round((width * clip.height) / clip.width));
    const gap = 8;
    const sheet = new OffscreenCanvas(columns * (width + gap) + gap, rows * (height + gap) + gap);
    const pen = sheet.getContext('2d');
    if (!pen) throw new ToolError('No drawing surface', 'This browser can’t draw the sheet.');
    pen.fillStyle = '#111827';
    pen.fillRect(0, 0, sheet.width, sheet.height);
    const step = (end - start) / count;
    const times = Array.from({ length: count }, (_, i) => start + step * (i + 0.5));
    pen.font = '600 16px sans-serif';
    pen.textBaseline = 'middle';
    for await (const { canvas, time, index } of framesAt(clip, times, { width, height }, context)) {
        const x = gap + (index % columns) * (width + gap);
        const y = gap + Math.floor(index / columns) * (height + gap);
        pen.drawImage(canvas, x, y);
        if (!options.b('timestamps')) continue;
        const text = clockText(time);
        const box = pen.measureText(text).width + 12;
        pen.fillStyle = 'rgb(0 0 0 / 0.7)';
        pen.fillRect(x + width - box - 6, y + height - 30, box, 24);
        pen.fillStyle = '#ffffff';
        pen.fillText(text, x + width - box, y + height - 17);
    }
    const save = (type: string) => sheet.convertToBlob({ type, quality: 0.9 });
    const blob = await save('image/jpeg');
    return {
        kind: 'image',
        files: [
            {
                name: `${stemOf(file.name)}-thumbnails.jpg`,
                blob,
                width: sheet.width,
                height: sheet.height,
            },
        ],
        status: [
            `${count} thumbnails, one every ${step.toFixed(1)} s`,
            `${sheet.width} × ${sheet.height} · ${byteLabel(blob.size)}`,
        ],
        facts: [
            ['Grid', `${columns} × ${rows}`],
            ['Sheet', `${sheet.width} × ${sheet.height}`],
            ['Size', byteLabel(blob.size)],
        ],
    };
});

const findingFacts = (findings: MetadataFinding[]) =>
    findings.map(({ label, detail }): [string, string] => [label, detail]);

const scanned = async (file: File, options?: Options): Promise<VideoInspection> => {
    try {
        return await inspectVideo(blobSource(file), {
            clearDates: options?.b('clearDates') ?? true,
            removeMetadataTracks: options?.b('removeMetadataTracks') ?? true,
            keepFonts: options?.b('keepFonts') ?? true,
        });
    } catch (error) {
        throw new ToolError(
            'This video can’t be read',
            error instanceof Error ? error.message : 'Try MP4, MOV, MKV or WebM.',
        );
    }
};

const metadata: MediaEngine = async (files) => {
    const file = firstOf(files);
    const { input, format, video, audio } = await tracksOf(file);
    try {
        const seconds = await input.computeDuration();
        const picture = await video?.computePacketStats(300);
        const sound = await audio?.computePacketStats(300);
        const rate = (bits?: number) => (bits ? ` · ${Math.round(bits / 1000)} kb/s` : '');
        const inspection = await scanned(file).catch(() => undefined);
        const found = inspection?.findings ?? [];
        const facts: [string, string][] = [
            ['File', file.name],
            ['Size', byteLabel(file.size)],
            ['Container', format.name],
            ['Length', `${seconds.toFixed(2)} s`],
            ...(video
                ? ([
                      [
                          'Picture',
                          `${await video.getDisplayWidth()} × ${await video.getDisplayHeight()} · ${(picture?.averagePacketRate ?? 0).toFixed(2)} fps`,
                      ],
                      [
                          'Video codec',
                          `${(await video.getCodecParameterString()) ?? (await video.getCodec()) ?? 'Unknown'}${rate(picture?.averageBitrate)}`,
                      ],
                      ['Rotation', `${await video.getRotation()}°`],
                  ] as [string, string][])
                : []),
            [
                'Sound',
                audio
                    ? `${(await audio.getCodecParameterString()) ?? (await audio.getCodec()) ?? 'Unknown'} · ${(await audio.getSampleRate()).toLocaleString('en-US')} Hz · ${await audio.getNumberOfChannels()} channel${(await audio.getNumberOfChannels()) === 1 ? '' : 's'}${rate(sound?.averageBitrate)}`
                    : 'None',
            ],
            ...findingFacts(found),
        ];
        return {
            kind: 'facts',
            files: [],
            status: [
                inspection?.hasLocation
                    ? 'This video holds a location'
                    : `${found.length} metadata item${found.length === 1 ? '' : 's'} found`,
                'Read on this device · the file is not changed',
            ],
            facts,
            texts: reportTexts(stemOf(file.name), facts),
            ...(inspection?.hasLocation
                ? {
                      warning:
                          'It says where it was filmed. Use the video metadata cleaner before you share it.',
                  }
                : {}),
        };
    } finally {
        input.dispose();
    }
};

const clean: MediaEngine = async (files, options) => {
    const file = firstOf(files);
    const before = await scanned(file, options);
    const { blob, after, removedCount } = await cleanVideo(file, before, {
        clearDates: options.b('clearDates'),
        removeMetadataTracks: options.b('removeMetadataTracks'),
        keepFonts: options.b('keepFonts'),
    });
    const kept = after.findings.length;
    const ext = /\.[^.]+$/.exec(file.name)?.[0] ?? `.${before.format}`;
    return {
        kind: 'video',
        files: [{ name: `${stemOf(file.name)}-clean${ext}`, blob }],
        status: [
            removedCount
                ? `${removedCount} item${removedCount === 1 ? '' : 's'} removed`
                : 'Nothing to remove: this video is already clean',
            `${kept ? `${kept} kept · ` : ''}picture and sound copied as they are`,
        ],
        facts: [
            ...before.findings
                .filter((one) => one.removable)
                .map(({ label, detail }): [string, string] => [label, `Removed: ${detail}`]),
            ...after.findings.map(({ label, detail }): [string, string] => [
                label,
                `Kept: ${detail}`,
            ]),
        ],
        ...(after.warnings.length ? { warning: after.warnings.join(' ') } : {}),
    };
};

export const VIDEO_ENGINES: Record<string, MediaEngine> = {
    'trim-video': trim,
    'crop-video': crop,
    'compress-video': compress,
    'resize-video': resize,
    'rotate-video': rotate,
    'change-video-speed': speed,
    'video-converter': convert,
    'remove-audio-from-video': mute,
    'video-to-gif': gif,
    'video-frame-extractor': frames,
    'video-thumbnails': thumbnails,
    'video-metadata': metadata,
    'video-metadata-cleaner': clean,
};

console.assert(
    JSON.stringify(cropBox(1920, 1080, '9:16', 50, 50)) ===
        '{"left":656,"top":0,"width":608,"height":1080}',
    'a crop is centered and even',
);
console.assert(
    JSON.stringify(newSize({ width: 1920, height: 1080 }, 960, 0, true)) ===
        '{"width":960,"height":540}' &&
        newSize({ width: 1920, height: 1080 }, 960, 100, false).height === 100,
    'a locked size keeps the shape',
);
console.assert(
    turnOf(90, true, false).rotate === 270 && !turnOf(0, true, true).flip,
    'mirroring happens before turning',
);
