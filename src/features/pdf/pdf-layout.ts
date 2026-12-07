import { degrees, PDFDocument, type PDFPage, type PDFEmbeddedPage } from 'pdf-lib';

import type { DesignValues } from '@/features/design/specs';

export const pdfNumber = (values: DesignValues, key: string, fallback = 0) =>
    typeof values[key] === 'number' && Number.isFinite(values[key])
        ? Number(values[key])
        : fallback;
export const pdfString = (values: DesignValues, key: string, fallback = '') =>
    typeof values[key] === 'string' ? String(values[key]) : fallback;
const sizes: Record<string, [number, number]> = {
    A4: [595.28, 841.89],
    A3: [841.89, 1190.55],
    A5: [419.53, 595.28],
    Letter: [612, 792],
    Legal: [612, 1008],
};
export function paperSize(
    values: DesignValues,
    landscape = values.orientation === 'Landscape',
): [number, number] {
    const [w, h] = sizes[pdfString(values, 'paper')] ?? sizes.A4;
    return landscape ? [h, w] : [w, h];
}

export function pageGroups(text: string, total: number): number[][] {
    if (!text.trim()) return [Array.from({ length: total }, (_, i) => i)];
    return text.split(',').map((part) => {
        const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim());
        if (!match) throw new Error('Enter page numbers or ranges separated by commas.');
        const low = Number(match[1]);
        const high = Number(match[2] ?? match[1]);
        if (low < 1 || high < low || high > total)
            throw new Error('Use ascending ranges between 1 and ' + total + '.');
        return Array.from({ length: high - low + 1 }, (_, index) => low + index - 1);
    });
}
export const pageIndices = (range: string, total: number) => [
    ...new Set(pageGroups(range, total).flat()),
];
export const turns = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360;
export const paperName = (width: number, height: number) =>
    Object.entries(sizes).find(
        ([, [w, h]]) =>
            Math.abs(Math.min(width, height) - w) < 2 && Math.abs(Math.max(width, height) - h) < 2,
    )?.[0] ?? 'Custom';

export function bookletOrder(total: number, right = false) {
    const padded = Math.ceil(total / 4) * 4;
    const faces = [];
    const source = (index: number) => (index < total ? index : undefined);
    for (let i = 0; i < padded / 4; i++) {
        const near = 2 * i;
        const far = padded - 1 - near;
        const front = [source(far), source(near)];
        const back = [source(near + 1), source(far - 1)];
        faces.push(right ? front.reverse() : front, right ? back.reverse() : back);
    }
    return faces;
}

export interface PdfPlacement {
    x: number;
    y: number;
    width: number;
    height: number;
}
type Embedded = { page: PDFEmbeddedPage; angle: number };
export async function embedVisiblePage(target: PDFDocument, source: PDFPage): Promise<Embedded> {
    const crop = source.getCropBox();
    // Ensure a blank page has a content stream to embed.
    if (!source.node.Contents()) source.pushOperators();
    const page = await target.embedPage(source, {
        left: crop.x,
        bottom: crop.y,
        right: crop.x + crop.width,
        top: crop.y + crop.height,
    });
    return { page, angle: (360 - turns(source)) % 360 };
}

export function visibleSize(page: PDFPage) {
    const crop = page.getCropBox();
    return turns(page) % 180
        ? { width: crop.height, height: crop.width }
        : { width: crop.width, height: crop.height };
}

export function placePage(
    target: PDFPage,
    { page, angle }: Embedded,
    rect: PdfPlacement,
    stretch = false,
) {
    if (rect.width <= 0 || rect.height <= 0)
        throw new Error('The margin or gap leaves no room for a page.');
    const landscape = angle % 180 !== 0;
    const visibleW = landscape ? page.height : page.width;
    const visibleH = landscape ? page.width : page.height;
    const scale = Math.min(rect.width / visibleW, rect.height / visibleH);
    const w = stretch ? rect.width : visibleW * scale;
    const h = stretch ? rect.height : visibleH * scale;
    const x = rect.x + (rect.width - w) / 2;
    const y = rect.y + (rect.height - h) / 2;
    target.drawPage(page, {
        x: x + (angle === 90 || angle === 180 ? w : 0),
        y: y + (angle === 180 || angle === 270 ? h : 0),
        width: landscape ? h : w,
        height: landscape ? w : h,
        rotate: degrees(angle),
    });
}

export function visualPoint(page: PDFPage, x: number, y: number) {
    const crop = page.getCropBox();
    switch (turns(page)) {
        case 90:
            return { x: crop.x + crop.width - y, y: crop.y + x };
        case 180:
            return { x: crop.x + crop.width - x, y: crop.y + crop.height - y };
        case 270:
            return { x: crop.x + y, y: crop.y + crop.height - x };
        default:
            return { x: crop.x + x, y: crop.y + y };
    }
}
