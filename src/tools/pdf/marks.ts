import {
    degrees,
    PDFCheckBox,
    PDFDropdown,
    PDFHexString,
    PDFName,
    PDFOptionList,
    PDFRadioGroup,
    PDFTextField,
    rgb,
    StandardFonts,
    type PDFDocument,
    type PDFForm,
    type PDFPage,
} from 'pdf-lib';
import { z } from 'zod';

import { ToolError } from '@/tools/define';
import { areaSchema, type Area } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import { inkOf, setCrop, turnsOf, visibleSize, visualBox, visualPoint } from '@/tools/pdf/layout';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import { isPicture, pdfMade, stemOf } from '@/tools/pdf/report';
import { retype } from '@/tools/pdf/retype';
import {
    centred,
    covers,
    drawWords,
    embedPicture,
    penFor,
    textWidth,
    type Pen,
} from '@/tools/pdf/stamps';
import type { PdfMark } from '@/tools/pdf/options';

export type FormField = {
    name: string;
    kind: 'text' | 'check' | 'choice';
    value: string;
    choices?: string[];
    long?: boolean;
};

export function readFields(form: PDFForm): FormField[] {
    return form.getFields().flatMap((field): FormField[] => {
        const name = field.getName();
        if (field.isReadOnly()) return [];
        if (field instanceof PDFTextField)
            return [
                { name, kind: 'text', value: field.getText() ?? '', long: field.isMultiline() },
            ];
        if (field instanceof PDFCheckBox)
            return [{ name, kind: 'check', value: String(field.isChecked()) }];
        if (field instanceof PDFDropdown || field instanceof PDFOptionList)
            return [
                {
                    name,
                    kind: 'choice',
                    value: field.getSelected()[0] ?? '',
                    choices: field.getOptions(),
                },
            ];
        if (field instanceof PDFRadioGroup)
            return [
                {
                    name,
                    kind: 'choice',
                    value: field.getSelected() ?? '',
                    choices: field.getOptions(),
                },
            ];
        return [];
    });
}

const FIELD_SIZE = 12;

async function drawField(doc: PDFDocument, field: PDFTextField, text: string, pen: Pen) {
    const lines = text.split(/\r?\n/);
    const widths = await Promise.all(lines.map((line) => textWidth(pen, line, '#000000')));
    for (const widget of field.acroField.getWidgets()) {
        const rect = widget.getRectangle();
        const page = doc.getPages().find(
            (one) =>
                one.ref === widget.P() ||
                one.node
                    .Annots()
                    ?.asArray()
                    .some((ref) => doc.context.lookup(ref) === widget.dict),
        );
        if (!page) continue;
        const box = visualBox(page, rect);
        const size = Math.max(
            1,
            Math.min(
                FIELD_SIZE,
                (box.height / lines.length) * 0.78,
                (box.width - 4) / Math.max(0.01, ...widths),
            ),
        );
        const leading = Math.min(box.height / lines.length, FIELD_SIZE * 1.3);
        const spare = field.isMultiline() ? 0 : (box.height - leading) / 2;
        for (const [index, line] of lines.entries())
            if (line)
                await drawWords(page, pen, line, {
                    x: box.x + 2,
                    y: box.y + box.height - spare - leading * (index + 0.5) - size * 0.36,
                    size,
                    color: '#000000',
                });
    }
}

async function fillFields(doc: PDFDocument, values: Record<string, string>, pen: Pen) {
    const form = doc.getForm();
    let filled = 0;
    for (const field of form.getFields()) {
        const name = field.getName();
        if (!Object.hasOwn(values, name) || field.isReadOnly()) continue;
        const value = values[name] ?? '';
        filled += 1;
        if (field instanceof PDFTextField) {
            if (value.split(/\r?\n/).every((line) => covers(pen.font, line))) field.setText(value);
            else {
                await drawField(doc, field, value, pen);
                field.setText('');
                field.defaultUpdateAppearances(pen.font);
                form.removeField(field);
            }
        } else if (field instanceof PDFCheckBox) {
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
    return filled;
}

export const formFields: PdfEngine = async (files) => {
    const { doc } = await openFirst(files);
    const fields = readFields(doc.getForm());
    return {
        files: [],
        status: [count(fields.length, 'field'), ''],
        sections: [],
        table: { title: 'Fields', stats: [], columns: ['json'], rows: [[JSON.stringify(fields)]] },
    };
};

const boxOf = (page: PDFPage, area: Area) => {
    const { width, height } = visibleSize(page);
    return {
        x: area.x * width,
        y: (1 - area.y - area.height) * height,
        w: area.width * width,
        h: area.height * height,
        across: width,
        down: height,
    };
};

export const changePages: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const marks = z.array(z.custom<PdfMark>()).catch([]).parse(o.values.marks);
    const fields = z.record(z.string(), z.string()).catch({}).parse(o.values.fields);
    const crops = z.record(z.string(), areaSchema).catch({}).parse(o.values.crops);
    const turns = z.record(z.string(), z.number()).catch({}).parse(o.values.turns);
    const pictures = files.filter(isPicture);
    const pen = await penFor(doc);
    const filled = Object.keys(fields).length ? await fillFields(doc, fields, pen) : 0;
    const retyped = await retype(doc, marks, o);
    const script = await penFor(
        doc,
        StandardFonts.TimesRomanItalic,
        '"Times New Roman", serif',
        'italic',
    );
    for (const mark of marks) {
        if (mark.page >= total || mark.kind === 'Redact' || mark.kind === 'Edit text') continue;
        const page = doc.getPage(mark.page);
        const { x, y, w, h, across, down } = boxOf(page, mark);
        const color = inkOf(mark.color);
        const rotate = degrees(turnsOf(page));
        const box = { ...visualPoint(page, x, y), width: w, height: h, rotate };
        if (mark.kind === 'Highlight') {
            page.drawRectangle({ ...box, color, opacity: 0.35 });
            continue;
        }
        if (mark.kind === 'Rectangle') {
            page.drawRectangle({ ...box, borderColor: color, borderWidth: 2 });
            continue;
        }
        if (mark.kind === 'Underline') {
            page.drawLine({
                start: visualPoint(page, x, y),
                end: visualPoint(page, x + w, y),
                thickness: 1.5,
                color,
            });
            continue;
        }
        if (mark.path?.length) {
            const at = ([px, py]: [number, number]) =>
                visualPoint(page, px * across, (1 - py) * down);
            mark.path.forEach((point, index) => {
                const before = mark.path?.[index - 1] ?? point;
                page.drawLine({
                    start: at(before),
                    end: at(point),
                    thickness: 1.8,
                    color,
                    lineCap: 1,
                });
            });
            continue;
        }
        const picture = mark.asset === undefined ? undefined : pictures[mark.asset];
        if (picture) {
            const image = await embedPicture(doc, picture, picture.name);
            const scale = Math.min(w / image.width, h / image.height);
            const width = image.width * scale;
            const height = image.height * scale;
            page.drawImage(image, {
                ...visualPoint(page, x + (w - width) / 2, y + (h - height) / 2),
                width,
                height,
                rotate,
            });
            continue;
        }
        const words = mark.text?.trim();
        if (!words) continue;
        if (mark.kind === 'Comment') {
            page.drawRectangle({ ...box, color: rgb(1, 0.95, 0.68) });
            const a = visualPoint(page, x, y);
            const b = visualPoint(page, x + w, y + h);
            page.node.addAnnot(
                doc.context.register(
                    doc.context.obj({
                        Type: PDFName.of('Annot'),
                        Subtype: PDFName.of('Text'),
                        Name: PDFName.of('Comment'),
                        Rect: [
                            Math.min(a.x, b.x),
                            Math.min(a.y, b.y),
                            Math.max(a.x, b.x),
                            Math.max(a.y, b.y),
                        ],
                        Contents: PDFHexString.fromText(words),
                        Open: false,
                    }),
                ),
            );
        }
        const used = mark.kind === 'Signature' ? script : pen;
        const lines = words.split(/\r?\n/);
        const widths = await Promise.all(lines.map((line) => textWidth(used, line, mark.color)));
        const widest = Math.max(0.01, ...widths);
        const most = mark.size ? mark.size * down : Infinity;
        const size = Math.max(1, Math.min((h / lines.length) * 0.78, w / widest, most));
        if (mark.kind === 'Watermark') {
            const place = centred(page, widest * size, size * 0.7, 30, {
                x: x + w / 2,
                y: y + h / 2,
            });
            await drawWords(page, used, words, {
                ...place,
                size,
                color: mark.color,
                opacity: 0.3,
                angle: 30,
            });
            continue;
        }
        const leading = Math.min(h / lines.length, most * 1.3);
        for (const [index, line] of lines.entries())
            if (line)
                await drawWords(page, used, line, {
                    x,
                    y: y + h - leading * index - leading / 2 - size * 0.36,
                    size,
                    color: mark.color,
                });
    }
    for (const [index, crop] of Object.entries(crops)) {
        if (Number(index) >= total) continue;
        const page = doc.getPage(Number(index));
        const { x, y, w, h } = boxOf(page, crop);
        if (w < 1 || h < 1)
            throw new ToolError('The crop is too small', 'Drag a larger area to keep.');
        setCrop(page, x, y, x + w, y + h);
    }
    for (const [index, turn] of Object.entries(turns)) {
        if (Number(index) >= total) continue;
        const page = doc.getPage(Number(index));
        page.setRotation(degrees((turnsOf(page) + turn) % 360));
    }
    const redacted = marks.filter((mark) => mark.kind === 'Redact').length;
    const flatten = o.values.flatten === true;
    if (redacted || flatten) doc.getForm().flatten();
    const blanks = marks.filter((mark) => mark.label !== undefined);
    const written = blanks.filter((mark) => mark.text?.trim()).length;
    const drawn = marks.filter((mark) => mark.kind !== 'Edit text').length - blanks.length;
    const changed =
        retyped.lines +
        drawn +
        written +
        filled +
        Object.keys(crops).length +
        Object.keys(turns).length;
    return {
        files: [
            pdfMade(
                await doc.save(),
                `${stemOf(file.name)}-${flatten ? 'filled' : 'edited'}`,
                total,
            ),
        ],
        status: [
            changed
                ? [
                      retyped.lines ? `${count(retyped.lines, 'line')} edited` : '',
                      drawn ? count(drawn, 'mark') : '',
                      filled ? `${count(filled, 'field')} filled` : '',
                      written ? `${written} of ${count(blanks.length, 'blank')} filled` : '',
                      Object.keys(crops).length
                          ? `${count(Object.keys(crops).length, 'page')} cropped`
                          : '',
                  ]
                      .filter(Boolean)
                      .join(', ') || 'Pages turned'
                : retyped.missed
                  ? 'The text wasn’t found'
                  : 'Nothing is changed yet',
            count(total, 'page'),
        ],
        tone: retyped.missed || retyped.past ? 'warning' : changed ? 'success' : 'muted',
        sections: retyped.facts.length ? [{ title: 'Text', facts: retyped.facts }] : [],
    };
};

export const blankForm: PdfEngine = async (files, o) => {
    const { file, doc } = await openFirst(files);
    const total = doc.getPageCount();
    const marks = z.array(z.custom<PdfMark>()).catch([]).parse(o.values.marks);
    const form = doc.getForm();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const taken = new Set(form.getFields().map((field) => field.getName()));
    for (const mark of marks) {
        if (mark.page >= total) continue;
        const page = doc.getPage(mark.page);
        const { x, y, w, h, down } = boxOf(page, mark);
        const stem = (mark.label ?? '').replaceAll('.', ' ').trim() || 'Blank';
        let name = stem;
        for (let next = 2; taken.has(name); next++) name = `${stem} ${next}`;
        taken.add(name);
        const size = Math.max(4, Math.min((mark.size ?? 1) * down, h * 0.78));
        const field = form.createTextField(name);
        if (h > size * 2.6) field.enableMultiline();
        const a = visualPoint(page, x, y);
        const b = visualPoint(page, x + w, y + h);
        field.addToPage(page, {
            x: Math.min(a.x, b.x),
            y: Math.min(a.y, b.y),
            width: Math.abs(b.x - a.x),
            height: Math.abs(b.y - a.y),
            borderWidth: 0,
            font,
        });
        const [widget] = field.acroField.getWidgets();
        widget?.getOrCreateAppearanceCharacteristics().setRotation(turnsOf(page));
        field.setFontSize(size);
    }
    return {
        files: [pdfMade(await doc.save(), `${stemOf(file.name)}-form`, total)],
        status: [count(marks.length, 'blank'), count(total, 'page')],
        sections: [],
    };
};
