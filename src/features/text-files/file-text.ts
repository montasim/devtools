import { pixelsOf, readPicture } from '@/features/image/image';
import { escapeHtml } from '@/features/json/engine/types';
import { PDF_MAX_BYTES, PDF_MAX_PAGES } from '@/features/pdf/limits';
import { openPdf, renderPdfPage } from '@/features/pdf/pdf-render';

export async function extractPdfTextPages(file: File, password?: string, signal?: AbortSignal) {
    if (file.size > PDF_MAX_BYTES) throw new Error('Choose a PDF smaller than 100 MB.');
    const doc = await openPdf(new Uint8Array(await file.arrayBuffer()), password);
    try {
        if (doc.numPages > PDF_MAX_PAGES) throw new Error('Choose a PDF with 250 pages or fewer.');
        const pages: string[] = [];
        for (let index = 1; index <= doc.numPages; index++) {
            signal?.throwIfAborted();
            const page = await doc.getPage(index);
            const { items } = await page.getTextContent();
            pages.push(
                items
                    .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
                    .join('')
                    .trim(),
            );
            page.cleanup();
        }
        return pages;
    } finally {
        await doc.loadingTask.destroy();
    }
}

export async function readArtImage(file: File) {
    const image = await readPicture(file);
    try {
        return pixelsOf(image.bitmap, 480);
    } finally {
        image.bitmap.close();
        URL.revokeObjectURL(image.url);
    }
}

export type ArtImage = Awaited<ReturnType<typeof readArtImage>>;
export type ArtMode = 'ascii' | 'blocks' | 'color';

export function imageArt(image: ArtImage, columns: number, mode: ArtMode, invert: boolean) {
    const ramp = mode === 'blocks' ? ' ░▒▓█' : ' .:-=+*#%@';
    const { width, height, data } = image;
    const rows = Math.min(240, Math.max(1, Math.round((height / width) * columns * 0.48)));
    const plain: string[] = [];
    const color: string[] = [];
    for (let row = 0; row < rows; row++) {
        let line = '';
        let markup = '';
        for (let column = 0; column < columns; column++) {
            const x = Math.floor(((column + 0.5) * width) / columns);
            const y = Math.floor(((row + 0.5) * height) / rows);
            const offset = (y * width + x) * 4;
            const opacity = data[offset + 3] / 255;
            const channel = (index: number) =>
                Math.round(255 * (1 - opacity) + data[offset + index] * opacity);
            const red = channel(0);
            const green = channel(1);
            const blue = channel(2);
            const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
            const char = ramp[Math.round((invert ? luminance : 1 - luminance) * (ramp.length - 1))];
            line += char;
            if (mode === 'color')
                markup +=
                    '<span style="color:rgb(' +
                    red +
                    ' ' +
                    green +
                    ' ' +
                    blue +
                    ')">' +
                    escapeHtml(char) +
                    '</span>';
        }
        plain.push(line);
        if (mode === 'color') color.push(markup);
    }
    return {
        text: plain.join('\n'),
        html:
            mode === 'color'
                ? '<pre style="color:#111;background:white;line-height:1;tab-size:1">' +
                  color.join('\n') +
                  '</pre>'
                : '',
    };
}

/**
 * Reads the pages that have no text layer (scans) with the on-device text reader. `pages` is from
 * extractPdfTextPages; returns them with the scanned ones filled in.
 */
export async function readScannedPages(
    file: File,
    pages: string[],
    onPage: (done: number, total: number) => void,
    signal: AbortSignal,
) {
    const { readText } = await import('@/features/ai/ocr');
    const empty = pages.flatMap((text, index) => (text ? [] : [index]));
    const doc = await openPdf(new Uint8Array(await file.arrayBuffer()));
    try {
        const out = [...pages];
        for (const [done, index] of empty.entries()) {
            onPage(done, empty.length);
            // 200 dpi: small print stays readable without a huge canvas
            const image = await renderPdfPage(doc, index, 'png', 200, 3000);
            signal.throwIfAborted();
            out[index] = (await readText(image)).text;
            signal.throwIfAborted();
        }
        return out;
    } finally {
        await doc.loadingTask.destroy();
    }
}
