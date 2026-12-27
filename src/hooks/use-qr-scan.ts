import { useCallback, useEffect, useRef, useState } from 'react';

import { readQr } from '@/lib/qr-read';
import { captureError } from '@/lib/recording';

type Scan = { from?: File | 'camera'; text?: string; notice: string; source?: string };

const WAITING: Scan = { notice: 'Point the camera at a QR code' };

async function readFile(file: File, url: string): Promise<Scan> {
    const shown = { from: file, source: url };
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const text = await readQr(image, image.naturalWidth, image.naturalHeight);
        return {
            ...shown,
            text,
            notice: text ? 'QR code found' : 'No QR code found in this image.',
        };
    } catch {
        return { ...shown, notice: 'This image could not be scanned.' };
    }
}

export function useQrScan(file?: File) {
    const [scan, setScan] = useState<Scan>(WAITING);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [error, setError] = useState('');
    const open = useRef<MediaStream | null>(null);
    const asked = useRef(0);

    const close = useCallback(() => {
        asked.current += 1;
        open.current?.getTracks().forEach((track) => track.stop());
        open.current = null;
    }, []);
    const stop = () => {
        close();
        setStream(null);
    };

    useEffect(() => close, [close]);

    useEffect(() => {
        if (!file) return;
        close();
        const url = URL.createObjectURL(file);
        let live = true;
        void readFile(file, url).then((next) => {
            if (live) setScan(next);
        });
        return () => {
            live = false;
            URL.revokeObjectURL(url);
        };
    }, [file, close]);

    useEffect(() => {
        if (!stream) return;
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        let live = true;
        let timer = 0;
        const look = async () => {
            const text = video.videoWidth
                ? await readQr(video, video.videoWidth, video.videoHeight, [800]).catch(
                      () => undefined,
                  )
                : undefined;
            if (!live || !open.current) return;
            if (!text) {
                timer = window.setTimeout(() => void look(), 200);
                return;
            }
            setScan({ from: 'camera', text, notice: 'QR code found' });
            close();
            setStream(null);
        };
        void video.play().then(look, look);
        return () => {
            live = false;
            window.clearTimeout(timer);
            video.srcObject = null;
        };
    }, [stream, close]);

    const start = async () => {
        setError('');
        setScan(WAITING);
        asked.current += 1;
        const turn = asked.current;
        try {
            const media = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 } },
            });
            if (turn !== asked.current) {
                media.getTracks().forEach((track) => track.stop());
                return true;
            }
            open.current = media;
            setStream(media);
            return true;
        } catch (problem) {
            setError(captureError(problem, 'camera'));
            return true;
        }
    };

    const reset = () => {
        stop();
        setError('');
        setScan(WAITING);
    };

    const current: Scan = !file
        ? scan.from === 'camera'
            ? scan
            : WAITING
        : scan.from === file
          ? scan
          : { notice: 'Reading the QR code…' };
    return { ...current, stream: file ? null : stream, error, start, reset };
}
