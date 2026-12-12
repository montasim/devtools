import { supportsPlainPdf } from '@/features/pdf/plain-text-pdf';
import { documentText, type DocumentSummary } from './document';

const escape = (text: string) =>
    text.replace(
        /[&<>"']/g,
        (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
    );
export const supportsBusinessPdf = (doc: DocumentSummary) => supportsPlainPdf(documentText(doc));
const cells = (row: string[], tag: 'th' | 'td') =>
    row.map((cell) => '<' + tag + '>' + escape(cell) + '</' + tag + '>').join('');
const pairs = (entries: DocumentSummary['details']) =>
    entries
        .map(
            ({ label, value }) =>
                '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>',
        )
        .join('');

/** How a document is laid out: the same in the page, its downloads and the API. */
export const PAPERS = ['A4', 'Letter'] as const;
export const TEMPLATES = ['Clean', 'Classic'] as const;
export type DocumentLayout = {
    paper?: (typeof PAPERS)[number];
    template?: (typeof TEMPLATES)[number];
};
// Points: A4 is 210 × 297 mm, Letter 8.5 × 11 in
const PAGE_SIZE = { A4: [595.28, 841.89], Letter: [612, 792] } as const;

export function documentHtml(doc: DocumentSummary, layout: DocumentLayout = {}) {
    const title = escape(doc.title);
    const classic = layout.template === 'Classic';
    return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} #${escape(doc.number)}</title><style>
@page{margin:17mm;size:${layout.paper === 'Letter' ? 'letter' : 'A4'}}
*{box-sizing:border-box}body{font:13px/1.5 ${classic ? 'Georgia,"Times New Roman",serif' : 'system-ui,sans-serif'};color:#172536;background:white;max-width:850px;margin:0 auto;padding:26px;overflow-wrap:anywhere}
h1{font-size:28px;line-height:1.1;margin:0}p,dl,dd{margin:0}header{border-top:4px solid ${classic ? '#172536' : '#238451'};display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:20px 0}
header p{color:#475569}.parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;padding:0 0 16px}
dt{font-size:11px;font-weight:650;color:#475569}dd,.notes p{white-space:pre-wrap;margin:2px 0 0}
.details{display:flex;flex-wrap:wrap;gap:12px 18px;border-block:1px solid #e2e8f0;padding:13px 0;margin-bottom:18px}
table{width:100%;border-collapse:collapse;text-align:left}thead{display:table-header-group;color:${classic ? '#172536' : '#145734'};background:${classic ? '#f1f5f9' : '#ecf7ef'};print-color-adjust:exact}
th,td{padding:8px 7px;border-bottom:1px solid #e2e8f0;vertical-align:top}th{font-size:11px}tr{break-inside:avoid}
td:last-child,th:last-child{text-align:right}.totals{margin:14px 0 0 auto;max-width:310px;break-inside:avoid}
.totals>div{display:flex;justify-content:space-between;gap:8px;padding:6px 0}.totals>div:last-child{border-top:1px solid #e2e8f0;font-weight:700}
.totals dt{font-size:inherit}.notes{margin-top:20px}.notes h2{font-size:13px;margin:0 0 4px}
@media(max-width:400px){body{padding:13px}header{flex-wrap:wrap}h1{font-size:23px}th,td{padding:5px 3px}}
@media print{body{padding:0;max-width:none}}
</style></head><body><header><h1>${title}</h1><p>#${escape(doc.number)}</p></header>
<dl class="parties">${pairs(doc.parties)}</dl><dl class="details">${pairs(doc.details)}</dl>
<table><thead><tr>${cells(doc.columns, 'th')}</tr></thead><tbody>${doc.rows.map((row) => '<tr>' + cells(row, 'td') + '</tr>').join('')}</tbody></table>
<dl class="totals">${pairs(doc.amounts)}</dl>${doc.notes ? '<section class="notes"><h2>Notes</h2><p>' + escape(doc.notes) + '</p></section>' : ''}</body></html>`;
}

export async function documentPdf(doc: DocumentSummary, layout: DocumentLayout = {}) {
    const classic = layout.template === 'Classic';
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    pdf.setTitle(doc.title + ' #' + doc.number);
    const body = await pdf.embedFont(classic ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
    const bold = await pdf.embedFont(
        classic ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
    );
    const ink = rgb(0.09, 0.14, 0.21);
    const muted = rgb(0.29, 0.34, 0.41);
    const accent = classic ? ink : rgb(0.11, 0.43, 0.26);
    const line = rgb(0.88, 0.91, 0.94);
    const [width, height] = PAGE_SIZE[layout.paper ?? 'A4'];
    const margin = 48;
    const working = width - 2 * margin;
    const rowHeight = 14;
    let page = pdf.addPage([width, height]);
    let y = height - margin;
    const draw = (
        text: string,
        x: number,
        baseline: number,
        size = 10,
        strong = false,
        color = ink,
    ) => page.drawText(text, { x, y: baseline, size, font: strong ? bold : body, color });
    const wrap = (text: string, available: number, size = 10) => {
        const lines: string[] = [];
        for (const segment of text.replaceAll('\t', ' ').split(/\r\n?|\n/)) {
            let remainder = segment;
            while (body.widthOfTextAtSize(remainder, size) > available) {
                let end = 1;
                while (
                    end < remainder.length &&
                    body.widthOfTextAtSize(remainder.slice(0, end + 1), size) <= available
                )
                    end++;
                const lastSpace = remainder.lastIndexOf(' ', end - 1);
                if (lastSpace > 0) end = lastSpace;
                lines.push(remainder.slice(0, end));
                remainder = remainder.slice(end).trimStart();
            }
            lines.push(remainder);
        }
        return lines;
    };
    const header = (continuation: boolean) => {
        page.drawRectangle({ x: margin, y: y - 4, width: working, height: 4, color: accent });
        draw(doc.title, margin, y - 32, 23, true);
        draw('#' + doc.number, margin, y - 50, 10, false, muted);
        if (continuation) draw('Continued', width - margin - 54, y - 33, 10, false, muted);
        y -= 74;
    };
    header(false);
    const turnPage = () => {
        page = pdf.addPage([width, height]);
        y = height - margin;
        header(true);
    };
    const ensure = (space: number) => {
        if (y - space < margin + 13) turnPage();
    };
    const block = (label: string, value: string) => {
        ensure(rowHeight * 2);
        draw(label, margin, y, 9, true, muted);
        y -= rowHeight;
        for (const text of wrap(value, working)) {
            ensure(rowHeight);
            if (text) draw(text, margin, y);
            y -= rowHeight;
        }
        y -= 6;
    };
    const partyWidth = (working - 24) / 2;
    const parties = doc.parties.map(({ value }) => wrap(value, partyWidth));
    doc.parties.forEach(({ label }, index) =>
        draw(label, margin + index * (partyWidth + 24), y, 9, true, muted),
    );
    y -= rowHeight;
    for (let row = 0; row < Math.max(...parties.map((lines) => lines.length)); row++) {
        ensure(rowHeight);
        parties.forEach((values, index) => {
            if (values[row]) draw(values[row], margin + index * (partyWidth + 24), y);
        });
        y -= rowHeight;
    }
    y -= 10;
    for (const { label, value } of doc.details) block(label, value);
    const weights = doc.columns.map((label) =>
        label === 'Description' ? 3 : label === 'Category' ? 1.25 : 1.18,
    );
    const weightTotal = weights.reduce((sum, next) => sum + next, 0);
    const widths = weights.map((weight) => (working * weight) / weightTotal);
    const xPositions = widths.map(
        (_, index) => margin + widths.slice(0, index).reduce((sum, next) => sum + next, 0),
    );
    const tableHeader = () => {
        page.drawRectangle({
            x: margin,
            y: y - 22,
            width: working,
            height: 22,
            color: rgb(0.92, 0.97, 0.94),
        });
        doc.columns.forEach((label, index) =>
            draw(label, xPositions[index] + 5, y - 14, 9, true, accent),
        );
        y -= 25;
    };
    const measure = (row: string[]) =>
        row.map((value, index) => wrap(value, widths[index] - 10, 9));
    ensure(44);
    tableHeader();
    for (const row of doc.rows) {
        const content = measure(row);
        const height = Math.max(...content.map((col) => col.length)) * rowHeight + 6;
        if (y - height < margin + 13) {
            turnPage();
            tableHeader();
        }
        content.forEach((texts, index) =>
            texts.forEach((text, offset) => {
                if (text) draw(text, xPositions[index] + 5, y - 10 - offset * rowHeight, 9);
            }),
        );
        y -= height;
        page.drawLine({
            start: { x: margin, y },
            end: { x: width - margin, y },
            color: line,
            thickness: 0.5,
        });
    }
    ensure(doc.amounts.length * 21 + 20);
    y -= 16;
    doc.amounts.forEach(({ label, value }, index) => {
        const last = index === doc.amounts.length - 1;
        draw(label, width - margin - 247, y, 10, last);
        const font = last ? bold : body;
        draw(value, width - margin - font.widthOfTextAtSize(value, 10), y, 10, last);
        y -= 20;
    });
    if (doc.notes) {
        y -= 10;
        block('Notes', doc.notes);
    }
    const pages = pdf.getPages();
    for (const [index, sheet] of pages.entries())
        sheet.drawText(String(index + 1) + ' / ' + pages.length, {
            x: width - margin - 25,
            y: margin - 17,
            size: 9,
            font: body,
            color: muted,
        });
    return new Uint8Array(await pdf.save());
}
