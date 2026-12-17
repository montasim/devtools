export type DataTableTool = {
    columns: string[];
    rows: string[][];
    column?: string;
    row?: number;
    note: string;
    section: string;
    facts: [string, string][];
    histogram?: number[];
    downloads?: string[];
    file?: { name: string; detail: string };
};

const COLUMNS = ['#', 'id', 'customer', 'email', 'total', 'status', 'date'];
const ROWS = [
    ['1', 'A1', 'Rahim', 'rahim@ex.com', '120.00', 'paid', '2026-11-02'],
    ['2', 'A2', 'Lena', '', '85.50', '—', '2026-11-02'],
    ['3', 'A3', 'Kofi', 'kofi@ex.com', '240.00', 'paid', '2026-11-03'],
    ['4', 'A4', 'Mei', 'mei@ex.com', '60.00', 'refund', '2026-11-03'],
    ['5', 'A5', 'Ana', 'ana@ex.com', '110.00', 'paid', '2026-11-04'],
    ['6', 'A6', 'Ola', 'ola@ex.com', '75.25', '—', '2026-11-05'],
    ['7', 'A7', 'Ravi', 'ravi@ex.com', '310.00', 'paid', '2026-11-05'],
    ['8', 'A8', 'Sun', 'sun@ex.com', '42.00', 'paid', '2026-11-06'],
];
const TOTAL: [string, string][] = [
    ['Type', 'Number'],
    ['Mean', '115.34'],
    ['Min · max', '42.00 · 310.00'],
    ['Missing', '0'],
];
const HISTOGRAM = [20, 34, 44, 26, 12, 8, 4];

export const DATA_TABLE_TOOLS: Record<string, DataTableTool> = {
    'csv-studio': {
        columns: COLUMNS,
        rows: ROWS,
        column: 'total',
        note: '8 columns · 2 missing',
        section: 'Column: total',
        facts: TOTAL,
        histogram: HISTOGRAM,
    },
    'csv-viewer': {
        columns: COLUMNS,
        rows: ROWS,
        note: '1,204 rows · 8 columns',
        section: 'File',
        facts: [
            ['Rows', '1,204'],
            ['Columns', '8'],
            ['Delimiter', 'Comma'],
            ['Encoding', 'UTF-8'],
        ],
    },
    'csv-analyzer': {
        columns: ['column', 'type', 'filled', 'unique', 'min', 'max'],
        rows: [
            ['id', 'text', '100%', '1,204', 'A1', 'A1204'],
            ['customer', 'text', '100%', '1,087', 'Ada', 'Zoe'],
            ['email', 'email', '99.8%', '1,201', '—', '—'],
            ['total', 'number', '100%', '611', '4.00', '980.00'],
            ['status', 'category', '96.2%', '3', '—', '—'],
            ['date', 'date', '100%', '35', '2026-11-01', '2026-12-05'],
        ],
        row: 3,
        note: '6 columns profiled',
        section: 'Column: total',
        facts: TOTAL,
        histogram: HISTOGRAM,
    },
    'csv-charts': {
        columns: ['status', 'orders', 'total'],
        rows: [
            ['paid', '981', '118,402.50'],
            ['refund', '177', '14,880.00'],
            ['—', '46', '5,573.25'],
        ],
        column: 'total',
        note: 'Bar · status by total',
        section: 'Chart: total by status',
        facts: [
            ['X / category', 'status'],
            ['Y / value', 'total, sum'],
            ['Bars', '3'],
        ],
        histogram: [46, 6, 3],
        downloads: ['PNG', 'SVG', 'Data as CSV'],
    },
    'duplicate-row-finder': {
        columns: COLUMNS,
        rows: [
            ROWS[0] ?? [],
            ['9', 'A1', 'Rahim', 'rahim@ex.com', '120.00', 'paid', '2026-11-02'],
            ROWS[2] ?? [],
            ['10', 'A3', 'Kofi', 'kofi@ex.com', '240.00', 'paid', '2026-11-03'],
        ],
        row: 1,
        note: '3 duplicate rows',
        section: 'Duplicates',
        facts: [
            ['Duplicate rows', '3'],
            ['Compared on', 'All columns'],
            ['Kept', 'First of each'],
        ],
    },
    'missing-value-analyzer': {
        columns: ['column', 'missing', 'share', 'markers found'],
        rows: [
            ['email', '3', '0.2%', 'blank'],
            ['status', '46', '3.8%', '—, blank'],
            ['total', '0', '0%', ''],
            ['date', '0', '0%', ''],
        ],
        column: 'missing',
        note: '49 missing values in 2 columns',
        section: 'Missing values',
        facts: [
            ['Cells checked', '9,632'],
            ['Missing', '49'],
            ['Rows affected', '48'],
        ],
    },
    'csv-column-splitter': {
        columns: ['#', 'customer', 'date', 'date_1', 'date_2', 'date_3'],
        rows: ROWS.slice(0, 6).map((row) => {
            const [year = '', month = '', day = ''] = (row[6] ?? '').split('-');
            return [row[0] ?? '', row[2] ?? '', row[6] ?? '', year, month, day];
        }),
        column: 'date_1',
        note: '“date” split on “-” into 3 columns',
        section: 'Split',
        facts: [
            ['Column', 'date'],
            ['Split on', '-'],
            ['New columns', '3'],
        ],
    },
    'csv-column-merger': {
        columns: ['#', 'customer', 'status', 'Merged'],
        rows: ROWS.slice(0, 6).map((row) => [
            row[0] ?? '',
            row[2] ?? '',
            row[5] ?? '',
            `${row[2] ?? ''} · ${row[5] ?? ''}`,
        ]),
        column: 'Merged',
        note: 'customer + status → Merged',
        section: 'Merge',
        facts: [
            ['Columns', 'customer, status'],
            ['Separator', ' · '],
            ['New column', 'Merged'],
        ],
    },
    'sort-and-filter-data': {
        columns: COLUMNS,
        rows: [ROWS[6], ROWS[2], ROWS[0], ROWS[4], ROWS[3]].map((row) => row ?? []),
        column: 'total',
        note: 'Sorted by total, high to low · status = paid or refund',
        section: 'Sort and filter',
        facts: [
            ['Sort by', 'total, descending'],
            ['Filter', 'status is not empty'],
            ['Rows shown', '1,158 of 1,204'],
        ],
    },
    'csv-validator': {
        columns: ['row', 'column', 'problem'],
        rows: [
            ['418', '—', '9 values; the header has 8'],
            ['602', 'email', 'Not an email: “lena@”'],
            ['877', 'total', 'Not a number: “12,50”'],
        ],
        note: '3 problems in 1,204 rows',
        section: 'Result',
        facts: [
            ['Rows checked', '1,204'],
            ['Problems', '3'],
            ['Header', 'Found, 8 columns'],
        ],
        downloads: ['Problems as CSV', 'Report as text'],
    },
    'har-viewer': {
        columns: ['#', 'method', 'url', 'status', 'type', 'size', 'time'],
        rows: [
            ['1', 'GET', '/', '200', 'document', '14.2 KB', '182 ms'],
            ['2', 'GET', '/assets/app.js', '200', 'script', '96.4 KB', '240 ms'],
            ['3', 'GET', '/assets/app.css', '200', 'stylesheet', '18.1 KB', '96 ms'],
            ['4', 'GET', '/api/orders', '200', 'fetch', '4.1 KB', '412 ms'],
            ['5', 'POST', '/api/track', '204', 'fetch', '0 B', '58 ms'],
            ['6', 'GET', '/img/hero.webp', '200', 'image', '212 KB', '388 ms'],
            ['7', 'GET', '/api/user', '401', 'fetch', '0.2 KB', '74 ms'],
        ],
        column: 'time',
        row: 3,
        note: '7 requests · 345 KB · loaded in 1.4 s',
        section: 'Request: /api/orders',
        facts: [
            ['Status', '200 OK'],
            ['Waiting', '362 ms'],
            ['Download', '38 ms'],
            ['Size', '4.1 KB'],
        ],
        downloads: ['Timing-only HAR'],
        file: { name: 'checkout.har', detail: '7 requests · 345 KB' },
    },
};
