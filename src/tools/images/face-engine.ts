import type { InferenceSession, Tensor } from 'onnxruntime-web/wasm';

import { hasHash, keptFile } from '@/lib/kept-file';
import type { RunContext } from '@/tools/define';
import { canvasOf, copyOf, openImage, penOf, type Canvas } from '@/tools/images/canvas';
import { MATCHER_FILES } from '@/tools/images/model-needs';
import type { Area } from '@/tools/images/options';

export type Face = { box: Area; vector: Float32Array };
type Point = [number, number];
type Spot = { x: number; y: number; width: number; height: number; score: number; points: Point[] };
type Runtime = typeof import('onnxruntime-web/wasm');
type Engine = { ort: Runtime; detector: InferenceSession; matcher: InferenceSession };

const SCAN_SIZES = [1600, 640];
const STRIDES = [8, 16, 32];
const LEAST_SURE = 0.7;
const MOST_OVERLAP = 0.3;
const FACE_SIZE = 112;
const THUMB_SIZE = 480;
const QUIET = { logSeverityLevel: 3 } as const;
const FACE_POINTS: Point[] = [
    [38.2946, 51.6963],
    [73.5318, 51.5014],
    [56.0252, 71.7366],
    [41.5493, 92.3655],
    [70.7299, 92.2041],
];

const middleOf = (points: Point[]): Point => [
    points.reduce((sum, [x]) => sum + x, 0) / points.length,
    points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];

export function turnOnto(from: Point[], to: Point[]) {
    const [fromX, fromY] = middleOf(from);
    const [toX, toY] = middleOf(to);
    let along = 0;
    let across = 0;
    let spread = 0;
    for (const [index, [x, y]] of from.entries()) {
        const [toward, down] = to[index] ?? [toX, toY];
        const [dx, dy, u, v] = [x - fromX, y - fromY, toward - toX, down - toY];
        along += dx * u + dy * v;
        across += dx * v - dy * u;
        spread += dx * dx + dy * dy;
    }
    const a = along / (spread || 1);
    const b = across / (spread || 1);
    return { a, b, x: toX - a * fromX + b * fromY, y: toY - b * fromX - a * fromY };
}

function overlap(one: Spot, other: Spot) {
    const width = Math.min(one.x + one.width, other.x + other.width) - Math.max(one.x, other.x);
    const height = Math.min(one.y + one.height, other.y + other.height) - Math.max(one.y, other.y);
    if (width <= 0 || height <= 0) return 0;
    const shared = width * height;
    return shared / (one.width * one.height + other.width * other.height - shared);
}

export function onePerFace(spots: Spot[]) {
    const kept: Spot[] = [];
    for (const spot of [...spots].sort((a, b) => b.score - a.score))
        if (kept.every((other) => overlap(spot, other) <= MOST_OVERLAP)) kept.push(spot);
    return kept;
}

async function start(progress?: RunContext['progress']): Promise<Engine> {
    const { detector, matcher } = await matcherFiles(progress);
    const ort = await import('onnxruntime-web/wasm');
    const base = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ort.env.versions.web}/dist/ort-wasm-simd-threaded`;
    ort.env.wasm.wasmPaths = { mjs: `${base}.mjs`, wasm: `${base}.wasm` };
    ort.env.wasm.numThreads = 1;
    return {
        ort,
        detector: await ort.InferenceSession.create(detector, QUIET),
        matcher: await ort.InferenceSession.create(matcher, QUIET),
    };
}

export async function matcherFiles(progress?: RunContext['progress']) {
    const { detector, matcher } = MATCHER_FILES;
    const address = new URL(detector.url, globalThis.location.origin).href;
    return {
        detector: await keptFile(address, hasHash(detector.hash)),
        matcher: await keptFile(matcher.url, hasHash(matcher.hash), progress),
    };
}

let ready: Promise<Engine> | undefined;

const engine = () =>
    (ready ??= start()).catch((error: unknown) => {
        ready = undefined;
        throw error;
    });

function colorsOf(canvas: Canvas, order: [number, number, number]) {
    const { width, height } = canvas;
    const { data } = penOf(canvas).getImageData(0, 0, width, height);
    const planes = new Float32Array(width * height * 3);
    for (const [plane, channel] of order.entries())
        for (let at = 0, to = plane * width * height; at < data.length; at += 4)
            planes[to++] = data[at + channel] ?? 0;
    return planes;
}

const numbers = (tensor: Tensor | undefined) => (tensor?.data ?? []) as Float32Array;
const share = (value: number) => Math.min(1, Math.max(0, value));

async function spotsAt(picture: Canvas, size: number, { ort, detector }: Engine) {
    const scale = Math.min(1, size / Math.max(picture.width, picture.height));
    const width = Math.max(1, Math.round(picture.width * scale));
    const height = Math.max(1, Math.round(picture.height * scale));
    const [padded, pen] = canvasOf(Math.ceil(width / 32) * 32, Math.ceil(height / 32) * 32);
    pen.fillRect(0, 0, padded.width, padded.height);
    pen.drawImage(picture, 0, 0, width, height);
    const input = new ort.Tensor('float32', colorsOf(padded, [2, 1, 0]), [
        1,
        3,
        padded.height,
        padded.width,
    ]);
    const out = await detector.run({ input });
    const spots: Spot[] = [];
    for (const stride of STRIDES) {
        const [seen, sure, boxes, marks] = ['cls', 'obj', 'bbox', 'kps'].map((name) =>
            numbers(out[`${name}_${stride}`]),
        ) as [Float32Array, Float32Array, Float32Array, Float32Array];
        const across = padded.width / stride;
        for (let at = 0; at < seen.length; at++) {
            const score = Math.sqrt(share(seen[at] ?? 0) * share(sure[at] ?? 0));
            if (score < LEAST_SURE) continue;
            const column = at % across;
            const row = Math.floor(at / across);
            const real = (cell: number, offset = 0) => ((cell + offset) * stride) / scale;
            const wide = (Math.exp(boxes[at * 4 + 2] ?? 0) * stride) / scale;
            const tall = (Math.exp(boxes[at * 4 + 3] ?? 0) * stride) / scale;
            spots.push({
                score,
                x: real(column, boxes[at * 4]) - wide / 2,
                y: real(row, boxes[at * 4 + 1]) - tall / 2,
                width: wide,
                height: tall,
                points: FACE_POINTS.map((_, point) => [
                    real(column, marks[at * 10 + point * 2]),
                    real(row, marks[at * 10 + point * 2 + 1]),
                ]),
            });
        }
    }
    return spots;
}

async function vectorOf(picture: Canvas, points: Point[], { ort, matcher }: Engine) {
    const { a, b, x, y } = turnOnto(points, FACE_POINTS);
    const [straight, pen] = canvasOf(FACE_SIZE, FACE_SIZE);
    pen.fillRect(0, 0, FACE_SIZE, FACE_SIZE);
    pen.setTransform(a, b, -b, a, x, y);
    pen.drawImage(picture, 0, 0);
    const data = new ort.Tensor('float32', colorsOf(straight, [0, 1, 2]), [
        1,
        3,
        FACE_SIZE,
        FACE_SIZE,
    ]);
    const vector = Float32Array.from(numbers((await matcher.run({ data })).fc1));
    const length = Math.hypot(...vector) || 1;
    return vector.map((value) => value / length);
}

async function drawn(file: File) {
    const bitmap = await createImageBitmap(file).catch(() => undefined);
    if (!bitmap) return (await openImage(file)).canvas;
    try {
        const [canvas, pen] = canvasOf(bitmap.width, bitmap.height);
        pen.drawImage(bitmap, 0, 0);
        return canvas;
    } finally {
        bitmap.close();
    }
}

export type ReadFaces = {
    faces: Face[];
    width: number;
    height: number;
    ms: number;
    thumb?: Blob;
    unreadable?: boolean;
};

function thumbOf(picture: Canvas) {
    const scale = Math.min(1, THUMB_SIZE / Math.max(picture.width, picture.height));
    return copyOf(picture, picture.width * scale, picture.height * scale).convertToBlob({
        type: 'image/webp',
        quality: 0.8,
    });
}

export async function readFaces(file: File): Promise<ReadFaces> {
    const ready = await engine();
    const started = performance.now();
    const picture = await drawn(file).catch(() => undefined);
    if (!picture) return { faces: [], width: 0, height: 0, ms: 0, unreadable: true };
    const { width, height } = picture;
    const spots: Spot[] = [];
    for (const size of SCAN_SIZES) spots.push(...(await spotsAt(picture, size, ready)));
    const faces: Face[] = [];
    for (const spot of onePerFace(spots)) {
        const left = share(spot.x / width);
        const top = share(spot.y / height);
        faces.push({
            box: {
                x: left,
                y: top,
                width: share((spot.x + spot.width) / width) - left,
                height: share((spot.y + spot.height) / height) - top,
            },
            vector: await vectorOf(picture, spot.points, ready),
        });
    }
    const thumb = faces.length ? await thumbOf(picture) : undefined;
    return { faces, width, height, thumb, ms: performance.now() - started };
}

const turned = turnOnto(
    [
        [0, 0],
        [1, 0],
        [0, 1],
    ],
    [
        [5, 5],
        [5, 7],
        [3, 5],
    ],
);
console.assert(
    [turned.a, turned.b, turned.x, turned.y]
        .map((value) => Math.round(value * 1e6) / 1e6)
        .join() === '0,2,5,5',
    'a face is turned, scaled and moved onto the matcher’s own positions',
);
