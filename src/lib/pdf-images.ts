import type { PDFPageProxy } from 'pdfjs-dist';

import { byteLabel } from '@/lib/text-counts';
import { openPdf, pdfMessage } from '@/lib/pdf-view';
import type { ZipFile } from '@/lib/zip';

export const PDF_IMAGES_MAX_BYTES = 80 * 1024 ** 2;
export const PDF_IMAGES_MAX_PAGES = 250;

export type PdfImagesFound = { pages: number; images: number[] };
export type PdfImagesProblem = { title: string; detail: string };

type Decoded = {
    width: number;
    height: number;
    bitmap?: ImageBitmap;
    data?: Uint8ClampedArray;
    kind?: number;
};

type Paint = { name?: string; inline?: Decoded };

export class PdfImagesError extends Error {
    constructor(
        readonly title: string,
        readonly detail: string,
    ) {
        super(detail);
    }
}

async function pdfOps() {
    const { OPS, ImageKind } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    return { OPS, ImageKind };
}

async function openChecked(file: Blob) {
    if (file.size > PDF_IMAGES_MAX_BYTES)
        throw new PdfImagesError(
            'PDF too large',
            `This PDF is ${byteLabel(file.size)}. Extract images reads PDFs up to 80 MB.`,
        );
    const doc = await openPdf(file);
    if (doc.numPages > PDF_IMAGES_MAX_PAGES)
        throw new PdfImagesError(
            'Too many pages',
            `This PDF has ${doc.numPages} pages. Extract images reads up to 250 pages.`,
        );
    return doc;
}

export function paintsOf(fnArray: number[], argsArray: unknown[][], paint: number, inline: number) {
    const seen = new Set<string>();
    const paints: Paint[] = [];
    fnArray.forEach((fn, index) => {
        const first = argsArray[index]?.[0];
        if (fn === paint && typeof first === 'string' && !seen.has(first)) {
            seen.add(first);
            paints.push({ name: first });
        } else if (fn === inline && first && typeof first === 'object')
            paints.push({ inline: first as Decoded });
    });
    return paints;
}

console.assert(
    paintsOf([1, 1, 2, 3], [['a'], ['a'], [{ width: 1, height: 1 }], ['b']], 1, 2).length === 2 &&
        paintsOf([1, 1], [['a'], ['b']], 1, 2).length === 2,
    'an image drawn twice on a page counts once',
);

async function pagePaints(page: PDFPageProxy) {
    const { OPS } = await pdfOps();
    const list = await page.getOperatorList();
    return paintsOf(
        list.fnArray,
        list.argsArray as unknown[][],
        OPS.paintImageXObject,
        OPS.paintInlineImageXObject,
    );
}

export function problemOf(error: unknown): PdfImagesProblem {
    return error instanceof PdfImagesError
        ? { title: error.title, detail: error.detail }
        : pdfMessage(error);
}

export async function findPdfImages(file: Blob): Promise<PdfImagesFound> {
    const doc = await openChecked(file);
    const images: number[] = [];
    for (let number = 1; number <= doc.numPages; number++)
        images.push((await pagePaints(await doc.getPage(number))).length);
    return { pages: doc.numPages, images };
}

function objectOf(page: PDFPageProxy, name: string) {
    const store = name.startsWith('g_') ? page.commonObjs : page.objs;
    return new Promise<Decoded>((resolve) => {
        store.get(name, resolve);
    });
}

export function rgbaOf(image: Decoded, kinds: { GRAYSCALE_1BPP: number; RGB_24BPP: number }) {
    const { width, height, data } = image;
    const out = new Uint8ClampedArray(width * height * 4);
    if (!data) return out;
    if (image.kind === kinds.GRAYSCALE_1BPP) {
        const stride = Math.ceil(width / 8);
        for (let y = 0; y < height; y++)
            for (let x = 0; x < width; x++) {
                const on = ((data[y * stride + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1;
                out.fill(on ? 255 : 0, (y * width + x) * 4, (y * width + x) * 4 + 3);
                out[(y * width + x) * 4 + 3] = 255;
            }
    } else if (image.kind === kinds.RGB_24BPP)
        for (let at = 0; at < width * height; at++) {
            out[at * 4] = data[at * 3] ?? 0;
            out[at * 4 + 1] = data[at * 3 + 1] ?? 0;
            out[at * 4 + 2] = data[at * 3 + 2] ?? 0;
            out[at * 4 + 3] = 255;
        }
    else out.set(data.subarray(0, out.length));
    return out;
}

console.assert(
    rgbaOf(
        { width: 2, height: 1, kind: 1, data: new Uint8ClampedArray([0b1000_0000]) },
        { GRAYSCALE_1BPP: 1, RGB_24BPP: 2 },
    ).join() === '255,255,255,255,0,0,0,255' &&
        rgbaOf(
            { width: 1, height: 1, kind: 2, data: new Uint8ClampedArray([1, 2, 3]) },
            { GRAYSCALE_1BPP: 1, RGB_24BPP: 2 },
        ).join() === '1,2,3,255',
    'decoded PDF images become RGBA',
);

async function pngOf(image: Decoded) {
    const { ImageKind } = await pdfOps();
    const canvas = new OffscreenCanvas(Math.max(1, image.width), Math.max(1, image.height));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    if (image.bitmap) context.drawImage(image.bitmap, 0, 0);
    else
        context.putImageData(
            new ImageData(rgbaOf(image, ImageKind), image.width, image.height),
            0,
            0,
        );
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return new Uint8Array(await blob.arrayBuffer());
}

export async function extractPdfImages(
    file: Blob,
    signal: AbortSignal,
    progress?: (done: number, total: number) => void,
): Promise<ZipFile[]> {
    const doc = await openChecked(file);
    const files: ZipFile[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
        signal.throwIfAborted();
        const page = await doc.getPage(number);
        const paints = await pagePaints(page);
        for (const [index, paint] of paints.entries()) {
            const image =
                paint.inline ?? (paint.name ? await objectOf(page, paint.name) : undefined);
            if (image?.width && image.height)
                files.push({
                    name: `page-${number}-image-${index + 1}.png`,
                    data: await pngOf(image),
                });
        }
        progress?.(number, doc.numPages);
    }
    return files;
}
