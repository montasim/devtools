import { useEffect, useRef, useState } from 'react';
import {
    bytesText,
    captureError,
    clockText,
    extensionOf,
    mixSound,
    recordingType,
    toWav,
    type CaptureKind,
} from '@/lib/recording';
import { useRecordings, type Take } from '@/stores/recordings';

type Settings = {
    format: string;
    mic: boolean;
    systemAudio: boolean;
    delay: number;
    mirror: boolean;
};

type Status = 'idle' | 'starting' | 'recording' | 'countdown';

const BARS = 7;

type Source = { media: MediaStream; close: () => void };

const sourceOf = (media: MediaStream): Source => ({
    media,
    close: () => media.getTracks().forEach((track) => track.stop()),
});

async function openSource(kind: CaptureKind, settings: Settings): Promise<Source> {
    const ask = async (wanted: MediaStreamConstraints) =>
        sourceOf(await navigator.mediaDevices.getUserMedia(wanted));
    const video = { width: { ideal: 1280 }, height: { ideal: 720 } };
    if (kind === 'voice') return ask({ audio: true });
    if (kind === 'photo') return ask({ video });
    if (kind === 'camera') return ask({ video, audio: settings.mic });
    if (!('getDisplayMedia' in navigator.mediaDevices))
        throw new Error(
            'This browser can’t record the screen; browsers on phones don’t allow it. Open this tool on a computer, or use your phone’s own screen recorder.',
        );
    const screen = sourceOf(
        await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: settings.systemAudio,
        }),
    );
    if (!settings.mic) return screen;
    let voice: Source | undefined;
    try {
        voice = await ask({ audio: true });
        if (screen.media.getVideoTracks()[0]?.readyState === 'ended')
            throw new Error('Screen sharing stopped before the recording started.');
        const sound = mixSound([screen.media, voice.media]);
        const parts = [screen, voice, sound];
        return {
            media: new MediaStream([
                ...screen.media.getVideoTracks(),
                ...sound.media.getAudioTracks(),
            ]),
            close: () => parts.forEach((source) => source.close()),
        };
    } catch (problem) {
        screen.close();
        voice?.close();
        throw problem;
    }
}

function wait(seconds: number, tick: (left: number) => void) {
    return new Promise<void>((resolve) => {
        let left = Math.max(0, Math.round(seconds));
        tick(left);
        if (left === 0) return resolve();
        const timer = setInterval(() => {
            left -= 1;
            tick(left);
            if (left <= 0) {
                clearInterval(timer);
                resolve();
            }
        }, 1000);
    });
}

export function useRecorder(tool: string, kind: CaptureKind, settings: Settings) {
    const add = useRecordings((state) => state.add);
    const count = useRecordings((state) => state.takes[tool]?.length ?? 0);
    const [status, setStatus] = useState<Status>('idle');
    const [error, setError] = useState('');
    const [seconds, setSeconds] = useState(0);
    const [left, setLeft] = useState(0);
    const [levels, setLevels] = useState<number[]>(() => Array.from({ length: BARS }, () => 0));
    const [stream, setStream] = useState<MediaStream | null>(null);
    const recorder = useRef<MediaRecorder | null>(null);
    const meter = useRef<{ close: () => void } | null>(null);
    const live = useRef<Source | null>(null);
    const gone = useRef(false);

    const release = () => {
        meter.current?.close();
        meter.current = null;
        live.current?.close();
        live.current = null;
        setStream(null);
        setLevels(Array.from({ length: BARS }, () => 0));
    };

    useEffect(() => {
        gone.current = false;
        return () => {
            gone.current = true;
            release();
        };
    }, []);

    const listen = (media: MediaStream) => {
        if (media.getAudioTracks().length === 0) return;
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 64;
        context.createMediaStreamSource(media).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const timer = setInterval(() => {
            analyser.getByteFrequencyData(data);
            const step = Math.floor(data.length / BARS);
            setLevels(
                Array.from({ length: BARS }, (_, bar) => {
                    const slice = data.slice(bar * step, bar * step + step);
                    const peak = slice.reduce((top, value) => Math.max(top, value), 0);
                    return peak / 255;
                }),
            );
        }, 100);
        meter.current = {
            close: () => {
                clearInterval(timer);
                void context.close();
            },
        };
    };

    const open = async () => {
        if (live.current) return live.current.media;
        const source = await openSource(kind, settings);
        if (gone.current) {
            source.close();
            return undefined;
        }
        live.current = source;
        const { media } = source;
        setStream(media);
        listen(media);
        media.getVideoTracks()[0]?.addEventListener('ended', () => recorder.current?.stop());
        return media;
    };

    const snap = async () => {
        setError('');
        try {
            setStatus('starting');
            const media = await open();
            if (!media) return;
            setStatus('countdown');
            await wait(settings.delay, setLeft);
            if (gone.current) return;
            const track = media.getVideoTracks()[0];
            const shape = track?.getSettings();
            const width = shape?.width ?? 1280;
            const height = shape?.height ?? 720;
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            const video = document.createElement('video');
            video.muted = true;
            video.srcObject = media;
            await video.play();
            if (settings.mirror) {
                context?.translate(width, 0);
                context?.scale(-1, 1);
            }
            context?.drawImage(video, 0, 0, width, height);
            video.pause();
            const blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', 0.92),
            );
            if (!blob) throw new Error('The photo couldn’t be saved.');
            const name = `Photo ${count + 1}`;
            add(tool, {
                name,
                file: `photo-${count + 1}.jpg`,
                kind: 'photo',
                blob,
                url: URL.createObjectURL(blob),
                seconds: 0,
                detail: `${width} × ${height} · ${bytesText(blob.size)}`,
            });
        } catch (problem) {
            setError(captureError(problem, kind));
            release();
        }
        setStatus('idle');
    };

    const start = async () => {
        setError('');
        setStatus('starting');
        try {
            const media = await open();
            if (!media) return;
            const audioOnly = media.getVideoTracks().length === 0;
            const type = recordingType(settings.format, audioOnly, (option) =>
                MediaRecorder.isTypeSupported(option),
            );
            const next = new MediaRecorder(media, type ? { mimeType: type } : undefined);
            const chunks: Blob[] = [];
            const began = performance.now();
            const clock = setInterval(() => setSeconds((performance.now() - began) / 1000), 250);
            next.ondataavailable = (event) => chunks.push(event.data);
            next.onstop = async () => {
                clearInterval(clock);
                const length = (performance.now() - began) / 1000;
                const recorded = new Blob(chunks, { type: next.mimeType || type });
                release();
                setStatus('idle');
                setSeconds(0);
                const blob =
                    audioOnly && settings.format === 'WAV'
                        ? await toWav(recorded).catch(() => recorded)
                        : recorded;
                const name = `Take ${count + 1}`;
                const take: Take = {
                    name,
                    file: `take-${count + 1}.${extensionOf(blob.type)}`,
                    kind: audioOnly ? 'audio' : 'video',
                    blob,
                    url: URL.createObjectURL(blob),
                    seconds: length,
                    detail: `${clockText(length)} · ${bytesText(blob.size)}`,
                };
                add(tool, take);
            };
            recorder.current = next;
            next.start(1000);
            setSeconds(0);
            setStatus('recording');
        } catch (problem) {
            setError(captureError(problem, kind));
            release();
            setStatus('idle');
        }
    };

    const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();

    return {
        status,
        error,
        seconds,
        left,
        levels,
        stream,
        press: () =>
            kind === 'photo'
                ? void snap()
                : status === 'recording'
                  ? stop()
                  : status === 'idle'
                    ? void start()
                    : undefined,
        dismiss: () => setError(''),
    };
}
