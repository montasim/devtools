import { PDFDict, PDFDocument, PDFName, PDFRef, PDFStream } from 'pdf-lib';

import { ToolError } from '@/tools/define';
import type { Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { bytesOf, openBytes, pdfProblem, qpdf } from '@/tools/pdf/io';
import { flattenNotes } from '@/tools/pdf/notes';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { pdfMade, stemOf, type PdfResult } from '@/tools/pdf/report';

const INFO = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'] as const;

const dateText = (date?: Date) =>
    date && !Number.isNaN(date.valueOf()) ? date.toISOString().slice(0, 16).replace('T', ' ') : '';

const tried = <Value>(read: () => Value) => {
    try {
        return read();
    } catch {
        return undefined;
    }
};

const infoOf = (doc: PDFDocument): [string, string][] => [
    ['Title', tried(() => doc.getTitle()) ?? ''],
    ['Author', tried(() => doc.getAuthor()) ?? ''],
    ['Subject', tried(() => doc.getSubject()) ?? ''],
    ['Keywords', tried(() => doc.getKeywords()) ?? ''],
    ['Creator', tried(() => doc.getCreator()) ?? ''],
    ['Producer', tried(() => doc.getProducer()) ?? ''],
    ['Created', dateText(tried(() => doc.getCreationDate()))],
    ['Modified', dateText(tried(() => doc.getModificationDate()))],
];

const dropMetadataStreams = (doc: PDFDocument) => {
    const metadata = PDFName.of('Metadata');
    const retired = new Set<PDFRef>();
    for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
        const dict = object instanceof PDFStream ? object.dict : object;
        if (!(dict instanceof PDFDict)) continue;
        const value = dict.get(metadata);
        if (value instanceof PDFRef) retired.add(value);
        if (dict.get(PDFName.of('Type')) === metadata) retired.add(ref);
        dict.delete(metadata);
        dict.delete(PDFName.of('PieceInfo'));
    }
    for (const ref of retired) doc.context.delete(ref);
    return retired.size;
};

export const readMetadata: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const pages = doc.getPageCount();
    if (o.s('metadataAction') === 'Write') {
        dropMetadataStreams(doc);
        for (const key of INFO) {
            const text = o.s(key.toLowerCase());
            if (key === 'Keywords') doc.setKeywords([text]);
            else if (key === 'Producer') doc.setProducer(text);
            else if (key === 'Creator') doc.setCreator(text);
            else if (key === 'Subject') doc.setSubject(text);
            else if (key === 'Author') doc.setAuthor(text);
            else doc.setTitle(text);
        }
        doc.setModificationDate(new Date());
        const rows = infoOf(doc);
        return {
            files: [pdfMade(await doc.save(), `${stemOf(file.name)}-metadata`, pages)],
            status: ['New details written', count(pages, 'page')],
            tone: 'success',
            sections: [],
            table: tableOf(rows),
        };
    }
    const rows = infoOf(doc);
    const filled = rows.filter(([, value]) => value).length;
    return {
        files: [],
        status: [filled ? count(filled, 'detail') : 'No details stored', count(pages, 'page')],
        tone: filled ? 'success' : 'muted',
        sections: [],
        table: tableOf(rows),
        base: `${stemOf(file.name)}-metadata`,
    };
};

const tableOf = (rows: [string, string][]) => ({
    title: 'Document details',
    stats: [],
    columns: ['Detail', 'Value'],
    rows: rows.map(([label, value]) => [label, value || 'Not set']),
});

export const removeMetadata: PdfEngine = async (files) => {
    const { file, doc } = await openFirst(files);
    const pages = doc.getPageCount();
    const before = infoOf(doc).filter(([, value]) => value);
    const { trailerInfo } = doc.context;
    if (trailerInfo.Info instanceof PDFRef) doc.context.delete(trailerInfo.Info);
    delete trailerInfo.Info;
    const streams = dropMetadataStreams(doc);
    const found = before.length + streams;
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-clean`, pages)],
        status: [
            found ? `${count(found, 'detail')} removed` : 'There was nothing to remove',
            count(pages, 'page'),
        ],
        tone: 'success',
        sections: before.length ? [{ title: 'Removed', facts: before }] : [],
    };
};

export const flattenPdfForm: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const pages = doc.getPageCount();
    const what = o.s('what') || 'Form fields';
    const form = doc.getForm();
    const fields = what === 'Comments' ? [] : form.getFields();
    const names = fields.slice(0, 40).map((field) => field.getName());
    if (fields.length) form.flatten();
    const { fixed, left } = what === 'Form fields' ? { fixed: 0, left: 0 } : flattenNotes(doc);
    if (!fields.length && !fixed)
        throw new ToolError(
            what === 'Form fields'
                ? 'This PDF has no form fields'
                : what === 'Comments'
                  ? 'This PDF has no comments to flatten'
                  : 'This PDF has no form fields or comments',
            'There is nothing to flatten. Choose another PDF, or change Flatten in the settings.',
        );
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-flattened`, pages)],
        status: [
            `${[
                fields.length ? count(fields.length, 'field') : '',
                fixed ? count(fixed, 'comment') : '',
            ]
                .filter(Boolean)
                .join(' and ')} turned into page content`,
            count(pages, 'page'),
        ],
        tone: left ? 'warning' : 'success',
        sections: [
            ...(names.length
                ? [
                      {
                          title: 'Fields',
                          facts: names.map((name): [string, string] => [name, 'Fixed on the page']),
                      },
                  ]
                : []),
            ...(left
                ? [
                      {
                          title: 'Comments',
                          facts: [
                              ['Left as they were', `${left} have no drawing of their own`],
                          ] as [string, string][],
                      },
                  ]
                : []),
        ],
    };
};

export const unlockPdf: PdfEngine = async (files, o) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the locked PDF.');
    const bytes = await bytesOf(file);
    const engine = await qpdf();
    try {
        const { encrypted } = await engine.inspect(bytes, o.s('currentPassword'));
        if (!encrypted)
            throw new ToolError('This PDF isn’t locked', `${file.name} opens without a password.`);
        const open = (await engine.decrypt(bytes, o.s('currentPassword'))).bytes;
        const pages = (await engine.inspect(open)).pageCount ?? 0;
        return {
            files: [pdfMade(open, `${stemOf(file.name)}-unlocked`, pages)],
            status: ['The password and limits are gone', count(pages, 'page')],
            tone: 'success',
            sections: [],
        };
    } catch (error) {
        throw await pdfProblem(error, file.name);
    }
};

const locked =
    (kind: 'protect' | 'change' | 'restrict'): PdfEngine =>
    async (files, o): Promise<PdfResult> => {
        const [file] = files;
        if (!file) throw new ToolError('Add a PDF', 'Choose the PDF to protect.');
        const open = kind === 'restrict' ? '' : o.s('newPassword');
        const owner = o.s('ownerPassword');
        checkPasswords(kind, open, owner, o);
        const { bytes, doc } = await openBytes(file, o.s('currentPassword'));
        const pages = doc.getPageCount();
        const allowed = o.b('copy') && o.b('edit') && o.b('print');
        const engine = await qpdf();
        const made = await engine
            .encrypt(bytes, {
                userPassword: open,
                ownerPassword: owner || (allowed ? open : crypto.randomUUID()),
                permissions: {
                    extract: o.b('copy'),
                    modify: o.b('edit') ? 'all' : 'none',
                    print: o.b('print') ? 'full' : 'none',
                },
            })
            .catch(async (error: unknown) => {
                throw await pdfProblem(error, file.name);
            });
        const suffix = { protect: 'protected', change: 'new-password', restrict: 'restricted' };
        const say = (on: boolean) => (on ? 'Allowed' : 'Not allowed');
        return {
            files: [pdfMade(made.bytes, `${stemOf(file.name)}-${suffix[kind]}`, pages)],
            status: [
                kind === 'restrict'
                    ? 'It opens freely, with limits'
                    : 'It needs the password to open',
                'AES-256',
            ],
            tone: 'success',
            sections: [
                {
                    title: 'Readers may',
                    facts: [
                        ['Copy text', say(o.b('copy'))],
                        ['Edit', say(o.b('edit'))],
                        ['Print', say(o.b('print'))],
                    ],
                },
            ],
        };
    };

function checkPasswords(kind: string, open: string, owner: string, o: Options) {
    if (kind !== 'restrict' && !open)
        throw new ToolError(
            'Type a password',
            'The PDF will need it every time it is opened. Keep it somewhere safe.',
        );
    if (kind === 'restrict' && !owner)
        throw new ToolError(
            'Type an owner password',
            'It is needed later to lift the limits. Readers open the PDF without it.',
        );
    if (owner && owner === open && !(o.b('copy') && o.b('edit') && o.b('print')))
        throw new ToolError(
            'Use a different owner password',
            'With the same password, everyone who opens the PDF could lift the limits.',
        );
}

export const protectPdf = locked('protect');
export const changePassword = locked('change');
export const restrictPdf = locked('restrict');

export const openLocked: PdfEngine = async (files, o) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a PDF', 'Choose the locked PDF.');
    const { bytes, doc } = await openBytes(file, o.s('password'));
    return {
        files: [{ ...pdfMade(bytes, stemOf(file.name), doc.getPageCount()), name: file.name }],
        status: ['Opened', ''],
        sections: [],
    };
};
