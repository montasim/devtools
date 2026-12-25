import { degrees, PDFDocument, type PDFPage } from 'pdf-lib';

import { ToolError, type RunContext } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { openEditable, PDF_MAX_PAGES } from '@/tools/pdf/io';
import {
    bookletFaces,
    embedVisible,
    pageIndices,
    pagesIn,
    paperSize,
    placePage,
    setCrop,
    turnsOf,
    visibleSize,
} from '@/tools/pdf/layout';
import { pdfMade, stemOf, type PdfMade, type PdfResult } from '@/tools/pdf/report';

export type PageRef = { file: number; page: number; turn?: number };

export type PdfEngine = (files: File[], o: Options, context: RunContext) => Promise<PdfResult>;

export const openAll = async (files: File[], context: RunContext) => {
    const docs: PDFDocument[] = [];
    for (const [index, file] of files.entries()) {
        context.signal.throwIfAborted();
        docs.push(await openEditable(file));
        context.progress(index + 1, files.length + 1);
    }
    return docs;
};

export async function openFirst(files: File[]) {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to work on.');
    return { file, doc: await openEditable(file) };
}

export function flattenForm(doc: PDFDocument) {
    try {
        const form = doc.getForm();
        const total = form.getFields().length;
        if (total) form.flatten();
        return total;
    } catch {
        return 0;
    }
}

export async function copyPages(docs: PDFDocument[], order: PageRef[]) {
    if (!order.length)
        throw new ToolError('No pages are left', 'Keep at least one page of the PDF.');
    if (order.length > PDF_MAX_PAGES)
        throw new ToolError('Too many pages', `A PDF made here has up to ${PDF_MAX_PAGES} pages.`);
    const target = await PDFDocument.create({ updateMetadata: false });
    const used = docs.map((_, file) => order.filter((ref) => ref.file === file));
    const copies: PDFPage[][] = [];
    for (const [index, doc] of docs.entries())
        copies.push(
            await target.copyPages(
                doc,
                (used[index] ?? []).map((ref) => ref.page),
            ),
        );
    const next = docs.map(() => 0);
    for (const { file, turn = 0 } of order) {
        const page = copies[file]?.[next[file] ?? 0];
        next[file] = (next[file] ?? 0) + 1;
        if (!page) continue;
        if (turn) page.setRotation(degrees((turnsOf(page) + turn) % 360));
        target.addPage(page);
    }
    return target;
}

const ordered =
    (
        suffix: string,
        words: (made: number, total: number) => string,
        orderOf: (total: number, o: Options) => number[],
    ): PdfEngine =>
    async (files, o) => {
        const { file, doc } = await openFirst(files);
        const total = doc.getPageCount();
        const order = orderOf(total, o);
        flattenForm(doc);
        const made = await copyPages(
            [doc],
            order.map((page) => ({ file: 0, page })),
        );
        const pages = made.getPageCount();
        const title = doc.getTitle();
        if (title) made.setTitle(title);
        return {
            files: [pdfMade(await made.save(), `${stemOf(file.name)}-${suffix}`, pages)],
            status: [words(pages, total), count(pages, 'page')],
            tone: 'success',
            sections: [
                {
                    title: 'Pages',
                    facts: [
                        ['Before', String(total)],
                        ['After', String(pages)],
                    ],
                },
            ],
        };
    };

const all = (total: number) => Array.from({ length: total }, (_, index) => index);

const needRange = (o: Options) => {
    if (!o.s('range').trim())
        throw new ToolError('Pick the pages', 'Click pages, or type them like 1-3, 5.');
    return o.s('range');
};

const without = (total: number, o: Options) => {
    const gone = new Set(pageIndices(needRange(o), total));
    return all(total).filter((page) => !gone.has(page));
};

export const extractPages = ordered(
    'pages',
    (made, total) => `${made} of ${count(total, 'page')} kept`,
    (total, o) => pageIndices(needRange(o), total),
);

export const deletePages = ordered(
    'trimmed',
    (made, total) => `${count(total - made, 'page')} deleted`,
    without,
);

export const duplicatePages = ordered(
    'duplicated',
    (made, total) => `${count(made - total, 'page')} duplicated`,
    (total, o) => {
        const twice = new Set(pageIndices(needRange(o), total));
        return all(total).flatMap((page) => (twice.has(page) ? [page, page] : [page]));
    },
);

export const reversePages = ordered(
    'reversed',
    () => 'Last page first',
    (total) => all(total).reverse(),
);

export const oddOrEven = ordered(
    'odd-even',
    (made, total) => `${made} of ${count(total, 'page')} kept`,
    (total, o) => {
        const even = o.s('parity') === 'Even';
        if (even && total < 2)
            throw new ToolError('There are no even pages', 'This PDF has only one page.');
        return all(total).filter((page) => page % 2 === (even ? 1 : 0));
    },
);

const TURNS: Record<string, number> = { '90° right': 90, 'Upside down': 180, '90° left': 270 };

export const rotatePages: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const turn = TURNS[o.s('turn')] ?? 90;
    const pages = pageIndices(o.s('range'), total);
    for (const index of pages) {
        const page = doc.getPage(index);
        page.setRotation(degrees((turnsOf(page) + turn) % 360));
    }
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-rotated`, total)],
        status: [`${count(pages.length, 'page')} turned`, count(total, 'page')],
        tone: 'success',
        sections: [],
    };
};

export const splitPdf: PdfEngine = async (files, o, context) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const mode = o.s('mode');
    const step = mode === 'Every page' ? 1 : Math.max(1, Math.round(o.n('step')));
    const parts =
        mode === 'Ranges'
            ? pagesIn(needRange(o), total)
            : Array.from({ length: Math.ceil(total / step) }, (_, part) =>
                  all(total).slice(part * step, (part + 1) * step),
              );
    flattenForm(doc);
    const stem = stemOf(file.name);
    const digits = String(total).length;
    const named = (page: number) => String(page + 1).padStart(digits, '0');
    const made: PdfMade[] = [];
    for (const [index, part] of parts.entries()) {
        context.signal.throwIfAborted();
        const copy = await copyPages(
            [doc],
            part.map((page) => ({ file: 0, page })),
        );
        const from = named(part[0] ?? 0);
        const to = named(part.at(-1) ?? 0);
        const label = from === to ? `page-${from}` : `pages-${from}-${to}`;
        const twice = made.some((one) => one.name === `${stem}-${label}.pdf`);
        made.push(
            pdfMade(
                await copy.save(),
                `${stem}-${label}${twice ? `-${index + 1}` : ''}`,
                part.length,
            ),
        );
        context.progress(index + 1, parts.length);
    }
    return {
        files: made,
        base: `${stem}-split`,
        status: [
            `Split into ${count(made.length, 'PDF')}`,
            `${count(total, 'page')} in the original`,
        ],
        tone: 'success',
        sections: [],
    };
};

const isRef = (value: unknown): value is PageRef =>
    typeof value === 'object' &&
    value !== null &&
    Number.isInteger((value as PageRef).file) &&
    Number.isInteger((value as PageRef).page);

export const arrangePages: PdfEngine = async (files, o, context) => {
    if (!files.length) throw new ToolError('Add a PDF', 'Choose the PDFs to join.');
    const docs = await openAll(files, context);
    const given = o.values.order;
    const order = Array.isArray(given)
        ? given
              .filter(isRef)
              .filter((ref) => ref.page < (docs[ref.file]?.getPageCount() ?? 0) && ref.page >= 0)
        : docs.flatMap((doc, file) => doc.getPageIndices().map((page) => ({ file, page })));
    docs.forEach(flattenForm);
    const made = await copyPages(docs, order);
    const [first] = files;
    const name = files.length > 1 ? 'merged' : `${stemOf(first?.name ?? 'document')}-arranged`;
    return {
        files: [pdfMade(await made.save(), name, order.length)],
        status: [
            files.length > 1
                ? `${count(files.length, 'PDF')} joined`
                : `${count(order.length, 'page')} in the new order`,
            count(order.length, 'page'),
        ],
        tone: 'success',
        sections: [],
    };
};

export const interleave: PdfEngine = async (files, o, context) => {
    if (files.length < 2)
        throw new ToolError(
            'Add the back scans',
            'Choose two PDFs: the fronts first, then the backs.',
        );
    const docs = await openAll(files.slice(0, 2), context);
    const [fronts = 0, backs = 0] = docs.map((doc) => doc.getPageCount());
    const order: PageRef[] = [];
    for (let page = 0; page < Math.max(fronts, backs); page++) {
        if (page < fronts) order.push({ file: 0, page });
        if (page < backs)
            order.push({ file: 1, page: o.s('backs') === 'Reverse' ? backs - 1 - page : page });
    }
    docs.forEach(flattenForm);
    const made = await copyPages(docs, order);
    return {
        files: [pdfMade(await made.save(), 'front-and-back', order.length)],
        status: [
            fronts === backs
                ? `${fronts} fronts and ${backs} backs paired`
                : `${fronts} fronts and ${backs} backs: some sheets have one side`,
            count(order.length, 'page'),
        ],
        tone: fronts === backs ? 'success' : 'warning',
        sections: [],
    };
};

const imposed =
    (booklet: boolean): PdfEngine =>
    async (files, o, context) => {
        const { file, doc } = await openFirst(files);
        flattenForm(doc);
        const pages = doc.getPages();
        const [width, height] = paperSize(
            o.s('paper'),
            booklet || o.s('orientation') === 'Landscape',
        );
        const per = booklet ? 2 : Number(o.s('per')) || 4;
        const wide = width >= height;
        const short = Math.floor(Math.sqrt(per));
        const long = Math.ceil(per / short);
        const columns = wide ? long : short;
        const rows = wide ? short : long;
        const gap = o.n('gap');
        const cellWidth = (width - (columns + 1) * gap) / columns;
        const cellHeight = (height - (rows + 1) * gap) / rows;
        const faces: (number | undefined)[][] = booklet
            ? bookletFaces(pages.length, o.s('binding') === 'Right')
            : Array.from({ length: Math.ceil(pages.length / per) }, (_, sheet) =>
                  pages.slice(sheet * per, (sheet + 1) * per).map((__, cell) => sheet * per + cell),
              );
        const target = await PDFDocument.create();
        for (const [done, face] of faces.entries()) {
            context.signal.throwIfAborted();
            const sheet = target.addPage([width, height]);
            for (const [cell, index] of face.entries()) {
                const page = index === undefined ? undefined : pages[index];
                if (!page) continue;
                placePage(
                    sheet,
                    await embedVisible(target, page),
                    {
                        x: gap + (cell % columns) * (cellWidth + gap),
                        y: height - (Math.floor(cell / columns) + 1) * (cellHeight + gap),
                        width: cellWidth,
                        height: cellHeight,
                    },
                    false,
                    o.b('border'),
                );
            }
            context.progress(done + 1, faces.length);
        }
        const suffix = booklet ? 'booklet' : `${per}-up`;
        return {
            files: [pdfMade(await target.save(), `${stemOf(file.name)}-${suffix}`, faces.length)],
            status: booklet
                ? [
                      `Print both sides on ${count(faces.length / 2, 'sheet')}, flip on the short edge`,
                      `${count(pages.length, 'page')} → ${count(faces.length, 'side')}`,
                  ]
                : [
                      `${count(pages.length, 'page')} on ${count(faces.length, 'sheet')}`,
                      `${o.s('paper')} · ${columns} × ${rows}`,
                  ],
            tone: 'success',
            sections: [],
        };
    };

export const nUp = imposed(false);
export const booklet = imposed(true);

const edges = (o: Options, whole = { width: 100, height: 100 }) => ({
    top: (o.n('top') * whole.height) / 100,
    right: (o.n('right') * whole.width) / 100,
    bottom: (o.n('bottom') * whole.height) / 100,
    left: (o.n('left') * whole.width) / 100,
});

const reworked =
    (
        suffix: string,
        verb: string,
        sizeFor: (page: PDFPage, o: Options) => { sheet: [number, number]; x: number; y: number },
    ): PdfEngine =>
    async (files, o, context) => {
        const { file, doc } = await openFirst(files);
        flattenForm(doc);
        const pages = doc.getPages();
        const picked = new Set(pageIndices(o.s('range'), pages.length));
        const target = await PDFDocument.create();
        for (const [index, page] of pages.entries()) {
            context.signal.throwIfAborted();
            if (!picked.has(index)) {
                const [copy] = await target.copyPages(doc, [index]);
                if (copy) target.addPage(copy);
                continue;
            }
            const { sheet, x, y } = sizeFor(page, o);
            const { width, height } = visibleSize(page);
            const own = suffix === 'margins';
            placePage(
                target.addPage(sheet),
                await embedVisible(target, page),
                own ? { x, y, width, height } : { x: 0, y: 0, width: sheet[0], height: sheet[1] },
                o.s('fit') === 'Stretch',
            );
            context.progress(index + 1, pages.length);
        }
        return {
            files: [pdfMade(await target.save(), `${stemOf(file.name)}-${suffix}`, pages.length)],
            status: [`${count(picked.size, 'page')} ${verb}`, count(pages.length, 'page')],
            tone: 'success',
            sections: [],
        };
    };

export const resizePages = reworked('resized', 'resized', (_, o) => ({
    sheet:
        o.s('paper') === 'Custom'
            ? [o.n('width'), o.n('height')]
            : paperSize(o.s('paper'), o.s('orientation') === 'Landscape'),
    x: 0,
    y: 0,
}));

export const addMargins = reworked('margins', 'got wider margins', (page, o) => {
    const { width, height } = visibleSize(page);
    const { top, right, bottom, left } = edges(o);
    return { sheet: [width + left + right, height + top + bottom], x: left, y: bottom };
});

export type PageBox = { left: number; right: number; top: number; bottom: number };

export const cropPages: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const picked = pageIndices(o.s('range'), total);
    const found = o.values.boxes as Record<number, PageBox | null> | undefined;
    let blank = 0;
    for (const index of picked) {
        const page = doc.getPage(index);
        const { width, height } = visibleSize(page);
        const box = found?.[index];
        if (found && !box) {
            blank += 1;
            continue;
        }
        const { top, right, bottom, left } = box
            ? {
                  top: box.top * height,
                  right: box.right * width,
                  bottom: box.bottom * height,
                  left: box.left * width,
              }
            : edges(o, o.s('unit') === 'Percent' ? { width, height } : undefined);
        if (width - left - right < 1 || height - top - bottom < 1)
            throw new ToolError(
                'The crop leaves nothing',
                `The margins are larger than page ${index + 1}. Use smaller ones.`,
            );
        setCrop(page, left, bottom, width - right, height - top);
    }
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-cropped`, total)],
        status: [
            `${count(picked.length - blank, 'page')} cropped${blank ? ` · ${count(blank, 'blank page')} left as is` : ''}`,
            count(total, 'page'),
        ],
        tone: 'success',
        sections: [
            {
                title: 'Good to know',
                facts: [
                    [
                        'Cropped parts',
                        'They are hidden, not deleted. Use Rasterize PDF or Redact PDF to remove them for good.',
                    ],
                ],
            },
        ],
    };
};
