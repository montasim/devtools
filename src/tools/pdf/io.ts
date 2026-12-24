import type { PDFDocument } from 'pdf-lib';

import { ToolError } from '@/tools/define';

export const PDF_MAX_PAGES = 1000;
export const PDF_MAX_BYTES = 200 * 1024 ** 2;

export async function qpdf() {
    const [engine, { default: wasm }] = await Promise.all([
        import('@arshad-shah/qpdf-wasm'),
        import('@arshad-shah/qpdf-wasm/qpdf.wasm?url'),
    ]);
    engine.configure({ wasmUrl: new URL(wasm, self.location.href) });
    return engine;
}

export const LOCKED = 'This PDF needs a password';

export function damaged(name: string): ToolError {
    return new ToolError(
        'This PDF can’t be opened',
        `${name} is damaged or isn’t a PDF. Save it again and open the new copy.`,
    );
}

export async function pdfProblem(error: unknown, name: string): Promise<Error> {
    if (error instanceof ToolError || (error instanceof Error && error.name === 'AbortError'))
        return error;
    const { QpdfError } = await qpdf();
    if (error instanceof QpdfError && error.code === 'WRONG_PASSWORD')
        return new ToolError(LOCKED, `The password for ${name} is missing or wrong.`);
    return damaged(name);
}

export async function bytesOf(file: File) {
    if (file.size > PDF_MAX_BYTES)
        throw new ToolError('This PDF is too large', 'PDF tools open files up to 200 MB.');
    return new Uint8Array(await file.arrayBuffer());
}

export async function openBytes(file: File, password = '') {
    const bytes = await bytesOf(file);
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: true,
        updateMetadata: false,
    }).catch(() => undefined);
    if (doc && !doc.isEncrypted) return { bytes, doc };
    try {
        const engine = await qpdf();
        const open = (await engine.decrypt(bytes, password)).bytes;
        return { bytes: open, doc: await PDFDocument.load(open, { updateMetadata: false }) };
    } catch (error) {
        throw await pdfProblem(error, file.name);
    }
}

export async function openEditable(file: File, password = ''): Promise<PDFDocument> {
    const { doc } = await openBytes(file, password);
    let pages = 0;
    try {
        pages = doc.getPageCount();
    } catch {
        throw damaged(file.name);
    }
    if (!pages) throw new ToolError('This PDF has no pages', `${file.name} is empty.`);
    if (pages > PDF_MAX_PAGES)
        throw new ToolError(
            'Too many pages',
            `${file.name} has ${pages} pages. PDF tools open up to ${PDF_MAX_PAGES}.`,
        );
    return doc;
}
