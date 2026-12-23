import {
    PDFDict,
    PDFName,
    PDFNumber,
    PDFString,
    PDFHexString,
    type PDFDocument,
    type PDFPage,
} from 'pdf-lib';

import { ToolError } from '@/tools/define';
import { count } from '@/tools/images/report';
import { bytesFrom, contentOf, tokensOf } from '@/tools/pdf/content';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { pdfMade, stemOf } from '@/tools/pdf/report';

type Block = { from: number; to: number; sure: boolean; key: string };

type Names = { hidden: Set<string>; faded: Set<string> };

const isTurned = (numbers: number[]) =>
    Math.abs(numbers[1] ?? 0) > 0.01 && Math.abs(numbers[0] ?? 0) > 0.01;

export function watermarksIn(source: string, names: Names): Block[] {
    const tokens = tokensOf(source);
    const blocks: Block[] = [];
    const marked: { from: number; watermark: boolean }[] = [];
    const saved: number[] = [];
    let operands = 0;
    for (const [index, token] of tokens.entries()) {
        if (!token.op) continue;
        const before = tokens.slice(operands, index).map((one) => one.text);
        const from = tokens[operands]?.from ?? token.from;
        operands = index + 1;
        if (token.text === 'BDC' || token.text === 'BMC') {
            const artifact = before[0] === '/Artifact' && before.includes('/Watermark');
            const layer = before[0] === '/OC' && names.hidden.has((before[1] ?? '').slice(1));
            marked.push({ from, watermark: artifact || layer });
        } else if (token.text === 'EMC') {
            const open = marked.pop();
            if (open?.watermark && !marked.some((one) => one.watermark))
                blocks.push({ from: open.from, to: token.to, sure: true, key: 'marked' });
        } else if (token.text === 'q') saved.push(index);
        else if (token.text === 'Q') {
            const start = saved.pop();
            if (start === undefined || saved.length) continue;
            const inner = tokens.slice(start, index + 1);
            const words = inner.map((one) => one.text);
            const faded = words.some(
                (word, at) => word === 'gs' && names.faded.has((words[at - 1] ?? '').slice(1)),
            );
            const turned = words.some(
                (word, at) =>
                    (word === 'Tm' || word === 'cm') &&
                    isTurned(words.slice(Math.max(0, at - 6), at).map(Number)),
            );
            const text = words.filter((word) => /^[(<][^<]/.test(word));
            const pictures = words.filter((word) => word === 'Do').length;
            const shows = text.length > 0 || pictures > 0;
            if (faded && shows && (turned || pictures > 0) && inner.length < 200)
                blocks.push({
                    from: tokens[start]?.from ?? 0,
                    to: token.to,
                    sure: false,
                    key: `${pictures}:${text.join('')}`,
                });
        }
    }
    return blocks.filter(
        (block) =>
            !blocks.some(
                (other) => other !== block && other.from <= block.from && other.to >= block.to,
            ),
    );
}

const within = (dict: PDFDict | undefined, key: string) => {
    const value = dict?.lookup(PDFName.of(key));
    return value instanceof PDFDict ? value : undefined;
};

const keyText = (name: PDFName) => name.decodeText();

function namesFor(page: PDFPage): Names {
    const resources = page.node.Resources();
    const states = within(resources, 'ExtGState');
    const layers = within(resources, 'Properties');
    const faded = new Set<string>();
    const hidden = new Set<string>();
    for (const [name] of states?.entries() ?? []) {
        const alpha = within(states, keyText(name))?.lookup(PDFName.of('ca'));
        if (alpha instanceof PDFNumber && alpha.asNumber() < 0.95) faded.add(keyText(name));
    }
    for (const [name] of layers?.entries() ?? []) {
        const label = within(layers, keyText(name))?.lookup(PDFName.of('Name'));
        if (
            (label instanceof PDFString || label instanceof PDFHexString) &&
            /watermark/i.test(label.decodeText())
        )
            hidden.add(keyText(name));
    }
    return { faded, hidden };
}

function dropNotes(page: PDFPage) {
    const notes = page.node.Annots();
    if (!notes) return 0;
    let gone = 0;
    for (let index = notes.size() - 1; index >= 0; index--) {
        const note = notes.lookup(index);
        if (
            note instanceof PDFDict &&
            note.lookup(PDFName.of('Subtype')) === PDFName.of('Watermark')
        ) {
            notes.remove(index);
            gone += 1;
        }
    }
    return gone;
}

function removeFrom(doc: PDFDocument) {
    const pages = doc.getPages().map((page) => {
        const content = contentOf(page);
        return { page, content, blocks: watermarksIn(content, namesFor(page)) };
    });
    const seen = new Map<string, number>();
    for (const { blocks } of pages)
        for (const key of new Set(blocks.filter((one) => !one.sure).map((one) => one.key)))
            seen.set(key, (seen.get(key) ?? 0) + 1);
    const enough = Math.max(1, Math.ceil(pages.length / 2));
    let cleaned = 0;
    for (const { page, content, blocks } of pages) {
        const gone = blocks.filter((block) => block.sure || (seen.get(block.key) ?? 0) >= enough);
        if (gone.length) {
            let kept = '';
            let at = 0;
            for (const block of gone.sort((a, b) => a.from - b.from)) {
                kept += content.slice(at, block.from);
                at = block.to;
            }
            const stream = doc.context.flateStream(bytesFrom(kept + content.slice(at)));
            page.node.set(PDFName.of('Contents'), doc.context.register(stream));
        }
        if (dropNotes(page) + gone.length) cleaned += 1;
    }
    return cleaned;
}

export const removeWatermark: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const cleaned = removeFrom(doc);
    if (!cleaned)
        throw new ToolError(
            'No watermark was found',
            'It finds marks that PDF software added. A mark that is part of a scan or of the page’s own text can’t be removed here.',
        );
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-no-watermark`, total)],
        status: [`Watermark removed from ${count(cleaned, 'page')}`, count(total, 'page')],
        tone: 'success',
        sections: [],
    };
};

const probe = watermarksIn(
    'BT (Hi \\) there) Tj ET q /G1 gs BT 0.7 0.7 -0.7 0.7 9 9 Tm <4142> Tj ET Q /Artifact <</Subtype /Watermark>> BDC q Q EMC',
    { faded: new Set(['G1']), hidden: new Set() },
);
console.assert(
    probe.length === 2 && probe[0]?.key === '0:<4142>' && probe[1]?.sure === true,
    'turned, faded stamps and marked watermarks are found, page text is kept',
);
