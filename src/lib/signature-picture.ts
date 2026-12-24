import type { Stroke } from '@/tools/images/options';

const WIDE = 1000;
const TALL = 400;
const EDGE = 12;

export function strokeBounds(strokes: Stroke[]) {
    const xs = strokes.flatMap((stroke) => stroke.points.map(([x]) => x * WIDE));
    const ys = strokes.flatMap((stroke) => stroke.points.map(([, y]) => y * TALL));
    const x = Math.min(...xs) - EDGE;
    const y = Math.min(...ys) - EDGE;
    return { x, y, width: Math.max(...xs) + EDGE - x, height: Math.max(...ys) + EDGE - y };
}

export async function signaturePicture(strokes: Stroke[], ink: string) {
    const { x, y, width, height } = strokeBounds(strokes);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width);
    canvas.height = Math.ceil(height);
    const pen = canvas.getContext('2d');
    if (!pen) return undefined;
    pen.translate(-x, -y);
    pen.strokeStyle = ink;
    pen.lineWidth = 7;
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (const { points } of strokes) {
        pen.beginPath();
        points.forEach(([px, py], index) =>
            index ? pen.lineTo(px * WIDE, py * TALL) : pen.moveTo(px * WIDE, py * TALL),
        );
        if (points.length === 1)
            pen.lineTo((points[0]?.[0] ?? 0) * WIDE + 1, (points[0]?.[1] ?? 0) * TALL);
        pen.stroke();
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? new File([blob], 'signature.png', { type: 'image/png' }) : undefined;
}

console.assert(
    strokeBounds([
        {
            size: 1,
            points: [
                [0.1, 0.5],
                [0.2, 0.5],
            ],
        },
    ]).width === 124,
    'a drawn signature is cut to its ink',
);
