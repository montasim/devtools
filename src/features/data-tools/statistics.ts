import type { StatsTask } from './specs';

export const numeric = (value: string) =>
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Math.abs(Number(value)) <= 1e150;
export function parseNumbers(text: string) {
    const items = text
        .trim()
        .split(/[\s,;]+/)
        .filter(Boolean);
    if (!items.length) throw new Error('Enter one or more numbers.');
    if (items.length > 100_000) throw new Error('Enter up to 100,000 numbers.');
    const invalid = items.find((part) => !numeric(part));
    if (invalid !== undefined)
        throw new Error('Invalid or out-of-range number: ' + invalid.slice(0, 80));
    return items.map(Number);
}

export function percentile(sorted: number[], percent: number) {
    if (percent < 0 || percent > 100 || !Number.isFinite(percent))
        throw new Error('Percentile must be between 0 and 100.');
    const index = ((sorted.length - 1) * percent) / 100;
    const lower = Math.floor(index);
    return (
        sorted[lower] +
        (sorted[Math.min(lower + 1, sorted.length - 1)] - sorted[lower]) * (index - lower)
    );
}

export function describeNumbers(values: number[]) {
    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;
    let mean = 0;
    let squares = 0;
    let sum = 0;
    let compensation = 0;
    const frequency = new Map<number, number>();
    let most = 0;
    for (const [index, v] of values.entries()) {
        const corrected = v - compensation;
        const total = sum + corrected;
        compensation = total - sum - corrected;
        sum = total;
        const delta = v - mean;
        mean += delta / (index + 1);
        squares += delta * (v - mean);
        const n = (frequency.get(v) ?? 0) + 1;
        frequency.set(v, n);
        most = Math.max(most, n);
    }
    const populationVariance = Math.max(0, squares / count);
    const sampleVariance = count > 1 ? Math.max(0, squares / (count - 1)) : null;
    const q1 = percentile(sorted, 25);
    const median = percentile(sorted, 50);
    const q3 = percentile(sorted, 75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    const modes =
        most === 1
            ? []
            : [...frequency]
                  .filter(([, n]) => n === most)
                  .map(([value]) => value)
                  .sort((a, b) => a - b);
    return {
        count,
        sum,
        mean: sum / count,
        median,
        modes,
        min: sorted[0],
        max: sorted[count - 1],
        range: sorted[count - 1] - sorted[0],
        populationVariance,
        populationDeviation: Math.sqrt(populationVariance),
        sampleVariance,
        sampleDeviation: sampleVariance === null ? null : Math.sqrt(sampleVariance),
        q1,
        q3,
        iqr,
        lowerFence,
        upperFence,
        outliers: sorted.filter((value) => value < lowerFence || value > upperFence),
    };
}

export function histogram(values: number[], count: number) {
    let min = Infinity;
    let max = -Infinity;
    for (const value of values) {
        min = Math.min(min, value);
        max = Math.max(max, value);
    }
    if (!values.length) return [];
    if (min === max) return [{ start: min, end: max, count: values.length }];
    const width = (max - min) / count;
    if (!width) return [{ start: min, end: max, count: values.length }];
    const bins = Array.from({ length: count }, (_, i) => ({
        start: min + i * width,
        end: i === count - 1 ? max : min + (i + 1) * width,
        count: 0,
    }));
    for (const value of values)
        bins[Math.min(count - 1, Math.floor((value - min) / width))].count++;
    return bins;
}

export function runStatistics(task: StatsTask, input: string, percent = 90) {
    const values = parseNumbers(input);
    const report = describeNumbers(values);
    if (task === 'stats-deviation') {
        const {
            count,
            mean,
            sampleVariance,
            sampleDeviation,
            populationVariance,
            populationDeviation,
        } = report;
        return {
            count,
            mean,
            sampleVariance,
            sampleDeviation,
            populationVariance,
            populationDeviation,
        };
    }
    if (task === 'stats-percentile') {
        const sorted = values.sort((a, b) => a - b);
        const { q1, median, q3, iqr } = report;
        return {
            count: report.count,
            percentile: percent,
            value: percentile(sorted, percent),
            q1,
            median,
            q3,
            iqr,
            percentiles: Object.fromEntries(
                [10, 25, 50, 75, 90, 95, 99].map((perc) => ['P' + perc, percentile(sorted, perc)]),
            ),
        };
    }
    return report;
}
