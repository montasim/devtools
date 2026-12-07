export function recordingMime(format: string, audioOnly = false) {
    if (typeof MediaRecorder === 'undefined')
        throw new Error('This browser does not support recording.');
    const webm = audioOnly
        ? ['audio/webm;codecs=opus', 'audio/webm']
        : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mp4 = audioOnly ? ['audio/mp4'] : ['video/mp4'];
    const formats =
        format === 'MP4' || format === 'M4A' ? mp4 : format === 'Auto' ? [...webm, ...mp4] : webm;
    const selected = formats.find((mime) => MediaRecorder.isTypeSupported(mime));
    if (!selected)
        throw new Error(
            'Your browser cannot encode ' +
                format +
                '. Choose a supported format or try another browser.',
        );
    return selected;
}

function elementSize(bytes: Uint8Array, offset: number) {
    const lead = bytes[offset];
    if (!lead) return;
    const width = Math.clz32(lead) - 23;
    if (offset + width > bytes.length) return;
    let value = lead & (0xff >> width);
    let unknown = value === 0xff >> width;
    for (let index = 1; index < width; index++) {
        const byte = bytes[offset + index];
        value = value * 256 + byte;
        unknown = unknown && byte === 0xff;
    }
    return { width, value, unknown };
}

/** Stamp duration in the live WebM header without reserializing indefinite-sized clusters. */
async function stampStreamingDuration(blob: Blob, durationMs: number) {
    const head = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
    const view = new DataView(head.buffer);
    if (head.length < 16 || view.getUint32(0) !== 0x1a45dfa3) return;
    const header = elementSize(head, 4);
    if (!header || header.unknown) return;
    const segment = 4 + header.width + header.value;
    if (segment + 5 > head.length || view.getUint32(segment) !== 0x18538067) return;
    const segmentSize = elementSize(head, segment + 4);
    if (!segmentSize?.unknown) return;
    const info = segment + 4 + segmentSize.width;
    if (info + 5 > head.length || view.getUint32(info) !== 0x1549a966) return;
    const infoSize = elementSize(head, info + 4);
    if (!infoSize || infoSize.unknown) return;
    const start = info + 4 + infoSize.width;
    const end = start + infoSize.value;
    if (end > head.length) return;

    let timecodeScale = 1_000_000;
    for (let offset = start; offset < end;) {
        const id = elementSize(head, offset);
        if (!id || id.width > 4) return;
        const size = elementSize(head, offset + id.width);
        if (!size || size.unknown) return;
        const body = offset + id.width + size.width;
        const next = body + size.value;
        if (next > end) return;
        // The IDs are compared without the VINT width marker.
        if (id.width === 2 && id.value === 0x489) {
            if (size.value === 4 && view.getFloat32(body) > 0) return blob;
            if (size.value === 8 && view.getFloat64(body) > 0) return blob;
            return;
        }
        if (id.width === 3 && id.value === 0xad7b1 && size.value <= 6) {
            timecodeScale = 0;
            for (const byte of head.subarray(body, next))
                timecodeScale = timecodeScale * 256 + byte;
            if (!timecodeScale) return;
        }
        offset = next;
    }
    const duration = new Uint8Array([0x44, 0x89, 0x88, 0, 0, 0, 0, 0, 0, 0, 0]);
    new DataView(duration.buffer).setFloat64(3, (durationMs * 1_000_000) / timecodeScale);
    let size = infoSize.value + duration.length;
    const width = size < 127 ? 1 : 2;
    const length = new Uint8Array(width);
    for (let index = width - 1; index >= 0; index--) {
        length[index] = size % 256;
        size = Math.floor(size / 256);
    }
    length[0] |= 0x80 >> (width - 1);
    return new Blob(
        [blob.slice(0, info + 4), length, blob.slice(start, end), duration, blob.slice(end)],
        { type: blob.type },
    );
}

export async function recordingFile(
    blob: Blob,
    name: string,
    durationMs: number,
    audioOnly = false,
) {
    const type = blob.type.split(';')[0];
    const mp4 = type.endsWith('mp4');
    if (!mp4 && durationMs > 0) {
        const stamped = await stampStreamingDuration(blob, durationMs);
        if (stamped) blob = stamped;
        else {
            const { fixWebmDuration } = await import('@fix-webm-duration/fix');
            blob = await fixWebmDuration(blob, durationMs, { logger: false });
        }
    }
    return new File([blob], name + (mp4 ? (audioOnly ? '.m4a' : '.mp4') : '.webm'), { type });
}

export function bufferedRecorder(
    stream: MediaStream,
    options: MediaRecorderOptions,
    signal: AbortSignal,
) {
    const recorder = new MediaRecorder(stream, options);
    const chunks: Blob[] = [];
    const done = new Promise<Blob>((resolve, reject) => {
        const abort = () => {
            if (recorder.state !== 'inactive') recorder.stop();
            reject(signal.reason);
        };
        let bytes = 0;
        recorder.addEventListener('dataavailable', (event) => {
            if (!event.data.size) return;
            bytes += event.data.size;
            if (bytes > 250_000_000) {
                if (recorder.state !== 'inactive') recorder.stop();
                reject(
                    new Error(
                        'The output exceeded 250 MB. Choose a shorter recording or a lower video bitrate.',
                    ),
                );
                return;
            }
            chunks.push(event.data);
        });
        recorder.addEventListener(
            'stop',
            () => {
                signal.removeEventListener('abort', abort);
                if (chunks.length) resolve(new Blob(chunks, { type: recorder.mimeType }));
                else
                    reject(
                        new Error(
                            'No media was recorded. Start again and wait for the capture to begin.',
                        ),
                    );
            },
            { once: true },
        );
        recorder.addEventListener(
            'error',
            () => {
                signal.removeEventListener('abort', abort);
                reject(new Error('The browser could not finish encoding the recording.'));
            },
            { once: true },
        );
        signal.addEventListener('abort', abort, { once: true });
    });
    // A media error can happen while the caller is waiting for playback to start.
    void done.catch(() => {});
    return { recorder, done };
}
