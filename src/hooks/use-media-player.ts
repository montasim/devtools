import { useCallback, useEffect, useRef, useState } from 'react';

import { filePeaks } from '@/lib/media-peaks';

export type PlayOptions = {
    range?: [number, number];
    rate?: number;
    muted?: boolean;
    loop?: boolean;
    pitch?: boolean;
};

type Clock = { time: number; duration: number; playing: boolean; width: number; height: number };

const STILL: Clock = { time: 0, duration: 0, playing: false, width: 0, height: 0 };

export function useMediaPlayer(file: File | undefined) {
    const media = useRef<HTMLMediaElement | null>(null);
    const [element, setElement] = useState<HTMLMediaElement | null>(null);
    const [clock, setClock] = useState<Clock & { file?: File }>(STILL);
    const [failed, setFailed] = useState<File | null>(null);
    const [shape, setShape] = useState<{ file: File; peaks: number[] | null } | null>(null);
    const [volume, setVolumeShown] = useState(100);
    const optionsRef = useRef<PlayOptions>({});
    const wanted = useRef(false);

    const attach = useCallback((node: HTMLMediaElement | null) => {
        media.current = node;
        setElement(node);
    }, []);

    useEffect(() => {
        if (!file) return;
        let live = true;
        void filePeaks(file).then((peaks) => {
            if (live) setShape({ file, peaks });
        });
        return () => {
            live = false;
        };
    }, [file]);

    useEffect(() => {
        if (!file) wanted.current = false;
        const node = media.current;
        if (!node || !element || !file) return;
        let fixing = false;
        let frame = 0;
        const read = () => {
            const range = optionsRef.current.range;
            if (range && !node.paused && node.currentTime >= range[1]) {
                if (optionsRef.current.loop) node.currentTime = range[0];
                else {
                    wanted.current = false;
                    node.pause();
                }
            }
            const video = node instanceof HTMLVideoElement ? node : null;
            setClock({
                file,
                time: node.currentTime,
                duration: Number.isFinite(node.duration) ? node.duration : 0,
                playing: !node.paused,
                width: video?.videoWidth ?? 0,
                height: video?.videoHeight ?? 0,
            });
        };
        const tick = () => {
            read();
            if (!node.paused) frame = requestAnimationFrame(tick);
        };
        const play = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(tick);
        };
        const meta = () => {
            if (Number.isFinite(node.duration)) return read();
            fixing = true;
            node.currentTime = 1e101;
        };
        const length = () => {
            if (fixing && Number.isFinite(node.duration)) {
                fixing = false;
                node.currentTime = 0;
            }
            read();
        };
        const ended = () => {
            wanted.current = false;
            read();
        };
        const fail = () => setFailed(file);
        const listeners: [string, () => void][] = [
            ['loadedmetadata', meta],
            ['durationchange', length],
            ['timeupdate', read],
            ['seeked', read],
            ['pause', read],
            ['ended', ended],
            ['play', play],
            ['error', fail],
        ];
        for (const [name, listener] of listeners) node.addEventListener(name, listener);
        if (node.error) queueMicrotask(fail);
        else if (node.readyState >= 1) queueMicrotask(meta);
        if (wanted.current && node.paused) void node.play().catch(() => undefined);
        return () => {
            cancelAnimationFrame(frame);
            for (const [name, listener] of listeners) node.removeEventListener(name, listener);
        };
    }, [element, file]);

    const shown = clock.file === file ? clock : STILL;
    const seekTo = (seconds: number) => {
        const node = media.current;
        if (!node || !shown.duration) return;
        node.currentTime = Math.min(Math.max(seconds, 0), shown.duration);
    };
    return {
        attach,
        ...shown,
        failed: Boolean(file && failed === file),
        peaks: file && shape?.file === file ? shape.peaks : undefined,
        volume,
        toggle: () => {
            const node = media.current;
            if (!node) return;
            wanted.current = node.paused;
            if (!node.paused) return node.pause();
            const range = optionsRef.current.range;
            if (range && (node.currentTime < range[0] || node.currentTime >= range[1] - 0.05))
                node.currentTime = range[0];
            else if (node.ended) node.currentTime = 0;
            void node.play().catch(() => undefined);
        },
        configure: (options: PlayOptions) => {
            optionsRef.current = options;
            const node = media.current;
            if (!node) return;
            if (node.playbackRate !== (options.rate ?? 1)) node.playbackRate = options.rate ?? 1;
            node.preservesPitch = !options.pitch;
            node.muted = Boolean(options.muted);
            node.loop = Boolean(options.loop && !options.range);
        },
        seek: (fraction: number) => seekTo(fraction * shown.duration),
        seekTo,
        setVolume: (value: number) => {
            if (media.current) media.current.volume = value / 100;
            setVolumeShown(value);
        },
    };
}

export type MediaPlayer = ReturnType<typeof useMediaPlayer>;
