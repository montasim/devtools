import type { DesignValues } from '@/features/design/specs';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { zip } from '@/features/image/image';
import { blobSource } from '@/features/media-metadata/byte-source';
import { inspectVideo } from '@/features/media-metadata/video-metadata';

import { bufferedRecorder, recordingFile, recordingMime } from './browser-recording';
import { mediaStamp, reportFiles, type MediaDimensions, type MediaOutput } from './media-output';
import { mediaEnabled, mediaNumber, mediaString, type MediaWorkflow } from './media-workflows';

function videoEvent(
    video: HTMLVideoElement,
    event: string,
    signal: AbortSignal,
    begin: () => void,
) {
    return new Promise<void>((resolve, reject) => {
        signal.throwIfAborted();
        function finish(error?: unknown) {
            window.clearTimeout(timer);
            video.removeEventListener(event, ready);
            video.removeEventListener('error', failed);
            signal.removeEventListener('abort', abort);
            if (error) reject(error);
            else resolve();
        }
        const ready = () => finish();
        const failed = () =>
            finish(
                new Error(
                    'This browser could not play the video. Try an MP4 or WebM using supported codecs.',
                ),
            );
        const abort = () => finish(signal.reason);
        const timer = window.setTimeout(failed, 15000);
        video.addEventListener(event, ready, { once: true });
        video.addEventListener('error', failed, { once: true });
        signal.addEventListener('abort', abort, { once: true });
        try {
            begin();
        } catch (error) {
            finish(error);
        }
    });
}

async function seek(video: HTMLVideoElement, time: number, signal: AbortSignal) {
    const next = Math.max(0, Math.min(video.duration - 0.001, time));
    if (Math.abs(video.currentTime - next) < 0.001 && !video.seeking) return;
    await videoEvent(video, 'seeked', signal, () => {
        video.currentTime = next;
    });
}

function timeRange(video: HTMLVideoElement, values: DesignValues, defaultLength = Infinity) {
    const start = mediaNumber(values, 'start');
    const stop = Math.min(video.duration, mediaNumber(values, 'end') || start + defaultLength);
    if (start >= stop)
        throw new Error('Choose an end after the start and within the video duration.');
    return { start, stop };
}

async function visualResult(
    slug: MediaWorkflow,
    file: File,
    video: HTMLVideoElement,
    values: DesignValues,
    signal: AbortSignal,
): Promise<MediaOutput> {
    if (slug === 'video-metadata') {
        const inspection = await inspectVideo(blobSource(file)).catch(() => undefined);
        const rows = [
            { label: 'File', value: file.name },
            { label: 'Duration', value: mediaStamp(video.duration) },
            { label: 'Dimensions', value: video.videoWidth + ' × ' + video.videoHeight + ' px' },
            { label: 'Size', value: new Intl.NumberFormat().format(file.size) + ' bytes' },
            {
                label: 'Average bitrate',
                value: Math.round((file.size * 8) / video.duration / 1000) + ' kbps',
            },
            ...(inspection
                ? [
                      { label: 'Container', value: inspection.format.toUpperCase() },
                      ...inspection.findings.map((finding, index) => ({
                          label: 'Tag ' + (index + 1),
                          value: finding.label + ' · ' + finding.detail,
                      })),
                  ]
                : []),
        ];
        const scale = Math.min(1, 960 / video.videoWidth, 720 / video.videoHeight);
        const { canvas, context } = canvasAt(
            Math.max(1, Math.round(video.videoWidth * scale)),
            Math.max(1, Math.round(video.videoHeight * scale)),
        );
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const preview = new File([await encodeCanvas(canvas, 'image/png')], 'video-preview.png', {
            type: 'image/png',
        });
        return {
            summary: 'Video properties',
            rows,
            files: [...reportFiles('video-properties', rows), preview],
            preview,
        };
    }
    const { start, stop } = timeRange(video, values, slug === 'video-to-gif' ? 5 : Infinity);
    const span = stop - start;
    if (slug === 'video-thumbnails') {
        const count = mediaNumber(values, 'frames');
        const columns = Math.min(count, mediaNumber(values, 'columns'));
        const width = 240;
        const height = Math.max(
            1,
            Math.min(300, Math.round((width * video.videoHeight) / video.videoWidth)),
        );
        const margin = 8;
        const rows = Math.ceil(count / columns);
        const { canvas, context } = canvasAt(
            columns * (width + margin) + margin,
            rows * (height + margin) + margin,
        );
        context.fillStyle = '#152138';
        context.fillRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < count; i++) {
            const time = start + ((i + 0.5) * span) / count;
            await seek(video, time, signal);
            const x = margin + (i % columns) * (width + margin);
            const y = margin + Math.floor(i / columns) * (height + margin);
            const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
            const w = video.videoWidth * scale;
            const h = video.videoHeight * scale;
            context.drawImage(video, x + (width - w) / 2, y + (height - h) / 2, w, h);
            if (mediaEnabled(values, 'timestamps')) {
                context.fillStyle = '#152138dd';
                context.fillRect(x + 5, y + height - 20, 70, 16);
                context.fillStyle = '#fff';
                context.font = '11px monospace';
                context.fillText(mediaStamp(time), x + 8, y + height - 8);
            }
        }
        const output = new File([await encodeCanvas(canvas, 'image/png')], 'video-thumbnails.png', {
            type: 'image/png',
        });
        return { summary: count + ' thumbnails', files: [output], preview: output };
    }
    if (slug === 'video-to-gif') {
        const fps = mediaNumber(values, 'fps');
        const count = Math.max(1, Math.ceil(span * fps));
        const width = mediaNumber(values, 'width');
        const height = Math.max(1, Math.round((width * video.videoHeight) / video.videoWidth));
        if (count > 100 || count * width * height > 20_000_000)
            throw new Error(
                'Choose a shorter clip, smaller GIF width, or lower frame rate. GIFs can contain up to 100 frames.',
            );
        const [{ encode }, { default: workerUrl }] = await Promise.all([
            import('modern-gif'),
            import('modern-gif/worker?url'),
        ]);
        const { context } = canvasAt(width, height);
        const frames = [];
        for (let i = 0; i < count; i++) {
            await seek(video, start + i / fps, signal);
            context.drawImage(video, 0, 0, width, height);
            frames.push({
                data: context.getImageData(0, 0, width, height).data,
                delay: Math.max(20, Math.min(1000 / fps, (span - i / fps) * 1000)),
            });
        }
        const data = await encode({
            width,
            height,
            frames,
            workerUrl,
            looped: mediaEnabled(values, 'loop'),
            loopCount: 0,
        });
        const output = new File([data], 'video.gif', { type: 'image/gif' });
        return {
            summary: count + ' frames · ' + width + ' × ' + height + ' px',
            files: [output],
            preview: output,
        };
    }
    const interval = mediaNumber(values, 'interval');
    const count = mediaString(values, 'mode') === 'Every interval' ? Math.ceil(span / interval) : 1;
    if (count > 100)
        throw new Error('Choose a shorter range or a longer interval to export up to 100 frames.');
    const outputType = mediaString(values, 'imageFormat') === 'JPEG' ? 'image/jpeg' : 'image/png';
    const extension = outputType === 'image/jpeg' ? '.jpg' : '.png';
    const scale = Math.min(1, 2560 / video.videoWidth, 1440 / video.videoHeight);
    const { canvas, context } = canvasAt(
        Math.max(1, Math.round(video.videoWidth * scale)),
        Math.max(1, Math.round(video.videoHeight * scale)),
    );
    const files: File[] = [];
    let total = 0;
    for (let i = 0; i < count; i++) {
        await seek(video, start + i * interval, signal);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await encodeCanvas(canvas, outputType);
        total += blob.size;
        if (total > 150_000_000)
            throw new Error('The frames exceed 150 MB. Choose a shorter range or JPEG.');
        files.push(
            new File([blob], 'frame-' + String(i + 1).padStart(3, '0') + extension, {
                type: outputType,
            }),
        );
    }
    const preview = files[0];
    const archive =
        files.length > 1
            ? new File(
                  [
                      await zip(
                          await Promise.all(
                              files.map(async (entry) => ({
                                  name: entry.name,
                                  data: new Uint8Array(await entry.arrayBuffer()),
                              })),
                          ),
                      ),
                  ],
                  'video-frames.zip',
                  { type: 'application/zip' },
              )
            : preview;
    return { summary: count + ' ' + (count === 1 ? 'frame' : 'frames'), files: [archive], preview };
}

function videoGeometry(video: HTMLVideoElement, slug: MediaWorkflow, values: DesignValues) {
    const rotation = (Number.parseInt(mediaString(values, 'rotation', '0'), 10) * Math.PI) / 180;
    const quarterTurn = Math.abs(Math.sin(rotation)) > 0.5;
    let { videoWidth: w, videoHeight: h } = video;
    let x = 0,
        y = 0;
    if (slug === 'video-crop') {
        const [a, b] = mediaString(values, 'ratio').split(':').map(Number);
        const cutWidth = Math.min(w, (h * a) / b);
        const cutHeight = Math.min(h, (w * b) / a);
        x = ((w - cutWidth) * mediaNumber(values, 'x')) / 100;
        y = ((h - cutHeight) * mediaNumber(values, 'y')) / 100;
        w = cutWidth;
        h = cutHeight;
    }
    let width = mediaNumber(values, 'width');
    let height = mediaNumber(values, 'height');
    const naturalW = quarterTurn ? h : w;
    const naturalH = quarterTurn ? w : h;
    if (slug === 'video-compress' || mediaEnabled(values, 'lock')) {
        const scale =
            width && height
                ? Math.min(width / naturalW, height / naturalH)
                : width
                  ? width / naturalW
                  : height
                    ? height / naturalH
                    : 1;
        width = naturalW * scale;
        height = naturalH * scale;
    } else {
        width ||= height ? (height * naturalW) / naturalH : naturalW;
        height ||= (width * naturalH) / naturalW;
    }
    const scale = Math.min(1, 2560 / width, 1440 / height);
    const even = (value: number) => Math.max(2, Math.floor((value * scale) / 2) * 2);
    return { x, y, w, h, width: even(width), height: even(height), quarterTurn, rotation };
}

async function transcodeVideo(
    video: HTMLVideoElement,
    slug: MediaWorkflow,
    values: DesignValues,
    signal: AbortSignal,
    onDimensions: (dimensions: MediaDimensions) => void,
): Promise<MediaOutput> {
    const { start, stop } = timeRange(video, values);
    const speed = mediaNumber(values, 'speed', 1);
    if ((stop - start) / speed > 900)
        throw new Error('Choose a video or trim range that takes 15 minutes or less to export.');
    const mimeType = recordingMime(mediaString(values, 'format', 'Auto'));
    const box = videoGeometry(video, slug, values);
    onDimensions({ width: box.width, height: box.height });
    const { canvas, context } = canvasAt(box.width, box.height);
    if (!canvas.captureStream) throw new Error('This browser cannot export edited video.');
    const stream = canvas.captureStream(30);
    let audio: AudioContext | undefined;
    let audioStream: MediaStream | undefined;
    let interval = 0;
    try {
        video.playbackRate = speed;
        if (slug !== 'video-mute') {
            audio = new AudioContext();
            const destination = audio.createMediaStreamDestination();
            audioStream = destination.stream;
            audio.createMediaElementSource(video).connect(destination);
            await audio.resume();
            stream.addTrack(audioStream.getAudioTracks()[0]);
        }
        await seek(video, start, signal);
        const draw = () => {
            context.save();
            context.translate(box.width / 2, box.height / 2);
            context.scale(
                mediaEnabled(values, 'mirrorX') ? -1 : 1,
                mediaEnabled(values, 'mirrorY') ? -1 : 1,
            );
            context.rotate(box.rotation);
            const drawWidth = box.quarterTurn ? box.height : box.width;
            const drawHeight = box.quarterTurn ? box.width : box.height;
            context.drawImage(
                video,
                box.x,
                box.y,
                box.w,
                box.h,
                -drawWidth / 2,
                -drawHeight / 2,
                drawWidth,
                drawHeight,
            );
            context.restore();
        };
        draw();
        signal.throwIfAborted();
        const { recorder, done } = bufferedRecorder(
            stream,
            { mimeType, videoBitsPerSecond: mediaNumber(values, 'bitrate', 1800) * 1000 },
            signal,
        );
        recorder.start(250);
        await video.play();
        const started = performance.now();
        const expected = (stop - start) / speed;
        interval = window.setInterval(() => {
            if (recorder.state === 'inactive') return;
            if (
                video.ended ||
                video.currentTime >= stop ||
                performance.now() - started > expected * 1000 + 10000
            ) {
                recorder.stop();
                return;
            }
            draw();
        }, 1000 / 30);
        const output = await recordingFile(await done, slug, expected * 1000);
        return {
            summary: box.width + ' × ' + box.height + ' px · ' + mediaStamp(expected),
            files: [output],
            preview: output,
        };
    } finally {
        clearInterval(interval);
        video.pause();
        stream.getTracks().forEach((track) => track.stop());
        audioStream?.getTracks().forEach((track) => track.stop());
        if (audio) void audio.close();
    }
}

export async function processVideo(
    slug: MediaWorkflow,
    file: File,
    values: DesignValues,
    signal: AbortSignal,
    onDimensions: (dimensions: MediaDimensions) => void,
) {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.playsInline = true;
    try {
        await videoEvent(video, 'loadeddata', signal, () => {
            video.src = url;
        });
        if (!video.videoWidth || !Number.isFinite(video.duration) || !video.duration)
            throw new Error('Choose a video with a readable image track and duration.');
        return ['video-metadata', 'video-frames', 'video-thumbnails', 'video-to-gif'].includes(slug)
            ? await visualResult(slug, file, video, values, signal)
            : await transcodeVideo(video, slug, values, signal, onDimensions);
    } finally {
        video.pause();
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
    }
}
