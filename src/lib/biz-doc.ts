type Value = string | number | boolean | undefined;
type Field = { key: string; l: string; view?: number };

export type BizLine = { label: string; value: string };

export type BizDoc = {
    number: string;
    date: string;
    from: string;
    to: string;
    fromLabel: string;
    toLabel: string;
    extras: BizLine[];
    columns: string[];
    lines: BizLine[];
    totals: BizLine[];
    total?: BizLine;
    missing: string[];
};

const NEEDED = ['number', 'date', 'from', 'to', 'items'];
const MONEY_KEYS = ['unit-price', 'hourly-rate', 'amount'];

const text = (value: Value) => String(value ?? '').trim();
const num = (value: Value) => {
    const parsed = parseFloat(text(value).replace(/[,\s]/g, ''));
    return Number.isFinite(parsed) ? parsed : NaN;
};

export function moneyText(amount: number, currency: string) {
    try {
        return new Intl.NumberFormat('en-GB', {
            style: 'currency',
            currency,
            currencyDisplay: 'narrowSymbol',
        }).format(amount);
    } catch {
        return `${currency} ${amount.toFixed(2)}`;
    }
}

function lineFor(cells: Record<string, string>, columns: string[], currency: string) {
    const priced = columns.some((key) => MONEY_KEYS.includes(key));
    const amount = cells.amount
        ? num(cells.amount)
        : cells['hourly-rate'] !== undefined || cells.hours
          ? num(cells.hours) * num(cells['hourly-rate'])
          : (cells.quantity ? num(cells.quantity) : 1) * num(cells['unit-price']);
    const parts = [
        cells.description || 'Item',
        cells['item-date'],
        cells.quantity ? `× ${cells.quantity}` : undefined,
        cells.hours ? `${cells.hours} h` : undefined,
        cells['hourly-rate'] && cells.hours ? `@ ${cells['hourly-rate']}` : undefined,
    ].filter(Boolean);
    return {
        line: {
            label: parts.join(' '),
            value: priced
                ? Number.isFinite(amount)
                    ? moneyText(amount, currency)
                    : MONEY_KEYS.map((key) => cells[key]).find(Boolean) || '—'
                : (cells.quantity ?? ''),
        },
        amount: priced && Number.isFinite(amount) ? amount : 0,
        count: Number.isFinite(num(cells.quantity)) ? num(cells.quantity) : 0,
    };
}

export function bizDoc(fields: Field[], get: (key: string) => Value): BizDoc {
    const has = (key: string) => fields.some((field) => field.key === key);
    const label = (key: string) => fields.find((field) => field.key === key)?.l ?? key;
    const itemsAt = fields.findIndex((field) => field.key === 'items');
    const columns = fields
        .slice(itemsAt + 1)
        .filter((field) => !field.view)
        .map((field) => field.key);
    const priced = columns.some((key) => MONEY_KEYS.includes(key));
    const currency = text(get('currency')) || 'USD';
    const rows = text(get('items'))
        .split('\n')
        .map((row) => row.trim())
        .filter(Boolean)
        .map((row) => {
            const cells = row.split(/\s*[|\t;]\s*/);
            return Object.fromEntries(columns.map((key, index) => [key, cells[index] ?? '']));
        });
    const draft = Object.fromEntries(columns.map((key) => [key, text(get(key))]));
    if (columns.some((key) => draft[key])) rows.push(draft);
    const made = rows.map((cells) => lineFor(cells, columns, currency));
    const subtotal = made.reduce((sum, item) => sum + item.amount, 0);
    const discountRate = Number(get('discount')) || 0;
    const taxRate = Number(get('tax')) || 0;
    const shipping = Number(get('shipping')) || 0;
    const totals: BizLine[] = [];
    let total: BizLine | undefined;
    if (priced) {
        const discount = (subtotal * discountRate) / 100;
        const tax = ((subtotal - discount) * taxRate) / 100;
        totals.push({ label: 'Subtotal', value: moneyText(subtotal, currency) });
        if (discountRate)
            totals.push({
                label: `Discount ${discountRate}%`,
                value: moneyText(-discount, currency),
            });
        if (taxRate) totals.push({ label: `Tax ${taxRate}%`, value: moneyText(tax, currency) });
        if (shipping) totals.push({ label: 'Shipping', value: moneyText(shipping, currency) });
        total = {
            label: `Total ${currency}`,
            value: moneyText(subtotal - discount + tax + shipping, currency),
        };
    } else {
        totals.push({ label: 'Shipping charge', value: moneyText(shipping, currency) });
        if (discountRate) totals.push({ label: 'Discount', value: `${discountRate}%` });
        if (taxRate) totals.push({ label: 'Tax', value: `${taxRate}%` });
        total = {
            label: 'Total quantity',
            value: String(made.reduce((sum, item) => sum + item.count, 0)),
        };
    }
    const extras = ['reference', 'deadline', 'notes']
        .filter((key) => has(key) && text(get(key)))
        .map((key) => ({ label: label(key), value: text(get(key)) }));
    return {
        number: text(get('number')),
        date: text(get('date')),
        from: text(get('from')),
        to: text(get('to')),
        fromLabel: label('from'),
        toLabel: label('to'),
        extras,
        columns: columns.map(label),
        lines: made.map((item) => item.line),
        totals,
        total,
        missing: NEEDED.filter((key) =>
            key === 'items' ? made.length === 0 : has(key) && !text(get(key)),
        ).map(label),
    };
}

const RECEIPT: Field[] = [
    { key: 'number', l: 'Receipt number' },
    { key: 'from', l: 'Received by' },
    { key: 'to', l: 'Paid by' },
    { key: 'date', l: 'Payment date' },
    { key: 'items', l: 'Items' },
    { key: 'description', l: 'Description' },
    { key: 'quantity', l: 'Quantity' },
    { key: 'unit-price', l: 'Unit price' },
];
const sample: Record<string, Value> = {
    items: 'Design | 2 | 100\nHosting | 1 | 50',
    tax: 10,
    discount: 0,
    currency: 'USD',
};
const receipt = bizDoc(RECEIPT, (key) => sample[key]);
console.assert(receipt.total?.value === '$275.00', 'two lines of 250 plus 10% tax is 275');
console.assert(
    receipt.missing.join() === 'Receipt number,Payment date,Received by,Paid by',
    'items given, the rest needed',
);
const hours = bizDoc(
    [
        { key: 'items', l: 'Items' },
        { key: 'description', l: 'Description' },
        { key: 'item-date', l: 'Item date' },
        { key: 'hours', l: 'Hours' },
        { key: 'hourly-rate', l: 'Hourly rate' },
    ],
    (key) => ({ items: 'Build | 1 Dec | 3 | 40', currency: 'EUR' })[key],
);
console.assert(hours.total?.value === '€120.00', '3 hours at 40 is 120');
