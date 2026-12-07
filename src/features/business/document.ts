import { z } from 'zod';
import {
    documentSpec,
    hasItemDate,
    hasPrices,
    hasShipping,
    hasTax,
    type DocumentKind,
} from './specs';

export const currencies = [
    'USD',
    'EUR',
    'GBP',
    'CAD',
    'AUD',
    'NZD',
    'BDT',
    'INR',
    'JPY',
    'CHF',
    'SGD',
    'AED',
    'KWD',
    'BRL',
    'MXN',
    'NGN',
    'ZAR',
] as const;
const date = z.union([z.literal(''), z.iso.date()]);
export const maxRows = 100;
const decimal = (min: number, max: number) =>
    z
        .number()
        .min(min)
        .max(max)
        .refine((value) => {
            const scaled = value * 1000;
            return Math.abs(Math.round(scaled) - scaled) < 0.0001;
        }, 'Use up to three decimal places.');
const lineItem = z.strictObject({
    description: z
        .string()
        .trim()
        .min(1, 'Enter a description for every line item.')
        .max(240)
        .transform((value) => value.replace(/\s+/g, ' ')),
    quantity: decimal(0.001, 1e6).default(1),
    rate: decimal(0, 1e8).default(0),
    date: date.default(''),
    category: z
        .string()
        .trim()
        .max(60)
        .transform((value) => value.replace(/\s+/g, ' '))
        .default(''),
});
export const documentSchema = z.strictObject({
    number: z.string().trim().min(1, 'Enter a document number.').max(48),
    from: z.string().trim().min(1, 'Enter the sender’s details.').max(500),
    to: z.string().trim().min(1, 'Enter the recipient’s details.').max(500),
    date: z.iso.date(),
    deadline: date.default(''),
    reference: z.string().trim().max(160).default(''),
    currency: z.enum(currencies).default('USD'),
    discount: decimal(0, 100).default(0),
    tax: decimal(0, 100).default(0),
    shipping: decimal(0, 1e8).default(0),
    notes: z.string().trim().max(1000).default(''),
    items: z.array(lineItem).min(1, 'Add at least one line item.').max(maxRows),
});
export type DocumentInput = z.input<typeof documentSchema>;
export type Item = NonNullable<DocumentInput['items']>[number];
type Pair = { label: string; value: string };
export interface DocumentSummary {
    title: string;
    number: string;
    parties: Pair[];
    details: Pair[];
    columns: string[];
    rows: string[][];
    amounts: Pair[];
    notes: string;
    filename: string;
}

export function newItem(): Item {
    return { description: '', quantity: 1, rate: 0, date: '', category: '' };
}
export function newDocument(today: string): DocumentInput {
    return {
        number: '',
        from: '',
        to: '',
        date: today,
        deadline: '',
        reference: '',
        currency: 'USD',
        notes: '',
        tax: 0,
        discount: 0,
        shipping: 0,
        items: [newItem()],
    };
}
const formatQuantity = (value: number) =>
    new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format(value);
function filenameFor(kind: DocumentKind, number: string) {
    const safe = number.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '');
    return kind + (safe ? '-' + safe : '');
}
function monetaryFactor(currency: string) {
    return (
        new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
            .maximumFractionDigits ?? 2
    );
}
/** Normalize decimal inputs to thousandths before rounding each line to the currency’s minor unit. */
const thousandths = (value: number) => BigInt(Math.round(value * 1000));
const round = (numerator: bigint, divisor: bigint) => (numerator + divisor / 2n) / divisor;

export function summarizeDocument(kind: DocumentKind, input: DocumentInput): DocumentSummary {
    const checked = documentSchema.safeParse(input);
    if (!checked.success) throw new Error(checked.error.issues[0].message);
    const doc = checked.data;
    const spec = documentSpec(kind);
    if (spec.deadline && doc.deadline && doc.deadline < doc.date)
        throw new Error(
            spec.deadline + ' must be on or after the ' + spec.date.toLowerCase() + '.',
        );
    if (kind === 'credit' && !doc.reference) throw new Error('Enter the original invoice number.');
    const prices = hasPrices(kind);
    const itemDate = hasItemDate(kind);
    const digits = monetaryFactor(doc.currency);
    const scale = 10n ** BigInt(digits);
    const whole = new Intl.NumberFormat('en');
    const rateFormat = new Intl.NumberFormat('en', {
        minimumFractionDigits: digits,
        maximumFractionDigits: 3,
    });
    const money = (value: bigint) =>
        doc.currency +
        ' ' +
        whole.format(value / scale) +
        (digits ? '.' + String(value % scale).padStart(digits, '0') : '');
    const qty = kind === 'timesheet' ? 'Hours' : 'Quantity';
    const rate = kind === 'timesheet' ? 'Hourly rate' : 'Unit price';
    const columns = [
        ...(itemDate ? ['Date'] : []),
        'Description',
        ...(kind === 'expense'
            ? ['Category', 'Amount']
            : [qty, ...(prices ? [rate, 'Amount'] : [])]),
    ];
    const lineValues = prices
        ? doc.items.map((item) =>
              round(
                  thousandths(kind === 'expense' ? 1 : item.quantity) *
                      thousandths(item.rate) *
                      scale,
                  1_000_000n,
              ),
          )
        : [];
    const rows = doc.items.map((item, index) => [
        ...(itemDate ? [item.date || ''] : []),
        item.description,
        ...(kind === 'expense'
            ? [item.category, money(lineValues[index])]
            : [
                  formatQuantity(item.quantity),
                  ...(prices
                      ? [
                            doc.currency + ' ' + rateFormat.format(item.rate),
                            money(lineValues[index]),
                        ]
                      : []),
              ]),
    ]);
    const subtotal = lineValues.reduce((sum, value) => sum + value, 0n);
    const discount = hasTax(kind) ? round(subtotal * thousandths(doc.discount), 100_000n) : 0n;
    const tax = hasTax(kind) ? round((subtotal - discount) * thousandths(doc.tax), 100_000n) : 0n;
    const shipping = hasShipping(kind) ? round(thousandths(doc.shipping) * scale, 1000n) : 0n;
    const total = subtotal - discount + tax + shipping;
    const totalLabel =
        kind === 'receipt'
            ? 'Amount paid'
            : kind === 'credit'
              ? 'Total credit'
              : kind === 'expense'
                ? 'Total reimbursement'
                : kind === 'quote' || kind === 'proforma'
                  ? 'Estimated total'
                  : 'Total';
    return {
        title: spec.title,
        number: doc.number,
        filename: filenameFor(kind, doc.number),
        parties: [
            { label: spec.from, value: doc.from },
            { label: spec.to, value: doc.to },
        ],
        details: [
            { label: spec.date, value: doc.date },
            ...(spec.deadline && doc.deadline
                ? [{ label: spec.deadline, value: doc.deadline }]
                : []),
            ...(spec.reference && doc.reference
                ? [{ label: spec.reference, value: doc.reference }]
                : []),
        ],
        columns,
        rows,
        amounts: prices
            ? [
                  ...(kind === 'expense' ? [] : [{ label: 'Subtotal', value: money(subtotal) }]),
                  ...(doc.discount && hasTax(kind)
                      ? [
                            {
                                label: 'Discount (' + doc.discount + '%)',
                                value: '-' + money(discount),
                            },
                        ]
                      : []),
                  ...(doc.tax && hasTax(kind)
                      ? [{ label: 'Tax (' + doc.tax + '%)', value: money(tax) }]
                      : []),
                  ...(doc.shipping && hasShipping(kind)
                      ? [{ label: 'Shipping', value: money(shipping) }]
                      : []),
                  { label: totalLabel, value: money(total) },
              ]
            : [
                  {
                      label: 'Items shipped',
                      value: formatQuantity(
                          doc.items.reduce((sum, item) => sum + item.quantity, 0),
                      ),
                  },
              ],
        notes: doc.notes,
    };
}

const pairText = ({ label, value }: Pair) => label + ': ' + value;
export function documentText(doc: DocumentSummary) {
    return [
        doc.title + ' #' + doc.number,
        '',
        ...doc.parties.map(pairText),
        '',
        ...doc.details.map(pairText),
        '',
        doc.columns.join(' | '),
        ...doc.rows.map((row) => row.join(' | ')),
        '',
        ...doc.amounts.map(pairText),
        ...(doc.notes ? ['', 'Notes', doc.notes] : []),
    ].join('\n');
}
