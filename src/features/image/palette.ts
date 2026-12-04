/**
 * The main colours of a picture: median cut over its pixels (RGBA bytes, from a scaled-down copy).
 * Fully transparent pixels don't count.
 */

export interface Swatch {
    rgb: [number, number, number];
    hex: string;
    /** Part of the picture this colour stands for, 0–1. */
    share: number;
}

type Box = number[][];

const range = (box: Box, c: number) => {
    let lo = 255;
    let hi = 0;
    for (const p of box) {
        if (p[c] < lo) lo = p[c];
        if (p[c] > hi) hi = p[c];
    }
    return hi - lo;
};
const widest = (box: Box) => [0, 1, 2].reduce((a, c) => (range(box, c) > range(box, a) ? c : a), 0);
const hexOf = (rgb: number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

export function medianCut(data: Uint8ClampedArray, count: number): Swatch[] {
    const pixels: number[][] = [];
    for (let i = 0; i < data.length; i += 4)
        if (data[i + 3] >= 128) pixels.push([data[i], data[i + 1], data[i + 2]]);
    if (!pixels.length) return [];
    let boxes: Box[] = [pixels];
    while (boxes.length < count) {
        // Split the box with the widest spread of colour, so small but distinct colours get a box
        let best = -1;
        let score = 0;
        boxes.forEach((b, i) => {
            const s = b.length > 1 ? range(b, widest(b)) : 0;
            if (s > score) [best, score] = [i, s];
        });
        if (best < 0) break;
        const box = boxes[best];
        const c = widest(box);
        box.sort((a, b) => a[c] - b[c]);
        const mid = box.length >> 1;
        boxes = [
            ...boxes.slice(0, best),
            box.slice(0, mid),
            box.slice(mid),
            ...boxes.slice(best + 1),
        ];
    }
    // The boxes' averages can mix two colours: a few k-means passes move each to a real cluster
    let centres = boxes.map((b) =>
        [0, 1, 2].map((c) => b.reduce((t, p) => t + p[c], 0) / b.length),
    );
    let sizes: number[] = [];
    for (let pass = 0; pass < 8; pass++) {
        const sums = centres.map(() => [0, 0, 0]);
        sizes = centres.map(() => 0);
        for (const p of pixels) {
            let k = 0;
            let d = Infinity;
            centres.forEach((m, i) => {
                const e = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2;
                if (e < d) [k, d] = [i, e];
            });
            sums[k][0] += p[0];
            sums[k][1] += p[1];
            sums[k][2] += p[2];
            sizes[k]++;
        }
        centres = centres.map((m, i) => (sizes[i] ? sums[i].map((v) => v / sizes[i]) : m));
    }
    // Clusters that end up the same colour (or empty) are one swatch
    const byHex = new Map<string, Swatch>();
    centres.forEach((m, i) => {
        if (!sizes[i]) return;
        const rgb = m.map(Math.round) as Swatch['rgb'];
        const hex = hexOf(rgb);
        const share = sizes[i] / pixels.length + (byHex.get(hex)?.share ?? 0);
        byHex.set(hex, { rgb, hex, share });
    });
    return [...byHex.values()].sort((a, b) => b.share - a.share);
}

/** The palette as code to paste: CSS variables, a Tailwind colors block, or JSON. */
export function paletteCode(swatches: Swatch[], as: 'css' | 'tailwind' | 'json'): string {
    const names = swatches.map((_, i) => `color-${i + 1}`);
    if (as === 'css')
        return `:root {\n${swatches.map((s, i) => `  --${names[i]}: ${s.hex};`).join('\n')}\n}`;
    if (as === 'tailwind')
        return `colors: {\n  palette: {\n${swatches.map((s, i) => `    ${i + 1}: '${s.hex}',`).join('\n')}\n  },\n}`;
    return JSON.stringify(
        swatches.map((s) => ({ hex: s.hex, rgb: s.rgb, share: Math.round(s.share * 1000) / 10 })),
        null,
        2,
    );
}
