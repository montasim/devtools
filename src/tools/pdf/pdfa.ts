import {
    decodePDFRawStream,
    degrees,
    PDFArray,
    PDFBool,
    PDFDict,
    PDFHexString,
    PDFName,
    PDFNumber,
    PDFRawStream,
    PDFRef,
    PDFStream,
    type PDFDocument,
    type PDFPage,
} from 'pdf-lib';

import { byteLabel } from '@/lib/text-counts';
import { count } from '@/tools/images/report';
import { srgbProfile } from '@/tools/pdf/color-profile';
import { fontCodes, type FontCodes } from '@/tools/pdf/font-codes';
import { addInvisible, invisibleFont, type BlankFont } from '@/tools/pdf/invisible-text';
import { turnsOf, visibleSize, visualPoint } from '@/tools/pdf/layout';
import { pageGlyphs } from '@/tools/pdf/page-glyphs';
import { textRuns } from '@/tools/pdf/page-layout';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { embedFonts } from '@/tools/pdf/pdfa-fonts';
import { canvasBlob, drawAt, readPdf } from '@/tools/pdf/raster';
import { pdfMade, stemOf } from '@/tools/pdf/report';
import { xmlText } from '@/tools/pdf/xml-text';

const key = (name: string) => PDFName.of(name);
const inside = (dict: PDFDict | undefined, name: string) => {
    const value = dict?.lookup(key(name));
    return value instanceof PDFDict ? value : undefined;
};
const wordAt = (dict: PDFDict, name: string) => {
    const value = dict.lookup(key(name));
    return value instanceof PDFName ? value.decodeText() : '';
};
const numberAt = (dict: PDFDict, name: string, other: number) => {
    const value = dict.lookup(key(name));
    return value instanceof PDFNumber ? value.asNumber() : other;
};

const ACTIONS = new Set(['GoTo', 'GoToR', 'URI', 'Thread', 'Named', 'SubmitForm']);
const NAMED = new Set(['NextPage', 'PrevPage', 'FirstPage', 'LastPage']);
const NOTES = new Set([
    'Text',
    'Link',
    'FreeText',
    'Line',
    'Square',
    'Circle',
    'Polygon',
    'PolyLine',
    'Highlight',
    'Underline',
    'Squiggly',
    'StrikeOut',
    'Stamp',
    'Caret',
    'Ink',
    'Popup',
    'Widget',
]);
const OLD_ONLY = new Set(['Polygon', 'PolyLine', 'Caret']);

const plainAction = (dict: PDFDict, name: string) => {
    const action = dict.lookup(key(name));
    if (!(action instanceof PDFDict)) return true;
    const kind = wordAt(action, 'S');
    const fine = ACTIONS.has(kind) && (kind !== 'Named' || NAMED.has(wordAt(action, 'N')));
    if (fine) action.delete(key('Next'));
    else dict.delete(key(name));
    return fine;
};

type Used = { dicts: PDFDict[]; forms: PDFRawStream[]; states: PDFDict[]; images: PDFRawStream[] };

function usedBy(start: (PDFDict | undefined)[]): Used {
    const used: Used = { dicts: [], forms: [], states: [], images: [] };
    const seen = new Set<unknown>();
    const queue = [...start];
    for (let own = queue.pop(); own || queue.length; own = queue.pop()) {
        if (!own || seen.has(own)) continue;
        seen.add(own);
        used.dicts.push(own);
        const states = inside(own, 'ExtGState');
        for (const name of states?.keys() ?? []) {
            const state = states?.lookup(name);
            if (state instanceof PDFDict) used.states.push(state);
        }
        for (const group of ['XObject', 'Pattern']) {
            const things = inside(own, group);
            for (const name of things?.keys() ?? []) {
                const thing = things?.lookup(name);
                if (!(thing instanceof PDFRawStream) || seen.has(thing)) continue;
                seen.add(thing);
                if (wordAt(thing.dict, 'Subtype') === 'Image') used.images.push(thing);
                else {
                    used.forms.push(thing);
                    queue.push(inside(thing.dict, 'Resources'));
                }
            }
        }
        const fonts = inside(own, 'Font');
        for (const name of fonts?.keys() ?? []) {
            const font = fonts?.lookup(name);
            if (font instanceof PDFDict) queue.push(inside(font, 'Resources'));
        }
    }
    return used;
}

const looks = (dict: PDFDict) => {
    const normal = inside(dict, 'AP')?.lookup(key('N'));
    if (normal instanceof PDFRawStream) return [normal];
    if (!(normal instanceof PDFDict)) return [];
    return normal
        .keys()
        .map((name) => normal.lookup(name))
        .filter((one): one is PDFRawStream => one instanceof PDFRawStream);
};

const isClear = (state: PDFDict) => {
    const mask = state.lookup(key('SMask'));
    const blend = state.lookup(key('BM'));
    return (
        numberAt(state, 'CA', 1) < 1 ||
        numberAt(state, 'ca', 1) < 1 ||
        mask instanceof PDFDict ||
        (blend !== undefined && blend !== key('Normal') && blend !== key('Compatible'))
    );
};

function cleanDocument(doc: PDFDocument, level: number) {
    const { catalog, context } = doc;
    const gone = new Map<string, number>();
    const drop = (what: string, times = 1) => gone.set(what, (gone.get(what) ?? 0) + times);
    const names = inside(catalog, 'Names');
    if (names?.has(key('JavaScript'))) {
        names.delete(key('JavaScript'));
        drop('Scripts');
    }
    if (names?.has(key('EmbeddedFiles')) && level < 3) {
        names.delete(key('EmbeddedFiles'));
        catalog.delete(key('AF'));
        drop('Attached files');
    }
    if (!plainAction(catalog, 'OpenAction')) drop('Actions');
    for (const name of ['AA', 'Perms', 'Requirements', 'Version', 'Collection'])
        catalog.delete(key(name));
    const attached: PDFRef[] = [];
    for (const [ref, object] of context.enumerateIndirectObjects()) {
        const dict = object instanceof PDFStream ? object.dict : object;
        if (!(dict instanceof PDFDict)) continue;
        if (dict.get(key('Type')) === key('Metadata')) context.delete(ref);
        dict.delete(key('Metadata'));
        if (dict.has(key('PieceInfo'))) dict.delete(key('PieceInfo'));
        for (const name of ['A', 'PA']) if (!plainAction(dict, name)) drop('Actions');
        if (dict.get(key('Type')) === key('Filespec') && dict.has(key('EF'))) {
            attached.push(ref);
            if (!dict.has(key('AFRelationship')))
                dict.set(key('AFRelationship'), key('Unspecified'));
            if (!dict.has(key('UF')) && dict.has(key('F')))
                dict.set(key('UF'), dict.get(key('F')) ?? key(''));
            const file = inside(dict, 'EF')?.lookup(key('F'));
            if (file instanceof PDFStream && !file.dict.has(key('Subtype')))
                file.dict.set(key('Subtype'), key('application/octet-stream'));
        }
        if (object instanceof PDFRawStream) {
            const filter = object.dict.lookup(key('Filter'));
            const filters = filter instanceof PDFArray ? filter.asArray() : [filter];
            if (filters.includes(key('LZWDecode')) && filters.length === 1) {
                const made = context.flateStream(decodePDFRawStream(object).decode());
                for (const [name, value] of object.dict.entries())
                    if (!['Filter', 'DecodeParms', 'Length'].includes(name.decodeText()))
                        made.dict.set(name, value);
                context.assign(ref, made);
            }
        }
    }
    if (level === 3 && attached.length) catalog.set(key('AF'), context.obj(attached));
    const layers = inside(catalog, 'OCProperties');
    if (layers && level > 1) {
        const others = layers.lookup(key('Configs'));
        const all = [
            layers.lookup(key('D')),
            ...(others instanceof PDFArray
                ? others.asArray().map((_, at) => others.lookup(at))
                : []),
        ];
        for (const [at, one] of all.entries())
            if (one instanceof PDFDict) {
                one.set(key('Name'), PDFHexString.fromText(`Layers ${at + 1}`));
                one.delete(key('AS'));
            }
    } else catalog.delete(key('OCProperties'));
    return { gone, drop, layers: Boolean(layers) };
}

function cleanNotes(doc: PDFDocument, page: PDFPage, level: number) {
    const notes = page.node.Annots();
    const kept: PDFRef[] = [];
    let dropped = 0;
    let unseen = false;
    for (const raw of notes?.asArray() ?? []) {
        const note = doc.context.lookup(raw);
        if (!(note instanceof PDFDict)) continue;
        const kind = wordAt(note, 'Subtype');
        if (!NOTES.has(kind) || (level === 1 && OLD_ONLY.has(kind))) {
            dropped += 1;
            continue;
        }
        const flags = numberAt(note, 'F', 0);
        const hidden = Boolean(flags & (2 | 32));
        if (hidden && kind !== 'Popup') {
            dropped += 1;
            continue;
        }
        note.set(
            key('F'),
            PDFNumber.of(((flags | 4) & ~(1 | 2 | 32 | 256)) | (kind === 'Text' ? 24 : 0)),
        );
        note.delete(key('AA'));
        const shown = inside(note, 'AP');
        for (const name of ['D', 'R']) shown?.delete(key(name));
        if (level === 1) {
            if (numberAt(note, 'CA', 1) < 1) unseen = true;
            note.delete(key('CA'));
        }
        if (!shown && kind !== 'Link' && kind !== 'Popup') unseen = true;
        kept.push(raw instanceof PDFRef ? raw : doc.context.register(note));
    }
    if (notes) page.node.set(key('Annots'), doc.context.obj(kept));
    return { dropped, unseen };
}

async function drawAgain(
    doc: PDFDocument,
    page: PDFPage,
    view: Awaited<ReturnType<typeof readPdf>>['doc'],
    index: number,
    font: BlankFont,
) {
    const { canvas } = await drawAt(view, index + 1, 200);
    const blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
    canvas.width = 0;
    const source = await view.getPage(index + 1);
    await source.getOperatorList();
    const runs = await textRuns(source);
    const links = page.node
        .Annots()
        ?.asArray()
        .filter((raw) => {
            const note = doc.context.lookup(raw);
            return note instanceof PDFDict && wordAt(note, 'Subtype') === 'Link';
        });
    page.node.set(key('Contents'), doc.context.register(doc.context.flateStream('')));
    page.node.set(key('Resources'), doc.context.obj({}));
    page.node.set(key('Annots'), doc.context.obj(links ?? []));
    page.node.delete(key('Group'));
    const image = await doc.embedJpg(await blob.arrayBuffer());
    page.drawImage(image, {
        ...visualPoint(page, 0, 0),
        ...visibleSize(page),
        rotate: degrees(turnsOf(page)),
    });
    addInvisible(page, font, runs);
}

export function xmpPacket(
    info: { title: string; author: string; subject: string; keywords: string },
    dates: { made: string; changed: string },
    level: string,
) {
    const list = (kind: string, inner: string) => `<rdf:${kind}>${inner}</rdf:${kind}>`;
    const alt = (text: string) =>
        list('Alt', `<rdf:li xml:lang="x-default">${xmlText(text)}</rdf:li>`);
    return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdfaid:part>${level[0]}</pdfaid:part><pdfaid:conformance>${level[1].toUpperCase()}</pdfaid:conformance><dc:format>application/pdf</dc:format>${info.title ? `<dc:title>${alt(info.title)}</dc:title>` : ''}${info.author ? `<dc:creator>${list('Seq', `<rdf:li>${xmlText(info.author)}</rdf:li>`)}</dc:creator>` : ''}${info.subject ? `<dc:description>${alt(info.subject)}</dc:description>` : ''}${info.keywords ? `<pdf:Keywords>${xmlText(info.keywords)}</pdf:Keywords>` : ''}<pdf:Producer>DevTools</pdf:Producer><xmp:CreateDate>${dates.made}</xmp:CreateDate><xmp:ModifyDate>${dates.changed}</xmp:ModifyDate></rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}

const quiet = (read: () => string | undefined) => {
    try {
        return read() ?? '';
    } catch {
        return '';
    }
};

const secondsOf = (date: Date) => `${date.toISOString().slice(0, 19)}Z`;

function writeInfo(doc: PDFDocument, level: string) {
    const info = {
        title: quiet(() => doc.getTitle()),
        author: quiet(() => doc.getAuthor()),
        subject: quiet(() => doc.getSubject()),
        keywords: quiet(() => doc.getKeywords()),
    };
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);
    const known = (() => {
        try {
            return doc.getCreationDate();
        } catch {
            return undefined;
        }
    })();
    const made = known && !Number.isNaN(known.valueOf()) ? known : now;
    delete doc.context.trailerInfo.Info;
    if (info.title) doc.setTitle(info.title);
    if (info.author) doc.setAuthor(info.author);
    if (info.subject) doc.setSubject(info.subject);
    if (info.keywords) doc.setKeywords([info.keywords]);
    doc.setProducer('DevTools');
    doc.setCreationDate(made);
    doc.setModificationDate(now);
    const { context, catalog } = doc;
    catalog.set(
        key('Metadata'),
        context.register(
            context.stream(
                new TextEncoder().encode(
                    xmpPacket(info, { made: secondsOf(made), changed: secondsOf(now) }, level),
                ),
                { Type: 'Metadata', Subtype: 'XML' },
            ),
        ),
    );
    const id = PDFHexString.of(crypto.randomUUID().replaceAll('-', '').toUpperCase());
    context.trailerInfo.ID = context.obj([id, id]);
}

export const LEVELS = ['1b', '1a', '2b', '2u', '2a', '3b', '3u', '3a'];

export const toPdfA: PdfEngine = async (files, o, context) => {
    const { PDFHeader } = await import('pdf-lib');
    const wanted = LEVELS.find((one) => o.s('level').endsWith(one)) ?? '2b';
    const part = Number(wanted[0]);
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const { gone, drop, layers } = cleanDocument(doc, part);
    const form = doc.getForm();
    let flattened = 0;
    if (inside(doc.catalog, 'AcroForm')) {
        const fields = form.getFields().length;
        try {
            form.flatten();
            flattened = fields;
            doc.catalog.delete(key('AcroForm'));
        } catch {
            const own = inside(doc.catalog, 'AcroForm');
            for (const name of ['XFA', 'NeedAppearances']) own?.delete(key(name));
        }
    }
    const fonts = new Map<PDFRef, FontCodes>();
    const redraw = new Set<number>();
    const pageFonts = new Map<number, Set<FontCodes>>();
    const uses = new Map<number, Used>();
    for (const page of doc.getPageIndices()) {
        context.signal.throwIfAborted();
        const one = doc.getPage(page);
        one.node.delete(key('AA'));
        const { dropped, unseen } = cleanNotes(doc, one, part);
        if (dropped) drop('Notes and media', dropped);
        const { glyphs } = pageGlyphs(doc, one, fonts);
        const seen = new Set(glyphs.filter((glyph) => glyph.mode !== 3).map((one) => one.font));
        const notes = (one.node.Annots()?.asArray() ?? []).flatMap((raw) => {
            const note = doc.context.lookup(raw);
            return note instanceof PDFDict ? looks(note) : [];
        });
        const used = usedBy([
            one.node.Resources(),
            ...notes.map((note) => inside(note.dict, 'Resources')),
        ]);
        for (const own of usedBy(notes.map((note) => inside(note.dict, 'Resources'))).dicts) {
            const held = inside(own, 'Font');
            for (const name of held?.keys() ?? []) {
                const dict = held?.lookup(name);
                if (!(dict instanceof PDFDict)) continue;
                const known = [...fonts.values()].find((font) => font.dict === dict);
                const font = known ?? fontCodes(dict);
                if (!known) {
                    for (let code = 32; code < 127; code++) font.used.add(code);
                    fonts.set(doc.context.register(dict), font);
                }
                seen.add(font);
            }
        }
        used.forms.push(...notes);
        pageFonts.set(page, seen);
        uses.set(page, used);
        if (unseen || (layers && part === 1)) redraw.add(page);
    }
    const checked = new Set([...pageFonts.values()].flatMap((own) => [...own]));
    const { unfit, added } = await embedFonts(doc, checked, part);
    const { default: cmykUrl } = await import('pdfjs-dist/iccs/CGATS001Compat-v2-micro.icc?url');
    const cmyk = doc.context.register(
        doc.context.flateStream(new Uint8Array(await (await fetch(cmykUrl)).arrayBuffer()), {
            N: 4,
        }),
    );
    for (const [page, { dicts, forms, states, images }] of uses) {
        const old = part === 1;
        if ([...(pageFonts.get(page) ?? [])].some((font) => unfit.has(font))) redraw.add(page);
        if (old && states.some(isClear)) redraw.add(page);
        for (const image of images) {
            const filter = image.dict.lookup(key('Filter'));
            const filters = filter instanceof PDFArray ? filter.asArray() : [filter];
            if (old && (image.dict.has(key('SMask')) || filters.includes(key('JPXDecode'))))
                redraw.add(page);
            for (const name of ['Interpolate', 'Alternates', 'OPI']) image.dict.delete(key(name));
        }
        for (const one of forms) {
            if (wordAt(one.dict, 'Subtype') === 'PS') redraw.add(page);
            for (const name of ['Ref', 'OPI', 'PS']) one.dict.delete(key(name));
            if (old) one.dict.delete(key('Group'));
        }
        if (old) doc.getPage(page).node.delete(key('Group'));
        for (const state of states) {
            for (const name of ['TR', 'TR2', 'HTP']) state.delete(key(name));
            if (numberAt(state, 'OPM', 0) === 1) state.set(key('OPM'), PDFNumber.of(0));
        }
        for (const own of dicts) {
            const spaces = inside(own, 'ColorSpace') ?? doc.context.obj({});
            spaces.set(key('DefaultCMYK'), doc.context.obj(['ICCBased', cmyk]));
            own.set(key('ColorSpace'), spaces);
        }
    }
    if (redraw.size) {
        const { doc: view } = await readPdf(files);
        const font = invisibleFont(doc);
        for (const [at, index] of [...redraw].entries()) {
            context.signal.throwIfAborted();
            await drawAgain(doc, doc.getPage(index), view, index, font);
            context.progress(at + 1, redraw.size);
        }
    }
    const marked = inside(doc.catalog, 'MarkInfo')?.lookup(key('Marked')) === PDFBool.True;
    const tagged = marked && doc.catalog.has(key('StructTreeRoot')) && !redraw.size && !flattened;
    const readable = [...checked].every((font) =>
        [...font.used].every((code) => font.text(code) !== ''),
    );
    const best =
        wanted[1] === 'a' && !(tagged && readable)
            ? part > 1 && readable
                ? 'u'
                : 'b'
            : wanted[1] === 'u' && !readable
              ? 'b'
              : wanted[1];
    const level = `${part}${best}`;
    if (best !== 'a') {
        doc.catalog.delete(key('StructTreeRoot'));
        doc.catalog.delete(key('MarkInfo'));
    }
    doc.catalog.set(
        key('OutputIntents'),
        doc.context.obj([
            {
                Type: 'OutputIntent',
                S: 'GTS_PDFA1',
                OutputConditionIdentifier: PDFHexString.fromText('sRGB'),
                Info: PDFHexString.fromText('sRGB'),
                DestOutputProfile: doc.context.register(
                    doc.context.flateStream(srgbProfile(), { N: 3 }),
                ),
            },
        ]),
    );
    writeInfo(doc, level);
    doc.context.header = PDFHeader.forVersion(1, part === 1 ? 4 : 7);
    const bytes = await doc.save({ useObjectStreams: part > 1, updateFieldAppearances: false });
    const made = pdfMade(bytes, `${stemOf(file.name)}-pdfa-${level}`, total);
    const lower = level !== wanted;
    const pages = [...redraw]
        .toSorted((a, b) => a - b)
        .map((index) => index + 1)
        .join(', ');
    return {
        files: [made],
        status: [
            `Saved as PDF/A-${level}`,
            `${count(total, 'page')}, ${byteLabel(made.blob.size)}`,
        ],
        tone: lower || redraw.size ? 'warning' : 'success',
        sections: [
            {
                title: 'Archive copy',
                facts: [
                    ['Level', `PDF/A-${level}`],
                    ...(lower
                        ? [
                              [
                                  `Not ${wanted}`,
                                  wanted[1] === 'a'
                                      ? 'Level a needs a tagged PDF, and this one isn’t tagged'
                                      : 'Some letters have no known meaning in the PDF',
                              ] as [string, string],
                          ]
                        : []),
                    ...(added.size
                        ? [['Fonts added', String(added.size)] as [string, string]]
                        : []),
                    ...(pages
                        ? [
                              [
                                  'Redrawn as pictures',
                                  `Page ${pages}. The text can still be searched`,
                              ] as [string, string],
                          ]
                        : []),
                    ...(flattened
                        ? [['Form fields', `${flattened} fixed on the page`] as [string, string]]
                        : []),
                    ...[...gone].map(([what]): [string, string] => [what, 'Removed']),
                    ['Check', 'Not checked by a validator'],
                ],
            },
        ],
    };
};

console.assert(
    xmpPacket(
        { title: 'A & B', author: '', subject: '', keywords: '' },
        { made: '', changed: '' },
        '2b',
    )
        .replace(/\s+/g, ' ')
        .includes('<pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>'),
    'the level is written in the metadata',
);
