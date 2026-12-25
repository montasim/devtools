import {
    PDFArray,
    PDFDict,
    PDFName,
    PDFNumber,
    PDFStream,
    type PDFDocument,
    type PDFObject,
} from 'pdf-lib';

import { paperName } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { ToolError } from '@/tools/define';
import { count } from '@/tools/images/report';
import { bytesOf, pdfProblem, qpdf } from '@/tools/pdf/io';
import { turnsOf, visibleSize } from '@/tools/pdf/layout';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { stemOf, type PdfResult, type PdfTable } from '@/tools/pdf/report';

const get = (object: PDFDict | undefined, key: string) => object?.lookup(PDFName.of(key));
const nameOf = (object?: PDFObject) => (object instanceof PDFName ? object.decodeText() : '');
const dictOf = (object?: PDFObject) => (object instanceof PDFDict ? object : undefined);
const tag = (object: PDFDict, key: string) => nameOf(get(object, key));

const ANNOTATIONS: Record<string, string> = {
    Link: 'Link',
    Widget: 'Form field',
    Highlight: 'Highlight',
    Underline: 'Underline',
    Text: 'Note',
    Ink: 'Drawing',
    FreeText: 'Typed text',
    Stamp: 'Stamp',
    Square: 'Rectangle',
    Circle: 'Circle',
    StrikeOut: 'Strikethrough',
    Redact: 'Redaction mark',
    FileAttachment: 'Attached file',
};

const SPACES: Record<string, string> = {
    DeviceRGB: 'RGB',
    DeviceGray: 'Gray',
    DeviceCMYK: 'CMYK',
    ICCBased: 'ICC profile',
    CalRGB: 'Calibrated RGB',
    CalGray: 'Calibrated gray',
    Indexed: 'Palette',
    Separation: 'Spot color',
    DeviceN: 'Several inks',
    Lab: 'Lab',
};

type Font = { name: string; kind: string; embedded: boolean };

type Found = {
    fonts: Font[];
    sizes: Map<string, number>;
    images: { width: number; height: number; space: string; bytes: number }[];
    annotations: Map<string, number>;
    attachments: number;
};

const add = (map: Map<string, number>, key: string, by = 1) =>
    map.set(key, (map.get(key) ?? 0) + by);

const FONT_FILES = ['FontFile', 'FontFile2', 'FontFile3'];

const spaceOf = (dict: PDFDict) => {
    const space = get(dict, 'ColorSpace');
    const first = nameOf(space instanceof PDFArray ? space.lookup(0) : space);
    return SPACES[first] ?? (first || (dict.has(PDFName.of('ImageMask')) ? 'Mask' : 'Not said'));
};

const numberOf = (object?: PDFObject) => (object instanceof PDFNumber ? object.asNumber() : 0);

function lookThrough(doc: PDFDocument): Found {
    const fonts = new Map<string, Font>();
    const found: Found = {
        fonts: [],
        sizes: new Map(),
        images: [],
        annotations: new Map(),
        attachments: 0,
    };
    const programs = new Set<PDFObject>();
    const objects = doc.context.enumerateIndirectObjects();
    for (const [, object] of objects) {
        const dict = dictOf(object);
        if (!dict) continue;
        for (const key of FONT_FILES) {
            const program = get(dict, key);
            if (program) programs.add(program);
        }
    }
    for (const [, object] of objects) {
        const dict = object instanceof PDFStream ? object.dict : dictOf(object);
        if (!dict) continue;
        const type = tag(dict, 'Type');
        const kind = tag(dict, 'Subtype');
        if (type === 'Font' && !kind.startsWith('CIDFont')) {
            const name = tag(dict, 'BaseFont') || tag(dict, 'Name') || kind || 'Unnamed font';
            const inner = get(dict, 'DescendantFonts');
            const descendant =
                inner instanceof PDFArray && inner.size() ? dictOf(inner.lookup(0)) : undefined;
            const about =
                dictOf(get(dict, 'FontDescriptor')) ?? dictOf(get(descendant, 'FontDescriptor'));
            fonts.set(name, {
                name,
                kind: kind || 'Unknown',
                embedded: kind === 'Type3' || FONT_FILES.some((key) => Boolean(get(about, key))),
            });
        }
        if (ANNOTATIONS[kind] && (type === 'Annot' || dict.has(PDFName.of('Rect'))))
            add(found.annotations, ANNOTATIONS[kind]);
        if (!(object instanceof PDFStream)) continue;
        const bytes = object.getContentsSize();
        const image = kind === 'Image';
        if (image)
            found.images.push({
                width: numberOf(get(dict, 'Width')),
                height: numberOf(get(dict, 'Height')),
                space: spaceOf(dict),
                bytes,
            });
        if (type === 'EmbeddedFile') found.attachments += 1;
        add(
            found.sizes,
            image
                ? 'Images'
                : programs.has(object)
                  ? 'Fonts'
                  : type === 'Metadata'
                    ? 'Metadata'
                    : type === 'EmbeddedFile'
                      ? 'Attached files'
                      : 'Page content',
            bytes,
        );
    }
    found.fonts = [...fonts.values()].sort((a, b) => a.name.localeCompare(b.name));
    return found;
}

const report = (
    file: File,
    table: PdfTable,
    status: [string, string],
    suffix: string,
): PdfResult => ({
    files: [],
    status,
    tone: table.rows.length ? 'success' : 'muted',
    sections: [],
    table,
    base: `${stemOf(file.name)}-${suffix}`,
});

const points = (width: number, height: number) =>
    `${Math.round(width * 100) / 100} × ${Math.round(height * 100) / 100} pt`;

const mm = (value: number) => Math.round((value / 72) * 254) / 10;

export const pageSizes: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const pages = doc.getPages().map((page) => ({ ...visibleSize(page), turn: turnsOf(page) }));
    const groups = new Map<string, number>();
    for (const { width, height } of pages) add(groups, paperName(width, height));
    const wide = pages.filter(({ width, height }) => width > height).length;
    return report(
        file,
        {
            title: 'Pages',
            stats: [
                ['Pages', String(pages.length)],
                ['Portrait', String(pages.length - wide)],
                ['Landscape', String(wide)],
                ['Sizes', String(groups.size)],
            ],
            columns: ['Page', 'Paper', 'Millimeters', 'Points', 'Turned'],
            rows: pages.map(({ width, height, turn }, index) => [
                String(index + 1),
                paperName(width, height).replace(/^(\d.*mm)$/, 'Custom'),
                `${mm(width)} × ${mm(height)} mm`,
                points(width, height),
                turn ? `${turn}°` : 'No',
            ]),
        },
        [
            groups.size === 1 ? `Every page is ${[...groups.keys()][0]}` : `${groups.size} sizes`,
            count(pages.length, 'page'),
        ],
        'page-sizes',
    );
};

export const pageCounter: PdfEngine = async (files, _o, context) => {
    const rows: string[][] = [];
    let total = 0;
    for (const [index, file] of files.entries()) {
        context.signal.throwIfAborted();
        const { doc } = await openFirst([file]);
        const pages = doc.getPageCount();
        const first = visibleSize(doc.getPage(0));
        total += pages;
        rows.push([
            file.name,
            String(pages),
            paperName(first.width, first.height),
            byteLabel(file.size),
        ]);
        context.progress(index + 1, files.length);
    }
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDFs to count.');
    return report(
        file,
        {
            title: 'Page count',
            stats: [
                ['Pages', String(total)],
                ['PDFs', String(files.length)],
                ['Average', String(Math.round((total / files.length) * 10) / 10)],
            ],
            columns: ['PDF', 'Pages', 'First page', 'Size'],
            rows,
        },
        [count(total, 'page'), count(files.length, 'PDF')],
        'page-count',
    );
};

export const versionChecker: PdfEngine = async (files) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to check.');
    const bytes = await bytesOf(file);
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096));
    const facts = await (await qpdf()).inspect(bytes).catch(async (error: unknown) => {
        throw await pdfProblem(error, file.name);
    });
    const opened = facts.needsPassword ? undefined : await openFirst([file]).catch(() => undefined);
    const version = facts.pdfVersion || /%PDF-([\d.]+)/.exec(head)?.[1];
    if (!version || (!opened && !facts.needsPassword))
        throw new ToolError(
            'This PDF can’t be opened',
            `${file.name} is damaged or isn’t a PDF. Save it again and open the new copy.`,
        );
    const locked = 'Locked: open it with the password to see';
    const yes = (value: boolean) => (value ? 'Yes' : 'No');
    return report(
        file,
        {
            title: 'Version and protection',
            stats: [
                ['PDF version', version],
                ['Pages', facts.pageCount === null ? '—' : String(facts.pageCount)],
                ['Encrypted', yes(facts.encrypted)],
            ],
            columns: ['Check', 'Result'],
            rows: [
                ['PDF version', version],
                ['Encrypted', yes(facts.encrypted)],
                ['Needs a password to open', yes(facts.needsPassword)],
                ['Fast web view', yes(/\/Linearized\s+\d/.test(head))],
                [
                    'Tagged for accessibility',
                    opened ? yes(Boolean(get(opened.doc.catalog, 'StructTreeRoot'))) : locked,
                ],
                ['Form fields', opened ? yes(opened.doc.getForm().getFields().length > 0) : locked],
                ['File size', byteLabel(file.size)],
            ],
        },
        [`PDF ${version}`, facts.encrypted ? 'Encrypted' : 'Not encrypted'],
        'version',
    );
};

export const fontInspector: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const { fonts } = lookThrough(doc);
    const missing = fonts.filter((font) => !font.embedded).length;
    return {
        ...report(
            file,
            {
                title: 'Fonts',
                stats: [
                    ['Fonts', String(fonts.length)],
                    ['Embedded', String(fonts.length - missing)],
                    ['Not embedded', String(missing)],
                ],
                columns: ['Font', 'Kind', 'Embedded'],
                rows: fonts.map((font) => [
                    font.name.replace(/^[A-Z]{6}\+/, ''),
                    font.kind + (/^[A-Z]{6}\+/.test(font.name) ? ', only the used letters' : ''),
                    font.embedded ? 'Yes' : 'No: the reader picks a similar font',
                ]),
            },
            [
                !fonts.length
                    ? 'No fonts: the pages may be scans'
                    : missing
                      ? `${count(missing, 'font')} not embedded`
                      : 'Every font is embedded',
                count(fonts.length, 'font'),
            ],
            'fonts',
        ),
        tone: missing ? 'warning' : fonts.length ? 'success' : 'muted',
    };
};

export const colorSpaces: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const { images, annotations } = lookThrough(doc);
    const spaces = new Map<
        string,
        { total: number; bytes: number; largest: string; area: number }
    >();
    for (const image of images) {
        const kept = spaces.get(image.space) ?? { total: 0, bytes: 0, largest: '', area: 0 };
        const area = image.width * image.height;
        spaces.set(image.space, {
            total: kept.total + 1,
            bytes: kept.bytes + image.bytes,
            area: Math.max(area, kept.area),
            largest: area > kept.area ? `${image.width} × ${image.height} px` : kept.largest,
        });
    }
    const notes = [...annotations.values()].reduce((sum, value) => sum + value, 0);
    return report(
        file,
        {
            title: 'Image color spaces and annotations',
            stats: [
                ['Images', String(images.length)],
                ['Color spaces', String(spaces.size)],
                ['Annotations', String(notes)],
            ],
            columns: ['Kind', 'Name', 'Count', 'Details'],
            rows: [
                ...[...spaces].map(([space, { total, bytes, largest }]) => [
                    'Images',
                    space,
                    String(total),
                    `Largest ${largest}, ${byteLabel(bytes)} in all`,
                ]),
                ...[...annotations].map(([kind, total]) => [
                    'Annotation',
                    kind,
                    String(total),
                    '—',
                ]),
            ],
        },
        [
            images.length ? count(images.length, 'image') : 'No images in this PDF',
            count(notes, 'annotation'),
        ],
        'color-spaces',
    );
};

export const sizeAnalyzer: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const { sizes } = lookThrough(doc);
    const known = [...sizes.values()].reduce((sum, value) => sum + value, 0);
    const pages = doc.getPageCount();
    const rest = Math.max(0, file.size - known);
    const parts = [...sizes, ['Structure and links', rest] as [string, number]].sort(
        (a, b) => b[1] - a[1],
    );
    const share = (bytes: number) => `${Math.round((bytes / Math.max(1, file.size)) * 100)}%`;
    return report(
        file,
        {
            title: 'What takes the space',
            stats: [
                ['File size', byteLabel(file.size)],
                ['Pages', String(pages)],
                ['Per page', byteLabel(Math.round(file.size / pages))],
            ],
            columns: ['Part', 'Size', 'Share'],
            rows: parts.map(([label, bytes]) => [label, byteLabel(bytes), share(bytes)]),
        },
        [`Mostly ${parts[0]?.[0].toLowerCase() ?? ''}`, byteLabel(file.size)],
        'size',
    );
};

export const structureInspector: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const { fonts, images, annotations, attachments } = lookThrough(doc);
    const outline = dictOf(get(doc.catalog, 'Outlines'));
    const notes = [...annotations].map(([kind, total]) => [`Annotation: ${kind}`, String(total)]);
    const objects = doc.context.enumerateIndirectObjects().length;
    const version = /%PDF-([\d.]+)/.exec(doc.context.header.toString())?.[1] ?? 'Unknown';
    return report(
        file,
        {
            title: 'Structure',
            stats: [
                ['Pages', String(doc.getPageCount())],
                ['Objects', objects.toLocaleString('en-US')],
                ['Fonts', String(fonts.length)],
                ['Images', String(images.length)],
            ],
            columns: ['Part', 'In this PDF'],
            rows: [
                ['PDF version', version],
                ['Pages', String(doc.getPageCount())],
                ['Objects', objects.toLocaleString('en-US')],
                ['Fonts', String(fonts.length)],
                ['Images', String(images.length)],
                ['Attached files', String(attachments)],
                ['Form fields', String(doc.getForm().getFields().length)],
                ['Bookmarks', outline?.has(PDFName.of('First')) ? 'Yes' : 'No'],
                ['Tagged for accessibility', get(doc.catalog, 'StructTreeRoot') ? 'Yes' : 'No'],
                ['Scripts', hasScript(doc) ? 'Yes' : 'No'],
                ...notes,
            ],
        },
        [`${objects.toLocaleString('en-US')} objects`, count(doc.getPageCount(), 'page')],
        'structure',
    );
};

const hasScript = (doc: PDFDocument) =>
    doc.context
        .enumerateIndirectObjects()
        .some(([, object]) => dictOf(object)?.has(PDFName.of('JS')) ?? false);
