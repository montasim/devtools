import { MAX_SIDE } from './image';

export function canvasAt(width: number, height: number) {
    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1 ||
        width > MAX_SIDE ||
        height > MAX_SIDE ||
        width * height > 24_000_000
    )
        throw new Error('Choose an output no larger than 8192 px per side and 24 megapixels.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('This browser cannot draw images.');
    return { canvas, context };
}

export function encodeCanvas(canvas: HTMLCanvasElement, mime: string, quality = 0.92) {
    return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (file) => {
                if (file && file.type === mime) resolve(file);
                else reject(new Error('This browser cannot export ' + mime + '.'));
            },
            mime,
            quality,
        ),
    );
}
