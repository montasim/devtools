export function peaks(channels: ArrayLike<number>[], bars: number, from = 0, to = bars) {
    const length = channels[0]?.length ?? 0;
    const out: number[] = [];
    for (let bar = from; bar < to; bar++) {
        const start = Math.floor((bar * length) / bars);
        const end = Math.max(start + 1, Math.floor(((bar + 1) * length) / bars));
        let peak = 0;
        for (const channel of channels)
            for (let i = start; i < end && i < length; i++) {
                const value = Math.abs(channel[i] ?? 0);
                if (value > peak) peak = value;
            }
        out.push(peak);
    }
    return out;
}

export function normalized(values: number[]) {
    const top = Math.max(0.05, ...values);
    return values.map((value) => Math.min(1, value / top));
}

console.assert(
    peaks([[0, 0.5, -1, 0.25]], 2).join() === '0.5,1',
    'peak per bucket uses the loudest sample',
);
console.assert(
    peaks(
        [
            [0, 0.1],
            [-0.4, 0],
        ],
        2,
    ).join() === '0.4,0.1',
    'peaks take every channel',
);
console.assert(peaks([[1, 0, 0, 0, 0, 0]], 3, 1, 3).join() === '0,0', 'a bar range is computed');
console.assert(normalized([0, 0]).join() === '0,0', 'silence stays flat');
console.assert(normalized([0.25, 0.5]).join() === '0.5,1', 'the loudest bar fills the track');
