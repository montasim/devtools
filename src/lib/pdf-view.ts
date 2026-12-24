import type { PDFDocumentProxy } from 'pdfjs-dist';

export type PdfDocument = PDFDocumentProxy;

const KEPT = 16;
const opened = new Map<Blob, { doc: Promise<PdfDocument>; close: () => void }>();

async function pdfjs() {
    const [pdf, worker] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    return pdf;
}

export function openPdf(file: Blob) {
    const kept = opened.get(file);
    if (kept) return kept.doc;
    let close: () => unknown = () => undefined;
    const doc = pdfjs().then(async (pdf) => {
        const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
        close = () => void task.destroy();
        return task.promise;
    });
    opened.set(file, { doc, close: () => close() });
    doc.catch(() => opened.delete(file));
    const oldest = opened.keys().next().value;
    if (opened.size > KEPT && oldest) {
        opened.get(oldest)?.close();
        opened.delete(oldest);
    }
    return doc;
}

export async function pdfPageSize(doc: PdfDocument, number: number) {
    const viewport = (await doc.getPage(number)).getViewport({ scale: 1 });
    return { width: viewport.width, height: viewport.height };
}

export function drawPdfPage(
    doc: PdfDocument,
    number: number,
    width: number,
    ratio = 1,
    print = false,
) {
    let cancel: () => unknown = () => undefined;
    const promise = doc.getPage(number).then((page) => {
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (width / base.width) * ratio });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const task = page.render({ canvas, viewport, intent: print ? 'print' : 'display' });
        cancel = () => task.cancel();
        return task.promise.then(() => canvas);
    });
    return {
        promise,
        cancel: () => {
            cancel();
        },
    };
}

export function pdfMessage(error: unknown) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException')
        return {
            title: 'This PDF needs a password',
            detail: 'It is locked. Remove the password in the app that made it, then open the new copy.',
        };
    return {
        title: 'This PDF can’t be opened',
        detail: 'The file is damaged or isn’t a PDF. Save it again and open the new copy.',
    };
}

const PAPERS: [string, number, number][] = [
    ['A4', 595, 842],
    ['Letter', 612, 792],
    ['Legal', 612, 1008],
    ['A3', 842, 1191],
    ['A5', 420, 595],
];

export function paperName(width: number, height: number) {
    const short = Math.min(width, height);
    const long = Math.max(width, height);
    const paper = PAPERS.find(([, w, h]) => Math.abs(w - short) < 4 && Math.abs(h - long) < 4);
    const turn = width > height ? 'landscape' : 'portrait';
    const mm = (points: number) => Math.round((points / 72) * 25.4);
    return paper ? `${paper[0]} · ${turn}` : `${mm(width)} × ${mm(height)} mm`;
}

export function changedShare(a: Uint8ClampedArray, b: Uint8ClampedArray) {
    const pixels = Math.max(a.length, b.length) / 4;
    if (!pixels) return 0;
    let changed = 0;
    for (let at = 0; at < pixels * 4; at += 4) {
        const differs =
            at >= a.length ||
            at >= b.length ||
            Math.abs(a[at] - b[at]) > 32 ||
            Math.abs(a[at + 1] - b[at + 1]) > 32 ||
            Math.abs(a[at + 2] - b[at + 2]) > 32;
        if (differs) changed += 1;
    }
    return changed / pixels;
}

const SAMPLE_WIDTH = 160;

async function pagePixels(doc: PdfDocument, number: number, height: number) {
    const canvas = await drawPdfPage(doc, number, SAMPLE_WIDTH).promise;
    const sample = document.createElement('canvas');
    sample.width = SAMPLE_WIDTH;
    sample.height = height;
    const context = sample.getContext('2d', { willReadFrequently: true });
    if (!context) return new Uint8ClampedArray();
    context.fillStyle = '#fff';
    context.fillRect(0, 0, SAMPLE_WIDTH, height);
    context.drawImage(canvas, 0, 0, SAMPLE_WIDTH, (canvas.height / canvas.width) * SAMPLE_WIDTH);
    return context.getImageData(0, 0, SAMPLE_WIDTH, height).data;
}

export async function comparePdfPages(first: PdfDocument, second: PdfDocument) {
    const shares: number[] = [];
    for (let number = 1; number <= Math.max(first.numPages, second.numPages); number += 1) {
        if (number > first.numPages || number > second.numPages) {
            shares.push(1);
            continue;
        }
        const height = Math.round(SAMPLE_WIDTH * 1.5);
        const [a, b] = await Promise.all([
            pagePixels(first, number, height),
            pagePixels(second, number, height),
        ]);
        shares.push(changedShare(a, b));
    }
    return shares;
}

export function changedText(share: number | undefined) {
    if (share === undefined) return '';
    if (!share) return 'No change on this page';
    return `${Math.max(0.1, Math.round(share * 1000) / 10)}% of pixels changed`;
}

console.assert(paperName(595.28, 841.89) === 'A4 · portrait', 'A4 portrait');
console.assert(paperName(792, 612) === 'Letter · landscape', 'Letter landscape');
console.assert(paperName(283.46, 283.46) === '100 × 100 mm', 'other sizes in mm');
console.assert(
    changedShare(new Uint8ClampedArray([0, 0, 0, 255, 9, 9, 9, 255]), new Uint8ClampedArray(8)) ===
        0,
    'small differences are ignored',
);
console.assert(
    changedShare(
        new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]),
        new Uint8ClampedArray(8),
    ) === 0.5,
    'half the pixels changed',
);
console.assert(changedText(0.0612) === '6.1% of pixels changed', 'changed text');
