import { pagePixels, parsePageRange, rangeLabel, textMatches } from '@/lib/pdf-pages';

export type PdfWatermark = {
    text: string;
    size: number;
    angle: number;
    opacity: number;
    color: string;
};

export type PdfStamp = {
    top?: [string, string];
    bottom?: [string, string];
    mark?: string;
    area?: boolean;
    redacted?: boolean;
    watermark?: PdfWatermark;
    fields?: [string, string][];
    ink?: { size: number; color: string };
    markColor?: string;
    note?: string;
};

export type PdfReport = {
    title: string;
    editable?: string[];
    stats: [string, string][];
    columns: string[];
    rows: string[][];
    pick?: string;
    permissions?: 'unlock' | 'protect' | 'change' | 'restrict';
};

export type PdfText = { name: string; lines: string[] };

export type PdfReadTool = {
    work: string;
    verb: string;
    detail?: string;
    stamp?: PdfStamp;
    report?: PdfReport;
    text?: PdfText;
    present?: boolean;
};

const BODY = [
    'Service agreement',
    '',
    '1. Parties',
    'This agreement is made between Northwind Ltd and the client named below.',
    '',
    '2. Services',
    'Northwind will deliver the work described in Schedule A by the dates shown.',
    '',
    '3. Payment',
    'Invoices are due within 30 days. Account no. ████████',
];

const PERMISSIONS = (now: string, after: string) => [
    ['Open the file', now === 'Blocked' ? 'Password' : 'Anyone', after],
    ['Print', now, after],
    ['Copy text', now, after],
    ['Edit pages', now, after],
];

export const PDF_READ_TOOLS: Record<string, PdfReadTool> = {
    'pdf-workflow-editor': {
        work: 'Saving your edits',
        verb: 'Write the edits',
        stamp: { mark: 'Text box · Inter 12 pt' },
    },
    'pdf-workflow-studio': {
        work: 'Saving your edits',
        verb: 'Write the edits',
        stamp: { mark: 'Image · logo.png', area: true },
    },
    'pdf-workflow-viewer': { work: 'Preparing the download', verb: 'Copy the pages' },
    'pdf-workflow-annotator': {
        work: 'Adding annotations',
        verb: 'Add the marks',
        stamp: { mark: 'Highlight · “30 days”', area: true },
    },
    'pdf-workflow-sign': {
        work: 'Signing the PDF',
        verb: 'Place the signature',
        stamp: { mark: 'Signature · J. Rivera', fields: [['Signed', '16 Dec 2026']] },
    },
    'pdf-to-text': {
        work: 'Extracting text',
        verb: 'Read the text',
        text: { name: 'contract.txt', lines: BODY },
    },
    'pdf-workflow-metadata-info': {
        work: 'Writing metadata',
        verb: 'Update the fields',
        report: {
            title: 'Metadata',
            editable: ['Title', 'Author', 'Subject', 'Keywords', 'Creator'],
            stats: [
                ['Fields set', '6 of 8'],
                ['PDF version', '1.7'],
            ],
            columns: ['Field', 'Value'],
            rows: [
                ['Title', 'Service agreement'],
                ['Author', 'J. Rivera'],
                ['Subject', 'Consulting services'],
                ['Keywords', 'contract, 2026'],
                ['Creator', 'Word 2021'],
                ['Producer', 'macOS Quartz PDFContext'],
                ['Created', '2 Dec 2026, 10:14'],
                ['Modified', '14 Dec 2026, 16:40'],
            ],
        },
    },
    'pdf-metadata': {
        work: 'Removing metadata',
        verb: 'Clear the fields',
        report: {
            title: 'Metadata to remove',
            stats: [
                ['Fields found', '8'],
                ['Hidden XMP', '1 block'],
            ],
            columns: ['Field', 'Value'],
            rows: [
                ['Title', 'Service agreement'],
                ['Author', 'J. Rivera'],
                ['Creator', 'Word 2021'],
                ['Producer', 'macOS Quartz PDFContext'],
                ['Created', '2 Dec 2026, 10:14'],
                ['Modified', '14 Dec 2026, 16:40'],
                ['XMP metadata', '4.1 KB'],
            ],
            pick: 'removed',
        },
    },
    'pdf-workflow-size-analyzer': {
        work: 'Writing the size report',
        verb: 'Measure each part',
        report: {
            title: 'Size report',
            stats: [
                ['File size', '2.4 MB'],
                ['Could save', '≈ 1.1 MB'],
            ],
            columns: ['Part', 'Size', 'Share'],
            rows: [
                ['Images · 9', '1.6 MB', '67%'],
                ['Fonts · 4', '420 KB', '17%'],
                ['Page content', '210 KB', '9%'],
                ['Metadata and other', '170 KB', '7%'],
            ],
        },
    },
    'pdf-workflow-watermark': {
        work: 'Adding the watermark',
        verb: 'Stamp the pages',
        stamp: {},
    },
    'pdf-workflow-page-numbers': {
        work: 'Numbering pages',
        verb: 'Number the pages',
        stamp: { bottom: ['', '{page} / {total}'] },
    },
    'pdf-workflow-screenshot': {
        work: 'Capturing the page',
        verb: 'Render the page',
        stamp: { area: true },
    },
    'pdf-workflow-header-footer': {
        work: 'Adding header and footer',
        verb: 'Stamp the pages',
        stamp: { top: ['contract.pdf', ''], bottom: ['16 Dec 2026', '{page} / {total}'] },
    },
    'pdf-workflow-add-date': {
        work: 'Adding the date',
        verb: 'Stamp the pages',
        stamp: { bottom: ['', '16 Dec 2026'] },
    },
    'pdf-workflow-bates': {
        work: 'Adding Bates numbers',
        verb: 'Number the pages',
        stamp: { bottom: ['', 'ACME-00000{page}'] },
    },
    'pdf-workflow-flatten-form': {
        work: 'Flattening the form',
        verb: 'Merge the fields',
        stamp: {
            fields: [
                ['Client name', 'Harbour Studio'],
                ['Start date', '5 Jan 2027'],
                ['Agree to terms', 'Yes'],
            ],
        },
    },
    'pdf-workflow-structure': {
        work: 'Writing the structure report',
        verb: 'Walk the objects',
        report: {
            title: 'Structure',
            stats: [
                ['Objects', '418'],
                ['Bookmarks', '6'],
            ],
            columns: ['Part', 'Count', 'Note'],
            rows: [
                ['Pages', '12', 'One page tree'],
                ['Fonts', '4', '3 embedded'],
                ['Images', '9', 'JPEG and PNG'],
                ['Annotations', '3', 'Links'],
                ['Form fields', '0', ''],
                ['Layers', '0', ''],
                ['Attachments', '3', '289 KB'],
            ],
        },
    },
    'pdf-workflow-page-count': {
        work: 'Writing the page count',
        verb: 'Count the pages',
        report: {
            title: 'Page count',
            stats: [
                ['Pages', '12'],
                ['Blank', '1'],
            ],
            columns: ['Kind', 'Pages', 'Count'],
            rows: [
                ['With text', '1–10, 12', '11'],
                ['Scanned', '—', '0'],
                ['Blank', '11', '1'],
            ],
        },
    },
    'pdf-workflow-page-size': {
        work: 'Writing the size report',
        verb: 'Measure the pages',
        report: {
            title: 'Page sizes',
            stats: [
                ['Most pages', 'A4 portrait'],
                ['Mixed sizes', 'Yes'],
            ],
            columns: ['Pages', 'Size', 'Orientation'],
            rows: [
                ['1–10', 'A4 · 210 × 297 mm', 'Portrait'],
                ['11', 'A4 · 297 × 210 mm', 'Landscape'],
                ['12', 'Letter · 216 × 279 mm', 'Portrait'],
            ],
        },
    },
    'pdf-workflow-version': {
        work: 'Writing the version report',
        verb: 'Read the header',
        report: {
            title: 'Version',
            stats: [
                ['Version', 'PDF 1.7'],
                ['Standard', 'None'],
            ],
            columns: ['Property', 'Value'],
            rows: [
                ['Header', '%PDF-1.7'],
                ['Fast web view', 'Yes'],
                ['Tagged', 'No'],
                ['PDF/A', 'Not claimed'],
                ['Encrypted', 'No'],
                ['Incremental saves', '2'],
            ],
        },
    },
    'pdf-workflow-fonts': {
        work: 'Writing the font report',
        verb: 'List the fonts',
        report: {
            title: 'Fonts',
            stats: [
                ['Fonts', '4'],
                ['Not embedded', '1'],
            ],
            columns: ['Font', 'Type', 'Embedded'],
            rows: [
                ['Inter Regular', 'TrueType', 'Subset'],
                ['Inter SemiBold', 'TrueType', 'Subset'],
                ['Georgia Italic', 'TrueType', 'Full'],
                ['Helvetica', 'Type 1', 'No'],
            ],
        },
    },
    'pdf-workflow-attachments': {
        work: 'Extracting attachments',
        verb: 'Copy the files',
        report: {
            title: 'Attachments',
            stats: [
                ['Attachments', '3'],
                ['Total size', '289 KB'],
            ],
            columns: ['File', 'Type', 'Size'],
            rows: [
                ['schedule-a.docx', 'Word', '48 KB'],
                ['signatures.png', 'Image', '210 KB'],
                ['rates.xlsx', 'Excel', '31 KB'],
            ],
            pick: 'extracted',
        },
    },
    'pdf-workflow-color-spaces': {
        work: 'Writing the colour report',
        verb: 'Read the colour spaces',
        report: {
            title: 'Colour spaces',
            stats: [
                ['Colour spaces', '3'],
                ['Print ready', 'Mixed'],
            ],
            columns: ['Colour space', 'Used by', 'Pages'],
            rows: [
                ['DeviceRGB', 'Text and shapes', '1–12'],
                ['ICCBased · sRGB', '8 images', '2–9'],
                ['DeviceCMYK', '1 image', '4'],
            ],
        },
    },
    'pdf-workflow-word-count': {
        work: 'Writing the word count',
        verb: 'Count the words',
        report: {
            title: 'Word count',
            stats: [
                ['Words', '3,412'],
                ['Characters', '19,880'],
            ],
            columns: ['Pages', 'Words', 'Reading time'],
            rows: [
                ['1–3', '842', '4 min'],
                ['4–6', '1,105', '5 min'],
                ['7–9', '960', '4 min'],
                ['10–12', '505', '2 min'],
            ],
        },
    },
    'pdf-workflow-to-html': {
        work: 'Converting to HTML',
        verb: 'Write the HTML',
        text: {
            name: 'contract.html',
            lines: [
                '<section id="page-1">',
                '  <h1>Service agreement</h1>',
                '  <h2>1. Parties</h2>',
                '  <p>This agreement is made between Northwind Ltd and the client.</p>',
                '  <h2>2. Services</h2>',
                '  <p>Northwind will deliver the work described in Schedule A.</p>',
                '</section>',
            ],
        },
    },
    'pdf-workflow-to-markdown': {
        work: 'Converting to Markdown',
        verb: 'Write the Markdown',
        text: {
            name: 'contract.md',
            lines: [
                '# Service agreement',
                '',
                '## 1. Parties',
                '',
                'This agreement is made between Northwind Ltd and the client named below.',
                '',
                '## 2. Services',
                '',
                '- Discovery and plan',
                '- Design and build',
            ],
        },
    },
    'pdf-workflow-presentation': {
        work: 'Starting the presentation',
        verb: 'Open full screen',
        present: true,
    },
    'pdf-unlock': {
        work: 'Removing the password',
        verb: 'Decrypt the pages',
        detail: '12 pages · protected',
        report: {
            title: 'Permissions',
            permissions: 'unlock',
            stats: [
                ['Now', 'Password to open'],
                ['After', 'Opens for anyone'],
            ],
            columns: ['Permission', 'Now', 'After'],
            rows: PERMISSIONS('Blocked', 'Allowed'),
        },
    },
    'pdf-protect': {
        work: 'Protecting the PDF',
        verb: 'Encrypt the pages',
        report: {
            title: 'Permissions',
            permissions: 'protect',
            stats: [
                ['Encryption', 'AES-256'],
                ['After', 'Password to open'],
            ],
            columns: ['Permission', 'Now', 'After'],
            rows: PERMISSIONS('Allowed', 'Allowed'),
        },
    },
    'pdf-change-password': {
        work: 'Changing the password',
        verb: 'Re-encrypt the pages',
        detail: '12 pages · protected',
        report: {
            title: 'Permissions',
            permissions: 'change',
            stats: [
                ['Encryption', 'AES-256'],
                ['Password', 'Replaced'],
            ],
            columns: ['Permission', 'Now', 'After'],
            rows: PERMISSIONS('Blocked', 'Allowed'),
        },
    },
    'pdf-restrict': {
        work: 'Restricting permissions',
        verb: 'Set the permissions',
        report: {
            title: 'Permissions',
            permissions: 'restrict',
            stats: [
                ['Opens', 'For anyone'],
                ['Changes', 'Owner password'],
            ],
            columns: ['Permission', 'Now', 'After'],
            rows: [
                ['Print', 'Allowed', 'Blocked'],
                ['Copy text', 'Allowed', 'Blocked'],
                ['Edit pages', 'Allowed', 'Blocked'],
            ],
        },
    },
    'pdf-workflow-crop': {
        work: 'Cropping pages',
        verb: 'Set the crop box',
        stamp: { mark: 'Crop box · 18 pt from each edge', area: true },
    },
};

export const PDF_READ_DEFAULT: PdfReadTool = {
    work: 'Applying redaction',
    verb: 'Rewrite the pages',
    stamp: { redacted: true, area: true },
};

type Setting = (key: string) => string | number | boolean | undefined;

const MARKS: Record<string, (text: string) => PdfStamp> = {
    Text: (text) => ({ mark: `Text · “${text || 'Text box'}”` }),
    Image: () => ({ mark: 'Image · logo.png', area: true }),
    Signature: (text) => ({ mark: `Signature · ${text || 'J. Rivera'}` }),
    Highlight: () => ({ mark: 'Highlight · “30 days”', area: true }),
    Underline: () => ({ mark: 'Underline · “Schedule A”' }),
    Rectangle: () => ({ mark: 'Rectangle', area: true }),
    Comment: (text) => ({ mark: `Comment · “${text || 'Check this date'}”` }),
    Pen: () => ({ mark: 'Pen stroke' }),
    Watermark: (text) => ({ mark: `Watermark · ${text || 'DRAFT'}` }),
    Redact: () => ({ mark: 'Redaction', redacted: true }),
};

const MARKING_TOOLS = new Set([
    'pdf-workflow-editor',
    'pdf-workflow-studio',
    'pdf-workflow-annotator',
]);

const STAMPING_TOOLS = new Set([
    'pdf-workflow-watermark',
    'pdf-workflow-page-numbers',
    'pdf-workflow-header-footer',
    'pdf-workflow-add-date',
    'pdf-workflow-bates',
    'pdf-workflow-crop',
]);

export function liveStamp(
    id: string | undefined,
    base: PdfStamp,
    setting: Setting,
    page: number,
    total: number,
): PdfStamp {
    const text = (key: string, fallback: string) => {
        const value = setting(key);
        return value === undefined || value === '' ? fallback : String(value);
    };
    const number = (key: string, fallback: number) => {
        const value = Number(setting(key));
        return setting(key) === undefined || !Number.isFinite(value) ? fallback : value;
    };
    const shown = page + number('start', 1) - 1;
    const ink = { size: number('size', 12), color: text('color', '#172033') };
    const fill = (value: string) =>
        value
            .replace('{page}', String(shown))
            .replace('{total}', String(total))
            .replace('{file}', 'contract.pdf')
            .replace('{date}', '16 Dec 2026');
    const place = (value: string): PdfStamp => {
        const position = text('position', 'Bottom center');
        const line: [string, string] = /left/i.test(position) ? [value, ''] : ['', value];
        return /^Top/i.test(position) ? { top: line, ink } : { bottom: line, ink };
    };
    if (id && STAMPING_TOOLS.has(id)) {
        const range = parsePageRange(text('range', ''), total);
        if (range && 'pages' in range && !range.pages.includes(page))
            return {
                note: `Page ${page} stays as it is · only pages ${rangeLabel(range.pages)} change`,
            };
    }
    const scope = (() => {
        const range = parsePageRange(text('range', ''), total);
        if (range && 'error' in range) return `every page · page list ignored: ${range.error}`;
        return range ? `pages ${rangeLabel(range.pages)}` : 'every page';
    })();
    if (id === 'pdf-workflow-watermark')
        return {
            watermark:
                setting('kind') === 'Image'
                    ? {
                          text: '[ logo.png ]',
                          size: number('scale', 50),
                          angle: number('angle', 36),
                          opacity: number('opacity', 24),
                          color: '#172033',
                      }
                    : {
                          text: text('text', 'DRAFT'),
                          size: number('size', 54),
                          angle: number('angle', 36),
                          opacity: number('opacity', 24),
                          color: ink.color,
                      },
            note: `Watermark on ${scope}`,
        };
    if (id === 'pdf-workflow-page-numbers')
        return { ...place(fill(text('text', '{page} / {total}'))), note: `Numbers on ${scope}` };
    if (id === 'pdf-workflow-add-date')
        return { ...place(text('date', '16 Dec 2026')), note: `Date on ${scope}` };
    if (id === 'pdf-workflow-bates')
        return {
            ...place(
                `${text('prefix', '')}${String(shown).padStart(number('digits', 6), '0')}${text('suffix', '')}`,
            ),
            note: `Bates numbers on ${scope}`,
        };
    if (id === 'pdf-workflow-header-footer')
        return {
            top: [fill(text('header', '{file}')), ''],
            bottom: [fill(text('footer', '{date} · {page} / {total}')), ''],
            ink,
            note: `Header and footer on ${scope}`,
        };
    if (id === 'pdf-workflow-crop')
        return {
            area: true,
            mark:
                setting('method') === 'Detect white space'
                    ? 'Crop box · white space found on every page'
                    : `Crop box · ${number('top', 18)} / ${number('right', 18)} / ${number('bottom', 18)} / ${number('left', 18)} pt`,
            note: `Crops ${scope}`,
        };
    if (id && MARKING_TOOLS.has(id)) {
        const kind = text('kind', 'Text');
        const mark = (MARKS[kind] ?? MARKS.Text)?.(text('text', '')) ?? {};
        const crop = setting('crop-selected-page') === true;
        return {
            ...mark,
            area: mark.area || crop,
            markColor: text('color', '#172033'),
            fields:
                setting('fill-form-fields') === true
                    ? [
                          ['Client name', 'Harbour Studio'],
                          ['Start date', '5 Jan 2027'],
                      ]
                    : undefined,
            note: crop ? `Page ${page} is cropped to the marked area` : undefined,
        };
    }
    if (id === 'pdf-workflow-viewer') {
        const query = text('query', '').trim();
        const found = textMatches(BODY, query);
        return {
            note: query
                ? found
                    ? `${found} ${found === 1 ? 'match' : 'matches'} for “${query}”`
                    : `No matches for “${query}”`
                : undefined,
        };
    }
    if (id === 'pdf-workflow-screenshot') {
        const dpi = number('dpi', 144);
        const [width, height] = pagePixels(dpi);
        return {
            ...base,
            note: `Captures at ${dpi} DPI · ${width} × ${height} px · page-${page}-capture.png`,
        };
    }
    return {
        ...base,
        top: base.top ? [fill(base.top[0]), fill(base.top[1])] : undefined,
        bottom: base.bottom ? [fill(base.bottom[0]), fill(base.bottom[1])] : undefined,
    };
}

const PERMISSION_ROWS = [
    ['Print', 'print'],
    ['Copy text', 'copy'],
    ['Edit pages', 'edit'],
] as const;

export function permissionReport(
    kind: NonNullable<PdfReport['permissions']>,
    setting: Setting,
): Pick<PdfReport, 'stats' | 'rows'> {
    const filled = (key: string) => String(setting(key) ?? '').length > 0;
    const allowed = (key: string) => (setting(key) === false ? 'Blocked' : 'Allowed');
    const locked = kind === 'unlock' || kind === 'change';
    if (kind === 'unlock')
        return {
            stats: [
                ['Password', filled('currentPassword') ? 'Entered' : 'Not entered yet'],
                ['After', 'Opens for anyone'],
            ],
            rows: [
                ['Open the file', 'Password', 'Anyone'],
                ...PERMISSION_ROWS.map(([label]) => [label, 'Blocked', 'Allowed']),
            ],
        };
    const opens = filled('newPassword') ? 'Password' : 'Anyone';
    return {
        stats: [
            kind === 'change'
                ? ['Current password', filled('currentPassword') ? 'Entered' : 'Not entered yet']
                : ['Opens', opens === 'Password' ? 'With a password' : 'For anyone'],
            ['Owner password', filled('ownerPassword') ? 'Set' : 'Not set'],
        ],
        rows: [
            ...(kind === 'restrict'
                ? []
                : [['Open the file', locked ? 'Password' : 'Anyone', opens]]),
            ...PERMISSION_ROWS.map(([label, key]) => [
                label,
                locked ? 'Blocked' : 'Allowed',
                allowed(key),
            ]),
        ],
    };
}

console.assert(
    permissionReport('restrict', (key) => (key === 'print' ? false : undefined)).rows[0]?.[2] ===
        'Blocked',
    'blocked print',
);
console.assert(
    liveStamp(
        'pdf-workflow-page-numbers',
        {},
        (key) => (key === 'range' ? '1-2' : undefined),
        3,
        12,
    ).bottom === undefined,
    'page outside the range is not stamped',
);
console.assert(
    liveStamp('pdf-workflow-bates', {}, (key) => (key === 'digits' ? 3 : undefined), 4, 12)
        .bottom?.[1] === '004',
    'bates digits',
);
