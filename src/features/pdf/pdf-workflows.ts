import { numberField, type DesignValues, type Field } from '@/features/design/specs';

const labels = {
    'images-to-pdf': 'Images to PDF',
    editor: 'PDF Editor',
    studio: 'PDF Studio',
    viewer: 'PDF Viewer',
    compress: 'Compress PDF',
    merge: 'Merge PDF',
    split: 'Split PDF',
    'extract-pages': 'Extract Pages',
    'delete-pages': 'Delete Pages',
    'duplicate-pages': 'Duplicate Pages',
    'reverse-pages': 'Reverse Pages',
    annotator: 'PDF Annotator',
    sign: 'Sign PDF',
    'metadata-info': 'PDF Metadata',
    'size-analyzer': 'PDF Size Analyzer',
    watermark: 'Add Watermark',
    'page-numbers': 'Add Page Numbers',
    screenshot: 'PDF Screenshot',
    'remove-range': 'Remove Pages by Range',
    compare: 'Compare PDFs',
    'header-footer': 'PDF Header & Footer',
    'add-date': 'Add Date to PDF',
    bates: 'Bates Numbering',
    'flatten-form': 'Flatten PDF Form',
    structure: 'PDF Structure Inspector',
    'page-count': 'PDF Page Counter',
    'page-size': 'PDF Page Size & Orientation',
    version: 'PDF Version Checker',
    fonts: 'PDF Font Inspector',
    attachments: 'PDF Attachment Extractor',
    'color-spaces': 'PDF Color Space Inspector',
    'word-to-pdf': 'Word to PDF',
    'powerpoint-to-pdf': 'PowerPoint to PDF',
    'html-to-pdf': 'HTML to PDF',
    'word-count': 'PDF Word Counter',
    'to-html': 'PDF to HTML',
    presentation: 'PDF Presentation Mode',
    'to-webp': 'PDF to WebP',
    'to-jpg': 'PDF to JPG',
    'to-png': 'PDF to PNG',
    'odd-even': 'Extract Odd or Even Pages',
    'n-up': 'N-up PDF (Pages per Sheet)',
    booklet: 'PDF Booklet Maker',
    crop: 'Crop PDF',
    resize: 'Resize PDF Pages',
    margins: 'Add Margins to PDF',
    interleave: 'Merge Front & Back Scans',
    rasterize: 'Rasterize PDF',
    grayscale: 'PDF to Black & White',
    'excel-to-pdf': 'Excel to PDF',
    'to-markdown': 'PDF to Markdown',
    'word-to-markdown': 'Word to Markdown',
} as const;
export type PdfWorkflow = keyof typeof labels;
/** Other names people search for (⌘K). */
export const PDF_SEARCH_ALIASES: Partial<Record<PdfWorkflow, string>> = {
    compress: 'Reduce PDF size, Shrink PDF',
    rasterize: 'Flatten PDF to images, Image-only PDF',
    grayscale: 'Grayscale PDF, Monochrome PDF',
    'to-markdown': 'PDF to MD',
    'word-to-markdown': 'DOCX to Markdown',
    'excel-to-pdf': 'XLSX to PDF, Spreadsheet to PDF',
};
export type PdfWorkflowTask = `pdf-workflow-${PdfWorkflow}`;
export const PDF_WORKFLOW_TASKS = (Object.keys(labels) as PdfWorkflow[]).map(
    (slug) => `pdf-workflow-${slug}` as const,
);
const prefix = 'pdf-workflow-';
export const pdfWorkflowSlug = (task: PdfWorkflowTask) => task.slice(prefix.length) as PdfWorkflow;
export const isPdfWorkflow = (task: string): task is PdfWorkflowTask =>
    task.startsWith(prefix) && Object.hasOwn(labels, task.slice(prefix.length));

export const EDIT_PDF: readonly PdfWorkflow[] = ['editor', 'studio', 'annotator', 'sign'];
export const ORGANIZE_PDF: readonly PdfWorkflow[] = [
    'merge',
    'split',
    'extract-pages',
    'delete-pages',
    'duplicate-pages',
    'reverse-pages',
    'remove-range',
    'odd-even',
    'interleave',
    'crop',
    'resize',
    'margins',
    'n-up',
    'booklet',
];
export const INSPECT_PDF: readonly PdfWorkflow[] = [
    'size-analyzer',
    'structure',
    'page-count',
    'page-size',
    'version',
    'fonts',
    'attachments',
    'color-spaces',
    'word-count',
];
export const READ_PDF: readonly PdfWorkflow[] = ['viewer', 'presentation', 'compare', 'screenshot'];
export const CONVERT_PDF: readonly PdfWorkflow[] = [
    'images-to-pdf',
    'word-to-pdf',
    'powerpoint-to-pdf',
    'excel-to-pdf',
    'html-to-pdf',
    'word-to-markdown',
    'to-html',
    'to-markdown',
    'to-webp',
    'to-jpg',
    'to-png',
];
export const STAMP_PDF: readonly PdfWorkflow[] = [
    'metadata-info',
    'watermark',
    'page-numbers',
    'header-footer',
    'add-date',
    'bates',
    'flatten-form',
    'compress',
    'rasterize',
    'grayscale',
];
export const PDF_GROUPS = [
    { name: 'Edit and sign', slugs: EDIT_PDF },
    { name: 'Organize and print', slugs: ORGANIZE_PDF },
    { name: 'Read and compare', slugs: READ_PDF },
    { name: 'Inspect', slugs: INSPECT_PDF },
    { name: 'Convert', slugs: CONVERT_PDF },
    { name: 'Stamp and optimize', slugs: STAMP_PDF },
] as const;

const n = numberField;
const t = (key: string, label: string, initial = '', max = 240): Field => ({
    kind: 'text',
    key,
    label,
    initial,
    max,
});
const c = (key: string, label: string, initial: string, choices: string[]): Field => ({
    kind: 'choice',
    key,
    label,
    initial,
    choices,
});
const h = (key: string, label: string, initial: string): Field => ({
    kind: 'color',
    key,
    label,
    initial,
});
const range = t('range', 'Pages (e.g. 1-3, 7)');
const paper = c('paper', 'Paper size', 'A4', ['A4', 'Letter', 'Legal', 'A3', 'A5']);
const direction = c('orientation', 'Orientation', 'Portrait', ['Portrait', 'Landscape']);
const position = c('position', 'Position', 'Bottom center', [
    'Top left',
    'Top center',
    'Top right',
    'Bottom left',
    'Bottom center',
    'Bottom right',
]);
const size = n('size', 'Text size (pt)', 12, 6, 160);
const ink = h('color', 'Text color', '#172033');
const edges = ['Top', 'Right', 'Bottom', 'Left'].map((side) =>
    n(side.toLowerCase(), side + ' (pt)', 18, 0, 360),
);
export const PDF_FIELDS: Partial<Record<PdfWorkflow, readonly Field[]>> = {
    split: [
        c('mode', 'Split by', 'Ranges', ['Ranges', 'Every page', 'Every N pages']),
        range,
        n('step', 'Pages per file', 2, 1, 250),
    ],
    'extract-pages': [range],
    'delete-pages': [range],
    'duplicate-pages': [range],
    'remove-range': [range],
    'odd-even': [c('parity', 'Keep', 'Odd', ['Odd', 'Even'])],
    interleave: [c('backs', 'Back scan order', 'As scanned', ['As scanned', 'Reverse'])],
    compress: [
        c('mode', 'Compression', 'Lossless', ['Lossless', 'Smaller images', 'Target size']),
        n('dpi', 'Image resolution (DPI)', 120, 60, 240),
        n('quality', 'JPEG quality (%)', 70, 30, 100),
        c('target', 'Target size', '2 MB', ['0.5 MB', '1 MB', '2 MB', '5 MB', '10 MB']),
    ],
    rasterize: [
        c('format', 'Image format', 'JPEG', ['JPEG', 'PNG']),
        n('dpi', 'Image resolution (DPI)', 150, 36, 600),
        n('quality', 'JPEG quality (%)', 85, 10, 100),
    ],
    grayscale: [
        c('tone', 'Colors', 'Grayscale', ['Grayscale', 'Black & white']),
        n('dpi', 'Image resolution (DPI)', 150, 72, 600),
        n('threshold', 'Threshold (%)', 50, 1, 99),
    ],
    'excel-to-pdf': [c('orientation', 'Orientation', 'Landscape', ['Portrait', 'Landscape'])],
    'metadata-info': [
        c('metadataAction', 'Action', 'Read', ['Read', 'Write']),
        t('title', 'Title'),
        t('author', 'Author'),
        t('subject', 'Subject'),
        t('keywords', 'Keywords'),
        t('creator', 'Creator'),
    ],
    watermark: [
        c('kind', 'Watermark', 'Text', ['Text', 'Image']),
        t('text', 'Watermark text', 'DRAFT'),
        range,
        n('size', 'Text size (pt)', 54, 8, 180),
        n('scale', 'Image width (%)', 50, 5, 100),
        n('angle', 'Angle (°)', 36, -180, 180),
        n('opacity', 'Opacity (%)', 24, 1, 100),
        ink,
    ],
    'page-numbers': [
        t('text', 'Number format', '{page} / {total}'),
        n('start', 'Start at', 1, 0, 100000),
        range,
        position,
        size,
        ink,
    ],
    'header-footer': [
        t('header', 'Header', '{file}'),
        t('footer', 'Footer', '{date} · {page} / {total}'),
        range,
        size,
        ink,
    ],
    'add-date': [
        { kind: 'text', key: 'date', label: 'Date (YYYY-MM-DD)', initial: '', max: 10 },
        range,
        position,
        size,
        ink,
    ],
    bates: [
        t('prefix', 'Prefix', 'ACME-'),
        t('suffix', 'Suffix'),
        n('start', 'Start at', 1, 0, 1000000),
        n('digits', 'Minimum digits', 6, 1, 12),
        range,
        position,
        size,
        ink,
    ],
    'n-up': [
        c('per', 'Pages per sheet', '4', ['2', '4', '6', '9', '16']),
        paper,
        direction,
        n('gap', 'Gap (pt)', 12, 0, 60),
    ],
    booklet: [
        paper,
        n('gap', 'Gutter (pt)', 12, 0, 60),
        c('binding', 'Binding', 'Left', ['Left', 'Right']),
    ],
    crop: [
        c('method', 'Crop margins', 'Manual', ['Manual', 'Detect white space']),
        ...edges,
        range,
    ],
    resize: [paper, direction, range, c('fit', 'Scale', 'Fit', ['Fit', 'Stretch'])],
    margins: [...edges, range],
    'images-to-pdf': [
        c('paper', 'Paper size', 'Image size', ['Image size', 'A4', 'Letter', 'Legal', 'A3', 'A5']),
        direction,
        n('margin', 'Margin (pt)', 0, 0, 144),
    ],
    'to-jpg': [
        range,
        n('dpi', 'Image resolution (DPI)', 144, 36, 600),
        n('quality', 'JPEG quality (%)', 90, 10, 100),
    ],
    'to-png': [range, n('dpi', 'Image resolution (DPI)', 144, 36, 600)],
    'to-webp': [
        range,
        n('dpi', 'Image resolution (DPI)', 144, 36, 600),
        n('quality', 'WebP quality (%)', 90, 10, 100),
    ],
};
export const pdfVisibleFields = (slug: PdfWorkflow, values: DesignValues) =>
    (PDF_FIELDS[slug] ?? []).filter((field) => {
        if (slug === 'split')
            return (
                field.key === 'mode' ||
                (field.key === 'range' && values.mode === 'Ranges') ||
                (field.key === 'step' && values.mode === 'Every N pages')
            );
        if (slug === 'metadata-info')
            return field.key === 'metadataAction' || values.metadataAction === 'Write';
        if (slug === 'compress')
            return (
                field.key === 'mode' ||
                (field.key === 'target'
                    ? values.mode === 'Target size'
                    : values.mode === 'Smaller images')
            );
        if (slug === 'rasterize') return field.key !== 'quality' || values.format === 'JPEG';
        if (slug === 'grayscale') return field.key !== 'threshold' || values.tone !== 'Grayscale';
        if (slug === 'watermark')
            return values.kind === 'Image'
                ? !['text', 'size', 'color'].includes(field.key)
                : field.key !== 'scale';
        if (slug === 'crop')
            return field.key === 'method' || field.key === 'range' || values.method === 'Manual';
        return true;
    });
export const defaultsForPdf = (slug: PdfWorkflow): DesignValues =>
    Object.fromEntries((PDF_FIELDS[slug] ?? []).map(({ key, initial }) => [key, initial]));
export const labelForPdf = (slug: PdfWorkflow) => labels[slug];
export const acceptsManyPdfs = (slug: PdfWorkflow) =>
    ['editor', 'studio', 'merge', 'interleave', 'compare', 'images-to-pdf'].includes(slug);
export const pdfAccept = (slug: PdfWorkflow) =>
    slug === 'images-to-pdf'
        ? 'image/*'
        : slug === 'word-to-pdf'
          ? '.docx'
          : slug === 'word-to-markdown'
            ? '.docx'
            : slug === 'excel-to-pdf'
              ? '.xlsx,.xls,.ods,.csv'
              : slug === 'powerpoint-to-pdf'
                ? '.pptx'
                : slug === 'html-to-pdf'
                  ? '.html,.htm,text/html'
                  : '.pdf,application/pdf';

/** The settings a job may run with: every field present, numbers clamped and whole. */
export function sanitizeSettings(slug: PdfWorkflow, values: DesignValues) {
    return Object.fromEntries(
        (PDF_FIELDS[slug] ?? []).map((field) => {
            const value = values[field.key];
            if (field.kind !== 'number') return [field.key, value ?? field.initial];
            const current =
                typeof value === 'number' && Number.isFinite(value) ? value : field.initial;
            return [field.key, Math.max(field.min, Math.min(field.max, Math.round(current)))];
        }),
    );
}
