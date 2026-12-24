import type { PDFFont } from 'pdf-lib';

import { supportsPlainPdf } from '@/lib/plain-pdf';
import type { SettingField } from '@/lib/tool-settings';

export type BizField = { key: string; l: string; view?: number };

const DATES = ['date', 'deadline', 'item-date'];
const PERCENTS = ['tax', 'discount', 'item-tax', 'item-discount'];
const AMOUNTS = ['quantity', 'hours', 'unit-price', 'hourly-rate', 'amount', 'shipping'];

export const bizRule = ({ key, l }: BizField): SettingField => ({
    key,
    l,
    k: 'text',
    fmt: DATES.includes(key)
        ? 'date'
        : PERCENTS.includes(key)
          ? 'percent'
          : AMOUNTS.includes(key)
            ? 'amount'
            : undefined,
});
export type BizItem = { id: number; cells: Record<string, string> };
export type BizDraft = {
    values: Record<string, string>;
    items: BizItem[];
    taxMode: 'exclusive' | 'inclusive';
};
export type BizPair = { label: string; value: string };
export type BizPaper = {
    title: string;
    number: string;
    date: string;
    parties: BizPair[];
    details: BizPair[];
    columns: string[];
    rows: string[][];
    amounts: BizPair[];
    notes: string;
    missing: { key: string; label: string }[];
    problems: string[];
    filename: string;
};
export type BizLook = { template: string; paper: string };

export const CURRENCIES =
    'USD EUR GBP CAD AUD NZD BDT INR JPY CHF SGD AED KWD BRL MXN NGN ZAR'.split(' ');
export const TEMPLATES = ['Clean', 'Classic', 'Bold'];
export const PAPERS = ['A4', 'Letter'];

const MONEY = new Set(['unit-price', 'hourly-rate', 'amount']);
const OPTIONAL = ['deadline', 'reference', 'discount', 'tax', 'shipping', 'notes'];
export const ITEM_EXTRAS = ['item-discount', 'item-tax'];
const TOTALS: Record<string, string> = {
    'receipt-generator': 'Amount paid',
    'credit-note': 'Total credit',
    'expense-report': 'Total reimbursement',
    'quote-generator': 'Estimated total',
    'proforma-invoice': 'Estimated total',
};

export const newDraft = (date = ''): BizDraft => ({
    values: { date, currency: 'USD' },
    items: [{ id: 0, cells: {} }],
    taxMode: 'exclusive',
});

export function readDraft(saved: unknown, date: string): BizDraft {
    const fresh = newDraft(date);
    if (typeof saved !== 'string') return fresh;
    try {
        const draft = JSON.parse(saved) as Partial<BizDraft> | null;
        if (!draft || typeof draft.values !== 'object' || !Array.isArray(draft.items)) return fresh;
        return { ...fresh, ...draft };
    } catch {
        return fresh;
    }
}

export function bizColumns(fields: BizField[]) {
    const at = fields.findIndex((field) => field.key === 'items');
    return fields.slice(at + 1).filter((field) => !field.view && !ITEM_EXTRAS.includes(field.key));
}

export const bizOptional = (id: string, fields: BizField[]) =>
    OPTIONAL.filter((key) => fields.some((field) => field.key === key)).filter(
        (key) => !(id === 'credit-note' && key === 'reference'),
    );

const readNumber = (text: string) => {
    const clean = text.replace(/[\s,%]/g, '');
    return /^\d*\.?\d+$|^\d+\.$/.test(clean) ? Number(clean) : NaN;
};

const thousandths = (value: number) => BigInt(Math.round(value * 1000));
const divide = (top: bigint, bottom: bigint) => (top + bottom / 2n) / bottom;

export function digitsOf(currency: string) {
    return (
        new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
            .maximumFractionDigits ?? 2
    );
}

export function dayText(iso: string) {
    const date = new Date(`${iso}T00:00:00Z`);
    return Number.isNaN(date.getTime())
        ? iso
        : date.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
          });
}

export function bizPaper(id: string, title: string, fields: BizField[], draft: BizDraft): BizPaper {
    const get = (key: string) => (draft.values[key] ?? '').trim();
    const label = (key: string) => fields.find((field) => field.key === key)?.l ?? key;
    const columns = bizColumns(fields);
    const priced = columns.some((column) => MONEY.has(column.key));
    const currency = CURRENCIES.includes(get('currency')) ? get('currency') : 'USD';
    const digits = digitsOf(currency);
    const scale = 10n ** BigInt(digits);
    const money = (value: bigint) =>
        `${value < 0n ? '-' : ''}${currency} ${new Intl.NumberFormat('en').format((value < 0n ? -value : value) / scale)}${
            digits ? `.${String((value < 0n ? -value : value) % scale).padStart(digits, '0')}` : ''
        }`;
    const problems: string[] = [];
    const amountOf = (text: string, name: string, fallback: number) => {
        if (!text) return fallback;
        const value = readNumber(text);
        if (Number.isFinite(value) && value <= 1e9) return value;
        problems.push(`${name} “${text}” isn’t a number`);
        return 0;
    };
    const used = draft.items.filter((item) =>
        Object.values(item.cells).some((cell) => cell.trim()),
    );
    const has = (key: string) => fields.some((field) => field.key === key);
    const percentOf = (text: string, name: string) => {
        const value = amountOf(text, name, 0);
        if (value > 100) problems.push(`${name} is over 100%`);
        return Math.min(100, value);
    };
    const percent = (key: string) => (has(key) ? percentOf(get(key), label(key)) : 0);
    const taxRate = percent('tax');
    const extras = ITEM_EXTRAS.filter(
        (key) => priced && has(key) && used.some((item) => (item.cells[key] ?? '').trim()),
    );
    const byRate = new Map<number, bigint>();
    let subtotal = 0n;
    let count = 0;
    const rows = used.map((item) => {
        const cell = (key: string) => (item.cells[key] ?? '').trim();
        const units = amountOf(cell('quantity') || cell('hours'), 'Quantity', 1);
        const rateKey = columns.find((column) => MONEY.has(column.key))?.key;
        const rate = rateKey ? amountOf(cell(rateKey), label(rateKey), 0) : 0;
        const [off = 0, ownTax = taxRate] = ITEM_EXTRAS.map((key) =>
            extras.includes(key) && cell(key) ? percentOf(cell(key), label(key)) : undefined,
        );
        const full = divide(thousandths(units) * thousandths(rate) * scale, 1_000_000n);
        const line = full - divide(full * thousandths(off), 100_000n);
        byRate.set(ownTax, (byRate.get(ownTax) ?? 0n) + line);
        subtotal += line;
        count += units;
        return [
            ...columns.map(({ key }) => {
                if (key === 'amount') return money(line);
                if (key === 'item-date') return cell(key) ? dayText(cell(key)) : '';
                if (key === 'quantity' || key === 'hours')
                    return new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format(units);
                if (MONEY.has(key))
                    return new Intl.NumberFormat('en', {
                        minimumFractionDigits: digits,
                        maximumFractionDigits: 3,
                    }).format(rate);
                return cell(key) || (key === 'description' ? 'Item' : '');
            }),
            ...extras.map((key) => `${key === 'item-tax' ? ownTax : off}%`),
            ...(priced && rateKey !== 'amount' ? [money(line)] : []),
        ];
    });
    const discountRate = percent('discount');
    const shipping = has('shipping')
        ? divide(thousandths(amountOf(get('shipping'), 'Shipping', 0)) * scale, 1000n)
        : 0n;
    const discount = divide(subtotal * thousandths(discountRate), 100_000n);
    const taxed = subtotal - discount;
    const inclusive = draft.taxMode === 'inclusive';
    const rates = [...byRate].sort(([a], [b]) => b - a);
    let left = discount;
    const taxes = rates.map(([rate, sum], index) => {
        const off =
            index === rates.length - 1 ? left : divide(sum * thousandths(discountRate), 100_000n);
        left -= off;
        const base = sum - off;
        const due = inclusive
            ? base - divide(base * 100_000n, 100_000n + thousandths(rate))
            : divide(base * thousandths(rate), 100_000n);
        return { rate, due };
    });
    const tax = taxes.reduce((sum, { due }) => sum + due, 0n);
    const total = taxed + shipping + (inclusive ? 0n : tax);
    if (get('deadline') && get('date') && get('deadline') < get('date'))
        problems.push(`${label('deadline')} is before ${label('date').toLowerCase()}`);
    const needed = ['number', 'date', 'from', 'to', ...(id === 'credit-note' ? ['reference'] : [])];
    return {
        title,
        number: get('number'),
        date: get('date') ? dayText(get('date')) : '',
        parties: ['from', 'to'].map((key) => ({ label: label(key), value: get(key) })),
        details: [
            { label: label('date'), value: get('date') ? dayText(get('date')) : '' },
            ...(get('deadline')
                ? [{ label: label('deadline'), value: dayText(get('deadline')) }]
                : []),
            ...(get('reference') ? [{ label: label('reference'), value: get('reference') }] : []),
        ],
        columns: [
            ...columns.map((column) => column.l),
            ...extras.map((key) => (key === 'item-tax' ? 'Tax' : 'Discount')),
            ...(priced && !columns.some((column) => column.key === 'amount') ? ['Amount'] : []),
        ],
        rows,
        amounts: priced
            ? [
                  ...(discountRate || taxes.some(({ rate }) => rate) || shipping
                      ? [{ label: 'Subtotal', value: money(subtotal) }]
                      : []),
                  ...(discountRate
                      ? [{ label: `Discount ${discountRate}%`, value: money(-discount) }]
                      : []),
                  ...taxes
                      .filter(({ rate }) => rate)
                      .map(({ rate, due }) => ({
                          label: `Tax ${rate}%${inclusive ? ' included' : ''}`,
                          value: money(due),
                      })),
                  ...(shipping ? [{ label: 'Shipping', value: money(shipping) }] : []),
                  { label: TOTALS[id] ?? 'Total', value: money(total) },
              ]
            : [
                  {
                      label: 'Total quantity',
                      value: new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format(
                          count,
                      ),
                  },
              ],
        notes: get('notes'),
        missing: [
            ...needed.filter((key) => !get(key)).map((key) => ({ key, label: label(key) })),
            ...(rows.length ? [] : [{ key: 'items', label: 'Items' }]),
        ],
        problems,
        filename: [
            title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            get('number').replace(/[^\p{L}\p{N}_-]+/gu, '-'),
        ]
            .map((part) => part.replace(/^-+|-+$/g, ''))
            .filter(Boolean)
            .join('-'),
    };
}

const escape = (text: string) =>
    text.replace(
        /[&<>"']/g,
        (char) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
    );
const cells = (row: string[], tag: 'th' | 'td') =>
    row.map((cell) => `<${tag}>${escape(cell)}</${tag}>`).join('');
const pairs = (entries: BizPair[]) =>
    entries
        .map(({ label, value }) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`)
        .join('');

const LOOKS: Record<
    string,
    { accent: string; tint: string; serif: boolean; bar: number; total: number }
> = {
    Clean: { accent: '#1c6e42', tint: '#ecf7ef', serif: false, bar: 4, total: 10 },
    Classic: { accent: '#172536', tint: '#ffffff', serif: true, bar: 1, total: 10 },
    Bold: { accent: '#534ab7', tint: '#eeecfb', serif: false, bar: 14, total: 15 },
};
export const lookOf = (template: string) =>
    LOOKS[template] ?? { accent: '#1c6e42', tint: '#ecf7ef', serif: false, bar: 4, total: 10 };

export function bizHtml(doc: BizPaper, { template, paper }: BizLook) {
    const look = lookOf(template);
    const title = escape(doc.title);
    return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} ${escape(doc.number)}</title><style>
@page{margin:17mm;size:${paper === 'Letter' ? 'letter' : 'A4'}}
*{box-sizing:border-box}body{font:13px/1.5 ${look.serif ? 'Georgia,serif' : 'system-ui,sans-serif'};color:#172536;background:#fff;max-width:850px;margin:0 auto;padding:26px;overflow-wrap:anywhere}
h1{font-size:28px;line-height:1.1;margin:0}p,dl,dd{margin:0}header{border-top:${look.bar}px solid ${look.accent};display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:20px 0;print-color-adjust:exact}
header p{color:#475569}.parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding-bottom:16px}dt{font-size:11px;font-weight:650;color:#475569}dd,.notes p{white-space:pre-wrap;margin:2px 0 0}
.details{display:flex;flex-wrap:wrap;gap:12px 24px;border-block:1px solid #e2e8f0;padding:13px 0;margin-bottom:18px}
table{width:100%;border-collapse:collapse;text-align:left}thead{display:table-header-group;color:${look.accent};background:${look.tint};print-color-adjust:exact}
th,td{padding:8px 7px;border-bottom:1px solid #e2e8f0;vertical-align:top}th{font-size:11px}tr{break-inside:avoid}td:last-child,th:last-child{text-align:right}
.totals{margin:14px 0 0 auto;max-width:310px;break-inside:avoid}.totals>div{display:flex;justify-content:space-between;gap:8px;padding:6px 0}.totals>div:last-child{border-top:1px solid #e2e8f0;font-weight:700;font-size:${look.total + 3}px;color:${look.accent}}
.totals dt{font-size:inherit;color:inherit}.notes{margin-top:20px}.notes h2{font-size:13px;margin:0 0 4px}@media print{body{padding:0;max-width:none}}
</style></head><body><header><h1>${title}</h1><p>${escape(doc.number)}</p></header><dl class="parties">${pairs(doc.parties)}</dl><dl class="details">${pairs(doc.details)}</dl><table><thead><tr>${cells(doc.columns, 'th')}</tr></thead><tbody>${doc.rows.map((row) => `<tr>${cells(row, 'td')}</tr>`).join('')}</tbody></table><dl class="totals">${pairs(doc.amounts)}</dl>${doc.notes ? `<section class="notes"><h2>Notes</h2><p>${escape(doc.notes)}</p></section>` : ''}</body></html>`;
}

const paperText = (doc: BizPaper) =>
    [
        doc.title,
        doc.number,
        doc.notes,
        ...doc.columns,
        ...doc.rows.flat(),
        ...[...doc.parties, ...doc.details, ...doc.amounts].flatMap((pair) => [
            pair.label,
            pair.value,
        ]),
    ].join('\n');

export const fitsPdfFont = (doc: BizPaper) => supportsPlainPdf(paperText(doc));

export function wrapText(text: string, room: number, widthOf: (text: string) => number) {
    const lines: string[] = [];
    for (const segment of text.replaceAll('\t', ' ').split(/\r\n?|\n/)) {
        let rest = segment;
        while (widthOf(rest) > room && rest.length > 1) {
            let end = 1;
            while (end < rest.length && widthOf(rest.slice(0, end + 1)) <= room) end++;
            const space = rest.lastIndexOf(' ', end);
            if (space > 0) end = space;
            lines.push(rest.slice(0, end));
            rest = rest.slice(end).trimStart();
        }
        lines.push(rest);
    }
    return lines;
}

export async function bizPdf(doc: BizPaper, { template, paper }: BizLook) {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const look = lookOf(template);
    const colour = (hex: string) =>
        rgb(
            parseInt(hex.slice(1, 3), 16) / 255,
            parseInt(hex.slice(3, 5), 16) / 255,
            parseInt(hex.slice(5, 7), 16) / 255,
        );
    const pdf = await PDFDocument.create();
    pdf.setTitle(`${doc.title} ${doc.number}`);
    const body = await pdf.embedFont(
        look.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
    );
    const bold = await pdf.embedFont(
        look.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
    );
    const ink = colour('#172536');
    const muted = colour('#475569');
    const accent = colour(look.accent);
    const [width, height] = paper === 'Letter' ? [612, 792] : [595.28, 841.89];
    const margin = 48;
    const room = width - 2 * margin;
    const step = 14;
    let page = pdf.addPage([width, height]);
    let y = height - margin;
    const draw = (
        text: string,
        x: number,
        at: number,
        size = 10,
        font: PDFFont = body,
        color = ink,
    ) => page.drawText(text, { x, y: at, size, font, color });
    const wrap = (text: string, available: number, size = 10) =>
        wrapText(text, available, (part) => body.widthOfTextAtSize(part, size));
    const header = (continued: boolean) => {
        page.drawRectangle({
            x: margin,
            y: y - look.bar,
            width: room,
            height: look.bar,
            color: accent,
        });
        y -= look.bar;
        draw(doc.title, margin, y - 30, 23, bold);
        wrap(doc.number, room)
            .slice(0, 1)
            .forEach((text) => draw(text, margin, y - 47, 10, body, muted));
        if (continued) draw('Continued', width - margin - 50, y - 30, 10, body, muted);
        y -= 74;
    };
    const ensure = (space: number) => {
        if (y - space >= margin + 13) return false;
        page = pdf.addPage([width, height]);
        y = height - margin;
        header(true);
        return true;
    };
    const block = (label: string, value: string) => {
        ensure(step * 2);
        draw(label, margin, y, 9, bold, muted);
        y -= step;
        for (const text of wrap(value, room)) {
            ensure(step);
            if (text) draw(text, margin, y);
            y -= step;
        }
        y -= 6;
    };
    header(false);
    const half = (room - 24) / 2;
    const parties = doc.parties.map(({ value }) => wrap(value, half));
    doc.parties.forEach(({ label }, index) =>
        draw(label, margin + index * (half + 24), y, 9, bold, muted),
    );
    y -= step;
    for (let row = 0; row < Math.max(...parties.map((lines) => lines.length)); row++) {
        ensure(step);
        parties.forEach((lines, index) => {
            if (lines[row]) draw(lines[row], margin + index * (half + 24), y);
        });
        y -= step;
    }
    y -= 10;
    for (const { label, value } of doc.details) block(label, value);
    const weights = doc.columns.map((label) => (label === 'Description' ? 3 : 1.25));
    const all = weights.reduce((sum, weight) => sum + weight, 0);
    const widths = weights.map((weight) => (room * weight) / all);
    const lefts = widths.map(
        (_, index) => margin + widths.slice(0, index).reduce((sum, one) => sum + one, 0),
    );
    const place = (text: string, index: number, at: number, font: PDFFont, color = ink) =>
        draw(
            text,
            index === doc.columns.length - 1
                ? width - margin - 5 - font.widthOfTextAtSize(text, 9)
                : lefts[index] + 5,
            at,
            9,
            font,
            color,
        );
    const tableHeader = () => {
        page.drawRectangle({
            x: margin,
            y: y - 22,
            width: room,
            height: 22,
            color: colour(look.tint),
        });
        doc.columns.forEach((label, index) => place(label, index, y - 14, bold, accent));
        y -= 25;
    };
    ensure(44);
    tableHeader();
    for (const row of doc.rows) {
        const content = row.map((value, index) => wrap(value, widths[index] - 10, 9));
        const tall = Math.max(...content.map((lines) => lines.length)) * step + 6;
        if (ensure(tall)) tableHeader();
        content.forEach((lines, index) =>
            lines.forEach((text, offset) => {
                if (text) place(text, index, y - 10 - offset * step, body);
            }),
        );
        y -= tall;
        page.drawLine({
            start: { x: margin, y },
            end: { x: width - margin, y },
            color: colour('#e2e8f0'),
            thickness: 0.5,
        });
    }
    ensure(doc.amounts.length * 21 + 20);
    y -= 18;
    doc.amounts.forEach(({ label, value }, index) => {
        const last = index === doc.amounts.length - 1;
        const font = last ? bold : body;
        const size = last ? look.total : 10;
        const color = last ? accent : ink;
        if (last && size > 10) y -= 6;
        draw(label, width - margin - 247, y, size, font, color);
        draw(value, width - margin - 5 - font.widthOfTextAtSize(value, size), y, size, font, color);
        y -= 20;
    });
    if (doc.notes) {
        y -= 10;
        block('Notes', doc.notes);
    }
    const pages = pdf.getPages();
    pages.forEach((sheet, index) =>
        sheet.drawText(`${index + 1} / ${pages.length}`, {
            x: width - margin - 25,
            y: margin - 17,
            size: 9,
            font: body,
            color: muted,
        }),
    );
    return new Blob([(await pdf.save()).slice().buffer], { type: 'application/pdf' });
}

const FIELDS: BizField[] = [
    { key: 'number', l: 'Number' },
    { key: 'from', l: 'From' },
    { key: 'to', l: 'Bill to' },
    { key: 'date', l: 'Issue date' },
    { key: 'deadline', l: 'Due date' },
    { key: 'discount', l: 'Discount' },
    { key: 'tax', l: 'Tax' },
    { key: 'shipping', l: 'Shipping' },
    { key: 'items', l: 'Items' },
    { key: 'description', l: 'Description' },
    { key: 'quantity', l: 'Quantity' },
    { key: 'unit-price', l: 'Unit price' },
    { key: 'item-discount', l: 'Item discount' },
    { key: 'item-tax', l: 'Item tax' },
];
const check = (values: Record<string, string>, taxMode: BizDraft['taxMode'] = 'exclusive') =>
    bizPaper('invoice-generator', 'Invoice', FIELDS, {
        values: { currency: 'USD', ...values },
        items: [
            { id: 0, cells: { description: 'Design', 'unit-price': '1,200' } },
            { id: 1, cells: { description: 'Hosting', quantity: '12', 'unit-price': '15' } },
        ],
        taxMode,
    });
const last = (doc: BizPaper) => doc.amounts.at(-1)?.value;
console.assert(last(check({ tax: '15' })) === 'USD 1,587.00', '1,380 plus 15% tax is 1,587');
console.assert(
    check({ tax: '20' }, 'inclusive').amounts[1]?.value === 'USD 230.00' &&
        last(check({ tax: '20' }, 'inclusive')) === 'USD 1,380.00',
    '20% inside 1,380 is 230 and the total stays',
);
console.assert(
    last(check({ discount: '10%', shipping: '20' })) === 'USD 1,262.00',
    '1,380 less 10% plus 20 shipping is 1,262',
);
const mixed = bizPaper('invoice-generator', 'Invoice', FIELDS, {
    values: { tax: '20', discount: '10' },
    items: [
        { id: 0, cells: { description: 'A', 'unit-price': '100', 'item-discount': '50%' } },
        { id: 1, cells: { description: 'B', 'unit-price': '200', 'item-tax': '5' } },
        { id: 2, cells: { description: 'C', 'unit-price': '10', 'item-tax': '0' } },
    ],
    taxMode: 'exclusive',
});
console.assert(
    mixed.amounts.map(({ value }) => value.slice(4)).join() === '260.00, 26.00,9.00,9.00,252.00' &&
        mixed.rows[1]?.join() === 'B,1,200.00,0%,5%,USD 200.00',
    '50, 200 and 10 less 10%, with 20%, 5% and no tax, come to 252',
);
console.assert(last(check({ currency: 'JPY' })) === 'JPY 1,380', 'yen has no decimals');
console.assert(
    check({ date: '2026-12-10', deadline: '2026-12-01', tax: 'x' }).problems.length === 2,
    'a due date before the issue date and a tax that is no number are reported',
);
console.assert(
    wrapText('aa bb cc', 5, (text) => text.length).join('|') === 'aa bb|cc',
    'text wraps at spaces',
);
