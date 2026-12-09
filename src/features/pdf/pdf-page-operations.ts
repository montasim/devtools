import {
    degrees,
    PDFArray,
    PDFDocument,
    PDFName,
    PDFNumber,
    PDFRawStream,
    rgb,
    StandardFonts,
    type PDFFont,
    type PDFPage,
} from 'pdf-lib';

import type { DesignValues } from '@/features/design/specs';
import { canvasAt, encodeCanvas } from '@/features/image/browser-canvas';
import { readPicture } from '@/features/image/image';

import { PDF_MAX_PAGES } from './limits';
import {
    bookletOrder,
    embedVisiblePage,
    pageGroups,
    pageIndices,
    paperSize,
    pdfNumber,
    pdfString,
    placePage,
    turns,
    visibleSize,
    visualPoint,
} from './pdf-layout';
import { openPdf, renderPdfPage } from './pdf-render';
import {
    archiveFiles,
    openEditable,
    pdfFile,
    qpdfModule,
    sizeChange,
    type PdfOutput,
} from './pdf-workflow-io';
import type { PdfWorkflow } from './pdf-workflows';

const fileStem = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'document';

function duplicateOrder(total: number, picked: number[]) {
    const selected = new Set(picked);
    return Array.from({ length: total }, (_, i) => (selected.has(i) ? [i, i] : [i])).flat();
}

export async function copySelected(
    documents: PDFDocument[],
    order: { document: number; index: number }[],
) {
    if (!order.length) throw new Error('The operation would leave no pages.');
    if (order.length > PDF_MAX_PAGES) throw new Error('Use at most 250 output pages.');
    const target = await PDFDocument.create({ updateMetadata: false });
    const copies = await Promise.all(
        documents.map((document, index) =>
            target.copyPages(
                document,
                order.filter((item) => item.document === index).map((item) => item.index),
            ),
        ),
    );
    const counters = documents.map(() => 0);
    for (const item of order) target.addPage(copies[item.document][counters[item.document]++]);
    return target;
}

async function pageOrder(
    slug: PdfWorkflow,
    files: File[],
    docs: PDFDocument[],
    options: DesignValues,
    signal: AbortSignal,
): Promise<PdfOutput> {
    const total = docs[0].getPageCount();
    const range = pdfString(options, 'range');
    const indices = Array.from({ length: total }, (_, i) => i);
    if (slug === 'split') {
        const step = options.mode === 'Every N pages' ? pdfNumber(options, 'step', 2) : 1;
        const groups =
            options.mode === 'Ranges'
                ? pageGroups(range, total)
                : Array.from({ length: Math.ceil(total / step) }, (_, index) =>
                      indices.slice(index * step, (index + 1) * step),
                  );
        if (
            groups.length > PDF_MAX_PAGES ||
            groups.reduce((sum, group) => sum + group.length, 0) > PDF_MAX_PAGES
        )
            throw new Error('Split at most 250 pages at a time.');
        const outputs = [];
        for (const [index, group] of groups.entries()) {
            signal.throwIfAborted();
            const part = await copySelected(
                docs,
                group.map((index) => ({ document: 0, index })),
            );
            outputs.push(pdfFile(await part.save(), 'part-' + (index + 1)));
        }
        return {
            summary: outputs.length + ' PDF parts',
            files: outputs.length === 1 ? outputs : [await archiveFiles(outputs, 'split-pdf')],
        };
    }
    let order = indices.map((index) => ({ document: 0, index }));
    if (slug === 'merge')
        order = docs.flatMap((doc, document) =>
            doc.getPageIndices().map((index) => ({ document, index })),
        );
    else if (slug === 'interleave') {
        const backs = docs[1].getPageIndices();
        if (options.backs === 'Reverse') backs.reverse();
        order = indices.flatMap((index) => [
            { document: 0, index },
            ...(backs[index] === undefined ? [] : [{ document: 1, index: backs[index] }]),
        ]);
        order.push(...backs.slice(total).map((index) => ({ document: 1, index })));
    } else {
        if (
            ['extract-pages', 'delete-pages', 'remove-range', 'duplicate-pages'].includes(slug) &&
            !range.trim()
        )
            throw new Error('Enter the pages or ranges to process.');
        const picked = new Set(pageIndices(range, total));
        let moved = indices;
        if (slug === 'extract-pages') moved = [...picked];
        if (slug === 'delete-pages' || slug === 'remove-range')
            moved = indices.filter((index) => !picked.has(index));
        if (slug === 'duplicate-pages') moved = duplicateOrder(total, [...picked]);
        if (slug === 'reverse-pages') moved = indices.reverse();
        if (slug === 'odd-even')
            moved = indices.filter((index) => index % 2 === (options.parity === 'Even' ? 1 : 0));
        order = moved.map((index) => ({ document: 0, index }));
    }
    const result = await copySelected(docs, order);
    return {
        summary: result.getPageCount() + ' pages',
        files: [pdfFile(await result.save(), fileStem(files[0]) + '-' + slug)],
    };
}

async function impose(
    slug: 'n-up' | 'booklet',
    document: PDFDocument,
    values: DesignValues,
    signal: AbortSignal,
) {
    const target = await PDFDocument.create();
    document.getForm().flatten();
    const [width, height] = paperSize(
        values,
        slug === 'booklet' || values.orientation === 'Landscape',
    );
    const per = slug === 'booklet' ? 2 : Number(values.per || 4);
    const cols = per === 2 ? (width >= height ? 2 : 1) : Math.ceil(Math.sqrt(per));
    const rows = Math.ceil(per / cols);
    const gap = pdfNumber(values, 'gap', 12);
    const cellW = (width - (cols + 1) * gap) / cols;
    const cellH = (height - (rows + 1) * gap) / rows;
    const pages = document.getPages();
    const faces =
        slug === 'booklet'
            ? bookletOrder(pages.length, values.binding === 'Right')
            : Array.from({ length: Math.ceil(pages.length / per) }, (_, index) =>
                  pages.slice(index * per, (index + 1) * per).map((_, cell) => index * per + cell),
              );
    for (const face of faces) {
        signal.throwIfAborted();
        const sheet = target.addPage([width, height]);
        for (const [cell, index] of face.entries()) {
            if (index === undefined) continue;
            const x = gap + (cell % cols) * (cellW + gap);
            const y = height - (Math.floor(cell / cols) + 1) * (cellH + gap);
            placePage(sheet, await embedVisiblePage(target, pages[index]), {
                x,
                y,
                width: cellW,
                height: cellH,
            });
        }
    }
    return target;
}

async function trimmedBounds(blob: Blob) {
    const bitmap = await createImageBitmap(blob);
    const { canvas, context } = canvasAt(bitmap.width, bitmap.height);
    try {
        context.drawImage(bitmap, 0, 0);
        const { width, height, data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let left = width,
            right = -1,
            top = height,
            bottom = -1;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const pos = (y * width + x) * 4;
                if (data[pos + 3] > 64 && Math.min(data[pos], data[pos + 1], data[pos + 2]) < 240) {
                    left = Math.min(x, left);
                    right = Math.max(x, right);
                    top = Math.min(y, top);
                    bottom = Math.max(y, bottom);
                }
            }
        }
        if (right < left) return;
        return {
            left: Math.max(0, left - 2) / width,
            right: Math.max(0, width - (right + 3)) / width,
            top: Math.max(0, top - 2) / height,
            bottom: Math.max(0, height - (bottom + 3)) / height,
        };
    } finally {
        bitmap.close();
        canvas.width = 0;
    }
}

async function layoutPages(
    slug: PdfWorkflow,
    file: File,
    doc: PDFDocument,
    values: DesignValues,
    signal: AbortSignal,
    password: string,
) {
    if (slug === 'booklet' || slug === 'n-up') return impose(slug, doc, values, signal);
    const pages = doc.getPages();
    const selected = new Set(pageIndices(pdfString(values, 'range'), pages.length));
    const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map((key) =>
        pdfNumber(values, key, 18),
    );
    if (slug === 'crop') {
        const preview =
            values.method === 'Detect white space'
                ? await openPdf(new Uint8Array(await file.arrayBuffer()), password)
                : undefined;
        try {
            for (const index of selected) {
                signal.throwIfAborted();
                const page = pages[index];
                const { width, height } = visibleSize(page);
                let x1 = left,
                    y1 = bottom,
                    x2 = width - right,
                    y2 = height - top;
                if (preview) {
                    const margins = await trimmedBounds(
                        await renderPdfPage(preview, index, 'png', 54, 950),
                    );
                    if (!margins) continue;
                    x1 = margins.left * width;
                    y1 = margins.bottom * height;
                    x2 = (1 - margins.right) * width;
                    y2 = (1 - margins.top) * height;
                }
                if (x2 - x1 <= 0 || y2 - y1 <= 0)
                    throw new Error('Margins remove all of page ' + (index + 1) + '.');
                const a = visualPoint(page, x1, y1),
                    b = visualPoint(page, x2, y2);
                page.setCropBox(
                    Math.min(a.x, b.x),
                    Math.min(a.y, b.y),
                    Math.abs(b.x - a.x),
                    Math.abs(b.y - a.y),
                );
            }
        } finally {
            await preview?.loadingTask.destroy();
        }
        return doc;
    }
    doc.getForm().flatten();
    const target = await PDFDocument.create();
    for (const [index, page] of pages.entries()) {
        signal.throwIfAborted();
        if (!selected.has(index)) {
            target.addPage((await target.copyPages(doc, [index]))[0]);
            continue;
        }
        const { width, height } = visibleSize(page);
        const [w, h] =
            slug === 'resize' ? paperSize(values) : [width + left + right, height + top + bottom];
        const result = target.addPage([w, h]);
        const rect =
            slug === 'resize'
                ? { x: 0, y: 0, width: w, height: h }
                : { x: left, y: bottom, width, height };
        placePage(result, await embedVisiblePage(target, page), rect, values.fit === 'Stretch');
    }
    return target;
}

export function pdfInk(hex: string) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Enter a six-digit hexadecimal color.');
    return rgb(
        parseInt(hex.slice(1, 3), 16) / 255,
        parseInt(hex.slice(3, 5), 16) / 255,
        parseInt(hex.slice(5, 7), 16) / 255,
    );
}

export function fitsStandardFont(font: PDFFont, text: string) {
    try {
        font.encodeText(text);
        return true;
    } catch {
        return false;
    }
}
export function printFontText(font: PDFFont, text: string) {
    const line = text.replace(/\r?\n/g, ' ');
    if (!fitsStandardFont(font, line))
        throw new Error('This PDF font does not cover all characters in the text.');
    return line;
}

function pageStamp(
    page: PDFPage,
    font: PDFFont,
    source: string,
    values: DesignValues,
    style: string,
) {
    if (!source.trim()) return;
    const text = printFontText(font, source);
    const { width, height } = visibleSize(page);
    const requested = pdfNumber(values, 'size', 12);
    const size = Math.min(requested, (width - 18) / font.widthOfTextAtSize(text, 1), height / 4);
    if (size < 1) return;
    const span = font.widthOfTextAtSize(text, size);
    const x = style.endsWith('left')
        ? 14
        : style.endsWith('right')
          ? width - span - 14
          : (width - span) / 2;
    const y = style.startsWith('Top') ? height - size - 14 : style === 'Diagonal' ? height / 2 : 14;
    const anchor = visualPoint(page, x, y);
    page.drawText(text, {
        ...anchor,
        font,
        size,
        color: pdfInk(pdfString(values, 'color', '#172033')),
        opacity: style === 'Diagonal' ? pdfNumber(values, 'opacity', 24) / 100 : 1,
        rotate: degrees(turns(page) + (style === 'Diagonal' ? pdfNumber(values, 'angle', 36) : 0)),
    });
}

async function changeDocument(
    slug: PdfWorkflow,
    file: File,
    doc: PDFDocument,
    values: DesignValues,
    stamp?: File,
) {
    if (slug === 'watermark' && values.kind === 'Image') {
        if (!stamp) throw new Error('Choose the watermark image.');
        const { image } = await embedPicture(doc, stamp);
        const pages = doc.getPages();
        const indices = pageIndices(pdfString(values, 'range'), pages.length);
        const angle = pdfNumber(values, 'angle', 36);
        const theta = (angle * Math.PI) / 180;
        for (const index of indices) {
            const page = pages[index];
            const { width, height } = visibleSize(page);
            const w = (width * pdfNumber(values, 'scale', 50)) / 100;
            const h = (w * image.height) / image.width;
            // Rotate about the image centre: move the corner by the rotated half-size.
            const x = width / 2 - (w / 2) * Math.cos(theta) + (h / 2) * Math.sin(theta);
            const y = height / 2 - (w / 2) * Math.sin(theta) - (h / 2) * Math.cos(theta);
            page.drawImage(image, {
                ...visualPoint(page, x, y),
                width: w,
                height: h,
                opacity: pdfNumber(values, 'opacity', 24) / 100,
                rotate: degrees(turns(page) + angle),
            });
        }
        return {
            summary: 'Updated ' + indices.length + ' pages',
            files: [pdfFile(await doc.save(), fileStem(file) + '-watermark')],
        };
    }
    if (slug === 'flatten-form') {
        const count = doc.getForm().getFields().length;
        if (!count) return { summary: 'No interactive form fields', empty: true };
        doc.getForm().flatten();
        return {
            summary: 'Flattened ' + count + ' form fields',
            files: [pdfFile(await doc.save(), fileStem(file) + '-flattened')],
        };
    }
    if (slug === 'metadata-info') {
        const data = [
            { label: 'Title', value: doc.getTitle() ?? '' },
            { label: 'Author', value: doc.getAuthor() ?? '' },
            { label: 'Subject', value: doc.getSubject() ?? '' },
            { label: 'Keywords', value: doc.getKeywords() ?? '' },
            { label: 'Creator', value: doc.getCreator() ?? '' },
            { label: 'Producer', value: doc.getProducer() ?? '' },
        ];
        if (values.metadataAction !== 'Write')
            return { summary: 'Document information', rows: data };
        doc.setTitle(pdfString(values, 'title'));
        doc.setAuthor(pdfString(values, 'author'));
        doc.setSubject(pdfString(values, 'subject'));
        doc.setCreator(pdfString(values, 'creator'));
        doc.setKeywords(
            pdfString(values, 'keywords')
                .split(',')
                .map((value) => value.trim())
                .filter(Boolean),
        );
        return {
            summary: 'Updated document information',
            files: [pdfFile(await doc.save(), fileStem(file) + '-metadata')],
        };
    }
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const indices = pageIndices(pdfString(values, 'range'), pages.length);
    const date = pdfString(values, 'date') || new Date().toLocaleDateString('sv-SE');
    const parsed = new Date(date + 'T00:00:00Z');
    if (
        slug === 'add-date' &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !Number.isFinite(parsed.valueOf()) ||
            parsed.toISOString().slice(0, 10) !== date)
    )
        throw new Error('Enter a valid date in YYYY-MM-DD format.');
    for (const [sequence, index] of indices.entries()) {
        const n = pdfNumber(values, 'start', 1) + (slug === 'bates' ? sequence : index);
        const substitutes = {
            page: String(n),
            total: String(pages.length),
            date,
            file: fileStem(file),
        };
        const expand = (input: string) =>
            input.replace(
                /\{(page|total|date|file)\}/g,
                (_, key: keyof typeof substitutes) => substitutes[key],
            );
        const page = pages[index];
        if (slug === 'header-footer') {
            pageStamp(page, font, expand(pdfString(values, 'header')), values, 'Top center');
            pageStamp(page, font, expand(pdfString(values, 'footer')), values, 'Bottom center');
        } else {
            const text =
                slug === 'bates'
                    ? pdfString(values, 'prefix') +
                      String(n).padStart(pdfNumber(values, 'digits', 6), '0') +
                      pdfString(values, 'suffix')
                    : slug === 'add-date'
                      ? date
                      : expand(pdfString(values, 'text'));
            pageStamp(
                page,
                font,
                text,
                values,
                slug === 'watermark' ? 'Diagonal' : pdfString(values, 'position', 'Bottom center'),
            );
        }
    }
    return {
        summary: 'Updated ' + indices.length + ' pages',
        files: [pdfFile(await doc.save(), fileStem(file) + '-' + slug)],
    };
}

/** Any browser-readable image as a PDF-embedded PNG, at most 4096 px on its long side. */
async function embedPicture(doc: PDFDocument, file: File) {
    const picture = await readPicture(file);
    try {
        const scale = Math.min(1, 4096 / Math.max(picture.width, picture.height));
        const { canvas, context } = canvasAt(
            Math.max(1, Math.round(picture.width * scale)),
            Math.max(1, Math.round(picture.height * scale)),
        );
        context.drawImage(picture.bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/png'),
        );
        canvas.width = 0;
        if (!blob) throw new Error('Could not encode ' + file.name + '.');
        return { image: await doc.embedPng(await blob.arrayBuffer()), picture };
    } finally {
        picture.bitmap.close();
        URL.revokeObjectURL(picture.url);
    }
}

async function imagesToPdf(files: File[], values: DesignValues, signal: AbortSignal) {
    const doc = await PDFDocument.create();
    for (const file of files) {
        signal.throwIfAborted();
        const { image, picture } = await embedPicture(doc, file);
        const margin = pdfNumber(values, 'margin');
        const [w, h] =
            values.paper === 'Image size'
                ? [picture.width * 0.75 + 2 * margin, picture.height * 0.75 + 2 * margin]
                : paperSize(values);
        if (w <= margin * 2 || h <= margin * 2)
            throw new Error('The margins leave no room for this image.');
        const page = doc.addPage([w, h]);
        const ratio = Math.min((w - 2 * margin) / image.width, (h - 2 * margin) / image.height);
        const width = image.width * ratio,
            height = image.height * ratio;
        page.drawImage(image, { x: (w - width) / 2, y: (h - height) / 2, width, height });
    }
    return { summary: files.length + ' pages', files: [pdfFile(await doc.save(), 'images')] };
}

export async function rasterPages(
    slug: string,
    file: File,
    options: DesignValues,
    password: string,
    signal: AbortSignal,
): Promise<PdfOutput> {
    const doc = await openPdf(new Uint8Array(await file.arrayBuffer()), password);
    try {
        // Rasterize and black & white rebuild a PDF from page images; the to-* tasks export the images.
        const toPdf = slug === 'rasterize' || slug === 'grayscale';
        const bw = slug === 'grayscale' && options.tone === 'Black & white';
        const format =
            slug === 'to-jpg' ||
            (slug === 'rasterize' && options.format !== 'PNG') ||
            (slug === 'grayscale' && !bw)
                ? 'jpeg'
                : slug === 'to-webp'
                  ? 'webp'
                  : 'png';
        const ext = format === 'jpeg' ? 'jpg' : format;
        const indices = toPdf
            ? Array.from({ length: doc.numPages }, (_, i) => i)
            : pageIndices(pdfString(options, 'range'), doc.numPages);
        if (indices.length > (toPdf ? PDF_MAX_PAGES : 60))
            throw new Error('Select fewer pages for this raster export.');
        const cut = (pdfNumber(options, 'threshold', 50) / 100) * 255;
        const pixels =
            slug === 'grayscale'
                ? ({ data }: ImageData) => {
                      for (let i = 0; i < data.length; i += 4) {
                          const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
                          data[i] = data[i + 1] = data[i + 2] = bw ? (y < cut ? 0 : 255) : y;
                      }
                  }
                : undefined;
        const converted = [];
        const rebuilt = toPdf ? await PDFDocument.create() : undefined;
        let size = 0;
        for (const index of indices) {
            signal.throwIfAborted();
            const blob = await renderPdfPage(
                doc,
                index,
                format,
                pdfNumber(options, 'dpi', 144),
                5000,
                pdfNumber(options, 'quality', 90) / 100,
                pixels,
            );
            size += blob.size;
            if (size > 150 * 1024 * 1024)
                throw new Error('The raster result exceeds 150 MB. Reduce the DPI.');
            if (rebuilt) {
                const original = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
                const page = rebuilt.addPage([original.width, original.height]);
                const bytes = await blob.arrayBuffer();
                page.drawImage(
                    format === 'jpeg'
                        ? await rebuilt.embedJpg(bytes)
                        : await rebuilt.embedPng(bytes),
                    { x: 0, y: 0, width: original.width, height: original.height },
                );
            } else
                converted.push(
                    new File([blob], 'page-' + (index + 1) + '.' + ext, { type: blob.type }),
                );
        }
        if (rebuilt) {
            const output = pdfFile(
                await rebuilt.save(),
                fileStem(file) + (slug === 'rasterize' ? '-rasterized' : bw ? '-bw' : '-grayscale'),
            );
            return {
                summary: indices.length + ' pages · ' + sizeChange(file.size, output.size),
                files: [output],
            };
        }
        return {
            summary: converted.length + ' ' + ext.toUpperCase() + ' images',
            files:
                converted.length === 1
                    ? converted
                    : [await archiveFiles(converted, 'pdf-' + ext + '-pages')],
            preview: converted[0],
        };
    } finally {
        await doc.loadingTask.destroy();
    }
}

const lossless = async (bytes: Uint8Array, password: string) =>
    (
        await (
            await qpdfModule()
        ).optimize(bytes, {
            password,
            objectStreams: 'generate',
            compressStreams: true,
            recompressFlate: true,
            removeUnreferenced: true,
        })
    ).bytes;

/**
 * Re-encode embedded JPEG images smaller; text and vector content stay as they are.
 * shortcut: only 8-bit RGB or gray DCT images are re-encoded (Flate, CMYK and masked-decode images are kept);
 * add a pixel decoder if scanned PDFs with Flate images need shrinking too.
 */
async function shrinkImages(
    file: File,
    password: string,
    dpi: number,
    quality: number,
    signal: AbortSignal,
) {
    const doc = await openEditable(file, password);
    // Page size is unknown per image, so cap the long side at the DPI over an A4 page (11.7 in).
    const maxSide = Math.round(dpi * 11.7);
    let changed = 0;
    for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
        signal.throwIfAborted();
        if (!(object instanceof PDFRawStream)) continue;
        const dict = object.dict;
        const filter = dict.get(PDFName.of('Filter'));
        const filterName =
            filter instanceof PDFArray && filter.size() === 1 ? filter.get(0) : filter;
        const space = dict.get(PDFName.of('ColorSpace'));
        if (
            dict.get(PDFName.of('Subtype')) !== PDFName.of('Image') ||
            filterName !== PDFName.of('DCTDecode') ||
            (space !== PDFName.of('DeviceRGB') && space !== PDFName.of('DeviceGray')) ||
            dict.has(PDFName.of('Decode'))
        )
            continue;
        const before = object.getContents();
        let bitmap: ImageBitmap;
        try {
            bitmap = await createImageBitmap(
                new Blob([Uint8Array.from(before)], { type: 'image/jpeg' }),
            );
        } catch {
            continue;
        }
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const { canvas, context } = canvasAt(width, height);
        try {
            context.drawImage(bitmap, 0, 0, width, height);
            const after = new Uint8Array(
                await (await encodeCanvas(canvas, 'image/jpeg', quality)).arrayBuffer(),
            );
            if (after.length >= before.length * 0.95) continue;
            const next = dict.clone(doc.context);
            next.set(PDFName.of('Width'), PDFNumber.of(width));
            next.set(PDFName.of('Height'), PDFNumber.of(height));
            next.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
            next.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
            next.delete(PDFName.of('DecodeParms'));
            next.set(PDFName.of('Length'), PDFNumber.of(after.length));
            doc.context.assign(ref, PDFRawStream.of(next, after));
            changed++;
        } finally {
            bitmap.close();
            canvas.width = 0;
        }
    }
    return { bytes: await lossless(await doc.save(), ''), changed };
}

const LADDER = [
    [150, 0.75],
    [120, 0.65],
    [96, 0.55],
    [72, 0.45],
    [60, 0.35],
] as const;

async function compressPdf(
    file: File,
    values: DesignValues,
    password: string,
    signal: AbortSignal,
): Promise<PdfOutput> {
    const name = fileStem(file) + '-compressed';
    const result = (bytes: Uint8Array, note = ''): PdfOutput => {
        const output = pdfFile(bytes, name);
        return output.size < file.size
            ? { summary: sizeChange(file.size, output.size) + note, files: [output] }
            : { summary: 'The original is already smaller', files: [file] };
    };
    const base = await lossless(new Uint8Array(await file.arrayBuffer()), password);
    if (values.mode === 'Lossless') return result(base);
    if (values.mode === 'Smaller images') {
        const { bytes, changed } = await shrinkImages(
            file,
            password,
            pdfNumber(values, 'dpi', 120),
            pdfNumber(values, 'quality', 70) / 100,
            signal,
        );
        const best = bytes.length < base.length ? bytes : base;
        return result(best, ' · ' + changed + ' images re-encoded');
    }
    const target = parseFloat(pdfString(values, 'target', '2')) * 1024 * 1024;
    if (file.size <= target)
        return { summary: 'Already under ' + pdfString(values, 'target'), files: [file] };
    if (base.length <= target) return result(base, ' · fits without changing images');
    let smallest = base;
    for (const [dpi, quality] of LADDER) {
        signal.throwIfAborted();
        const { bytes } = await shrinkImages(file, password, dpi, quality, signal);
        if (bytes.length < smallest.length) smallest = bytes;
        if (bytes.length <= target) return result(bytes, ' · ' + dpi + ' DPI images');
    }
    return result(
        smallest,
        ' · could not reach ' + pdfString(values, 'target') + '; this is the smallest copy',
    );
}

export async function processPdfPages(
    slug: PdfWorkflow,
    files: File[],
    values: DesignValues,
    password: string,
    signal: AbortSignal,
    stamp?: File,
): Promise<PdfOutput> {
    const first = files[0];
    if (slug === 'images-to-pdf') return imagesToPdf(files, values, signal);
    if (['to-jpg', 'to-png', 'to-webp', 'rasterize', 'grayscale'].includes(slug))
        return rasterPages(slug, first, values, password, signal);
    if (slug === 'compress') return compressPdf(first, values, password, signal);
    const docs = [];
    for (const file of files) {
        signal.throwIfAborted();
        docs.push(await openEditable(file, password));
    }
    if (docs.reduce((sum, doc) => sum + doc.getPageCount(), 0) > PDF_MAX_PAGES)
        throw new Error('Use at most 250 input pages.');
    if (
        [
            'merge',
            'split',
            'extract-pages',
            'delete-pages',
            'duplicate-pages',
            'reverse-pages',
            'remove-range',
            'odd-even',
            'interleave',
        ].includes(slug)
    )
        return pageOrder(slug, files, docs, values, signal);
    if (['crop', 'resize', 'margins', 'n-up', 'booklet'].includes(slug)) {
        const output = await layoutPages(slug, first, docs[0], values, signal, password);
        return {
            summary: output.getPageCount() + ' pages',
            files: [pdfFile(await output.save(), fileStem(first) + '-' + slug)],
        };
    }
    return changeDocument(slug, first, docs[0], values, stamp);
}
