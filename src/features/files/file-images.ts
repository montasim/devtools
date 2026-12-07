import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import {
    extOf,
    fitSize,
    readPicture,
    render,
    sizeLabel,
    zip,
    type OutputType,
} from '@/features/image/image';

import {
    MAX_FILE_BYTES,
    pathParts,
    uniquePaths,
    type FileRow,
    type SourceFile,
} from './file-operations';

export async function processImages(
    sources: SourceFile[],
    options: { type: OutputType; width: number; height: number; keep: boolean; quality: number },
    signal: AbortSignal,
) {
    const paths = uniquePaths(
        sources.map(({ path }) => pathParts(path).stem + '.' + extOf(options.type)),
    );
    const entries = [];
    const rows: FileRow[] = [];
    let total = 0;
    for (const [index, { file }] of sources.entries()) {
        signal.throwIfAborted();
        const image = await readPicture(file).catch(() => {
            throw new Error('Could not open ' + file.name + '.');
        });
        try {
            const [width, height] = fitSize(
                image.width,
                image.height,
                options.width,
                options.height,
                options.keep,
            );
            if (width * height > 24_000_000)
                throw new Error('Keep output images below 24 megapixels.');
            const blob = await render(
                image.bitmap,
                width,
                height,
                options.type,
                options.quality / 100,
            );
            total += blob.size;
            if (total > MAX_FILE_BYTES)
                throw new Error('The processed images exceed 160 MB. Use a smaller batch.');
            entries.push({ name: paths[index], data: new Uint8Array(await blob.arrayBuffer()) });
            rows.push({
                name: paths[index],
                detail:
                    width +
                    ' × ' +
                    height +
                    ' · ' +
                    sizeLabel(file.size) +
                    ' → ' +
                    sizeLabel(blob.size),
                bytes: blob.size,
            });
        } finally {
            image.bitmap.close();
            URL.revokeObjectURL(image.url);
        }
    }
    signal.throwIfAborted();
    return {
        rows,
        file: new File([await zip(entries)], 'processed-images.zip', { type: 'application/zip' }),
    };
}

export async function contactSheet(
    sources: SourceFile[],
    options: { columns: number; tile: number; captions: boolean; background: string },
    signal: AbortSignal,
) {
    const columns = Math.min(options.columns, sources.length);
    const gap = 12;
    const caption = options.captions ? 24 : 0;
    const stride = options.tile + gap;
    const rowHeight = stride + caption;
    const width = columns * stride + gap;
    const height = Math.ceil(sources.length / columns) * rowHeight + gap;
    const { canvas, context } = canvasAt(width, height);
    context.fillStyle = options.background;
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.fillStyle = options.background === '#172033' ? '#fff' : '#172033';
    context.font = '14px system-ui';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [index, { file }] of sources.entries()) {
        signal.throwIfAborted();
        const image = await readPicture(file).catch(() => {
            throw new Error('Could not open ' + file.name + '.');
        });
        try {
            const ratio = Math.min(options.tile / image.width, options.tile / image.height);
            const x = gap + (index % columns) * stride;
            const y = gap + Math.floor(index / columns) * rowHeight;
            const w = image.width * ratio;
            const h = image.height * ratio;
            context.drawImage(
                image.bitmap,
                x + (options.tile - w) / 2,
                y + (options.tile - h) / 2,
                w,
                h,
            );
            if (options.captions) {
                let caption = file.name.slice(0, 120);
                while (context.measureText(caption).width > options.tile - 8) {
                    caption = caption.replace(/.…?$/u, '') + '…';
                }
                context.fillText(caption, x + options.tile / 2, y + options.tile + 12);
            }
        } finally {
            image.bitmap.close();
            URL.revokeObjectURL(image.url);
        }
    }
    signal.throwIfAborted();
    const [png, jpeg] = await Promise.all([
        encodeCanvas(canvas, 'image/png'),
        encodeCanvas(canvas, 'image/jpeg'),
    ]);
    return {
        rows: [
            {
                name: 'Contact sheet',
                detail: sources.length + ' images · ' + width + ' × ' + height,
            },
        ],
        file: new File([png], 'contact-sheet.png', { type: png.type }),
        extra: new File([jpeg], 'contact-sheet.jpg', { type: jpeg.type }),
    };
}
