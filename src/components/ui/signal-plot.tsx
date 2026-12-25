import { useToolValues } from '@/hooks/use-tool-values';
import {
    binauralSamples,
    dtmfSamples,
    noiseSamples,
    sweepSamples,
    toneSamples,
} from '@/lib/signal';
import { t } from '@/lib/language';

export type SignalKind = 'tone' | 'noise' | 'sweep' | 'binaural' | 'dtmf';

function SignalPlot({ kind, phone }: { kind: SignalKind; phone?: boolean }) {
    const ctx = useToolValues();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((f) => [f.key, ctx?.values[f.key] ?? f.i]),
    );
    const volume = Number(values.volume ?? 30);
    const samples =
        kind === 'tone'
            ? toneSamples(String(values.wave ?? 'Sine'), Number(values.frequency ?? 440), volume)
            : kind === 'sweep'
              ? sweepSamples(
                    String(values.curve ?? 'Logarithmic'),
                    Number(values.low ?? 80),
                    Number(values.high ?? 6000),
                    volume,
                )
              : kind === 'binaural'
                ? binauralSamples(
                      Number(values.beat ?? 8),
                      volume,
                      240,
                      Number(values.frequency ?? 220),
                  )
                : kind === 'dtmf'
                  ? dtmfSamples(
                        String(values.digits ?? '123#'),
                        Number(values.toneMs ?? 180),
                        Number(values.gapMs ?? 100),
                        volume,
                    )
                  : noiseSamples(
                        String(values.noise ?? 'White'),
                        Number(values.seed ?? 42),
                        volume,
                    );
    const points = samples
        .map(
            (y, i) =>
                `${((i / (samples.length - 1)) * 400).toFixed(2)},${(50 - y * 45).toFixed(2)}`,
        )
        .join(' ');
    return (
        <svg
            role="img"
            aria-label={t('Signal preview')}
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
            className={
                phone
                    ? 'h-[140px] w-full rounded-lg border bg-card'
                    : 'h-[220px] w-full max-w-[640px] rounded-lg border bg-card'
            }
        >
            <line
                x1={0}
                x2={400}
                y1={50}
                y2={50}
                className="stroke-border"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
            />
            <polyline
                points={points}
                fill="none"
                className="stroke-primary transition-all duration-200"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

export { SignalPlot };
