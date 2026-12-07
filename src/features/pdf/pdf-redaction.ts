import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { coverRegions, regionBetween, type Region } from '@/features/security/file-redaction';

export async function findPdfRegions(page: PDFPageProxy, needle: string): Promise<Region[]> {
    const { items } = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1 });
    const search = needle.toLocaleLowerCase();
    return items.flatMap((item) => {
        if (!('str' in item) || !item.str.toLocaleLowerCase().includes(search)) return [];
        const [a, b, c, d, x, y] = item.transform;
        const advance = Math.hypot(a, b);
        const ascent = Math.hypot(c, d);
        if (!advance || !ascent || !Number.isFinite(item.width))
            throw new Error('A match could not be located. Mark it manually on the page.');
        const points = [0, item.width].flatMap((offset) =>
            [-0.4, 1.4].map((vertical) =>
                viewport.convertToViewportPoint(
                    x + (a / advance) * offset + c * vertical,
                    y + (b / advance) * offset + d * vertical,
                ),
            ),
        );
        const xValues = points.map((point) => point[0] / viewport.width);
        const yValues = points.map((point) => point[1] / viewport.height);
        return [
            regionBetween(
                Math.min(...xValues) - 0.004,
                Math.min(...yValues) - 0.004,
                Math.max(...xValues) + 0.004,
                Math.max(...yValues) + 0.004,
            ),
        ];
    });
}

export async function flattenRedactedPdf(
    source: PDFDocumentProxy,
    regions: Record<number, Region[]>,
) {
    if (source.numPages > 100) throw new Error('Redact PDFs with at most 100 pages at a time.');
    const { PDFDocument } = await import('pdf-lib');
    const output = await PDFDocument.create();
    for (let index = 1; index <= source.numPages; index++) {
        const page = await source.getPage(index);
        const size = page.getViewport({ scale: 1 });
        const scale = Math.min(2, 2500 / Math.max(size.width, size.height));
        const viewport = page.getViewport({ scale });
        const { canvas, context } = canvasAt(Math.ceil(viewport.width), Math.ceil(viewport.height));
        try {
            await page.render({ canvas, viewport, background: '#ffffff', annotationMode: 0 })
                .promise;
            coverRegions(context, regions[index] ?? []);
            const image = await output.embedPng(
                await (await encodeCanvas(canvas, 'image/png')).arrayBuffer(),
            );
            output
                .addPage([size.width, size.height])
                .drawImage(image, { x: 0, y: 0, width: size.width, height: size.height });
        } finally {
            canvas.width = 0;
            page.cleanup();
        }
    }
    return output.save();
}
