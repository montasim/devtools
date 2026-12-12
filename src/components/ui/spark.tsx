/** A small trend line for a stat tile: one value a day, drawn to fit, no axes. */
export function Spark({ values, label }: { values: number[]; label: string }) {
    if (values.length < 2 || !values.some((v) => v > 0)) return null;
    const max = Math.max(...values);
    const step = 100 / (values.length - 1);
    const points = values.map(
        (v, i) => `${(i * step).toFixed(2)},${(22 - (v / max) * 20).toFixed(2)}`,
    );
    return (
        <svg
            viewBox="0 0 100 24"
            preserveAspectRatio="none"
            role="img"
            aria-label={label}
            className="mt-2 h-6 w-full text-brand"
        >
            <polyline
                points={points.join(' ')}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
            />
        </svg>
    );
}
