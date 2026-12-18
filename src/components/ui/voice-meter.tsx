import { useEffect, useRef } from 'react';

const BARS = 28;
const BAR_MS = 70;

export function VoiceMeter({ analyser }: { analyser: AnalyserNode }) {
    const bars = useRef<(HTMLSpanElement | null)[]>([]);
    useEffect(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const samples = new Float32Array(analyser.fftSize);
        const levels: number[] = Array.from({ length: BARS }, () => 0);
        let frame = 0;
        let last = 0;
        const draw = (now: number) => {
            frame = requestAnimationFrame(draw);
            if (now - last < BAR_MS) return;
            last = now;
            analyser.getFloatTimeDomainData(samples);
            let power = 0;
            for (const value of samples) power += value * value;
            levels.push(Math.min(1, Math.sqrt(Math.sqrt(power / samples.length)) * 2.2));
            levels.shift();
            levels.forEach((level, at) => {
                const bar = bars.current[at];
                if (bar) bar.style.transform = `scaleY(${0.12 + level * 0.88})`;
            });
        };
        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [analyser]);
    return (
        <span
            aria-hidden
            data-slot="voice-meter"
            className="flex h-6 flex-none items-center gap-[3px] motion-safe:animate-in motion-safe:fade-in-0"
        >
            {Array.from({ length: BARS }, (_, at) => (
                <span
                    key={at}
                    ref={(bar) => {
                        bars.current[at] = bar;
                    }}
                    className="block h-full w-[3px] origin-center scale-y-25 rounded-full bg-primary transition-transform duration-75"
                />
            ))}
        </span>
    );
}
