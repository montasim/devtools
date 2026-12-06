import { degrees, PDFDocument, type PDFImage } from 'pdf-lib';

import { readPicture, render } from '@/features/image/image';

export const PDF_MAX_BYTES = 100 * 1024 * 1024;
export const PDF_MAX_PAGES = 250;

export type PdfSource =
    | { kind: 'pdf'; id: string; name: string; size: number; doc: PDFDocument }
    | { kind: 'image'; id: string; name: string; size: number; png: ArrayBuffer };

export interface PdfPage {
    id: string;
    source: PdfSource;
    index: number;
    turn: number;
    selected: boolean;
}

export async function readPdfSource(file: File): Promise<PdfSource> {
    if (file.size > PDF_MAX_BYTES) throw new Error('The file exceeds 100 MB.');
    const header = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
    const fields = { id: crypto.randomUUID(), name: file.name, size: file.size };
    if (header.includes('%PDF-')) {
        let doc: PDFDocument;
        try {
            doc = await PDFDocument.load(await file.arrayBuffer(), {
                ignoreEncryption: true,
                updateMetadata: false,
            });
        } catch {
            throw new Error('This PDF could not be read.');
        }
        if (doc.isEncrypted) throw new Error('Open an unencrypted copy of this PDF.');
        if (!doc.getPageCount()) throw new Error('This PDF contains no pages.');
        return { ...fields, kind: 'pdf', doc };
    }
    if (!file.type.startsWith('image/')) throw new Error('Choose a PDF or image file.');
    const pic = await readPicture(file);
    try {
        const png = await render(pic.bitmap, pic.width, pic.height, 'image/png');
        return { ...fields, kind: 'image', png: await png.arrayBuffer() };
    } finally {
        pic.bitmap.close();
        URL.revokeObjectURL(pic.url);
    }
}

export function pdfPages(source: PdfSource): PdfPage[] {
    const count = source.kind === 'pdf' ? source.doc.getPageCount() : 1;
    return Array.from({ length: count }, (_, index) => ({
        id: source.id + '-' + index,
        source,
        index,
        selected: true,
        turn: 0,
    }));
}

/** Copy original PDF pages as PDF objects so text and vector graphics stay intact. */
export async function buildPdf(pages: readonly PdfPage[]) {
    if (!pages.length) throw new Error('Select at least one page.');
    const doc = await PDFDocument.create({ updateMetadata: false });
    const images = new Map<string, PDFImage>();
    for (const { source, index, turn } of pages) {
        if (source.kind === 'pdf') {
            const [page] = await doc.copyPages(source.doc, [index]);
            page.setRotation(degrees((page.getRotation().angle + turn * 90) % 360));
            doc.addPage(page);
        } else {
            let image = images.get(source.id);
            if (!image) {
                image = await doc.embedPng(source.png);
                images.set(source.id, image);
            }
            const { width, height } = image.scale(0.75);
            const page = doc.addPage([width, height]);
            page.drawImage(image, { x: 0, y: 0, width, height });
            page.setRotation(degrees(turn * 90));
        }
    }
    return doc.save();
}
