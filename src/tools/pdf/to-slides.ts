import { buildZip } from '@/lib/zip';
import { count } from '@/tools/images/report';
import {
    bodyOf,
    blocksIn,
    piecesOf,
    zonesOf,
    type Block,
    type Box,
    type Piece,
} from '@/tools/pdf/page-layout';
import { needWords, readPages, unreadNote, type ReadPage } from '@/tools/pdf/page-reader';
import type { PdfEngine } from '@/tools/pdf/pages';
import { stemOf } from '@/tools/pdf/report';
import { deckParts, slideXml } from '@/tools/pdf/slide-parts';
import { lineRuns } from '@/tools/pdf/to-word';
import { xmlText } from '@/tools/pdf/xml-text';

export const SLIDES_TYPE =
    'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const EMU = 12_700;
const emu = (points: number) => Math.round(points * EMU);

type Placed = { scale: number; dx: number; dy: number };

function runXml(run: ReturnType<typeof lineRuns>[number], scale: number) {
    const lead = run.lead === '\t' ? '\t' : run.lead;
    const size = Math.min(400_000, Math.max(100, Math.round(run.size * scale * 100)));
    const looks = `${run.bold ? ' b="1"' : ''}${run.italic ? ' i="1"' : ''}`;
    const face = xmlText(run.font);
    return `<a:r><a:rPr lang="en-US" sz="${size}"${looks} dirty="0"><a:solidFill><a:srgbClr val="${run.color.slice(1).toUpperCase()}"/></a:solidFill><a:latin typeface="${face}"/><a:cs typeface="${face}"/></a:rPr><a:t>${xmlText(lead + run.text)}</a:t></a:r>`;
}

function shape(
    id: number,
    box: Box,
    lines: Piece[][],
    look: { align: Block['align']; size: number; angle?: number },
    { scale, dx, dy }: Placed,
) {
    const step =
        lines.length > 1
            ? ((lines.at(-1)?.[0].base ?? 0) - lines[0][0].base) / (lines.length - 1)
            : look.size * 1.2;
    const width = (box.w * 1.04 + 4) * scale;
    const left =
        look.align === 'center'
            ? box.x - box.w * 0.02 - 2
            : look.align === 'right'
              ? box.x - box.w * 0.04 - 4
              : box.x;
    const height = step * lines.length * scale;
    const top = lines[0][0].base - look.size * 0.93 - (step - look.size * 1.15) * 0.8;
    const turn = look.angle ? ` rot="${Math.round(look.angle * 60_000)}"` : '';
    const at = look.angle
        ? turned(lines[0][0], look.angle, width / scale, height / scale)
        : { x: left, y: top };
    const algn = { left: 'l', center: 'ctr', right: 'r' }[look.align];
    const content = lines
        .map((line) =>
            lineRuns(line)
                .map((run) => runXml(run, scale))
                .join(''),
        )
        .join('<a:br/>');
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${turn}><a:off x="${emu(at.x * scale + dx)}" y="${emu(at.y * scale + dy)}"/><a:ext cx="${emu(width)}" cy="${Math.max(1, emu(height))}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="${algn}"><a:lnSpc><a:spcPts val="${Math.max(100, Math.round(step * scale * 100))}"/></a:lnSpc></a:pPr>${content}</a:p></p:txBody></p:sp>`;
}

function turned(piece: Piece, angle: number, width: number, height: number) {
    const theta = (angle * Math.PI) / 180;
    const [run] = piece.runs;
    const across = width / 2;
    const down = height / 2 - run.size * 0.93;
    const cx = run.x + across * Math.cos(theta) - down * Math.sin(theta);
    const cy = run.y + across * Math.sin(theta) + down * Math.cos(theta);
    return { x: cx - width / 2, y: cy - height / 2 };
}

function slideOf(page: ReadPage, body: number, frame: { width: number; height: number }) {
    const scale = Math.min(frame.width / page.width, frame.height / page.height);
    const placed = {
        scale,
        dx: (frame.width - page.width * scale) / 2,
        dy: (frame.height - page.height * scale) / 2,
    };
    const level = page.drawing.runs.filter((run) => !run.angle);
    const blocks = zonesOf(piecesOf(level)).flatMap((zone) =>
        zone.pieces.length ? blocksIn(zone, body) : [],
    );
    const boxes = blocks.flatMap((block) =>
        block.lines.some((line) => line.length > 1)
            ? block.lines.flat().map((piece) => ({
                  box: piece as Box,
                  lines: [[piece]],
                  align: 'left' as const,
                  size: piece.size,
              }))
            : [{ box: block.box, lines: block.lines, align: block.align, size: block.size }],
    );
    const picture = page.background
        ? {
              name: `page${page.number}.${page.background.type === 'image/png' ? 'png' : 'jpg'}`,
              blob: page.background,
          }
        : undefined;
    const back = picture
        ? `<p:pic><p:nvPicPr><p:cNvPr id="2" name="Page background" descr=""/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${emu(placed.dx)}" y="${emu(placed.dy)}"/><a:ext cx="${emu(page.width * scale)}" cy="${emu(page.height * scale)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
        : '';
    const texts = [
        ...boxes.map((one, index) => shape(index + 3, one.box, one.lines, one, placed)),
        ...page.drawing.runs
            .filter((run) => run.angle)
            .map((run, index) => {
                const piece = piecesOf([run])[0];
                return shape(
                    boxes.length + index + 3,
                    piece,
                    [[piece]],
                    { align: 'left', size: run.size, angle: run.angle },
                    placed,
                );
            }),
    ];
    return { xml: slideXml(back + texts.join('')), picture };
}

export const pdfToSlides: PdfEngine = async (files, o, context) => {
    const { file, pages, unread } = await readPages(files, o, context, {
        colors: true,
        background: true,
        running: true,
    });
    if (!pages.some((page) => page.background)) needWords(pages, unread);
    const body = bodyOf(pages.map((page) => page.zones));
    const [first] = pages;
    const most = 56 * 72;
    const least = 72;
    const fit = Math.min(1, most / Math.max(first.width, first.height));
    const frame = {
        width: Math.max(least, first.width * fit),
        height: Math.max(least, first.height * fit),
    };
    const parts = deckParts(
        pages.map((page) => slideOf(page, body, frame)),
        { width: emu(frame.width), height: emu(frame.height) },
        xmlText(stemOf(file.name)),
    );
    const { blob } = await buildZip(parts, true, { signal: context.signal });
    return {
        files: [
            {
                name: `${stemOf(file.name)}.pptx`,
                blob: new Blob([blob], { type: SLIDES_TYPE }),
                pages: pages.length,
            },
        ],
        status: [
            unread
                ? `${count(unread, 'scanned page')} kept as a picture`
                : `${count(pages.length, 'slide')} ready to edit`,
            count(pages.length, 'slide'),
        ],
        tone: unread ? 'warning' : 'success',
        sections: [
            {
                title: 'Slides',
                facts: [
                    ['Text', 'In text boxes'],
                    ['Pictures', 'Behind the text'],
                    ...unreadNote(unread),
                ],
            },
        ],
    };
};
