import {
    degrees,
    StandardFonts,
    type PDFDocument,
    type PDFFont,
    type PDFImage,
    type PDFPage,
} from 'pdf-lib';

import { ToolError } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { inkOf, pageIndices, turnsOf, visibleSize, visualPoint } from '@/tools/pdf/layout';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { isPicture, pdfMade, stemOf } from '@/tools/pdf/report';

export type Pen = {
    doc: PDFDocument;
    font: PDFFont;
    drawn: Map<string, PDFImage>;
    family: string;
    slant: string;
};

export const penFor = async (
    doc: PDFDocument,
    font: StandardFonts = StandardFonts.Helvetica,
    family = 'Arial, sans-serif',
    slant = '',
): Promise<Pen> => ({
    doc,
    font: await doc.embedFont(font),
    drawn: new Map(),
    family,
    slant,
});

export const covers = (font: PDFFont, text: string) => {
    try {
        font.encodeText(text);
        return true;
    } catch {
        return false;
    }
};

const SHARP = 6;

export async function textPicture(pen: Pen, text: string, color: string) {
    const key = `${color}:${text}`;
    const kept = pen.drawn.get(key);
    if (kept) return kept;
    const size = 24 * SHARP;
    const canvas = new OffscreenCanvas(1, 1);
    const brush = canvas.getContext('2d');
    if (!brush) throw new ToolError('This text can’t be drawn', 'Use a newer browser.');
    const style = `${pen.slant} ${size}px ${pen.family}`.trim();
    brush.font = style;
    canvas.width = Math.max(1, Math.min(16_000, Math.ceil(brush.measureText(text).width)));
    canvas.height = Math.ceil(size * 1.35);
    brush.font = style;
    brush.fillStyle = color;
    brush.fillText(text, 0, size);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const image = await pen.doc.embedPng(await blob.arrayBuffer());
    pen.drawn.set(key, image);
    return image;
}

type Placed = {
    x: number;
    y: number;
    size: number;
    color: string;
    opacity?: number;
    angle?: number;
};

export async function textWidth(pen: Pen, text: string, color: string) {
    if (covers(pen.font, text)) return pen.font.widthOfTextAtSize(text, 1);
    const image = await textPicture(pen, text, color);
    return (image.width / image.height) * 1.35;
}

export async function drawWords(page: PDFPage, pen: Pen, text: string, at: Placed) {
    const angle = at.angle ?? 0;
    const rotate = degrees(turnsOf(page) + angle);
    const opacity = at.opacity ?? 1;
    if (covers(pen.font, text)) {
        page.drawText(text, {
            ...visualPoint(page, at.x, at.y),
            font: pen.font,
            size: at.size,
            color: inkOf(at.color),
            opacity,
            rotate,
        });
        return;
    }
    const image = await textPicture(pen, text, at.color);
    const drop = at.size * 0.35;
    const theta = (angle * Math.PI) / 180;
    page.drawImage(image, {
        ...visualPoint(page, at.x + drop * Math.sin(theta), at.y - drop * Math.cos(theta)),
        height: at.size * 1.35,
        width: (image.width / image.height) * at.size * 1.35,
        opacity,
        rotate,
    });
}

const EDGE = 14;

async function stampEdge(page: PDFPage, pen: Pen, source: string, position: string, o: Options) {
    const text = source.replace(/\s*\n\s*/g, ' ');
    if (!text.trim()) return;
    const { width, height } = visibleSize(page);
    const color = o.s('color') || '#172033';
    const one = await textWidth(pen, text, color);
    const size = Math.max(1, Math.min(o.n('size') || 12, (width - 2 * EDGE) / one, height / 4));
    const span = one * size;
    const x = position.endsWith('left')
        ? EDGE
        : position.endsWith('right')
          ? width - span - EDGE
          : (width - span) / 2;
    const y = position.startsWith('Top') ? height - size - EDGE : EDGE;
    await drawWords(page, pen, text, { x, y, size, color });
}

export const centred = (
    page: PDFPage,
    width: number,
    height: number,
    angle: number,
    middle?: { x: number; y: number },
) => {
    const size = visibleSize(page);
    const theta = (angle * Math.PI) / 180;
    const x = middle?.x ?? size.width / 2;
    const y = middle?.y ?? size.height / 2;
    return {
        x: x - (width / 2) * Math.cos(theta) + (height / 2) * Math.sin(theta),
        y: y - (width / 2) * Math.sin(theta) - (height / 2) * Math.cos(theta),
    };
};

const MARGIN = 28;

export function spots(
    page: { width: number; height: number },
    size: { width: number; height: number },
    angle: number,
    position: string,
) {
    const theta = (angle * Math.PI) / 180;
    const [cos, sin] = [Math.abs(Math.cos(theta)), Math.abs(Math.sin(theta))];
    const wide = size.width * cos + size.height * sin;
    const tall = size.width * sin + size.height * cos;
    if (position === 'Tiled') {
        const across = Math.min(60, Math.max(1, Math.ceil(page.width / (wide + MARGIN * 2))));
        const down = Math.min(60, Math.max(1, Math.ceil(page.height / (tall + MARGIN * 2))));
        return Array.from({ length: across * down }, (_, at) => ({
            x: (((at % across) + 0.5) * page.width) / across,
            y: ((Math.floor(at / across) + 0.5) * page.height) / down,
        }));
    }
    const word = position.toLowerCase();
    return [
        {
            x: word.includes('left')
                ? MARGIN + wide / 2
                : word.includes('right')
                  ? page.width - MARGIN - wide / 2
                  : page.width / 2,
            y: word.includes('top')
                ? page.height - MARGIN - tall / 2
                : word.includes('bottom')
                  ? MARGIN + tall / 2
                  : page.height / 2,
        },
    ];
}

export async function embedPicture(doc: PDFDocument, file: Blob, name = 'The image') {
    const bytes = await file.arrayBuffer();
    if (file.type === 'image/png') return doc.embedPng(bytes);
    const bitmap = await createImageBitmap(file).catch(() => undefined);
    if (!bitmap)
        throw new ToolError(`${name} can’t be opened`, 'Use a PNG, JPG or WebP image instead.');
    const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * scale)),
        Math.max(1, Math.round(bitmap.height * scale)),
    );
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return doc.embedPng(await blob.arrayBuffer());
}

const updated = (pages: number, total: number, words: string): [string, string] => [
    `${words} on ${pages === total ? 'every page' : count(pages, 'page')}`,
    count(total, 'page'),
];

export const addWatermark: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const picked = pageIndices(o.s('range'), total);
    const opacity = o.n('opacity') / 100;
    const angle = o.n('angle');
    const position = o.s('position') || 'Center';
    const picture = files.find(isPicture);
    if (o.s('kind') === 'Image') {
        if (!picture)
            throw new ToolError('Choose the watermark image', 'Add a PNG or JPG in the settings.');
        const image = await embedPicture(doc, picture, picture.name);
        for (const index of picked) {
            const page = doc.getPage(index);
            const width = (visibleSize(page).width * o.n('scale')) / 100;
            const height = (width * image.height) / image.width;
            for (const middle of spots(visibleSize(page), { width, height }, angle, position)) {
                const { x, y } = centred(page, width, height, angle, middle);
                page.drawImage(image, {
                    ...visualPoint(page, x, y),
                    width,
                    height,
                    opacity,
                    rotate: degrees(turnsOf(page) + angle),
                });
            }
        }
    } else {
        const text = o.s('text').trim();
        if (!text) throw new ToolError('Type the watermark text', 'It is drawn across the pages.');
        const pen = o.b('bold')
            ? await penFor(doc, StandardFonts.HelveticaBold, undefined, 'bold')
            : await penFor(doc);
        const color = o.s('color') || '#172033';
        const one = await textWidth(pen, text, color);
        for (const index of picked) {
            const page = doc.getPage(index);
            const { width, height } = visibleSize(page);
            const size = Math.min(o.n('size') || 54, (Math.hypot(width, height) * 0.9) / one);
            const box = { width: one * size, height: size * 0.7 };
            for (const middle of spots({ width, height }, box, angle, position)) {
                const { x, y } = centred(page, box.width, box.height, angle, middle);
                await drawWords(page, pen, text, { x, y, size, color, opacity, angle });
            }
        }
    }
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-watermark`, total)],
        status: updated(picked.length, total, 'Watermark'),
        tone: 'success',
        sections: [],
    };
};

export const isoDate = (text: string) => {
    const date = new Date(`${text}T00:00:00Z`);
    return (
        /^\d{4}-\d{2}-\d{2}$/.test(text) &&
        !Number.isNaN(date.valueOf()) &&
        date.toISOString().startsWith(text)
    );
};

const today = () => new Date().toLocaleDateString('sv-SE');

const stamped =
    (
        suffix: string,
        words: string,
        textsFor: (
            o: Options,
            at: { index: number; order: number; fill: (text: string) => string },
        ) => [string, string][],
    ): PdfEngine =>
    async (files, o) => {
        const { file, doc } = await openFirst(files);
        const total = doc.getPageCount();
        const picked = pageIndices(o.s('range'), total);
        const pen = await penFor(doc);
        const start = o.values.start === undefined ? 1 : o.n('start');
        for (const [order, index] of picked.entries()) {
            const known: Record<string, string> = {
                page: String(start + index),
                total: String(total),
                date: today(),
                file: stemOf(file.name),
            };
            const fill = (text: string) =>
                text.replace(/\{(page|total|date|file)\}/g, (_, key: string) => known[key] ?? '');
            for (const [text, position] of textsFor(o, { index, order, fill }))
                await stampEdge(doc.getPage(index), pen, text, position, o);
        }
        return {
            files: [pdfMade(await doc.save(), `${stemOf(file.name)}-${suffix}`, total)],
            status: updated(picked.length, total, words),
            tone: 'success',
            sections: [],
        };
    };

export const pageNumbers = stamped('numbered', 'Numbers', (o, { fill }) => [
    [fill(o.s('text') || '{page}'), o.s('position')],
]);

export const headerFooter = stamped('header-footer', 'Header and footer', (o, { fill }) => {
    if (!o.s('header').trim() && !o.s('footer').trim())
        throw new ToolError('Type a header or a footer', 'At least one of them needs some text.');
    return [
        [fill(o.s('header')), 'Top center'],
        [fill(o.s('footer')), 'Bottom center'],
    ];
});

export const addDate = stamped('dated', 'Date', (o) => {
    const date = o.s('date').trim() || today();
    if (!isoDate(date))
        throw new ToolError('Check the date', 'Type it as year-month-day, like 2026-03-31.');
    return [[date, o.s('position')]];
});

export const batesText = (o: Options, order: number) =>
    `${o.s('prefix')}${String(o.n('start') + order).padStart(o.n('digits'), '0')}${o.s('suffix')}`;

export const batesNumbers = stamped('bates', 'Bates numbers', (o, { order }) => [
    [batesText(o, order), o.s('position')],
]);

console.assert(
    JSON.stringify(
        spots({ width: 600, height: 800 }, { width: 100, height: 50 }, 0, 'Top left'),
    ) === '[{"x":78,"y":747}]' &&
        spots({ width: 600, height: 800 }, { width: 100, height: 50 }, 0, 'Tiled').length === 32,
    'watermarks go to their place',
);
console.assert(isoDate('2024-02-29') && !isoDate('2025-02-29'), 'only real dates are stamped');
