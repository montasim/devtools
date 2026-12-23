import type { PDFDocument } from 'pdf-lib';

import type { Options } from '@/tools/images/options';
import { count } from '@/tools/images/report';
import type { PdfMark } from '@/tools/pdf/options';
import { openFirst, type PdfEngine } from '@/tools/pdf/pages';
import {
    changeBetween,
    foundIn,
    lineWas,
    TextEditor,
    textPattern,
    type LineEdit,
} from '@/tools/pdf/text-lines';

export const textLines: PdfEngine = async (files) => {
    const { doc } = await openFirst(files);
    const editor = new TextEditor(doc);
    const lines = doc
        .getPageIndices()
        .flatMap((page) => editor.page(page).lines.map((line) => ({ page, was: lineWas(line) })));
    return {
        files: [],
        status: [count(lines.length, 'line'), ''],
        sections: [],
        table: { title: 'Lines', stats: [], columns: ['json'], rows: [[JSON.stringify(lines)]] },
    };
};

export async function retype(doc: PDFDocument, marks: PdfMark[], o: Options) {
    const edits: LineEdit[] = [];
    const editor = new TextEditor(doc);
    const total = doc.getPageCount();
    const touched = new Set<unknown>();
    for (const mark of marks) {
        if (mark.kind !== 'Edit text' || !mark.was || mark.page >= total) continue;
        const line = editor.lineAt(mark.page, mark.was);
        if (!line) continue;
        touched.add(line);
        edits.push({
            line,
            changes: changeBetween(line, (mark.text ?? '').replace(/\s*\n\s*/g, ' ')),
            color: mark.color === line.color ? undefined : mark.color,
            area: mark,
        });
    }
    const typed = edits.length;
    const find = o.s('find').trim();
    let found = 0;
    let hidden = 0;
    if (find) {
        const pattern = textPattern(
            find,
            o.values.matchCase === true,
            o.values.wholeWords === true,
        );
        for (const index of doc.getPageIndices()) {
            const page = editor.page(index);
            if (page.hidden || !page.lines.length) hidden += 1;
            for (const line of page.lines) {
                if (touched.has(line)) continue;
                const changes = foundIn(line, pattern, o.s('replace'));
                found += changes.length;
                if (changes.length) edits.push({ line, changes });
            }
        }
    }
    const { lines, swapped, past } = await editor.apply(edits);
    const pages = [...past].map((page) => page + 1).join(', ');
    const facts: [string, string][] = [
        ...(find ? [['Found', count(found, 'time')] as [string, string]] : []),
        ...(typed ? [['Lines edited by hand', String(typed)] as [string, string]] : []),
        ...(swapped.size
            ? [
                  [
                      'Similar font used',
                      `${[...swapped].join(', ')} doesn’t hold all the letters you typed`,
                  ] as [string, string],
              ]
            : []),
        ...(pages ? [['Runs off the page', `Page ${pages}`] as [string, string]] : []),
        ...(hidden
            ? [
                  [
                      'Without text',
                      `${count(hidden, 'page')}: pictures of text can’t be edited`,
                  ] as [string, string],
              ]
            : []),
    ];
    return { lines, facts, missed: Boolean(find) && !found, past: past.size > 0 };
}
