import type { ISectionOptions } from 'docx';

import { count } from '@/tools/images/report';
import {
    bodyOf,
    pageBlocks,
    type Block,
    type Grid,
    type Piece,
    type Run,
    type Zone,
} from '@/tools/pdf/page-layout';
import { needWords, readPages, shotKey, unreadNote, type ReadPage } from '@/tools/pdf/page-reader';
import type { PdfEngine } from '@/tools/pdf/pages';
import { stemOf } from '@/tools/pdf/report';

const TWIPS = 20;
export const WORD_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

type Docx = typeof import('docx');

const LEVELS = { h1: 'HEADING_1', h2: 'HEADING_2', h3: 'HEADING_3' } as const;

const isLevel = (kind: Block['kind']): kind is keyof typeof LEVELS => kind in LEVELS;

export function lineRuns(line: Piece[], drop = 0) {
    const parts: (Run & { lead: string })[] = [];
    let skip = drop;
    for (const [at, piece] of line.entries())
        for (const [index, run] of piece.runs.entries()) {
            const before = piece.runs[index - 1];
            const gap = before ? run.x - (before.x + before.w) : 0;
            const apart = before && (run.spaced || gap > Math.max(run.size, before.size) * 0.18);
            const lead = index ? (apart ? ' ' : '') : at ? '\t' : '';
            const cut = Math.min(skip, run.text.length);
            skip = Math.max(0, skip - run.text.length - lead.length);
            const text = run.text.slice(cut).trimStart();
            if (text) parts.push({ ...run, text, lead: parts.length ? lead : '' });
        }
    return parts;
}

function paragraph(D: Docx, block: Block, room: { left: number }, next = false) {
    const bullet =
        block.kind === 'bullet' ? (/^\S+\s*/.exec(block.text)?.[0].trim().length ?? 0) : 0;
    const children = block.lines.flatMap((line, index) => {
        const runs = lineRuns(line, index ? 0 : bullet);
        const before = block.lines[index - 1]?.at(-1)?.runs.at(-1)?.text ?? '';
        const hyphen = /[a-z]-$/.test(before) && /^[a-z]/.test(runs[0]?.text ?? '');
        return runs.map((run, at) => {
            const next = block.lines[index + 1]?.[0]?.runs[0]?.text ?? '';
            const ends = at === runs.length - 1 && /[a-z]-$/.test(run.text) && /^[a-z]/.test(next);
            const lead = at || !index ? run.lead : hyphen ? '' : ' ';
            return new D.TextRun({
                children: [
                    ...(lead === '\t' ? [new D.Tab()] : lead ? [lead] : []),
                    ends ? run.text.slice(0, -1) : run.text,
                ],
                bold: run.bold,
                italics: run.italic,
                size: Math.max(2, Math.round(run.size * 2)),
                font: run.font,
                color: run.color.slice(1),
            });
        });
    });
    const indent = Math.max(0, Math.round((block.box.x - room.left) * TWIPS));
    const first = block.lines[0] ?? [];
    return new D.Paragraph({
        children: next ? [new D.ColumnBreak(), ...children] : children,
        ...(isLevel(block.kind) ? { heading: D.HeadingLevel[LEVELS[block.kind]] } : {}),
        ...(bullet ? { numbering: { reference: 'dots', level: 0 } } : {}),
        alignment: {
            left: D.AlignmentType.LEFT,
            center: D.AlignmentType.CENTER,
            right: D.AlignmentType.RIGHT,
        }[block.align],
        ...(bullet || block.align !== 'left' ? {} : { indent: { left: indent } }),
        ...(first.length > 1
            ? {
                  tabStops: first.slice(1).map((piece) => ({
                      type: D.TabStopType.LEFT,
                      position: Math.round((piece.x - room.left) * TWIPS),
                  })),
              }
            : {}),
        spacing: {
            before: Math.round(Math.min(48, Math.max(0, block.gap - block.size * 0.3)) * TWIPS),
            after: 0,
        },
    });
}

function table(D: Docx, grid: Grid, size: number) {
    const line = grid.ruled
        ? { style: D.BorderStyle.SINGLE, size: 4, color: '94A3B8' }
        : { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
    const borders = { top: line, bottom: line, left: line, right: line };
    const widths = grid.widths.map((width) => Math.max(200, Math.round(width * TWIPS)));
    return new D.Table({
        columnWidths: widths,
        width: { size: widths.reduce((sum, width) => sum + width, 0), type: D.WidthType.DXA },
        borders: { ...borders, insideHorizontal: line, insideVertical: line },
        rows: grid.rows.map((row) => {
            let at = 0;
            return new D.TableRow({
                children: row.map((cell) => {
                    const width = widths
                        .slice(at, at + cell.span)
                        .reduce((sum, value) => sum + value, 0);
                    at += cell.span;
                    return new D.TableCell({
                        columnSpan: cell.span,
                        width: { size: width, type: D.WidthType.DXA },
                        margins: { left: 80, right: 80, top: 40, bottom: 40 },
                        children: [
                            new D.Paragraph({
                                children: [
                                    new D.TextRun({
                                        text: cell.text,
                                        bold: cell.bold,
                                        size: Math.round(size * 2),
                                    }),
                                ],
                            }),
                        ],
                    });
                }),
            });
        }),
    });
}

export function columnsOf(zones: Zone[]) {
    const parts: Zone[][][] = [];
    for (const zone of zones) {
        const part = parts.at(-1);
        const before = part?.at(-1)?.at(-1);
        const beside = before && zone.right > zone.left && zone.left >= before.right;
        if (part && beside) {
            const [column] = part;
            if (part.length === 1 && column.length > 1) {
                column.pop();
                parts.push([[before], [zone]]);
            } else part.push([zone]);
        } else if (part?.length === 1) part[0].push(zone);
        else parts.push([[zone]]);
    }
    return parts;
}

const COLUMN_GAP = 14;

async function sectionsOf(
    D: Docx,
    page: ReadPage,
    body: number,
    breaks: boolean,
): Promise<ISectionOptions[]> {
    const blocks = pageBlocks(page.zones, body);
    const left = Math.min(72, ...blocks.map((block) => block.box.x));
    const right = Math.min(72, ...blocks.map((block) => page.width - block.box.x - block.box.w));
    const top = Math.min(72, ...blocks.map((block) => block.box.y));
    const wide = page.width > page.height;
    const short = Math.round(Math.min(page.width, page.height) * TWIPS);
    const long = Math.round(Math.max(page.width, page.height) * TWIPS);
    const start = Math.max(14, left);
    const end = page.width - Math.max(14, Math.min(right, 72));
    const measures = {
        size: {
            width: short,
            height: long,
            orientation: wide ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT,
        },
        margin: {
            left: Math.round(start * TWIPS),
            right: Math.round((page.width - end) * TWIPS),
            top: Math.round(Math.max(14, top) * TWIPS),
            bottom: 36 * TWIPS,
        },
    };
    const contentOf = async (block: Block, from: number, next: boolean) => {
        if (block.grid) return table(D, block.grid, body);
        if (block.kind !== 'picture') return paragraph(D, block, { left: from }, next);
        const shot = page.shots.get(shotKey(block.box));
        if (!shot) return undefined;
        return new D.Paragraph({
            alignment: block.align === 'center' ? D.AlignmentType.CENTER : D.AlignmentType.LEFT,
            spacing: { before: 120, after: 120 },
            children: [
                ...(next ? [new D.ColumnBreak()] : []),
                new D.ImageRun({
                    type: shot.type === 'image/png' ? 'png' : 'jpg',
                    data: await shot.arrayBuffer(),
                    transformation: {
                        width: Math.round((block.box.w * 96) / 72),
                        height: Math.round((block.box.h * 96) / 72),
                    },
                    altText: { name: 'Picture', title: '', description: '' },
                }),
            ],
        });
    };
    const parts = columnsOf(page.zones);
    const made: ISectionOptions[] = [];
    for (const [index, columns] of (parts.length ? parts : [[[]]]).entries()) {
        const children = [];
        for (const [at, column] of columns.entries()) {
            const own = pageBlocks(column, body);
            const from = at ? column[0].left : left;
            if (at && own[0]?.grid)
                children.push(new D.Paragraph({ children: [new D.ColumnBreak()] }));
            for (const [order, block] of own.entries()) {
                const child = await contentOf(block, from, at > 0 && order === 0);
                if (child instanceof D.Table && children.at(-1) instanceof D.Table)
                    children.push(new D.Paragraph({}));
                if (child) children.push(child);
            }
        }
        const several = columns.length > 1;
        made.push({
            properties: {
                type: !index && breaks ? D.SectionType.NEXT_PAGE : D.SectionType.CONTINUOUS,
                page: measures,
                ...(several
                    ? {
                          column: {
                              count: columns.length,
                              equalWidth: false,
                              space: COLUMN_GAP * TWIPS,
                              children: columns.map(([zone], at) => {
                                  const until = columns[at + 1]?.[0].left ?? end + COLUMN_GAP;
                                  return new D.Column({
                                      width: Math.round(
                                          (until - (at ? zone.left : start) - COLUMN_GAP) * TWIPS,
                                      ),
                                      space: at < columns.length - 1 ? COLUMN_GAP * TWIPS : 0,
                                  });
                              }),
                          },
                      }
                    : {}),
            },
            children: children.length ? children : [new D.Paragraph({})],
        });
    }
    return made;
}

export const pdfToWord: PdfEngine = async (files, o, context) => {
    const { file, pages, unread } = await readPages(files, o, context, {
        colors: true,
        shots: true,
    });
    if (!pages.some((page) => page.shots.size)) needWords(pages, unread);
    const D = await import('docx');
    const body = bodyOf(pages.map((page) => page.zones));
    const sections: ISectionOptions[] = [];
    for (const page of pages)
        sections.push(...(await sectionsOf(D, page, body, o.s('pageBreaks') !== 'Let text flow')));
    const document = new D.Document({
        title: stemOf(file.name),
        numbering: {
            config: [
                {
                    reference: 'dots',
                    levels: [
                        {
                            level: 0,
                            format: D.LevelFormat.BULLET,
                            text: '•',
                            alignment: D.AlignmentType.LEFT,
                            style: { paragraph: { indent: { left: 360, hanging: 260 } } },
                        },
                    ],
                },
            ],
        },
        styles: {
            default: {
                document: { run: { font: 'Arial', size: Math.round(body * 2) } },
                heading1: { run: { color: '000000' } },
                heading2: { run: { color: '000000' } },
                heading3: { run: { color: '000000' } },
            },
        },
        sections,
    });
    const blocks = pages.flatMap((page) => pageBlocks(page.zones, body));
    const tables = blocks.filter((block) => block.grid).length;
    const shots = pages.reduce((sum, page) => sum + page.shots.size, 0);
    const made = await D.Packer.toBlob(document);
    return {
        files: [
            {
                name: `${stemOf(file.name)}.docx`,
                blob: new Blob([made], { type: WORD_TYPE }),
                pages: pages.length,
            },
        ],
        status: [
            unread
                ? `${count(unread, 'scanned page')} not read`
                : `${count(pages.length, 'page')} ready to edit`,
            count(pages.length, 'page'),
        ],
        tone: unread ? 'warning' : 'success',
        sections: [
            {
                title: 'Document',
                facts: [
                    ['Tables', String(tables)],
                    ['Pictures', String(shots)],
                    ...unreadNote(unread),
                    [
                        'Drawings',
                        pages.some((page) => page.scanned) ? 'And photos: left out' : 'Left out',
                    ],
                ],
            },
        ],
    };
};

const zone = (left: number, right: number): Zone => ({ left, right, pieces: [] });
console.assert(
    JSON.stringify(
        columnsOf([zone(0, 500), zone(0, 200), zone(250, 500), zone(0, 500)]).map((part) =>
            part.map((column) => column.length),
        ),
    ) === '[[1],[1,1],[1]]',
    'columns beside each other share a section',
);
