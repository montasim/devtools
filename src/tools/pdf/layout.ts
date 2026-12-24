import { degrees, rgb, type PDFDocument, type PDFEmbeddedPage, type PDFPage } from 'pdf-lib';

import { parsePageRange } from '@/lib/pdf-pages';
import { ToolError } from '@/tools/define';

const PAPER: Record<string, [number, number]> = {
    A4: [595.28, 841.89],
    A3: [841.89, 1190.55],
    A5: [419.53, 595.28],
    Letter: [612, 792],
    Legal: [612, 1008],
    A2: [1190.55, 1683.78],
    A1: [1683.78, 2383.94],
    A0: [2383.94, 3370.39],
    A6: [297.64, 419.53],
    Tabloid: [792, 1224],
    Executive: [521.86, 756],
};

export function paperSize(paper: string, landscape: boolean): [number, number] {
    const [width, height] = PAPER[paper] ?? [595.28, 841.89];
    return landscape ? [height, width] : [width, height];
}

export function pagesIn(text: string, total: number): number[][] {
    const range = parsePageRange(text, total);
    if (!range) return [Array.from({ length: total }, (_, index) => index)];
    if ('error' in range)
        throw new ToolError('Check the pages', `${range.error}. Use pages like 1-3, 5.`);
    return range.parts.map((part) => part.map((page) => page - 1));
}

export const pageIndices = (text: string, total: number) => [
    ...new Set(pagesIn(text, total).flat()),
];

export const turnsOf = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360;

export function visibleSize(page: PDFPage) {
    const { width, height } = page.getCropBox();
    return turnsOf(page) % 180 ? { width: height, height: width } : { width, height };
}

export function visualPoint(page: PDFPage, x: number, y: number) {
    const crop = page.getCropBox();
    const turn = turnsOf(page);
    if (turn === 90) return { x: crop.x + crop.width - y, y: crop.y + x };
    if (turn === 180) return { x: crop.x + crop.width - x, y: crop.y + crop.height - y };
    if (turn === 270) return { x: crop.x + y, y: crop.y + crop.height - x };
    return { x: crop.x + x, y: crop.y + y };
}

export function visualBox(page: PDFPage, rect: Rect): Rect {
    const crop = page.getCropBox();
    const turn = turnsOf(page);
    const [left, low] = [rect.x - crop.x, rect.y - crop.y];
    const right = crop.width - left - rect.width;
    const top = crop.height - low - rect.height;
    if (turn === 90) return { x: low, y: right, width: rect.height, height: rect.width };
    if (turn === 180) return { x: right, y: top, width: rect.width, height: rect.height };
    if (turn === 270) return { x: top, y: left, width: rect.height, height: rect.width };
    return { x: left, y: low, width: rect.width, height: rect.height };
}

export function setCrop(page: PDFPage, x1: number, y1: number, x2: number, y2: number) {
    const a = visualPoint(page, x1, y1);
    const b = visualPoint(page, x2, y2);
    page.setCropBox(
        Math.min(a.x, b.x),
        Math.min(a.y, b.y),
        Math.abs(b.x - a.x),
        Math.abs(b.y - a.y),
    );
}

export function bookletFaces(total: number, right: boolean) {
    const padded = Math.ceil(total / 4) * 4;
    const source = (index: number) => (index < total ? index : undefined);
    return Array.from({ length: padded / 4 }, (_, sheet) => {
        const near = 2 * sheet;
        const far = padded - 1 - near;
        const front = [source(far), source(near)];
        const back = [source(near + 1), source(far - 1)];
        return right ? [front.reverse(), back.reverse()] : [front, back];
    }).flat();
}

type Placed = { page: PDFEmbeddedPage; angle: number };

export async function embedVisible(target: PDFDocument, source: PDFPage): Promise<Placed> {
    const crop = source.getCropBox();
    if (!source.node.Contents()) source.pushOperators();
    const page = await target.embedPage(source, {
        left: crop.x,
        bottom: crop.y,
        right: crop.x + crop.width,
        top: crop.y + crop.height,
    });
    return { page, angle: (360 - turnsOf(source)) % 360 };
}

export type Rect = { x: number; y: number; width: number; height: number };

export function placePage(
    target: PDFPage,
    { page, angle }: Placed,
    rect: Rect,
    stretch = false,
    border = false,
) {
    if (rect.width <= 0 || rect.height <= 0)
        throw new ToolError('No room for the pages', 'Use a smaller gap or larger paper.');
    const sideways = angle % 180 !== 0;
    const width = sideways ? page.height : page.width;
    const height = sideways ? page.width : page.height;
    const scale = Math.min(rect.width / width, rect.height / height);
    const w = stretch ? rect.width : width * scale;
    const h = stretch ? rect.height : height * scale;
    const x = rect.x + (rect.width - w) / 2;
    const y = rect.y + (rect.height - h) / 2;
    target.drawPage(page, {
        x: x + (angle === 90 || angle === 180 ? w : 0),
        y: y + (angle === 180 || angle === 270 ? h : 0),
        width: sideways ? h : w,
        height: sideways ? w : h,
        rotate: degrees(angle),
    });
    if (border)
        target.drawRectangle({
            x,
            y,
            width: w,
            height: h,
            borderWidth: 0.75,
            borderColor: rgb(0.55, 0.6, 0.66),
        });
}

export function inkOf(hex: string) {
    const code = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? '172033';
    const part = (at: number) => Number.parseInt(code.slice(at, at + 2), 16) / 255;
    return rgb(part(0), part(2), part(4));
}

console.assert(
    JSON.stringify(bookletFaces(5, false)) ===
        JSON.stringify([
            [undefined, 0],
            [1, undefined],
            [undefined, 2],
            [3, 4],
        ]),
    'booklet pages are laid out to fold in order',
);
console.assert(pageIndices('3-1, 2', 4).join() === '2,1,0', 'typed page order is kept');
