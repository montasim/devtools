import { keptFile } from '@/lib/kept-file';
import { noteRun } from '@/lib/model-runs';
import { markModelUsed } from '@/lib/model-storage';
import { extractPdfImages } from '@/lib/pdf-images';
import { drawPdfPage, openPdf, pdfMessage, pdfPageSize } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { ToolError, type RunContext } from '@/tools/define';
import { FACE_FILE, FACE_MODEL } from '@/tools/images/model-needs';
import type { Area, Options } from '@/tools/images/options';
import { clamp } from '@/tools/images/pixels';
import { count, factsOf, sizeOf, type ImageResult, type MadeFile } from '@/tools/images/report';
import { openReader } from '@/tools/images/text-reader';

type Box = { originX: number; originY: number; width: number; height: number };
type Detector = {
    detect: (image: ImageBitmap) => { detections: { boundingBox?: Box }[] };
};

let detector: Promise<Detector> | undefined;

const starts = (at: number, text: string) => (bytes: Uint8Array) =>
    new TextDecoder().decode(bytes.subarray(at, at + text.length)) === text;

async function startDetector(progress?: RunContext['progress']): Promise<Detector> {
    const [{ FaceDetector }, loader, binary] = await Promise.all([
        import('@mediapipe/tasks-vision'),
        import('@mediapipe/tasks-vision/vision_wasm_internal.js?url'),
        import('@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'),
    ]);
    const engine = await keptFile(
        new URL(binary.default, location.href).href,
        starts(1, 'asm'),
        progress,
    );
    const model = await keptFile(FACE_FILE, starts(4, 'TFL3'));
    const engineUrl = URL.createObjectURL(new Blob([engine], { type: 'application/wasm' }));
    try {
        return await FaceDetector.createFromOptions(
            { wasmLoaderPath: loader.default, wasmBinaryPath: engineUrl },
            {
                baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
                runningMode: 'IMAGE',
                minDetectionConfidence: 0.5,
            },
        );
    } finally {
        URL.revokeObjectURL(engineUrl);
    }
}

export const loadFaceFinder = (progress?: RunContext['progress']) =>
    (detector ??= startDetector(progress)).catch((error: unknown) => {
        detector = undefined;
        throw error;
    });

export async function findFaces(image: Blob, place: string): Promise<Area[]> {
    const faces = await loadFaceFinder();
    markModelUsed(FACE_MODEL);
    const bitmap = await createImageBitmap(image);
    try {
        const started = performance.now();
        const { detections } = faces.detect(bitmap);
        void noteRun({ model: FACE_MODEL, place, ms: performance.now() - started });
        return detections.flatMap(({ boundingBox: box }) => {
            if (!box) return [];
            const left = clamp((box.originX - box.width * 0.2) / bitmap.width);
            const top = clamp((box.originY - box.height * 0.3) / bitmap.height);
            const right = clamp((box.originX + box.width * 1.2) / bitmap.width);
            const bottom = clamp((box.originY + box.height * 1.2) / bitmap.height);
            return [{ x: left, y: top, width: right - left, height: bottom - top }];
        });
    } finally {
        bitmap.close();
    }
}

export async function readText(image: MadeFile, context: RunContext): Promise<ImageResult> {
    const reader = await openReader(['English'], context, (share) => {
        context.progress(Math.round(share * 100), 100);
    });
    try {
        const data = await reader.read(image.blob);
        const text = data.text.trim();
        if (!text)
            throw new ToolError(
                'No text found',
                'The reader found no English text. Try a sharper picture, or crop to the text first.',
            );
        const words = text.split(/\s+/).length;
        const stem = image.name.replace(/\.[^.]+$/, '');
        const confidence = `${Math.round(data.confidence)}% sure`;
        return {
            files: [{ ...image, source: true }],
            shown: 'text',
            exact: true,
            texts: [
                {
                    label: 'Text (.txt)',
                    name: `${stem}.txt`,
                    type: 'text/plain',
                    content: text,
                },
            ],
            status: [count(words, 'word'), confidence],
            tone: data.confidence < 60 ? 'warning' : 'success',
            sections: [
                {
                    title: 'Text',
                    facts: [
                        ['Words', words.toLocaleString('en-US')],
                        ['Lines', String(text.split('\n').filter((line) => line.trim()).length)],
                        ['Reader', confidence],
                    ],
                },
            ],
        };
    } finally {
        reader.close();
    }
}

export const isSvg = (file: Blob & { name?: string }) =>
    file.type === 'image/svg+xml' || /\.svg$/i.test(file.name ?? '');

type SvgSize = { width: number; height: number; stretch?: boolean; background?: string };

const lengthOf = (text: string | null) => {
    const value = Number.parseFloat(text ?? '');
    return text && !text.trim().endsWith('%') && value > 0 ? value : undefined;
};

export function svgShape(root: Element) {
    const box = (root.getAttribute('viewBox') ?? '')
        .trim()
        .split(/[\s,]+/)
        .map(Number);
    const [, , boxWidth = 0, boxHeight = 0] = box;
    const width = lengthOf(root.getAttribute('width')) ?? (boxWidth || 300);
    const height =
        lengthOf(root.getAttribute('height')) ??
        (boxWidth && boxHeight ? (width * boxHeight) / boxWidth : 150);
    return { width, height, boxed: boxWidth > 0 && boxHeight > 0 };
}

export async function drawSvg(
    file: File,
    sizeFor: (width: number, height: number) => SvgSize,
): Promise<MadeFile> {
    const parsed = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
    const root = parsed.documentElement;
    if (root.localName !== 'svg' || parsed.querySelector('parsererror'))
        throw new ToolError(
            'This SVG can’t be read',
            'The code isn’t valid SVG. Check for a missing closing tag, and that it starts with <svg>.',
        );
    if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const shape = svgShape(root);
    const size = sizeFor(shape.width, shape.height);
    const width = Math.max(1, Math.round(size.width));
    const height = Math.max(1, Math.round(size.height));
    if (width > 16_384 || height > 16_384 || width * height > 100_000_000)
        throw new ToolError(
            'The image would be too large',
            `It would be ${sizeOf(width, height)} pixels. Use a smaller width or height.`,
        );
    if (!shape.boxed) root.setAttribute('viewBox', `0 0 ${shape.width} ${shape.height}`);
    if (size.stretch) root.setAttribute('preserveAspectRatio', 'none');
    root.setAttribute('width', String(width));
    root.setAttribute('height', String(height));
    const text = new XMLSerializer().serializeToString(parsed);
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => {
            throw new ToolError(
                'This SVG can’t be drawn',
                'The browser could not draw it. It may use features only its editor knows.',
            );
        });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const pen = canvas.getContext('2d');
        if (!pen) throw new ToolError('This browser can’t draw images', 'Use a newer browser.');
        if (size.background) {
            pen.fillStyle = size.background;
            pen.fillRect(0, 0, width, height);
        }
        pen.drawImage(image, 0, 0, width, height);
        const blob = await blobOf(canvas, 'image/png');
        return { name: file.name.replace(/\.[^.]*$/, '.png'), blob, width, height };
    } finally {
        URL.revokeObjectURL(url);
    }
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
    new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (blob) =>
                blob && blob.type === type
                    ? resolve(blob)
                    : reject(
                          new ToolError(
                              'The image could not be saved',
                              'It may be too large for this browser, or the format isn’t supported. Try PNG or a smaller size.',
                          ),
                      ),
            type,
            quality,
        ),
    );

export async function rasterised(file: File): Promise<File> {
    if (!isSvg(file)) return file;
    const drawn = await drawSvg(file, (width, height) => {
        const zoom = Math.max(1, 1024 / Math.max(width, height));
        return { width: width * zoom, height: height * zoom };
    });
    return new File([drawn.blob], file.name, {
        type: 'image/png',
        lastModified: file.lastModified,
    });
}

export async function svgToPng(files: File[], o: Options): Promise<ImageResult> {
    const made: MadeFile[] = [];
    for (const file of files) {
        if (!isSvg(file) && !(await file.slice(0, 2000).text()).includes('<svg'))
            throw new ToolError('This isn’t an SVG', `${file.name} is another kind of file.`);
        made.push(
            await drawSvg(file, (width, height) => ({
                width: o.n('width'),
                height: o.n('height') || (o.n('width') * height) / width,
                stretch: o.s('fit') === 'stretch',
                ...(o.b('transparent') ? {} : { background: o.s('background') }),
            })),
        );
    }
    const [first] = made;
    return {
        files: made,
        status: [
            made.length > 1 ? count(made.length, 'image') : 'Drawn as PNG',
            first ? `${sizeOf(first.width, first.height)} px` : '',
        ],
        tone: 'success',
        sections: made.slice(0, 20).map((file) => ({
            title: made.length > 1 ? file.name : 'Result',
            facts: factsOf(file),
        })),
    };
}

export function pagesFrom(text: string, total: number) {
    if (!text.trim()) return Array.from({ length: total }, (_, index) => index + 1);
    const pages = new Set<number>();
    for (const part of text.split(',').map((piece) => piece.trim())) {
        if (!part) continue;
        const range = /^(\d*)\s*[-–]\s*(\d*)$/.exec(part);
        const from = range ? Number(range[1] || 1) : Number(part);
        const to = range ? Number(range[2] || total) : from;
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || from > to)
            throw new ToolError('Check the pages', `“${part}” isn’t a page or range like 1-3, 5.`);
        if (from > total)
            throw new ToolError(
                'That page isn’t in the PDF',
                `“${part}” is past the last page. This PDF has ${count(total, 'page')}.`,
            );
        for (let page = from; page <= Math.min(to, total); page++) pages.add(page);
    }
    return [...pages].sort((a, b) => a - b);
}

export async function pdfToImages(
    files: File[],
    o: Options,
    context: RunContext,
): Promise<ImageResult> {
    const made: MadeFile[] = [];
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to turn into images.');
    const doc = await openPdf(file).catch((error: unknown): never => {
        const { title, detail } = pdfMessage(error);
        throw new ToolError(title, detail);
    });
    const format = o.s('format');
    const type = `image/${format.toLowerCase()}`;
    const dpi = Number.parseInt(o.s('dpi'), 10);
    const pages = pagesFrom(o.s('pages'), doc.numPages);
    const stem = file.name.replace(/\.pdf$/i, '');
    const digits = String(doc.numPages).length;
    for (const [index, page] of pages.entries()) {
        context.signal.throwIfAborted();
        const size = await pdfPageSize(doc, page);
        const canvas = await drawPdfPage(doc, page, Math.round((size.width * dpi) / 72)).promise;
        made.push({
            name: `${stem}-page-${String(page).padStart(digits, '0')}.${format === 'JPEG' ? 'jpg' : format.toLowerCase()}`,
            blob: await blobOf(canvas, type, o.n('quality') / 100),
            width: canvas.width,
            height: canvas.height,
        });
        context.progress(index + 1, pages.length);
    }
    const bytes = made.reduce((sum, one) => sum + one.blob.size, 0);
    return {
        files: made,
        exact: true,
        base: stem,
        status: [`${count(made.length, 'page')} at ${dpi} DPI`, byteLabel(bytes)],
        tone: 'success',
        sections: [
            {
                title: 'Images',
                facts: [
                    ['Pages', `${made.length} of ${doc.numPages}`],
                    ['First page', `${sizeOf(made[0]?.width ?? 0, made[0]?.height ?? 0)} px`],
                    ['All images', byteLabel(bytes)],
                ],
            },
        ],
    };
}

export async function imagesInPdf(
    files: File[],
    _o: Options,
    context: RunContext,
): Promise<ImageResult> {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to take the images from.');
    const found = await extractPdfImages(file, context.signal, context.progress).catch(
        (error: unknown): never => {
            if (error instanceof DOMException && error.name === 'AbortError') throw error;
            const { title, detail } =
                error instanceof Error && 'title' in error && 'detail' in error
                    ? (error as unknown as { title: string; detail: string })
                    : pdfMessage(error);
            throw new ToolError(title, detail);
        },
    );
    if (!found.length)
        throw new ToolError(
            'No images in this PDF',
            'Its pictures may be drawn as shapes. Use PDF to Images to save whole pages.',
            { tool: 'pdf-to-images' },
        );
    const made = found.map(({ name, data }): MadeFile => {
        const view = new DataView(data.buffer, data.byteOffset);
        return {
            name,
            blob: new Blob([new Uint8Array(data)], { type: 'image/png' }),
            width: view.getUint32(16),
            height: view.getUint32(20),
        };
    });
    const bytes = made.reduce((sum, one) => sum + one.blob.size, 0);
    return {
        files: made,
        exact: true,
        base: `${file.name.replace(/\.pdf$/i, '')}-images`,
        status: [count(made.length, 'image'), byteLabel(bytes)],
        tone: 'success',
        sections: [
            {
                title: 'Images',
                facts: [
                    ['Found', String(made.length)],
                    ['All images', byteLabel(bytes)],
                ],
            },
        ],
    };
}

console.assert(
    pagesFrom('1-3, 5', 9).join() === '1,2,3,5' && pagesFrom('8-', 9).join() === '8,9',
    'page ranges are read',
);
