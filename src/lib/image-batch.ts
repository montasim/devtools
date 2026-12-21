import type { BatchSource } from '@/lib/batch-look';

export type ImageBatchOptions = {
    format: string;
    width?: number;
    height?: number;
    keep: boolean;
    quality: number;
};

export type ContactSheetOptions = {
    columns: number;
    tile: number;
    captions: boolean;
    background: 'White' | 'Dark';
    format: 'PNG' | 'JPEG';
};

export type ImageBatchOutput = { name: string; blob: Blob };

const MIME: Record<string, string> = {
    PNG: 'image/png',
    JPEG: 'image/jpeg',
    WebP: 'image/webp',
    AVIF: 'image/avif',
};

const EXT: Record<string, string> = { PNG: 'png', JPEG: 'jpg', WebP: 'webp', AVIF: 'avif' };

export async function readImageSource(file: File): Promise<BatchSource | 'unreadable'> {
    try {
        const bitmap = await createImageBitmap(file);
        const source = {
            name: file.name,
            width: bitmap.width,
            height: bitmap.height,
            bytes: file.size,
            url: URL.createObjectURL(file),
        } satisfies BatchSource;
        bitmap.close();
        return source;
    } catch {
        return 'unreadable';
    }
}

function fitSize(
    width: number,
    height: number,
    requestedWidth: number | undefined,
    requestedHeight: number | undefined,
    keep: boolean,
) {
    if (!requestedWidth && !requestedHeight) return { width, height };
    if (!keep)
        return {
            width: requestedWidth || width,
            height: requestedHeight || height,
        };
    const ratio = width / height;
    if (requestedWidth && requestedHeight)
        return requestedWidth / requestedHeight > ratio
            ? { width: Math.round(requestedHeight * ratio), height: requestedHeight }
            : { width: requestedWidth, height: Math.round(requestedWidth / ratio) };
    if (requestedWidth)
        return { width: requestedWidth, height: Math.round(requestedWidth / ratio) };
    const targetHeight = requestedHeight ?? height;
    return { width: Math.round(targetHeight * ratio), height: targetHeight };
}

function blobFromCanvas(canvas: HTMLCanvasElement, mime: string, quality: number) {
    return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (blob) =>
                blob ? resolve(blob) : reject(new Error(`This browser cannot export ${mime}`)),
            mime,
            quality / 100,
        );
    });
}

export async function processImageFile(file: File, options: ImageBatchOptions) {
    const bitmap = await createImageBitmap(file);
    const size = fitSize(bitmap.width, bitmap.height, options.width, options.height, options.keep);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, size.width);
    canvas.height = Math.max(1, size.height);
    const context = canvas.getContext('2d');
    if (!context) {
        bitmap.close();
        throw new Error('This browser cannot draw images');
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const format = options.format in MIME ? options.format : 'PNG';
    const blob = await blobFromCanvas(canvas, MIME[format] ?? MIME.PNG, options.quality);
    return { name: `${file.name.replace(/\.[^.]+$/, '')}.${EXT[format]}`, blob };
}

export async function processImageFiles(files: File[], options: ImageBatchOptions) {
    const outputs: ImageBatchOutput[] = [];
    for (const file of files) outputs.push(await processImageFile(file, options));
    return outputs;
}

function drawContained(
    context: CanvasRenderingContext2D,
    bitmap: ImageBitmap,
    x: number,
    y: number,
    size: number,
) {
    const scale = Math.min(size / bitmap.width, size / bitmap.height);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    context.drawImage(bitmap, x + (size - width) / 2, y + (size - height) / 2, width, height);
}

export async function buildContactSheet(files: File[], options: ContactSheetOptions) {
    const bitmaps = await Promise.all(files.map((file) => createImageBitmap(file)));
    const columns = Math.max(1, Math.min(12, Math.round(options.columns)));
    const tile = Math.max(64, Math.min(512, Math.round(options.tile)));
    const captionHeight = options.captions ? 26 : 0;
    const rows = Math.ceil(bitmaps.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = columns * tile;
    canvas.height = rows * (tile + captionHeight);
    const context = canvas.getContext('2d');
    if (!context) {
        bitmaps.forEach((bitmap) => bitmap.close());
        throw new Error('This browser cannot draw images');
    }
    context.fillStyle = options.background === 'Dark' ? '#1f2937' : '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textBaseline = 'top';
    context.font = '12px system-ui, sans-serif';
    context.fillStyle = options.background === 'Dark' ? '#f8fafc' : '#0f172a';
    bitmaps.forEach((bitmap, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = column * tile;
        const y = row * (tile + captionHeight);
        drawContained(context, bitmap, x, y, tile);
        if (options.captions) context.fillText(files[index]?.name ?? '', x + 6, y + tile + 6);
        bitmap.close();
    });
    return blobFromCanvas(canvas, options.format === 'JPEG' ? MIME.JPEG : MIME.PNG, 92);
}
