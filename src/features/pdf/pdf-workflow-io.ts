import { PDFDocument } from 'pdf-lib';

import { sizeLabel, zip } from '@/features/image/image';
import { PDF_MAX_BYTES } from './limits';

export interface PdfReportRow {
    label: string;
    value: string;
}
export interface PdfOutput {
    summary: string;
    files?: File[];
    rows?: PdfReportRow[];
    preview?: File;
    print?: string;
    /** Text results (Markdown) shown in the result panel and offered by Copy. */
    text?: string;
    empty?: boolean;
    /** Scanned pages (no text layer) left unread. */
    scans?: number;
}
export const pdfFile = (bytes: Uint8Array, name: string) =>
    new File([Uint8Array.from(bytes)], name + '.pdf', { type: 'application/pdf' });
export const textFile = (content: string, name: string, mime = 'text/plain') =>
    new File([content], name, { type: mime });

export async function archiveFiles(files: File[], name: string) {
    if (files.reduce((sum, file) => sum + file.size, 0) > PDF_MAX_BYTES * 2)
        throw new Error('The export exceeds 200 MB. Use fewer pages or lower the resolution.');
    const entries = [];
    for (const file of files)
        entries.push({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) });
    return new File([await zip(entries)], name + '.zip', { type: 'application/zip' });
}

export async function openEditable(file: File, password = '') {
    const bytes = await file.arrayBuffer();
    let doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    if (doc.isEncrypted) {
        const engine = await qpdfModule();
        doc = await PDFDocument.load(
            (await engine.decrypt(new Uint8Array(bytes), password)).bytes,
            { updateMetadata: false },
        );
    }
    if (!doc.getPageCount()) throw new Error('This PDF contains no pages.');
    return doc;
}

export async function qpdfModule() {
    const [module, { default: wasm }] = await Promise.all([
        import('@arshad-shah/qpdf-wasm'),
        import('@arshad-shah/qpdf-wasm/qpdf.wasm?url'),
    ]);
    module.configure({ wasmUrl: new URL(wasm, self.location.href) });
    return module;
}

export const sizeChange = (before: number, after: number) =>
    sizeLabel(before) + ' → ' + sizeLabel(after);
