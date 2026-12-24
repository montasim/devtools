import { clamp, type Pixels } from '@/tools/images/pixels';

const HALF = 3;
const SEARCHED = 90_000;

type Layer = {
    width: number;
    height: number;
    color: Float32Array;
    hole: Uint8Array;
    targets: Int32Array;
    from: Int32Array;
    cost: Float32Array;
};

const touchesHole = (hole: Uint8Array, width: number, height: number, x: number, y: number) => {
    for (let dy = -HALF; dy <= HALF; dy++)
        for (let dx = -HALF; dx <= HALF; dx++) {
            const cx = x + dx;
            const cy = y + dy;
            if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
            if (hole[cy * width + cx]) return true;
        }
    return false;
};

function layerOf(width: number, height: number, color: Float32Array, hole: Uint8Array): Layer {
    const targets: number[] = [];
    const from = new Int32Array(width * height).fill(-1);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (touchesHole(hole, width, height, x, y)) targets.push(y * width + x);
            else if (x >= HALF && y >= HALF && x < width - HALF && y < height - HALF)
                from[y * width + x] = y * width + x;
    return {
        width,
        height,
        color,
        hole,
        targets: Int32Array.from(targets),
        from,
        cost: new Float32Array(width * height).fill(Infinity),
    };
}

function halve({ width, height, color, hole }: Layer) {
    const w = Math.ceil(width / 2);
    const h = Math.ceil(height / 2);
    const small = new Float32Array(w * h * 3);
    const gaps = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            let known = 0;
            let missing = 0;
            const to = y * w + x;
            for (let corner = 0; corner < 4; corner++) {
                const cx = Math.min(width - 1, x * 2 + (corner & 1));
                const cy = Math.min(height - 1, y * 2 + (corner >> 1));
                const at = cy * width + cx;
                if (hole[at]) {
                    missing += 1;
                    continue;
                }
                known += 1;
                for (let part = 0; part < 3; part++)
                    small[to * 3 + part] =
                        (small[to * 3 + part] ?? 0) + (color[at * 3 + part] ?? 0);
            }
            for (let part = 0; part < 3; part++)
                small[to * 3 + part] = (small[to * 3 + part] ?? 0) / Math.max(1, known);
            gaps[to] = missing ? 1 : 0;
        }
    return layerOf(w, h, small, gaps);
}

function spreadIn({ width, height, color, hole }: Layer) {
    const known = Uint8Array.from(hole, (gap) => (gap ? 0 : 1));
    let left = Array.from(hole.keys()).filter((at) => hole[at]);
    while (left.length) {
        const filled: [number, number, number, number][] = [];
        for (const at of left) {
            const x = at % width;
            const near = [
                x > 0 ? at - 1 : -1,
                x < width - 1 ? at + 1 : -1,
                at - width,
                at + width < width * height ? at + width : -1,
            ].filter((next) => next >= 0 && known[next]);
            if (!near.length) continue;
            const mean = [0, 1, 2].map(
                (part) =>
                    near.reduce((sum, next) => sum + (color[next * 3 + part] ?? 0), 0) /
                    near.length,
            );
            filled.push([at, mean[0] ?? 0, mean[1] ?? 0, mean[2] ?? 0]);
        }
        if (!filled.length) return;
        for (const [at, r, g, b] of filled) {
            color.set([r, g, b], at * 3);
            known[at] = 1;
        }
        left = left.filter((at) => !known[at]);
    }
}

function distance(layer: Layer, target: number, source: number, best: number) {
    const { width, height, color } = layer;
    const tx = target % width;
    const ty = (target - tx) / width;
    const sx = source % width;
    const sy = (source - sx) / width;
    let sum = 0;
    let count = 0;
    for (let dy = -HALF; dy <= HALF; dy++) {
        const y = ty + dy;
        if (y < 0 || y >= height) continue;
        for (let dx = -HALF; dx <= HALF; dx++) {
            const x = tx + dx;
            if (x < 0 || x >= width) continue;
            const a = (y * width + x) * 3;
            const b = ((sy + dy) * width + sx + dx) * 3;
            const r = (color[a] ?? 0) - (color[b] ?? 0);
            const g = (color[a + 1] ?? 0) - (color[b + 1] ?? 0);
            const blue = (color[a + 2] ?? 0) - (color[b + 2] ?? 0);
            sum += r * r + g * g + blue * blue;
            count += 1;
        }
        if (sum / 49 > best) return Infinity;
    }
    return sum / count;
}

function match(layer: Layer, random: () => number, rounds: number) {
    const { width, height, targets, from, cost } = layer;
    const valid = (at: number, x: number, y: number) =>
        x >= HALF && y >= HALF && x < width - HALF && y < height - HALF && from[at] === at;
    const attempt = (target: number, x: number, y: number) => {
        const source = y * width + x;
        if (!valid(source, x, y)) return;
        const next = distance(layer, target, source, cost[target] ?? Infinity);
        if (next < (cost[target] ?? Infinity)) {
            cost[target] = next;
            from[target] = source;
        }
    };
    for (const target of targets) {
        const source = from[target] ?? -1;
        cost[target] = Infinity;
        if (source >= 0) attempt(target, source % width, Math.floor(source / width));
        for (let tries = 0; tries < 60 && cost[target] === Infinity; tries++)
            attempt(target, Math.floor(random() * width), Math.floor(random() * height));
    }
    for (let round = 0; round < rounds; round++) {
        const forward = round % 2 === 0;
        for (let step = 0; step < targets.length; step++) {
            const target = targets[forward ? step : targets.length - 1 - step] ?? 0;
            const back = forward ? -1 : 1;
            const x = target % width;
            for (const [near, dx, dy] of [
                [x + back >= 0 && x + back < width ? target + back : -1, -back, 0],
                [target + back * width, 0, -back],
            ] as const) {
                const source = near >= 0 && near < from.length ? (from[near] ?? -1) : -1;
                if (source < 0) continue;
                attempt(target, (source % width) + dx, Math.floor(source / width) + dy);
            }
            const own = from[target] ?? -1;
            if (own < 0) continue;
            for (let reach = Math.max(width, height); reach >= 1; reach /= 2)
                attempt(
                    target,
                    Math.round((own % width) + (random() * 2 - 1) * reach),
                    Math.round(Math.floor(own / width) + (random() * 2 - 1) * reach),
                );
        }
    }
}

function vote(layer: Layer) {
    const { width, height, color, hole, targets, from, cost } = layer;
    const sum = new Float32Array(width * height * 4);
    for (const target of targets) {
        const source = from[target] ?? -1;
        if (source < 0) continue;
        const weight = 1 / (1 + (cost[target] ?? 0));
        const tx = target % width;
        const ty = Math.floor(target / width);
        for (let dy = -HALF; dy <= HALF; dy++)
            for (let dx = -HALF; dx <= HALF; dx++) {
                const x = tx + dx;
                const y = ty + dy;
                if (x < 0 || y < 0 || x >= width || y >= height || !hole[y * width + x]) continue;
                const to = (y * width + x) * 4;
                const at = (source + dy * width + dx) * 3;
                const near = weight / (1 + dx * dx + dy * dy);
                for (let part = 0; part < 3; part++)
                    sum[to + part] = (sum[to + part] ?? 0) + (color[at + part] ?? 0) * near;
                sum[to + 3] = (sum[to + 3] ?? 0) + near;
            }
    }
    for (let at = 0; at < hole.length; at++) {
        const weight = sum[at * 4 + 3] ?? 0;
        if (!hole[at] || !weight) continue;
        for (let part = 0; part < 3; part++)
            color[at * 3 + part] = (sum[at * 4 + part] ?? 0) / weight;
    }
}

function carryDown(small: Layer, large: Layer) {
    for (const target of large.targets) {
        const x = target % large.width;
        const y = Math.floor(target / large.width);
        const source = small.from[(y >> 1) * small.width + (x >> 1)] ?? -1;
        if (source < 0) continue;
        const sx = clamp((source % small.width) * 2 + (x & 1), HALF, large.width - HALF - 1);
        const sy = clamp(
            Math.floor(source / small.width) * 2 + (y & 1),
            HALF,
            large.height - HALF - 1,
        );
        large.from[target] = sy * large.width + sx;
    }
    for (let at = 0; at < large.hole.length; at++) {
        if (!large.hole[at]) continue;
        const x = at % large.width;
        const y = Math.floor(at / large.width);
        const from = ((y >> 1) * small.width + (x >> 1)) * 3;
        large.color.set(small.color.subarray(from, from + 3), at * 3);
    }
}

function seeded(seed: number) {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

function areaAround(mask: Uint8Array, width: number, height: number) {
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;
    for (let at = 0; at < mask.length; at++) {
        if (!mask[at]) continue;
        const x = at % width;
        const y = Math.floor(at / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
    }
    if (right < 0) return undefined;
    const margin = Math.max(48, Math.round(Math.max(right - left, bottom - top) * 0.75));
    const x = Math.max(0, left - margin);
    const y = Math.max(0, top - margin);
    return {
        x,
        y,
        width: Math.min(width, right + margin + 1) - x,
        height: Math.min(height, bottom + margin + 1) - y,
    };
}

export function rebuild(
    source: Pixels,
    mask: Uint8Array,
    progress: (done: number, total: number) => void = () => undefined,
): Pixels {
    const area = areaAround(mask, source.width, source.height);
    if (!area) return source;
    const color = new Float32Array(area.width * area.height * 3);
    const hole = new Uint8Array(area.width * area.height);
    for (let y = 0; y < area.height; y++)
        for (let x = 0; x < area.width; x++) {
            const from = (y + area.y) * source.width + x + area.x;
            const to = y * area.width + x;
            hole[to] = mask[from] ?? 0;
            for (let part = 0; part < 3; part++)
                color[to * 3 + part] = source.data[from * 4 + part] ?? 0;
        }
    const layers = [layerOf(area.width, area.height, color, hole)];
    for (
        let last: Layer | undefined = layers[0];
        last && Math.min(last.width, last.height) > 40;
        last = layers.at(-1)
    ) {
        const next = halve(last);
        if (next.targets.length >= next.width * next.height * 0.95) break;
        layers.push(next);
    }
    const random = seeded(7);
    for (let level = layers.length - 1; level >= 0; level--) {
        const layer = layers[level];
        const smaller = layers[level + 1];
        if (!layer) continue;
        if (smaller) carryDown(smaller, layer);
        else spreadIn(layer);
        const deep = layer.targets.length <= SEARCHED;
        for (let pass = 0; pass < (deep ? 3 : 1); pass++) {
            match(layer, random, deep ? 3 : 1);
            vote(layer);
        }
        progress(layers.length - level, layers.length);
    }
    const out = new Uint8ClampedArray(source.data);
    for (let at = 0; at < hole.length; at++) {
        if (!hole[at]) continue;
        const to =
            ((Math.floor(at / area.width) + area.y) * source.width + (at % area.width) + area.x) *
            4;
        for (let part = 0; part < 3; part++) out[to + part] = color[at * 3 + part] ?? 0;
        out[to + 3] = 255;
    }
    return { ...source, data: out };
}

const stripes: Pixels = {
    width: 64,
    height: 64,
    data: new Uint8ClampedArray(
        Array.from({ length: 4096 }, (_, at) =>
            at % 8 < 4 ? [200, 40, 40, 255] : [40, 40, 200, 255],
        ).flat(),
    ),
};
const patch = Uint8Array.from({ length: 4096 }, (_, at) =>
    Math.abs((at % 64) - 32) < 6 && Math.abs(Math.floor(at / 64) - 32) < 6 ? 1 : 0,
);
const damaged = {
    ...stripes,
    data: stripes.data.map((value, at) => (patch[at >> 2] && at % 4 < 3 ? 255 : value)),
};
const mended = rebuild(damaged, patch);
console.assert(
    mended.data.every((value, at) => Math.abs(value - (stripes.data[at] ?? 0)) < 40),
    'a painted-over stripe pattern is continued',
);
