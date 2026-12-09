import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

const CMAPS = import.meta.glob('/node_modules/pdfjs-dist/cmaps/*.bcmap', {
    query: '?url',
    import: 'default',
});
const FONTS = import.meta.glob('/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', {
    query: '?url',
    import: 'default',
});
const WASM = import.meta.glob('/node_modules/pdfjs-dist/wasm/*.wasm', {
    query: '?url',
    import: 'default',
});

const bundledAssets = {
    cMapUrl: ['cmaps', CMAPS],
    standardFontDataUrl: ['standard_fonts', FONTS],
    wasmUrl: ['wasm', WASM],
} as const;

class PdfAssets {
    async fetch({ kind, filename }: { kind: keyof typeof bundledAssets; filename: string }) {
        const [directory, files] = bundledAssets[kind] ?? [];
        const asset = files?.['/node_modules/pdfjs-dist/' + directory + '/' + filename];
        if (!asset) throw new Error('An optional PDF rendering asset is unavailable.');
        const response = await fetch(String(await asset()));
        if (!response.ok) throw new Error('A PDF rendering asset could not load.');
        return new Uint8Array(await response.arrayBuffer());
    }
}

export async function openPdf(bytes: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
    const [pdf, worker] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    return pdf.getDocument({
        data: bytes,
        password,
        useWorkerFetch: false,
        BinaryDataFactory: PdfAssets,
        enableXfa: false,
    }).promise;
}

export async function renderPdfPage(
    doc: PDFDocumentProxy,
    index: number,
    format: 'png' | 'jpeg' | 'webp',
    dpi: number,
    maxSide = 5000,
    quality = 0.92,
    pixels?: (image: ImageData) => void,
): Promise<Blob> {
    const page = await doc.getPage(index + 1);
    const full = page.getViewport({ scale: 1 });
    const scale = Math.min(dpi / 72, maxSide / Math.max(full.width, full.height));
    const viewport = page.getViewport({ scale });
    const canvas = Object.assign(document.createElement('canvas'), {
        width: Math.max(1, Math.ceil(viewport.width)),
        height: Math.max(1, Math.ceil(viewport.height)),
    });
    try {
        await page.render({ canvas, viewport, background: '#ffffff' }).promise;
        if (pixels) {
            const context = canvas.getContext('2d')!;
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            pixels(image);
            context.putImageData(image, 0, 0);
        }
        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/' + format, quality),
        );
        if (!blob || blob.type !== 'image/' + format)
            throw new Error('The browser could not encode ' + format.toUpperCase() + ' images.');
        return blob;
    } finally {
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
    }
}
