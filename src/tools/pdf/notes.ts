import {
    concatTransformationMatrix,
    drawObject,
    PDFArray,
    PDFDict,
    PDFName,
    PDFNumber,
    PDFRawStream,
    PDFRef,
    popGraphicsState,
    pushGraphicsState,
    type PDFDocument,
} from 'pdf-lib';

const key = (name: string) => PDFName.of(name);
const STAY = new Set(['Link', 'Widget', 'Popup'].map(key));

const numbers = (value: unknown) =>
    value instanceof PDFArray
        ? value.asArray().map((_, at) => {
              const one = value.lookup(at);
              return one instanceof PDFNumber ? one.asNumber() : 0;
          })
        : [];

export function fitMatrix(rect: number[], box: number[], matrix: number[]) {
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = matrix;
    const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = box;
    const corners = [
        [x1, y1],
        [x2, y1],
        [x1, y2],
        [x2, y2],
    ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    const [left, bottom] = [Math.min(...xs), Math.min(...ys)];
    const across = Math.max(...xs) - left || 1;
    const up = Math.max(...ys) - bottom || 1;
    const [rx1 = 0, ry1 = 0, rx2 = 0, ry2 = 0] = rect;
    const sx = Math.abs(rx2 - rx1) / across;
    const sy = Math.abs(ry2 - ry1) / up;
    return [sx, 0, 0, sy, Math.min(rx1, rx2) - left * sx, Math.min(ry1, ry2) - bottom * sy];
}

export function flattenNotes(doc: PDFDocument) {
    let fixed = 0;
    let left = 0;
    for (const page of doc.getPages()) {
        const notes = page.node.Annots()?.asArray() ?? [];
        const kept = notes.filter((raw) => {
            const note = doc.context.lookup(raw);
            if (!(note instanceof PDFDict)) return false;
            const kind = note.lookup(key('Subtype'));
            if (kind === key('Popup')) return false;
            if (kind instanceof PDFName && STAY.has(kind)) return true;
            const flags = note.lookup(key('F'));
            if (flags instanceof PDFNumber && flags.asNumber() & 2) return false;
            const looks = note.lookup(key('AP'));
            let normal = looks instanceof PDFDict ? looks.get(key('N')) : undefined;
            const state = note.lookup(key('AS'));
            const choice = doc.context.lookup(normal);
            if (choice instanceof PDFDict && state instanceof PDFName) normal = choice.get(state);
            const form = doc.context.lookup(normal);
            if (!(normal instanceof PDFRef) || !(form instanceof PDFRawStream)) {
                left += 1;
                return true;
            }
            const [a, b, c, d, e, f] = fitMatrix(
                numbers(note.lookup(key('Rect'))),
                numbers(form.dict.lookup(key('BBox'))),
                numbers(form.dict.lookup(key('Matrix'))),
            );
            const name = page.node.newXObjectKey('Note');
            page.node.setXObject(name, normal);
            page.pushOperators(
                pushGraphicsState(),
                concatTransformationMatrix(a, b, c, d, e, f),
                drawObject(name),
                popGraphicsState(),
            );
            fixed += 1;
            return false;
        });
        if (notes.length) page.node.set(key('Annots'), doc.context.obj(kept));
    }
    return { fixed, left };
}

console.assert(
    fitMatrix([10, 10, 30, 20], [0, 0, 10, 10], []).join() === '2,0,0,1,10,10',
    'a note is drawn where it was shown',
);
