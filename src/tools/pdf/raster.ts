import { drawPdfPage, openPdf, pdfMessage, pdfPageSize, type PdfDocument } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { ToolError, type RunContext } from '@/tools/define';
import type { Area, Options } from '@/tools/images/options';
import { changeText, count } from '@/tools/images/report';
import { pageIndices } from '@/tools/pdf/layout';
import type { PageBox, PdfEngine } from '@/tools/pdf/pages';
import { pdfMade, stemOf, type PdfMade } from '@/tools/pdf/report';

const MAX_SIDE = 8000;
const MAX_TOTAL = 400 * 1024 ** 2;

export async function readPdf(files: File[]) {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to work on.');
    const doc = await openPdf(file).catch((error: unknown): never => {
        const { title, detail } = pdfMessage(error);
        throw new ToolError(title, detail);
    });
    return { file, doc };
}

export const canvasBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
    new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (blob) =>
                blob && blob.type === type
                    ? resolve(blob)
                    : reject(
                          new ToolError(
                              'The page image could not be saved',
                              'It may be too large, or this browser can’t write the format. Try a lower resolution or PNG.',
                          ),
                      ),
            type,
            quality,
        ),
    );

export async function drawAt(doc: PdfDocument, number: number, dpi: number) {
    const { width, height } = await pdfPageSize(doc, number);
    const scale = Math.min(dpi / 72, MAX_SIDE / Math.max(width, height));
    const canvas = await drawPdfPage(doc, number, Math.max(1, Math.round(width * scale)), 1, true)
        .promise;
    return { canvas, width, height };
}

const TYPES: Record<string, [string, string]> = {
    'pdf-to-jpg': ['image/jpeg', 'jpg'],
    'pdf-to-png': ['image/png', 'png'],
    'pdf-to-webp': ['image/webp', 'webp'],
};

export const pageImages =
    (id: string): PdfEngine =>
    async (files, o, context) => {
        const { file, doc } = await readPdf(files);
        const [type, extension] = TYPES[id] ?? ['image/png', 'png'];
        const digits = String(doc.numPages).length;
        const picked = pageIndices(o.s('range'), doc.numPages);
        const made: PdfMade[] = [];
        let bytes = 0;
        for (const [at, index] of picked.entries()) {
            context.signal.throwIfAborted();
            const { canvas } = await drawAt(doc, index + 1, o.n('dpi'));
            const blob = await canvasBlob(canvas, type, (o.n('quality') || 90) / 100);
            const { width, height } = canvas;
            canvas.width = 0;
            bytes += blob.size;
            if (bytes > MAX_TOTAL) throw tooBig();
            made.push({
                name: `${stemOf(file.name)}-page-${String(index + 1).padStart(digits, '0')}.${extension}`,
                blob,
                width,
                height,
            });
            context.progress(at + 1, picked.length);
        }
        return {
            files: made,
            base: `${stemOf(file.name)}-${extension}`,
            status: [
                count(
                    made.length,
                    `${extension === 'webp' ? 'WebP' : extension.toUpperCase()} image`,
                ),
                byteLabel(bytes),
            ],
            tone: 'success',
            sections: [],
        };
    };

const tooBig = () =>
    new ToolError('The result is too large', 'Use a lower image resolution, or fewer pages.');

export function toGray(data: Uint8ClampedArray, cut?: number) {
    for (let at = 0; at < data.length; at += 4) {
        const light =
            0.2126 * (data[at] ?? 0) + 0.7152 * (data[at + 1] ?? 0) + 0.0722 * (data[at + 2] ?? 0);
        const shown = cut === undefined ? light : light < cut ? 0 : 255;
        data[at] = shown;
        data[at + 1] = shown;
        data[at + 2] = shown;
    }
}

export const flatPages =
    (always: boolean): PdfEngine =>
    async (files, o, context) => {
        const tone = o.s(always ? 'tone' : 'colors');
        const gray = always || (tone !== '' && tone !== 'Color');
        const { file, doc } = await readPdf(files);
        const { PDFDocument } = await import('pdf-lib');
        const sharp = gray && tone === 'Black & white';
        const jpeg = !sharp && (always || o.s('format') !== 'PNG');
        const target = await PDFDocument.create();
        let bytes = 0;
        for (let number = 1; number <= doc.numPages; number++) {
            context.signal.throwIfAborted();
            const { canvas, width, height } = await drawAt(doc, number, o.n('dpi'));
            const pen = gray ? canvas.getContext('2d') : null;
            if (pen) {
                const pixels = pen.getImageData(0, 0, canvas.width, canvas.height);
                toGray(
                    pixels.data,
                    sharp ? ((always ? o.n('threshold') : 60) / 100) * 255 : undefined,
                );
                pen.putImageData(pixels, 0, 0);
            }
            const blob = await canvasBlob(
                canvas,
                jpeg ? 'image/jpeg' : 'image/png',
                always ? 0.88 : o.n('quality') / 100,
            );
            canvas.width = 0;
            bytes += blob.size;
            if (bytes > MAX_TOTAL) throw tooBig();
            const data = await blob.arrayBuffer();
            const image = jpeg ? await target.embedJpg(data) : await target.embedPng(data);
            target.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
            context.progress(number, doc.numPages);
        }
        const suffix = gray ? (sharp ? 'black-and-white' : 'grayscale') : 'images';
        const made = pdfMade(await target.save(), `${stemOf(file.name)}-${suffix}`, doc.numPages);
        return {
            files: [made],
            status: [
                `${count(doc.numPages, 'page')} redrawn as ${gray ? suffix.replaceAll('-', ' ') : 'images'}`,
                changeText(file.size, made.blob.size),
            ],
            tone: 'success',
            sections: [
                {
                    title: 'Good to know',
                    facts: [['Text', 'It can no longer be selected or searched: pages are images']],
                },
            ],
        };
    };

const INK_DPI = 54;

export async function inkBoxes(
    doc: PdfDocument,
    picked: number[],
    context: RunContext,
    room = 6,
): Promise<Record<number, PageBox | null>> {
    const boxes: Record<number, PageBox | null> = {};
    for (const [at, index] of picked.entries()) {
        context.signal.throwIfAborted();
        const { canvas, width, height } = await drawAt(doc, index + 1, INK_DPI);
        const { width: w, height: h } = canvas;
        const data = canvas.getContext('2d')?.getImageData(0, 0, w, h).data;
        boxes[index] = data ? inkIn(data, w, h, room / width, room / height) : null;
        canvas.width = 0;
        context.progress(at + 1, picked.length);
    }
    return boxes;
}

export function inkIn(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    roomX = 0,
    roomY = 0,
): PageBox | null {
    let left = width;
    let right = -1;
    let top = height;
    let bottom = -1;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4;
            if (Math.min(data[at] ?? 255, data[at + 1] ?? 255, data[at + 2] ?? 255) > 244) continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    if (right < 0) return null;
    return {
        left: Math.max(0, left / width - roomX),
        right: Math.max(0, (width - 1 - right) / width - roomX),
        top: Math.max(0, top / height - roomY),
        bottom: Math.max(0, (height - 1 - bottom) / height - roomY),
    };
}

export const screenshot: PdfEngine = async (files, o) => {
    const { file, doc } = await readPdf(files);
    const page = Math.min(doc.numPages, Math.max(1, Math.round(o.n('page') || 1)));
    const { canvas } = await drawAt(doc, page, o.n('dpi'));
    const [area] = o.areas;
    const shot = area ? cutOut(canvas, area) : canvas;
    const blob = await canvasBlob(shot, 'image/png');
    return {
        files: [
            {
                name: `${stemOf(file.name)}-page-${page}${area ? '-area' : ''}.png`,
                blob,
                width: shot.width,
                height: shot.height,
            },
        ],
        status: [
            `${area ? 'An area of page' : 'Page'} ${page} of ${doc.numPages}`,
            `${shot.width} × ${shot.height} px, ${byteLabel(blob.size)}`,
        ],
        tone: 'success',
        sections: [],
    };
};

function cutOut(canvas: HTMLCanvasElement, area: Area) {
    const x = Math.floor(area.x * canvas.width);
    const y = Math.floor(area.y * canvas.height);
    const cut = document.createElement('canvas');
    cut.width = Math.max(1, Math.min(canvas.width - x, Math.round(area.width * canvas.width)));
    cut.height = Math.max(1, Math.min(canvas.height - y, Math.round(area.height * canvas.height)));
    cut.getContext('2d')?.drawImage(canvas, -x, -y);
    return cut;
}

const COVER_DPI = 150;
const covered = new WeakMap<PdfDocument, Map<string, Uint8Array>>();

export async function coverAreas(
    file: File,
    areas: Record<number, Area[]>,
    context: RunContext,
): Promise<Uint8Array> {
    const { doc } = await readPdf([file]);
    const { PDFDocument } = await import('pdf-lib');
    const kept = covered.get(doc) ?? new Map<string, Uint8Array>();
    covered.set(doc, kept);
    const target = await PDFDocument.create();
    for (let number = 1; number <= doc.numPages; number++) {
        context.signal.throwIfAborted();
        const { width, height } = await pdfPageSize(doc, number);
        const marks = areas[number - 1] ?? [];
        const key = `${number}:${JSON.stringify(marks)}`;
        let data = kept.get(key);
        if (!data) {
            const { canvas } = await drawAt(doc, number, COVER_DPI);
            const pen = canvas.getContext('2d');
            if (!pen) throw new ToolError('This browser can’t draw pages', 'Use a newer browser.');
            pen.setTransform(1, 0, 0, 1, 0, 0);
            pen.globalAlpha = 1;
            pen.globalCompositeOperation = 'source-over';
            pen.fillStyle = '#000';
            for (const area of marks)
                pen.fillRect(
                    Math.floor(area.x * canvas.width),
                    Math.floor(area.y * canvas.height),
                    Math.ceil(area.width * canvas.width) + 1,
                    Math.ceil(area.height * canvas.height) + 1,
                );
            const blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
            canvas.width = 0;
            data = new Uint8Array(await blob.arrayBuffer());
            kept.set(key, data);
        }
        const image = await target.embedJpg(data);
        target.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
        context.progress(number, doc.numPages);
    }
    return target.save();
}

export const attachments: PdfEngine = async (files, _o, context) => {
    const { file, doc } = await readPdf(files);
    const { safeArchivePath, uniquePaths } = await import('@/lib/archive');
    const found = [...((await doc.getAttachments()) ?? new Map<string, never>())];
    const names = uniquePaths(
        found.map(([, { filename }], index) => {
            const leaf = String(filename ?? '')
                .replaceAll('\\', '/')
                .split('/')
                .at(-1);
            return leaf && safeArchivePath(leaf) ? leaf : `attachment-${index + 1}`;
        }),
    );
    const made: PdfMade[] = [];
    for (const [index, [id, { content }]] of found.entries()) {
        context.signal.throwIfAborted();
        const bytes = content ?? (await doc.getAttachmentContent(id));
        made.push({
            name: names[index] ?? `attachment-${index + 1}`,
            blob: new Blob([Uint8Array.from(bytes ?? [])], { type: 'application/octet-stream' }),
        });
    }
    return {
        files: made,
        base: `${stemOf(file.name)}-attachments`,
        status: [
            made.length ? `${count(made.length, 'file')} attached` : 'Nothing is attached',
            count(doc.numPages, 'page'),
        ],
        tone: made.length ? 'success' : 'muted',
        sections: [],
        table: {
            title: 'Attached files',
            stats: [
                ['Files', String(made.length)],
                ['Together', byteLabel(made.reduce((sum, one) => sum + one.blob.size, 0))],
            ],
            columns: ['File', 'Size'],
            rows: made.map((one) => [one.name, byteLabel(one.blob.size)]),
        },
    };
};

export const cropOptions = async (files: File[], o: Options, context: RunContext) => {
    if (o.s('method') !== 'Detect white space') return o.values;
    const { doc } = await readPdf(files);
    return {
        ...o.values,
        boxes: await inkBoxes(doc, pageIndices(o.s('range'), doc.numPages), context, o.n('keep')),
    };
};

const probe = new Uint8ClampedArray(4 * 4 * 4).fill(255);
probe.set([0, 0, 0], (1 * 4 + 2) * 4);
console.assert(
    JSON.stringify(inkIn(probe, 4, 4)) ===
        JSON.stringify({ left: 0.5, right: 0.25, top: 0.25, bottom: 0.5 }),
    'white space around the ink is measured',
);
