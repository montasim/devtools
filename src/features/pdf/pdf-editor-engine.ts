import {
    degrees,
    PDFCheckBox,
    PDFDocument,
    PDFDropdown,
    PDFHexString,
    PDFName,
    PDFOptionList,
    PDFRadioGroup,
    PDFTextField,
    rgb,
    StandardFonts,
    type PDFForm,
    type PDFPage,
} from 'pdf-lib';
import type { Region } from '@/features/security/file-redaction';

import { copySelected, pdfInk, printFontText } from './pdf-page-operations';
import { turns, visibleSize, visualPoint } from './pdf-layout';
import { flattenRedactedPdf } from './pdf-redaction';
import { openPdf } from './pdf-render';
import { pdfFile } from './pdf-workflow-io';

export type PdfMarkKind =
    | 'Text'
    | 'Image'
    | 'Signature'
    | 'Highlight'
    | 'Underline'
    | 'Rectangle'
    | 'Comment'
    | 'Pen'
    | 'Watermark'
    | 'Redact';
export type PdfMark = {
    kind: PdfMarkKind;
    region: Region;
    color: string;
    text?: string;
    asset?: File;
    path?: { x: number; y: number }[];
};
export type EditorPage = {
    id: string;
    document: number;
    index: number;
    turn: number;
    crop?: Region;
};
export type EditorDocument = { file: File; bytes: Uint8Array };
export type EditorField = {
    name: string;
    kind: 'text' | 'checkbox' | 'select';
    value: string;
    choices?: string[];
};

export function moveMarks(marks: PdfMark[], rotation?: 90, crop?: Region): PdfMark[] {
    const point = (x: number, y: number) =>
        rotation
            ? { x: 1 - y, y: x }
            : crop
              ? {
                    x: Math.min(1, Math.max(0, (x - crop.x) / crop.width)),
                    y: Math.min(1, Math.max(0, (y - crop.y) / crop.height)),
                }
              : { x, y };
    return marks.flatMap((mark) => {
        const { x, y, width, height } = mark.region;
        const a = point(x, y),
            b = point(x + width, y + height);
        const region = {
            x: Math.min(a.x, b.x),
            y: Math.min(a.y, b.y),
            width: Math.abs(a.x - b.x),
            height: Math.abs(a.y - b.y),
        };
        if (
            (region.width === 0 || region.height === 0) &&
            mark.kind !== 'Redact' &&
            mark.kind !== 'Pen'
        )
            return [];
        return [{ ...mark, region, path: mark.path?.map(({ x, y }) => point(x, y)) }];
    });
}

export function formInputs(form: PDFForm): EditorField[] {
    return form.getFields().flatMap((field): EditorField[] => {
        const name = field.getName();
        if (field.isReadOnly()) return [];
        if (field instanceof PDFTextField)
            return [{ name, kind: 'text', value: field.getText() ?? '' }];
        if (field instanceof PDFCheckBox)
            return [{ name, kind: 'checkbox', value: field.isChecked() ? 'true' : 'false' }];
        if (field instanceof PDFDropdown || field instanceof PDFOptionList)
            return [
                {
                    name,
                    kind: 'select',
                    value: field.getSelected()[0] ?? '',
                    choices: field.getOptions(),
                },
            ];
        if (field instanceof PDFRadioGroup)
            return [
                {
                    name,
                    kind: 'select',
                    value: field.getSelected() ?? '',
                    choices: field.getOptions(),
                },
            ];
        return [];
    });
}

function applyForm(form: PDFForm, values: Record<string, string>) {
    for (const field of form.getFields()) {
        const name = field.getName();
        if (!Object.hasOwn(values, name) || field.isReadOnly()) continue;
        const value = values[name];
        if (field instanceof PDFTextField) field.setText(value);
        else if (field instanceof PDFCheckBox) {
            if (value === 'true') field.check();
            else field.uncheck();
        } else if (
            field instanceof PDFRadioGroup ||
            field instanceof PDFDropdown ||
            field instanceof PDFOptionList
        ) {
            if (value) field.select(value);
            else field.clear();
        }
    }
}

const position = (page: PDFPage, region: Region) => {
    const { width, height } = visibleSize(page);
    return {
        anchor: visualPoint(page, region.x * width, (1 - region.y - region.height) * height),
        w: region.width * width,
        h: region.height * height,
    };
};

export async function exportEditor(
    sources: EditorDocument[],
    pages: EditorPage[],
    marks: Record<string, PdfMark[]>,
    fields: Record<string, string>,
    signal: AbortSignal,
    split = false,
) {
    if (!pages.length) throw new Error('Keep at least one page.');
    signal.throwIfAborted();
    const originals = await Promise.all(
        sources.map(({ bytes }) => PDFDocument.load(bytes, { updateMetadata: false })),
    );
    if (Object.keys(fields).length) applyForm(originals[0].getForm(), fields);
    const unchanged =
        originals.length === 1 &&
        pages.length === originals[0].getPageCount() &&
        pages.every((page, index) => page.document === 0 && page.index === index);
    if (!unchanged)
        originals.forEach((doc) => {
            if (doc.getForm().getFields().length) doc.getForm().flatten();
        });
    const doc = unchanged ? originals[0] : await copySelected(originals, pages);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const script = await doc.embedFont(StandardFonts.TimesRomanItalic);
    const masks: Record<number, Region[]> = {};
    for (const [index, entry] of pages.entries()) {
        signal.throwIfAborted();
        const page = doc.getPage(index);
        page.setRotation(degrees((turns(page) + entry.turn) % 360));
        if (entry.crop) {
            const size = visibleSize(page);
            const a = visualPoint(
                page,
                entry.crop.x * size.width,
                (1 - entry.crop.y) * size.height,
            );
            const b = visualPoint(
                page,
                (entry.crop.x + entry.crop.width) * size.width,
                (1 - entry.crop.y - entry.crop.height) * size.height,
            );
            page.setCropBox(
                Math.min(a.x, b.x),
                Math.min(a.y, b.y),
                Math.abs(a.x - b.x),
                Math.abs(a.y - b.y),
            );
        }
        for (const mark of marks[entry.id] ?? []) {
            const { anchor, w, h } = position(page, mark.region);
            const color = pdfInk(mark.color);
            const rotate = degrees(turns(page));
            switch (mark.kind) {
                case 'Redact':
                    (masks[index + 1] ??= []).push(mark.region);
                    break;
                case 'Highlight':
                    page.drawRectangle({
                        ...anchor,
                        width: w,
                        height: h,
                        color,
                        opacity: 0.32,
                        rotate,
                    });
                    break;
                case 'Rectangle':
                    page.drawRectangle({
                        ...anchor,
                        width: w,
                        height: h,
                        borderColor: color,
                        borderWidth: 2,
                        rotate,
                    });
                    break;
                case 'Underline': {
                    const size = visibleSize(page);
                    const end = visualPoint(
                        page,
                        (mark.region.x + mark.region.width) * size.width,
                        (1 - mark.region.y - mark.region.height) * size.height,
                    );
                    page.drawLine({ start: anchor, end, thickness: 1.5, color });
                    break;
                }
                case 'Pen': {
                    const { width, height } = visibleSize(page);
                    const points = mark.path ?? [];
                    for (let p = 1; p < points.length; p++)
                        page.drawLine({
                            start: visualPoint(
                                page,
                                points[p - 1].x * width,
                                (1 - points[p - 1].y) * height,
                            ),
                            end: visualPoint(page, points[p].x * width, (1 - points[p].y) * height),
                            thickness: 2,
                            color,
                        });
                    break;
                }
                case 'Image':
                case 'Signature':
                    if (mark.asset) {
                        const bytes = await mark.asset.arrayBuffer();
                        const image =
                            mark.asset.type === 'image/jpeg'
                                ? await doc.embedJpg(bytes)
                                : await doc.embedPng(bytes);
                        const scale = Math.min(w / image.width, h / image.height);
                        page.drawImage(image, {
                            ...anchor,
                            width: scale * image.width,
                            height: scale * image.height,
                            rotate,
                        });
                        break;
                    }
                // A typed signature uses the text rendering path with an italic font.
                default: {
                    if (!mark.text?.trim()) break;
                    const type = mark.kind === 'Signature' ? script : font;
                    const text = printFontText(type, mark.text);
                    const size = Math.max(
                        1,
                        Math.min(h * 0.7, w / type.widthOfTextAtSize(text, 1), 72),
                    );
                    if (mark.kind === 'Comment') {
                        page.drawRectangle({
                            ...anchor,
                            width: w,
                            height: h,
                            color: rgb(1, 0.96, 0.72),
                            rotate,
                        });
                        const size = visibleSize(page);
                        const end = visualPoint(
                            page,
                            (mark.region.x + mark.region.width) * size.width,
                            (1 - mark.region.y) * size.height,
                        );
                        const annotation = doc.context.obj({
                            Type: PDFName.of('Annot'),
                            Subtype: PDFName.of('Text'),
                            Name: PDFName.of('Comment'),
                            Rect: [
                                Math.min(anchor.x, end.x),
                                Math.min(anchor.y, end.y),
                                Math.max(anchor.x, end.x),
                                Math.max(anchor.y, end.y),
                            ],
                            Contents: PDFHexString.fromText(mark.text),
                            Open: false,
                        });
                        page.node.addAnnot(doc.context.register(annotation));
                    }
                    page.drawText(text, {
                        ...anchor,
                        size,
                        font: type,
                        color,
                        rotate: mark.kind === 'Watermark' ? degrees(turns(page) + 30) : rotate,
                        opacity: mark.kind === 'Watermark' ? 0.3 : 1,
                    });
                }
            }
        }
    }
    let bytes = await doc.save();
    if (Object.keys(masks).length) {
        doc.getForm().flatten();
        const preview = await openPdf(await doc.save());
        try {
            bytes = await flattenRedactedPdf(preview, masks);
        } finally {
            await preview.loadingTask.destroy();
        }
    }
    const name = sources[0].file.name.replace(/\.pdf$/i, '') + '-edited';
    if (!split) return [pdfFile(bytes, name)];
    const result = await PDFDocument.load(bytes);
    const files = [];
    for (const index of result.getPageIndices()) {
        signal.throwIfAborted();
        const part = await copySelected([result], [{ document: 0, index }]);
        files.push(pdfFile(await part.save(), 'page-' + (index + 1)));
    }
    return files;
}
