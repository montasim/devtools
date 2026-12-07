export const BUSINESS_CALCULATORS = [
    [
        'margin',
        'Profit Margin Calculator',
        'Calculate profit, margin and markup from cost and selling price.',
    ],
    [
        'markup',
        'Markup Calculator',
        'Calculate a selling price from a cost and a markup percentage.',
    ],
    [
        'break-even',
        'Break-even Calculator',
        'Calculate the units and revenue needed to cover fixed and variable costs.',
    ],
    [
        'revenue',
        'Revenue Calculator',
        'Calculate monthly revenue and project it at a fixed monthly growth rate.',
    ],
    [
        'commission',
        'Commission Calculator',
        'Calculate sales commission and total earnings including base pay.',
    ],
    ['roas', 'ROAS Calculator', 'Calculate return on ad spend as a ratio and percentage.'],
    [
        'conversion-rate',
        'Conversion Rate Calculator',
        'Measure conversions as a percentage of visitors.',
    ],
    ['ctr', 'CTR Calculator', 'Calculate click-through rate using clicks and impressions.'],
    ['cpm', 'CPM Calculator', 'Calculate the cost per thousand impressions.'],
    ['cpc', 'CPC Calculator', 'Calculate the average cost per click.'],
] as const;
interface DocumentSpec {
    label: string;
    title: string;
    description: string;
    from: string;
    to: string;
    date: string;
    deadline?: string;
    reference?: string;
}

export const BUSINESS_DOCUMENTS = {
    invoice: {
        label: 'Invoice Generator',
        title: 'Invoice',
        description: 'Create an invoice with line items, taxes and discounts.',
        from: 'From',
        to: 'Bill to',
        date: 'Issue date',
        deadline: 'Due date',
    },
    receipt: {
        label: 'Receipt Generator',
        title: 'Receipt',
        description: 'Create a printable receipt for a payment.',
        from: 'Received by',
        to: 'Paid by',
        date: 'Payment date',
        reference: 'Payment method or reference',
    },
    quote: {
        label: 'Quote / Estimate Generator',
        title: 'Quote',
        description: 'Create a price quote with a validity date.',
        from: 'Prepared by',
        to: 'Prepared for',
        date: 'Issue date',
        deadline: 'Valid until',
    },
    bill: {
        label: 'Simple Bill Generator',
        title: 'Bill',
        description: 'Prepare an itemized bill for a customer.',
        from: 'From',
        to: 'Bill to',
        date: 'Issue date',
        deadline: 'Due date',
    },
    expense: {
        label: 'Expense Report',
        title: 'Expense report',
        description: 'Itemize expenses for reimbursement.',
        from: 'Submitted by',
        to: 'Submitted to',
        date: 'Report date',
    },
    packing: {
        label: 'Packing Slip',
        title: 'Packing slip',
        description: 'List shipment contents and quantities.',
        from: 'Ship from',
        to: 'Ship to',
        date: 'Ship date',
        reference: 'Order or tracking reference',
    },
    timesheet: {
        label: 'Timesheet to Invoice',
        title: 'Timesheet invoice',
        description: 'Turn hours and rates into a client invoice.',
        from: 'From',
        to: 'Bill to',
        date: 'Issue date',
        deadline: 'Due date',
    },
    purchase: {
        label: 'Purchase Order Generator',
        title: 'Purchase order',
        description: 'Prepare an itemized order to send to a supplier.',
        from: 'Buyer',
        to: 'Supplier',
        date: 'Order date',
        deadline: 'Requested delivery',
        reference: 'Delivery address or reference',
    },
    proforma: {
        label: 'Proforma Invoice',
        title: 'Proforma invoice',
        description: 'Prepare a preliminary invoice for quoting and customs.',
        from: 'Seller or exporter',
        to: 'Buyer or consignee',
        date: 'Issue date',
        deadline: 'Valid until',
        reference: 'Shipping terms or reference',
    },
    credit: {
        label: 'Credit Note',
        title: 'Credit note',
        description: 'Document a refund or credit against an earlier invoice.',
        from: 'Issued by',
        to: 'Issued to',
        date: 'Issue date',
        reference: 'Original invoice number',
    },
} satisfies Record<string, DocumentSpec>;

export type DocumentKind = keyof typeof BUSINESS_DOCUMENTS;
export type DocumentTask = `business-${DocumentKind}`;
export const DOCUMENT_KINDS = Object.keys(BUSINESS_DOCUMENTS) as DocumentKind[];
export const documentTask = (kind: DocumentKind): DocumentTask => `business-${kind}`;
export const DOCUMENT_TASKS = DOCUMENT_KINDS.map(documentTask);
export const isDocumentTask = (task: string): task is DocumentTask =>
    DOCUMENT_TASKS.some((id) => id === task);
export const documentKind = (task: DocumentTask) => task.slice('business-'.length) as DocumentKind;
export const documentSpec = (kind: DocumentKind): DocumentSpec => BUSINESS_DOCUMENTS[kind];
export const hasPrices = (kind: DocumentKind) => kind !== 'packing';
export const hasTax = (kind: DocumentKind) => hasPrices(kind) && kind !== 'expense';
export const hasShipping = (kind: DocumentKind) =>
    kind === 'invoice' || kind === 'purchase' || kind === 'proforma' || kind === 'quote';
export const hasItemDate = (kind: DocumentKind) => kind === 'timesheet' || kind === 'expense';
