import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream, type PDFObject } from 'pdf-lib';

import { safeArchivePath, uniquePaths } from '@/features/files/file-operations';
import { sizeLabel } from '@/features/image/image';
import { escapeHtml } from '@/features/json/engine/types';
import { extractPdfTextPages } from '@/features/text-files/file-text';

import { paperName, turns, visibleSize } from './pdf-layout';
import { openPdf } from './pdf-render';
import {
    archiveFiles,
    openEditable,
    qpdfModule,
    textFile,
    type PdfOutput,
    type PdfReportRow,
} from './pdf-workflow-io';
import type { PdfWorkflow } from './pdf-workflows';

const get = (object: PDFDict | undefined, key: string) => object?.lookup(PDFName.of(key));
const name = (object?: PDFObject) => (object instanceof PDFName ? object.decodeText() : '');
const dict = (object?: PDFObject) => (object instanceof PDFDict ? object : undefined);
const tag = (object: PDFDict, key: string) => name(get(object, key));
const asSize = (w: number, h: number) => w.toFixed(2) + ' × ' + h.toFixed(2) + ' pt';
const report = (summary: string, rows: PdfReportRow[], slug: string): PdfOutput => ({
    summary,
    rows,
    files: rows.length
        ? [
              textFile(
                  rows.map(({ label, value }) => label + ': ' + value).join('\n') + '\n',
                  slug + '.txt',
              ),
              textFile(JSON.stringify(rows, null, 2), slug + '.json', 'application/json'),
          ]
        : [],
    empty: !rows.length,
});
const count = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
const rowsOf = (map: Map<string, number>) =>
    Array.from(map, ([label, value]) => ({ label, value: String(value) }));

function streamData(doc: PDFDocument) {
    const fonts = new Map<string, string>();
    const streams = new Map<string, number>();
    const images = new Map<string, number>();
    const annotations = new Map<string, number>();
    for (const [, object] of doc.context.enumerateIndirectObjects()) {
        const dictionary = object instanceof PDFStream ? object.dict : dict(object);
        if (!dictionary) continue;
        const type = tag(dictionary, 'Type');
        const subtype = tag(dictionary, 'Subtype');
        if (type === 'Font') {
            const font =
                tag(dictionary, 'BaseFont') || tag(dictionary, 'Name') || subtype || 'Unnamed font';
            const descendants = get(dictionary, 'DescendantFonts');
            const descendant =
                descendants instanceof PDFArray && descendants.size()
                    ? dict(descendants.lookup(0))
                    : undefined;
            const descriptor =
                dict(get(dictionary, 'FontDescriptor')) ?? dict(get(descendant, 'FontDescriptor'));
            const embedded =
                subtype === 'Type3' ||
                ['FontFile', 'FontFile2', 'FontFile3'].some((field) =>
                    Boolean(get(descriptor, field)),
                );
            fonts.set(
                font,
                subtype +
                    ' · ' +
                    (embedded ? 'embedded' : 'not embedded; the reader may substitute it'),
            );
        }
        if (
            type === 'Annot' ||
            [
                'Link',
                'Widget',
                'Highlight',
                'Underline',
                'Text',
                'Ink',
                'FreeText',
                'Stamp',
                'Square',
                'Circle',
                'StrikeOut',
                'Redact',
                'FileAttachment',
            ].includes(subtype)
        )
            count(annotations, subtype || 'Unspecified');
        if (!(object instanceof PDFStream)) continue;
        const isImage = subtype === 'Image';
        const color = get(dictionary, 'ColorSpace');
        if (isImage) {
            const first = color instanceof PDFArray ? color.lookup(0) : color;
            count(
                images,
                name(first) ||
                    (dictionary.has(PDFName.of('ImageMask')) ? 'Image mask' : 'Unspecified'),
            );
        }
        const key = isImage
            ? 'Images'
            : ['FontFile', 'FontFile2', 'FontFile3'].includes(subtype) ||
                ['Type1C', 'CIDFontType0C', 'OpenType'].includes(subtype) ||
                dictionary.has(PDFName.of('Length1'))
              ? 'Font programs'
              : type === 'Metadata'
                ? 'Metadata'
                : type === 'EmbeddedFile'
                  ? 'Attachments'
                  : 'Page content and other streams';
        streams.set(key, (streams.get(key) ?? 0) + object.getContentsSize());
    }
    return { fonts, streams, images, annotations };
}

async function attachments(file: File, password: string) {
    const pdf = await openPdf(new Uint8Array(await file.arrayBuffer()), password);
    try {
        const entries = Array.from((await pdf.getAttachments()) ?? []);
        if (!entries.length) return { summary: 'No embedded attachments', empty: true };
        const names = uniquePaths(
            entries.map(([, { filename }], index) => {
                const leaf = String(filename).replace(/\\/g, '/').split('/').at(-1) ?? '';
                return safeArchivePath(leaf) ? leaf : 'attachment-' + (index + 1);
            }),
        );
        const outputs: File[] = [];
        for (const [index, [id, entry]] of entries.entries()) {
            const content = entry.content ?? (await pdf.getAttachmentContent(id));
            if (!content)
                throw new Error('Could not read the embedded attachment ' + names[index] + '.');
            outputs.push(
                new File([Uint8Array.from(content)], names[index], {
                    type: 'application/octet-stream',
                }),
            );
        }
        return {
            summary: outputs.length + (outputs.length === 1 ? ' attachment' : ' attachments'),
            rows: outputs.map((output) => ({ label: output.name, value: sizeLabel(output.size) })),
            files:
                outputs.length > 1
                    ? [await archiveFiles(outputs, 'pdf-attachments'), ...outputs]
                    : outputs,
        };
    } finally {
        await pdf.loadingTask.destroy();
    }
}

export async function inspectPdf(
    slug: PdfWorkflow,
    file: File,
    password: string,
    signal: AbortSignal,
): Promise<PdfOutput> {
    if (slug === 'attachments') return attachments(file, password);
    if (slug === 'word-count' || slug === 'to-html') {
        const pages = await extractPdfTextPages(file, password, signal);
        if (!pages.some((page) => page.trim()))
            return { summary: 'No selectable text found', empty: true };
        const words = (text: string) =>
            (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []).length;
        if (slug === 'word-count') {
            const total = pages.reduce((sum, page) => sum + words(page), 0);
            return report(
                total.toLocaleString() + ' words',
                [
                    { label: 'Characters', value: String(Array.from(pages.join('')).length) },
                    { label: 'Reading time', value: Math.max(1, Math.ceil(total / 225)) + ' min' },
                    ...pages.map((page, index) => ({
                        label: 'Page ' + (index + 1),
                        value: words(page) + ' words · ' + Array.from(page).length + ' characters',
                    })),
                ],
                slug,
            );
        }
        const html =
            '<!doctype html><html lang="en"><meta charset="utf-8"><title>' +
            escapeHtml(file.name) +
            '</title><body>' +
            pages
                .map(
                    (page, index) =>
                        '<section aria-label="Page ' +
                        (index + 1) +
                        '"><h2>Page ' +
                        (index + 1) +
                        '</h2>' +
                        page
                            .split(/\n{2,}/)
                            .map((line) => '<p>' + escapeHtml(line).replace(/\n/g, '<br>') + '</p>')
                            .join('') +
                        '</section>',
                )
                .join('\n') +
            '</body></html>';
        return {
            summary: pages.length + ' pages converted to HTML',
            rows: pages.map((page, index) => ({
                label: 'Page ' + (index + 1),
                value: page.slice(0, 180),
            })),
            files: [textFile(html, 'pdf-text.html', 'text/html')],
        };
    }
    if (slug === 'version') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096));
        const qpdf = await qpdfModule();
        const facts = await qpdf.inspect(bytes, password);
        const loaded = !facts.needsPassword
            ? await openEditable(file, password).catch(() => undefined)
            : undefined;
        return report(
            'PDF ' + (facts.pdfVersion || /%PDF-([\d.]+)/.exec(head)?.[1] || 'version unavailable'),
            [
                { label: 'Encrypted', value: facts.encrypted ? 'Yes' : 'No' },
                { label: 'Password required', value: facts.needsPassword ? 'Yes' : 'No' },
                {
                    label: 'Fast web view',
                    value: /\/Linearized\s+\d/.test(head) ? 'Linearized' : 'Not linearized',
                },
                {
                    label: 'Tagging',
                    value: loaded
                        ? get(loaded.catalog, 'StructTreeRoot')
                            ? 'Tagged'
                            : 'Not tagged'
                        : 'Unavailable while locked',
                },
                { label: 'Pages', value: String(facts.pageCount ?? 'Unavailable while locked') },
            ],
            slug,
        );
    }
    const doc = await openEditable(file, password);
    if (slug === 'page-count' || slug === 'page-size') {
        const pages = doc.getPages();
        return report(
            pages.length + ' pages',
            pages.map((page, index) => {
                const { width, height } = visibleSize(page);
                const media = page.getMediaBox(),
                    crop = page.getCropBox();
                const extra =
                    slug === 'page-size'
                        ? ' · media ' +
                          asSize(media.width, media.height) +
                          ' · crop ' +
                          asSize(crop.width, crop.height)
                        : '';
                return {
                    label: 'Page ' + (index + 1),
                    value:
                        paperName(width, height) +
                        ' · ' +
                        asSize(width, height) +
                        ' · ' +
                        (width > height ? 'Landscape' : 'Portrait') +
                        ' · ' +
                        turns(page) +
                        '°' +
                        extra,
                };
            }),
            slug,
        );
    }
    signal.throwIfAborted();
    const { fonts, streams, images, annotations } = streamData(doc);
    if (slug === 'fonts')
        return report(
            fonts.size ? fonts.size + ' fonts' : 'No fonts found',
            Array.from(fonts, ([label, value]) => ({ label, value })),
            slug,
        );
    if (slug === 'color-spaces')
        return report(
            'Image color spaces and annotations',
            [
                ...rowsOf(images),
                ...rowsOf(annotations).map((row) => ({
                    ...row,
                    label: 'Annotation · ' + row.label,
                })),
            ],
            slug,
        );
    if (slug === 'size-analyzer')
        return report(
            sizeLabel(file.size) + ' · ' + doc.getPageCount() + ' pages',
            [
                ...Array.from(streams, ([label, value]) => ({ label, value: sizeLabel(value) })),
                { label: 'File size', value: sizeLabel(file.size) },
                { label: 'Average per page', value: sizeLabel(file.size / doc.getPageCount()) },
            ],
            slug,
        );
    const pdf = await openPdf(new Uint8Array(await file.arrayBuffer()), password);
    try {
        const attachments = (await pdf.getAttachments())?.size ?? 0;
        return report(
            'PDF structure',
            [
                {
                    label: 'Version',
                    value: /%PDF-([\d.]+)/.exec(doc.context.header.toString())?.[1] ?? 'Unknown',
                },
                { label: 'Pages', value: String(doc.getPageCount()) },
                { label: 'Fonts', value: String(fonts.size) },
                { label: 'Attachments', value: String(attachments) },
                {
                    label: 'PDF objects',
                    value: String(doc.context.enumerateIndirectObjects().length),
                },
                { label: 'Tagged', value: get(doc.catalog, 'StructTreeRoot') ? 'Yes' : 'No' },
                ...rowsOf(images).map((row) => ({ ...row, label: 'Images · ' + row.label })),
                ...rowsOf(annotations).map((row) => ({
                    ...row,
                    label: 'Annotation · ' + row.label,
                })),
            ],
            slug,
        );
    } finally {
        await pdf.loadingTask.destroy();
    }
}
