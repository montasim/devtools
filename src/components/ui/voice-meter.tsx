import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';
import { motionAllowed } from '@/lib/appearance';

const BAR_MS = 70;

export function VoiceMeter({ analyser, compact }: { analyser: AnalyserNode; compact?: boolean }) {
    const count = compact ? 12 : 28;
    const bars = useRef<(HTMLSpanElement | null)[]>([]);
    useEffect(() => {
        if (!motionAllowed()) return;
        const samples = new Float32Array(analyser.fftSize);
        const levels: number[] = Array.from({ length: count }, () => 0);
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
    }, [analyser, count]);
    return (
        <span
            aria-hidden
            data-slot="voice-meter"
            className={cn(
                'flex flex-none items-center motion-safe:animate-in motion-safe:fade-in-0',
                compact ? 'h-4 gap-[2px]' : 'h-6 gap-[3px]',
            )}
        >
            {Array.from({ length: count }, (_, at) => (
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
