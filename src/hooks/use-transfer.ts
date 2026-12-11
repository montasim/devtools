import { useEffect, useRef, useState } from 'react';

import { clock } from '@/lib/utils';

const WINDOW_MS = 5000;

/**
 * Bytes a second of a download that reports only its share done (0–1) of `bytes`, from how far it
 * moved over the last few seconds. Undefined until it has a second of samples, and while idle.
 */
export function useTransferRate(done: number | undefined, bytes: number | undefined) {
    const active = done != null && !!bytes;
    const latest = useRef(0);
    useEffect(() => {
        latest.current = (done ?? 0) * (bytes ?? 0);
    });
    const [rate, setRate] = useState<number>();
    useEffect(() => {
        if (!active) return;
        const samples: [number, number][] = [];
        const timer = setInterval(() => {
            const now = performance.now();
            samples.push([now, latest.current]);
            while (now - samples[0][0] > WINDOW_MS) samples.shift();
            const [t0, b0] = samples[0];
            if (now - t0 >= 1000) setRate(Math.max(0, (latest.current - b0) / ((now - t0) / 1000)));
        }, 500);
        return () => {
            clearInterval(timer);
            setRate(undefined);
        };
    }, [active]);
    return active ? rate : undefined;
}

const size = (bytes: number) =>
    bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${Math.round(bytes / 1e6)} MB`;

/** "52 of 632 MB · 4.1 MB/s · 2:10 left" (the speed and time once a rate is known). */
export function transferText(done: number, bytes: number, rate?: number) {
    const [got, all] = [size(done * bytes), size(bytes)];
    const parts = [`${got.slice(-2) === all.slice(-2) ? got.slice(0, -3) : got} of ${all}`];
    if (rate) {
        parts.push(`${(rate / 1e6).toFixed(rate < 1e7 ? 1 : 0)} MB/s`);
        if (done < 1) parts.push(`${clock(((1 - done) * bytes) / rate)} left`);
    }
    return parts.join(' · ');
}
console.assert(
    transferText(0.5, 632e6) === '316 of 632 MB' &&
        transferText(0.5, 632e6, 4e6) === '316 of 632 MB · 4.0 MB/s · 1:19 left' &&
        transferText(0.5, 1.2e9) === '600 MB of 1.20 GB',
    'transferText',
);
