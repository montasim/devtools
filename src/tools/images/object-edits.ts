import { canvasFrom, canvasOf, copyOf, penOf, pixelsOf, type Canvas } from '@/tools/images/canvas';
import type { Area, Options } from '@/tools/images/options';
import { blurPixels, clamp } from '@/tools/images/pixels';
import type { Found, FoundThing } from '@/tools/images/report';

export const NO_ACTION = 'None';
const COVER = 'Cover text';
const CROP = 'Crop to object';
const MARGIN = 0.05;
const COVER_EDGE = 0.004;
const MOST_BLUR = 0.04;

export type ObjectPicks = { objects?: number[]; words?: number[] };

export const pickKind = (action: unknown) => (action === COVER ? 'words' : 'objects');

export function pickedOf(found: Found, action: unknown, picks: ObjectPicks = {}) {
    const kind = pickKind(action);
    const things: FoundThing[] = found[kind];
    const first = kind === 'words' ? things.map((_, index) => index) : things.length ? [0] : [];
    return (picks[kind] ?? first).filter((index) => index in things);
}

export function areaAround(things: FoundThing[]): Area[] {
    if (!things.length) return [];
    const left = Math.min(...things.map(({ box }) => box.x));
    const top = Math.min(...things.map(({ box }) => box.y));
    const right = Math.max(...things.map(({ box }) => box.x + box.width));
    const bottom = Math.max(...things.map(({ box }) => box.y + box.height));
    const x = clamp(left - (right - left) * MARGIN);
    const y = clamp(top - (bottom - top) * MARGIN);
    return [
        {
            x,
            y,
            width: clamp(right + (right - left) * MARGIN) - x,
            height: clamp(bottom + (bottom - top) * MARGIN) - y,
        },
    ];
}

function onlyThings(source: Canvas, things: FoundThing[]) {
    const { width, height } = source;
    const [mask, ink] = canvasOf(width, height);
    for (const { box, shape } of things) {
        ink.beginPath();
        if (shape) for (const [x, y] of shape) ink.lineTo(x * width, y * height);
        else ink.rect(box.x * width, box.y * height, box.width * width, box.height * height);
        ink.fill();
    }
    const out = copyOf(source);
    const pen = penOf(out);
    pen.globalCompositeOperation = 'destination-in';
    pen.drawImage(mask, 0, 0);
    return out;
}

export function editObjects(source: Canvas, o: Options): Canvas {
    const action = o.s('objectAction') || NO_ACTION;
    const things = (o.values.things ?? []) as FoundThing[];
    if (action === NO_ACTION || action === CROP || !things.length) return source;
    const { width, height } = source;
    if (action === COVER) {
        const out = copyOf(source);
        const pen = penOf(out);
        const edge = Math.ceil(Math.max(width, height) * COVER_EDGE);
        pen.fillStyle = '#000';
        for (const { box } of things)
            pen.fillRect(
                Math.floor(box.x * width) - edge,
                Math.floor(box.y * height) - edge,
                Math.ceil(box.width * width) + edge * 2,
                Math.ceil(box.height * height) + edge * 2,
            );
        return out;
    }
    const kept = onlyThings(source, things);
    if (action === 'Cut out') return kept;
    const strength = o.n('objectStrength') / 100;
    const blurs = action === 'Blur background';
    const out = blurs
        ? canvasFrom(blurPixels(pixelsOf(source), strength * MOST_BLUR * Math.max(width, height)))
        : copyOf(source);
    const pen = penOf(out);
    if (!blurs) {
        pen.globalCompositeOperation = 'source-atop';
        pen.fillStyle = `rgb(0 0 0 / ${strength})`;
        pen.fillRect(0, 0, width, height);
        pen.globalCompositeOperation = 'source-over';
    }
    pen.drawImage(kept, 0, 0);
    return out;
}

const thing = (name: string, x: number): FoundThing => ({
    name,
    box: { x, y: 0.2, width: 0.2, height: 0.2 },
});
const FOUND: Found = {
    objects: [
        { ...thing('dog', 0), score: 0.8 },
        { ...thing('cup', 0.6), score: 0.4 },
    ],
    words: [thing('A', 0), thing('B', 0.5)],
    scene: {},
};
console.assert(
    pickedOf(FOUND, 'Cut out').join() === '0' &&
        pickedOf(FOUND, COVER).join() === '0,1' &&
        pickedOf(FOUND, 'Cut out', { objects: [] }).length === 0 &&
        pickedOf(FOUND, 'Cut out', { objects: [1, 7] }).join() === '1',
    'the surest object, or every word, is picked until something else is',
);
const [around] = areaAround(FOUND.objects);
console.assert(
    around?.x === 0 && Math.abs(around.width - 0.84) < 1e-9 && areaAround([]).length === 0,
    'the crop holds every picked object with a small margin, inside the picture',
);
