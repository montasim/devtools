import type { PDFDocument as Doc } from 'pdf-lib';

import { byteLabel } from '@/lib/text-counts';
import { ToolError } from '@/tools/define';
import { count } from '@/tools/images/report';
import { bytesOf, LOCKED, qpdf } from '@/tools/pdf/io';
import type { PdfEngine } from '@/tools/pdf/pages';
import { drawAt, canvasBlob, readPdf } from '@/tools/pdf/raster';
import { pdfMade, stemOf } from '@/tools/pdf/report';

const FAULTS: [RegExp, string][] = [
    [/can't find PDF header/i, 'The start of the file is missing or has extra bytes'],
    [/can't find startxref|unable to find trailer/i, 'The end of the file is missing'],
    [/reconstruct|xref|cross-reference/i, 'The file’s index was broken'],
    [/stream length|endstream|EOF while/i, 'Some parts had the wrong length'],
    [/duplicate|loop|cycle/i, 'Some parts pointed at each other'],
    [/page/i, 'The list of pages was broken'],
    [/filter|flate|inflate|decod/i, 'Some compressed data was damaged'],
];

export function faultsIn(notes: string[]) {
    const found = notes.map(
        (note) =>
            FAULTS.find(([pattern]) => pattern.test(note))?.[1] ?? 'Some objects were damaged',
    );
    return [...new Set(found)];
}

const notesOf = (text: string) =>
    text.split(/\r?\n/).filter((line) => /WARNING|error|damaged|expected|unable/i.test(line));

export async function pageTotal(bytes: Uint8Array) {
    const { PDFDocument } = await import('pdf-lib');
    try {
        return (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount();
    } catch {
        return 0;
    }
}

export async function rebuilt(bytes: Uint8Array) {
    const engine = await qpdf();
    const { exitCode, stderr, files } = await engine.run(
        ['in.pdf', 'out.pdf', '--object-streams=generate'],
        { 'in.pdf': bytes },
    );
    if (/invalid password/i.test(stderr))
        throw new ToolError(LOCKED, 'Use Unlock PDF first, then repair the copy it gives you.', {
            tool: 'unlock-pdf',
        });
    const made = files['out.pdf'] as Uint8Array | undefined;
    const usable = made?.length && (exitCode === 0 || exitCode === 3);
    return { bytes: usable ? made : undefined, notes: notesOf(stderr) };
}

async function opened(bytes: Uint8Array | undefined) {
    if (!bytes) return 0;
    const file = new File([new Uint8Array(bytes)], 'check.pdf', { type: 'application/pdf' });
    try {
        const { doc } = await readPdf([file]);
        for (let number = 1; number <= doc.numPages; number++) await doc.getPage(number);
        return doc.numPages;
    } catch {
        return 0;
    }
}

async function reloaded(bytes: Uint8Array) {
    const { PDFDocument, PDFInvalidObject } = await import('pdf-lib');
    const doc: Doc | undefined = await PDFDocument.load(bytes, {
        updateMetadata: false,
        throwOnInvalidObject: false,
    }).catch(() => undefined);
    if (!doc) return undefined;
    for (const [ref, object] of doc.context.enumerateIndirectObjects())
        if (object instanceof PDFInvalidObject) doc.context.delete(ref);
    try {
        return doc.getPageCount() ? await doc.save() : undefined;
    } catch {
        return undefined;
    }
}

function lastWhole(bytes: Uint8Array) {
    const mark = [...'endobj'].map((letter) => letter.charCodeAt(0));
    for (let at = bytes.length - mark.length; at > 0; at--)
        if (mark.every((code, index) => bytes[at + index] === code))
            return bytes.slice(0, at + mark.length);
    return bytes;
}

async function emptied(bytes: Uint8Array) {
    const { PDFArray, PDFDocument, PDFName, PDFStream } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    return doc.getPages().filter(({ node }) => {
        const own = node.get(PDFName.of('Contents'));
        const parts = own instanceof PDFArray ? own.asArray() : own ? [own] : [];
        return (
            parts.length > 0 &&
            parts.every((part) => !(doc.context.lookup(part) instanceof PDFStream))
        );
    }).length;
}

async function salvaged(bytes: Uint8Array) {
    const { PDFParser, PDFDict, PDFName, PDFNumber, PDFStream, PDFWriter } =
        await import('pdf-lib');
    const context = await PDFParser.forBytesWithOptions(lastWhole(bytes), 100, false)
        .parseDocument()
        .catch(() => undefined);
    if (!context) return undefined;
    const pages = context
        .enumerateIndirectObjects()
        .filter(
            ([, object]) =>
                object instanceof PDFDict && object.get(PDFName.of('Type')) === PDFName.of('Page'),
        );
    if (!pages.length) return undefined;
    for (const [, object] of context.enumerateIndirectObjects())
        for (const [, number] of String(
            object instanceof PDFStream ? object.dict : object,
        ).matchAll(/(\d+) \d+ R\b/g))
            context.largestObjectNumber = Math.max(context.largestObjectNumber, Number(number));
    const root = context.nextRef();
    for (const [, page] of pages) {
        if (!(page instanceof PDFDict)) continue;
        page.set(PDFName.of('Parent'), root);
        if (!page.has(PDFName.of('MediaBox')))
            page.set(PDFName.of('MediaBox'), context.obj([0, 0, 595, 842]));
    }
    context.assign(
        root,
        context.obj({
            Type: 'Pages',
            Kids: pages.map(([ref]) => ref),
            Count: PDFNumber.of(pages.length),
        }),
    );
    context.trailerInfo.Root = context.register(context.obj({ Type: 'Catalog', Pages: root }));
    delete context.trailerInfo.Encrypt;
    return PDFWriter.forContext(context, 50).serializeToBuffer();
}

const REDRAW_DPI = 200;

export const repairPdf: PdfEngine = async (files, _o, context) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the PDF that won’t open.');
    const bytes = await bytesOf(file);
    const name = `${stemOf(file.name)}-repaired`;
    const first = await rebuilt(bytes);
    const seen = await readPdf([file]).then(
        ({ doc }) => doc,
        () => undefined,
    );
    const most = seen?.numPages ?? 0;
    const facts = (faults: string[], how: string): [string, string][] => [
        ...faults.map((fault, index): [string, string] => [`Found ${index + 1}`, fault]),
        ['Repair', how],
    ];
    const usable = [first.bytes, await reloaded(bytes)];
    const counts = await Promise.all(usable.map(opened));
    if (!seen && !counts.some(Boolean)) {
        const last = await salvaged(bytes);
        usable.push(last);
        counts.push(await opened(last));
    }
    for (const [index, made] of usable.entries()) {
        const pages = counts[index];
        if (!made || !pages || pages < most) continue;
        const faults = faultsIn(first.notes);
        const fine = !faults.length && made === first.bytes;
        const lost = fine ? 0 : await emptied(made).catch(() => 0);
        return {
            files: [pdfMade(made, name, pages)],
            status: [
                fine
                    ? 'No damage was found'
                    : lost
                      ? `Repaired, but ${count(lost, 'page')} came back empty`
                      : 'Repaired',
                `${count(pages, 'page')}, ${byteLabel(made.length)}`,
            ],
            tone: fine ? 'muted' : lost ? 'warning' : 'success',
            sections: [
                {
                    title: 'Repair',
                    facts: facts(
                        faults,
                        fine
                            ? 'It was written again to be sure'
                            : 'The file’s structure was rebuilt',
                    ),
                },
            ],
        };
    }
    if (seen) {
        const { PDFDocument } = await import('pdf-lib');
        const target = await PDFDocument.create();
        for (let number = 1; number <= seen.numPages; number++) {
            context.signal.throwIfAborted();
            const { canvas, width, height } = await drawAt(seen, number, REDRAW_DPI);
            const blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
            canvas.width = 0;
            const image = await target.embedJpg(await blob.arrayBuffer());
            target.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
            context.progress(number, seen.numPages);
        }
        return {
            files: [pdfMade(await target.save(), name, most)],
            status: ['Repaired as pictures of the pages', count(most, 'page')],
            tone: 'warning',
            sections: [
                {
                    title: 'Repair',
                    facts: facts(
                        faultsIn(first.notes),
                        'It was too damaged to rebuild, so each page was drawn again. The text can’t be selected',
                    ),
                },
            ],
        };
    }
    throw new ToolError(
        'This file can’t be repaired',
        `Nothing in ${file.name} can be read as a page. It may not be a PDF, or most of it is missing. Look for an earlier copy.`,
    );
};

console.assert(
    lastWhole(new TextEncoder().encode('1 0 obj 5 endobj 2 0 ob')).length === 16,
    'a file that is cut short is read up to its last whole part',
);
console.assert(
    faultsIn(['WARNING: in.pdf: file is damaged', "can't find startxref", 'xref table bad'])
        .length === 3,
    'damage is put into plain words',
);
