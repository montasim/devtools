import { useEffect, useRef, useState } from 'react';
import type { DesignValues } from '@/features/design/specs';
import { decodeAudio, wavFile } from './audio-processing';
import { bufferedRecorder, recordingFile, recordingMime } from './browser-recording';
import { mediaStamp, type MediaOutput } from './media-output';
import { mediaEnabled, mediaString, type MediaRecorderTool } from './media-workflows';

type CaptureState = 'idle' | 'requesting' | 'recording' | 'paused' | 'encoding';

export function useMediaRecording(
    slug: MediaRecorderTool,
    values: DesignValues,
    onResult: (output?: MediaOutput) => void,
) {
    const [state, setState] = useState<CaptureState>('idle');
    const [preview, setPreview] = useState<MediaStream>();
    const [error, setError] = useState('');
    const [elapsed, setElapsed] = useState(0);
    const run = useRef<AbortController>(null);
    const active = useRef<MediaRecorder>(null);
    const clock = useRef({ elapsed: 0, start: 0 });
    useEffect(() => () => run.current?.abort(), []);
    useEffect(() => {
        if (state !== 'recording') return;
        const interval = window.setInterval(
            () => setElapsed(clock.current.elapsed + performance.now() - clock.current.start),
            150,
        );
        return () => clearInterval(interval);
    }, [state]);

    function captureElapsed() {
        if (active.current?.state === 'recording')
            clock.current.elapsed += performance.now() - clock.current.start;
        setElapsed(clock.current.elapsed);
    }

    function stop() {
        if (!active.current || active.current.state === 'inactive') return;
        captureElapsed();
        active.current.stop();
        setState('encoding');
    }

    function pause() {
        const recorder = active.current;
        if (recorder?.state === 'recording') {
            captureElapsed();
            recorder.pause();
            setState('paused');
        } else if (recorder?.state === 'paused') {
            clock.current.start = performance.now();
            recorder.resume();
            setState('recording');
        }
    }

    async function start() {
        if (run.current) return;
        const work = new AbortController();
        run.current = work;
        const streams: MediaStream[] = [];
        let mixer: AudioContext | undefined;
        const release = () => {
            streams
                .splice(0)
                .forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
            const audio = mixer;
            mixer = undefined;
            if (audio && audio.state !== 'closed') void audio.close();
        };
        work.signal.addEventListener('abort', release, { once: true });
        async function acquire(capture: Promise<MediaStream>) {
            const stream = await capture;
            streams.push(stream);
            if (work.signal.aborted) {
                release();
                work.signal.throwIfAborted();
            }
            return stream;
        }
        const voice = slug === 'voice-recorder';
        const screen = slug === 'screen-recorder';
        setState('requesting');
        setError('');
        setElapsed(0);
        onResult(undefined);
        try {
            const devices = navigator.mediaDevices;
            if (!devices)
                throw new Error('Open the site over HTTPS or on localhost to use recording.');
            const preferred = mediaString(values, 'format', 'Auto');
            const mimeType = recordingMime(preferred === 'WAV' ? 'Auto' : preferred, voice);
            if (screen && !devices.getDisplayMedia)
                throw new Error('Screen sharing is unavailable in this browser.');
            const source = screen
                ? await acquire(
                      devices.getDisplayMedia({
                          video: true,
                          audio: mediaEnabled(values, 'systemAudio'),
                      }),
                  )
                : await acquire(
                      devices.getUserMedia({
                          video: !voice,
                          audio: voice || mediaEnabled(values, 'mic'),
                      }),
                  );
            const mic =
                screen && mediaEnabled(values, 'mic')
                    ? await acquire(devices.getUserMedia({ audio: true }))
                    : undefined;
            let tracks = [...source.getAudioTracks(), ...(mic?.getAudioTracks() ?? [])];
            if (tracks.length > 1) {
                mixer = new AudioContext();
                const destination = mixer.createMediaStreamDestination();
                streams.push(destination.stream);
                for (const track of tracks)
                    mixer.createMediaStreamSource(new MediaStream([track])).connect(destination);
                await mixer.resume();
                tracks = destination.stream.getAudioTracks();
            }
            work.signal.throwIfAborted();
            const stream = new MediaStream([...source.getVideoTracks(), ...tracks]);
            const { recorder, done } = bufferedRecorder(stream, { mimeType }, work.signal);
            active.current = recorder;
            clock.current = { elapsed: 0, start: performance.now() };
            for (const track of voice ? source.getAudioTracks() : source.getVideoTracks())
                track.addEventListener('ended', stop, { once: true });
            recorder.start(250);
            setState('recording');
            if (!voice) setPreview(new MediaStream(source.getVideoTracks()));
            const blob = await done;
            release();
            setPreview(undefined);
            const file =
                preferred === 'WAV'
                    ? wavFile(await decodeAudio(blob), slug)
                    : await recordingFile(blob, slug, clock.current.elapsed, voice);
            work.signal.throwIfAborted();
            onResult({
                summary: 'Recording · ' + mediaStamp(clock.current.elapsed / 1000),
                files: [file],
                preview: file,
            });
        } catch (cause) {
            if (!work.signal.aborted) {
                const reason = cause as Error;
                setError(
                    reason.name === 'NotAllowedError'
                        ? 'Recording permission was denied or the picker was closed.'
                        : reason.name === 'NotFoundError'
                          ? 'No matching camera or microphone was found.'
                          : reason.message,
                );
            }
        } finally {
            work.signal.removeEventListener('abort', release);
            release();
            active.current = null;
            if (run.current === work) run.current = null;
            if (!work.signal.aborted) {
                setPreview(undefined);
                setState('idle');
            }
        }
    }
    return { state, preview, error, elapsed, start, stop, pause };
}
