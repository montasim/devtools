export type GradientStop = { color: string; at: number };

export const START_STOPS = '#6366f1 0%, #8b5cf6 50%, #22c55e 100%';

const parse = (text: string): GradientStop[] =>
    [...text.matchAll(/(#[0-9a-f]{6})\s+(\d+(?:\.\d+)?)%/gi)].map((found) => ({
        color: found[1] ?? '#000000',
        at: Math.min(100, Number(found[2])),
    }));

export function readStops(text: string) {
    const stops = parse(text);
    return stops.length > 1 ? stops : parse(START_STOPS);
}

export const writeStops = (stops: GradientStop[]) =>
    stops.map(({ color, at }) => `${color} ${at}%`).join(', ');

export const stopsText = (stops: GradientStop[]) =>
    writeStops([...stops].sort((a, b) => a.at - b.at));

export function withNewStop(stops: GradientStop[]) {
    const sorted = [...stops].sort((a, b) => a.at - b.at);
    const gaps = sorted.slice(1).map((stop, i) => stop.at - (sorted[i]?.at ?? 0));
    const widest = gaps.indexOf(Math.max(...gaps));
    const [left, right] = [sorted[widest], sorted[widest + 1]];
    if (!left || !right) return stops;
    const blend = [1, 3, 5]
        .map((from) =>
            Math.round(
                (parseInt(left.color.slice(from, from + 2), 16) +
                    parseInt(right.color.slice(from, from + 2), 16)) /
                    2,
            )
                .toString(16)
                .padStart(2, '0'),
        )
        .join('');
    const added = { color: `#${blend}`, at: Math.round((left.at + right.at) / 2) };
    return [...sorted.slice(0, widest + 1), added, ...sorted.slice(widest + 1)];
}

console.assert(
    stopsText(readStops('#ffffff 90%, #000000 10%')) === '#000000 10%, #ffffff 90%',
    'stops are written in order',
);
console.assert(
    writeStops(withNewStop(readStops('#000000 0%, #ffffff 100%'))) ===
        '#000000 0%, #808080 50%, #ffffff 100%',
    'a new stop fills the widest gap',
);
console.assert(readStops('red').length === 3, 'a broken list falls back to the start colours');
