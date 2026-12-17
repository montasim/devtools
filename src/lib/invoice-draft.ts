export type InvoiceItem = { id: number; description: string; quantity: string; price: string };

export type InvoiceDraft = {
    number: string;
    date: string;
    from: string;
    to: string;
    items: InvoiceItem[];
    tax: boolean;
    taxRate: string;
    taxMode: string;
    extras: Record<string, string>;
};

export const INVOICE_DRAFT: InvoiceDraft = {
    number: 'INV-0042',
    date: '12 Dec 2026',
    from: 'Your business · 12 High St',
    to: '',
    items: [
        { id: 0, description: 'Design work', quantity: '1', price: '1,200.00' },
        { id: 1, description: 'Hosting', quantity: '12', price: '15.00' },
    ],
    tax: true,
    taxRate: '15%',
    taxMode: 'exclusive',
    extras: {},
};

const num = (text: string) => {
    const value = Number.parseFloat(text.replace(/[^\d.-]/g, ''));
    return Number.isFinite(value) ? value : 0;
};

export const invoiceMoney = (value: number) =>
    value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function invoiceTotals(draft: InvoiceDraft) {
    const lines = draft.items
        .filter((item) => item.description.trim() || item.price.trim())
        .map((item) => {
            const quantity = item.quantity.trim() === '' ? 1 : num(item.quantity);
            const name = item.description.trim() || 'Item';
            return {
                id: item.id,
                label: quantity === 1 ? name : `${name} × ${item.quantity.trim()}`,
                amount: quantity * num(item.price),
            };
        });
    const items = lines.reduce((sum, line) => sum + line.amount, 0);
    const discount = draft.extras.Discount?.trim() ?? '';
    const shipping = draft.extras.Shipping?.trim() ?? '';
    if (discount)
        lines.push({
            id: -1,
            label: discount.endsWith('%') ? `Discount ${discount}` : 'Discount',
            amount: -(discount.endsWith('%') ? (items * num(discount)) / 100 : num(discount)),
        });
    if (shipping) lines.push({ id: -2, label: 'Shipping', amount: num(shipping) });
    const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
    const rate = draft.tax ? num(draft.taxRate) / 100 : 0;
    const inclusive = draft.taxMode === 'inclusive';
    const tax = inclusive ? subtotal - subtotal / (1 + rate) : subtotal * rate;
    return { lines, rate: rate * 100, tax, total: inclusive ? subtotal : subtotal + tax };
}

export function invoiceMissing(draft: InvoiceDraft) {
    return [
        ['Invoice number', draft.number],
        ['Date', draft.date],
        ['From', draft.from],
        ['Bill to', draft.to],
        ['Items', invoiceTotals(draft).lines.some((line) => line.id >= 0) ? 'yes' : ''],
    ]
        .filter(([, value]) => !value?.trim())
        .map(([label]) => label ?? '');
}

const sample = invoiceTotals(INVOICE_DRAFT);
console.assert(Math.abs(sample.total - 1587) < 1e-9, '1,380 plus 15% tax is 1,587');
console.assert(sample.lines[1]?.label === 'Hosting × 12', 'quantity shows in the line');
const inclusive = invoiceTotals({ ...INVOICE_DRAFT, taxMode: 'inclusive', taxRate: '20' });
console.assert(Math.abs(inclusive.total - 1380) < 1e-9, 'inclusive tax keeps the total');
console.assert(Math.abs(inclusive.tax - 230) < 1e-9, '20% inside 1,380 is 230');
console.assert(invoiceMissing(INVOICE_DRAFT).join() === 'Bill to', 'only Bill to is missing');

const extra = invoiceTotals({
    ...INVOICE_DRAFT,
    tax: false,
    extras: { Discount: '10%', Shipping: '20' },
});
console.assert(Math.abs(extra.total - 1262) < 1e-9, '1,380 less 10% plus 20 shipping is 1,262');
console.assert(extra.lines.at(-2)?.label === 'Discount 10%', 'discount shows as a line');
