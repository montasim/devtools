import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import type { Region } from '@/features/security/file-redaction';
import { renderPdfPage } from './pdf-render';

const PNG = 'image/png';
export type PdfCompareMode = 'Side by side' | 'Overlay' | 'Blink' | 'Difference';
const getPage = (doc: PDFDocumentProxy | undefined, index: number, dpi: number, max: number) =>
    doc && index < doc.numPages ? renderPdfPage(doc, index, 'png', dpi, max) : undefined;

export async function comparePdfPages(
    left: Blob | undefined,
    right: Blob | undefined,
    mode: PdfCompareMode,
    strength: number,
) {
    const a = left ? await createImageBitmap(left) : undefined;
    const b = right ? await createImageBitmap(right) : undefined;
    const size = {
        width: Math.max(a?.width ?? 0, b?.width ?? 0),
        height: Math.max(a?.height ?? 0, b?.height ?? 0),
    };
    if (!size.width || !size.height) throw new Error('No comparable pages were found.');
    const side = mode === 'Side by side';
    const { canvas, context } = canvasAt(side ? 2 * size.width + 12 : size.width, size.height);
    try {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        if (a) context.drawImage(a, 0, 0);
        if (side) {
            context.fillStyle = '#dbe3ec';
            context.fillRect(size.width, 0, 12, size.height);
            if (b) context.drawImage(b, size.width + 12, 0);
        } else if (mode === 'Overlay') {
            const layer = canvasAt(size.width, size.height);
            layer.context.fillStyle = '#fff';
            layer.context.fillRect(0, 0, size.width, size.height);
            if (b) layer.context.drawImage(b, 0, 0);
            context.globalAlpha = strength / 100;
            context.drawImage(layer.canvas, 0, 0);
            layer.canvas.width = 0;
        } else if (mode === 'Difference') {
            const first = context.getImageData(0, 0, size.width, size.height);
            context.fillRect(0, 0, size.width, size.height);
            if (b) context.drawImage(b, 0, 0);
            const second = context.getImageData(0, 0, size.width, size.height);
            let changed = 0;
            for (let i = 0; i < first.data.length; i += 4) {
                const diff = Math.max(
                    Math.abs(first.data[i] - second.data[i]),
                    Math.abs(first.data[i + 1] - second.data[i + 1]),
                    Math.abs(first.data[i + 2] - second.data[i + 2]),
                );
                if (diff > 18) changed++;
                first.data[i] = 255;
                first.data[i + 1] = 255 - diff;
                first.data[i + 2] = 255 - diff * 0.65;
            }
            context.putImageData(first, 0, 0);
            return {
                blob: await encodeCanvas(canvas, PNG),
                percentage: (100 * changed) / (size.width * size.height),
            };
        }
        return { blob: await encodeCanvas(canvas, PNG) };
    } finally {
        a?.close();
        b?.close();
        canvas.width = 0;
    }
}

export async function renderComparison(
    documents: PDFDocumentProxy[],
    index: number,
    mode: PdfCompareMode,
    strength: number,
) {
    const raws = await Promise.all([
        getPage(documents[0], index, 96, 1150),
        getPage(documents[1], index, 96, 1150),
    ]);
    if (mode === 'Blink') {
        const difference = await comparePdfPages(raws[0], raws[1], 'Difference', 50);
        const blank = canvasAt(256, 320);
        blank.context.fillStyle = 'white';
        blank.context.fillRect(0, 0, 256, 320);
        const empty = await encodeCanvas(blank.canvas, PNG);
        return {
            main: raws[0] ?? empty,
            second: raws[1] ?? empty,
            percentage: difference.percentage,
        };
    }
    const result = await comparePdfPages(raws[0], raws[1], mode, strength);
    const diff =
        mode === 'Difference' ? result : await comparePdfPages(raws[0], raws[1], 'Difference', 50);
    return { main: result.blob, percentage: diff.percentage };
}

export async function scorePages(docs: PDFDocumentProxy[], signal: AbortSignal) {
    const pages = Math.max(...docs.map((doc) => doc.numPages));
    if (pages > 100) throw new Error('Score documents with up to 100 pages.');
    const result = [];
    for (let i = 0; i < pages; i++) {
        signal.throwIfAborted();
        if (i >= docs[0].numPages || i >= docs[1].numPages) {
            result.push(100);
            continue;
        }
        const [left, right] = await Promise.all([
            getPage(docs[0], i, 36, 380),
            getPage(docs[1], i, 36, 380),
        ]);
        result.push((await comparePdfPages(left, right, 'Difference', 50)).percentage ?? 0);
    }
    return result;
}

export async function captureRegion(
    doc: PDFDocumentProxy,
    index: number,
    region: Region,
    dpi: number,
) {
    const viewport = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
    const scale = Math.min(dpi / 72, 5000 / Math.max(viewport.width, viewport.height));
    const bitmap = await createImageBitmap(await renderPdfPage(doc, index, 'png', 72 * scale));
    const x = Math.floor(region.x * bitmap.width),
        y = Math.floor(region.y * bitmap.height);
    const w = Math.max(1, Math.min(bitmap.width - x, Math.ceil(region.width * bitmap.width)));
    const h = Math.max(1, Math.min(bitmap.height - y, Math.ceil(region.height * bitmap.height)));
    const frame = canvasAt(w, h);
    try {
        frame.context.drawImage(bitmap, x, y, w, h, 0, 0, w, h);
        return new File(
            [await encodeCanvas(frame.canvas, PNG)],
            'page-' + (index + 1) + '-capture.png',
            { type: PNG },
        );
    } finally {
        bitmap.close();
        frame.canvas.width = 0;
    }
}
