import {
    decodePDFRawStream,
    PDFArray,
    PDFDict,
    PDFName,
    PDFNumber,
    PDFRawStream,
    type PDFDocument,
} from 'pdf-lib';

import { glyphText, simpleTexts, type FontCodes } from '@/tools/pdf/font-codes';

const key = (name: string) => PDFName.of(name);
const inside = (dict: PDFDict | undefined, name: string) => {
    const value = dict?.lookup(key(name));
    return value instanceof PDFDict ? value : undefined;
};

const FILES: Record<string, () => Promise<{ default: string }>> = {
    Helvetica: () => import('pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf?url'),
    'Helvetica-Bold': () => import('pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf?url'),
    'Helvetica-Oblique': () => import('pdfjs-dist/standard_fonts/LiberationSans-Italic.ttf?url'),
    'Helvetica-BoldOblique': () =>
        import('pdfjs-dist/standard_fonts/LiberationSans-BoldItalic.ttf?url'),
    'Times-Roman': () => import('pdfjs-dist/standard_fonts/FoxitSerif.pfb?url'),
    'Times-Bold': () => import('pdfjs-dist/standard_fonts/FoxitSerifBold.pfb?url'),
    'Times-Italic': () => import('pdfjs-dist/standard_fonts/FoxitSerifItalic.pfb?url'),
    'Times-BoldItalic': () => import('pdfjs-dist/standard_fonts/FoxitSerifBoldItalic.pfb?url'),
    Courier: () => import('pdfjs-dist/standard_fonts/FoxitFixed.pfb?url'),
    'Courier-Bold': () => import('pdfjs-dist/standard_fonts/FoxitFixedBold.pfb?url'),
    'Courier-Oblique': () => import('pdfjs-dist/standard_fonts/FoxitFixedItalic.pfb?url'),
    'Courier-BoldOblique': () => import('pdfjs-dist/standard_fonts/FoxitFixedBoldItalic.pfb?url'),
};

const bytesAt = async (load: () => Promise<{ default: string }>) =>
    new Uint8Array(await (await fetch((await load()).default)).arrayBuffer());

const glyphsIn = (bytes: Uint8Array) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let at = 12; at < 12 + view.getUint16(4) * 16; at += 16)
        if (view.getUint32(at) === 0x6d617870) return view.getUint16(view.getUint32(at + 8) + 4);
    return 0;
};

function cidSet(doc: PDFDocument, count: number, has: (cid: number) => boolean) {
    const bits = new Uint8Array(Math.ceil(count / 8));
    for (let cid = 0; cid < count; cid++) if (has(cid)) bits[cid >> 3] |= 0x80 >> (cid & 7);
    return doc.context.register(doc.context.flateStream(bits));
}

function embeddedFits(doc: PDFDocument, font: FontCodes, level: number) {
    const base = font.dict.lookup(key('BaseFont'));
    const subset = base instanceof PDFName && /^[A-Z]{6}\+/.test(base.decodeText());
    if (!font.wide) {
        const type = font.dict.lookup(key('Subtype'));
        const about = inside(font.dict, 'FontDescriptor');
        return !(level === 1 && subset && type === key('Type1') && !about?.has(key('CharSet')));
    }
    const children = font.dict.lookup(key('DescendantFonts'));
    const child = children instanceof PDFArray ? children.lookup(0) : undefined;
    const about = child instanceof PDFDict ? inside(child, 'FontDescriptor') : undefined;
    if (!(child instanceof PDFDict) || !about) return false;
    const file = about.lookup(key('FontFile2'));
    if (file instanceof PDFRawStream && !child.has(key('CIDToGIDMap')))
        child.set(key('CIDToGIDMap'), key('Identity'));
    if (level > 1) about.delete(key('CIDSet'));
    else if (subset && !about.has(key('CIDSet'))) {
        const plain = child.lookup(key('CIDToGIDMap')) === key('Identity');
        const glyphs =
            file instanceof PDFRawStream && plain ? glyphsIn(decodePDFRawStream(file).decode()) : 0;
        about.set(
            key('CIDSet'),
            glyphs
                ? cidSet(doc, glyphs, () => true)
                : cidSet(
                      doc,
                      Math.max(0, ...font.used) + 1,
                      (cid) => cid === 0 || font.used.has(cid),
                  ),
        );
    }
    return true;
}

const isEmbedded = (font: FontCodes) => {
    if (font.dict.lookup(key('Subtype')) === key('Type3')) return true;
    const children = font.dict.lookup(key('DescendantFonts'));
    const child = children instanceof PDFArray ? children.lookup(0) : undefined;
    const about = inside(
        font.wide && child instanceof PDFDict ? child : font.dict,
        'FontDescriptor',
    );
    return ['FontFile', 'FontFile2', 'FontFile3'].some((name) => about?.has(key(name)));
};

const METRICS: Record<string, [number, number, number]> = {
    Helvetica: [905, -212, 716],
    Times: [857, -262, 662],
    Courier: [805, -250, 571],
};

export async function embedFonts(doc: PDFDocument, fonts: Iterable<FontCodes>, level: number) {
    const unfit = new Set<FontCodes>();
    const added = new Set<string>();
    const kept = new Map<string, ReturnType<PDFDocument['context']['register']>>();
    const { StandardFontEmbedder } = await import('pdf-lib');
    for (const font of fonts) {
        if (isEmbedded(font)) {
            if (!embeddedFits(doc, font, level)) unfit.add(font);
            continue;
        }
        const load = FILES[font.standard] as (typeof FILES)[string] | undefined;
        const sans = font.standard.startsWith('Helvetica');
        const { texts, named } = simpleTexts(font.dict.lookup(key('Encoding')));
        const windows = simpleTexts(key('WinAnsiEncoding')).texts;
        const embedder = StandardFontEmbedder.for(
            font.standard as unknown as Parameters<typeof StandardFontEmbedder.for>[0],
        );
        const natural = (code: number) => {
            try {
                return embedder.widthOfTextAtSize(texts[code] || ' ', 1000);
            } catch {
                return -1;
            }
        };
        const codes = [...font.used];
        const fits =
            load &&
            !font.wide &&
            !/symbol|dingbat|wingding/i.test(font.name) &&
            codes.every(
                (code) =>
                    Math.abs(natural(code) - font.width(code)) < 2 &&
                    (sans
                        ? texts[code] === windows[code]
                        : !named.has(code) || glyphText(named.get(code) ?? '') !== ''),
            );
        if (!load || !fits) {
            unfit.add(font);
            continue;
        }
        const { context } = doc;
        const file =
            kept.get(font.standard) ??
            context.register(
                await (async () => {
                    const bytes = await bytesAt(load);
                    return context.flateStream(
                        bytes,
                        sans ? { Length1: bytes.length } : { Subtype: 'Type1C' },
                    );
                })(),
            );
        kept.set(font.standard, file);
        added.add(font.name || font.standard);
        const [ascent, descent, cap] = METRICS[font.standard.split('-')[0]] ?? METRICS.Helvetica;
        const name = key(font.standard);
        const first = 32;
        font.dict.set(key('Subtype'), key(sans ? 'TrueType' : 'Type1'));
        font.dict.set(key('BaseFont'), name);
        if (sans) font.dict.set(key('Encoding'), key('WinAnsiEncoding'));
        font.dict.set(key('FirstChar'), PDFNumber.of(first));
        font.dict.set(key('LastChar'), PDFNumber.of(255));
        font.dict.set(
            key('Widths'),
            context.obj(
                Array.from({ length: 256 - first }, (_, at) => {
                    const width = natural(first + at);
                    return width < 0 ? 0 : Math.round(width);
                }),
            ),
        );
        font.dict.set(
            key('FontDescriptor'),
            context.register(
                context.obj({
                    Type: 'FontDescriptor',
                    FontName: font.standard,
                    Flags:
                        32 +
                        (font.standard.startsWith('Courier') ? 1 : 0) +
                        (font.standard.startsWith('Times') ? 2 : 0) +
                        (font.italic ? 64 : 0),
                    FontBBox: [-200, -300, 1200, 1000],
                    ItalicAngle: font.italic ? -12 : 0,
                    Ascent: ascent,
                    Descent: descent,
                    CapHeight: cap,
                    StemV: font.bold ? 140 : 80,
                    [sans ? 'FontFile2' : 'FontFile3']: file,
                }),
            ),
        );
    }
    return { unfit, added };
}
