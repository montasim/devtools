import { useEffect, useRef } from 'react';
import { readQr } from './qr-read';

export function QrCamera({
    onRead,
    onError,
}: {
    onRead: (text: string) => void;
    onError: (message: string) => void;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const handlers = useRef({ onRead, onError });
    useEffect(() => {
        handlers.current = { onRead, onError };
    }, [onRead, onError]);
    useEffect(() => {
        let cancelled = false;
        let stream: MediaStream | undefined;
        let timer: number | undefined;
        const element = video.current;
        if (!element) return;
        async function scan() {
            if (cancelled || !element) return;
            try {
                if (
                    element.videoWidth &&
                    element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
                ) {
                    const bitmap = await createImageBitmap(element);
                    const text = await readQr(bitmap).finally(() => bitmap.close());
                    if (cancelled) return;
                    if (text) {
                        handlers.current.onRead(text);
                        return;
                    }
                }
                if (!cancelled) timer = window.setTimeout(() => void scan(), 350);
            } catch (cause) {
                if (!cancelled) handlers.current.onError((cause as Error).message);
            }
        }
        async function start() {
            try {
                if (!navigator.mediaDevices?.getUserMedia)
                    throw new Error('Camera access requires HTTPS or localhost.');
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: false,
                    video: { facingMode: { ideal: 'environment' } },
                });
                if (cancelled || !element) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                for (const track of stream.getVideoTracks())
                    track.addEventListener(
                        'ended',
                        () => {
                            if (!cancelled)
                                handlers.current.onError(
                                    'The camera stopped. Start it again to keep scanning.',
                                );
                        },
                        { once: true },
                    );
                element.srcObject = stream;
                await element.play();
                void scan();
            } catch (cause) {
                if (!cancelled)
                    handlers.current.onError(
                        (cause as Error).name === 'NotAllowedError'
                            ? 'Camera access was denied. Allow camera access in your browser or import an image.'
                            : (cause as Error).message,
                    );
            }
        }
        void start();
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            stream?.getTracks().forEach((track) => track.stop());
            element.srcObject = null;
        };
    }, []);

    return (
        <figure className="grid flex-1 content-center justify-items-center gap-3 p-4">
            <video
                ref={video}
                playsInline
                muted
                autoPlay
                className="max-h-[55vh] w-full max-w-xl rounded-lg bg-slate-100 dark:bg-zinc-800"
                aria-label="Live camera preview"
            />
            <figcaption className="text-center text-sm text-slate-500 dark:text-slate-400">
                Point the camera at a QR code.
            </figcaption>
        </figure>
    );
}
