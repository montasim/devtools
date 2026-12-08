import {
    EDIT_PDF,
    INSPECT_PDF,
    PDF_FIELDS,
    PDF_WORKFLOW_TASKS,
    READ_PDF,
    acceptsManyPdfs,
    labelForPdf,
    pdfWorkflowSlug,
    type PdfWorkflow,
} from '@/features/pdf/pdf-workflows';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

const explain: Record<string, string> = {
    range: 'Enter comma-separated page numbers and ranges. Numbering starts at 1. An empty range covers all pages when a selection is optional.',
    mode: 'Choose how to process the document.',
    step: 'Set the number of pages in each split PDF.',
    parity: 'Keep odd-numbered or even-numbered pages.',
    backs: 'Reverse the back stack if your scanner returned it in the opposite order.',
    dpi: 'Higher DPI produces larger raster images.',
    quality: 'Higher quality preserves more visual detail and produces larger files.',
    metadataAction: 'Read the current metadata or write the values shown in the fields.',
    title: 'Set the title recorded in the document information.',
    author: 'Set the author recorded in the document information.',
    subject: 'Set the subject recorded in the document information.',
    keywords: 'Enter comma-separated keywords.',
    creator: 'Set the creator field in the document information.',
    text: 'Enter the text to place on the page. Number format accepts {page} and {total}.',
    size: 'Set the text size in points.',
    color: 'Choose the text color.',
    angle: 'Rotate the watermark in degrees.',
    opacity: 'Set how transparent the watermark appears.',
    position: 'Choose where the stamp appears relative to the visible page.',
    start: 'Set the first number to use.',
    header: 'Enter the text above the content. Use {file}, {date}, {page}, or {total}.',
    footer: 'Enter the text below the content. Use {file}, {date}, {page}, or {total}.',
    date: 'Enter a date in YYYY-MM-DD format or leave it empty to use today.',
    prefix: 'Add text before the sequence number.',
    suffix: 'Add text after the sequence number.',
    digits: 'Pad the sequence number with leading zeroes to this width.',
    per: 'Choose how many source pages fit on each sheet.',
    paper: 'Choose the output page size.',
    orientation: 'Choose whether output sheets are portrait or landscape.',
    gap: 'Set the spacing between pages on a sheet.',
    binding: 'Choose the bound edge and corresponding booklet page order.',
    method: 'Enter trim amounts or detect white space from page previews.',
    top: 'Set the distance from the top edge in points.',
    right: 'Set the distance from the right edge in points.',
    bottom: 'Set the distance from the bottom edge in points.',
    left: 'Set the distance from the left edge in points.',
    fit: 'Fit proportionally inside the new page or stretch to fill it.',
    margin: 'Add equal margins around each image.',
};
const office = ['word-to-pdf', 'powerpoint-to-pdf', 'html-to-pdf'];
const setup: Partial<Record<PdfWorkflow, string>> = {
    editor: 'Open the PDF, arrange pages or fill a form, then place marks in the page preview.',
    studio: 'Open PDFs, arrange the pages and add annotations, a signature or a watermark before exporting.',
    annotator:
        'Choose Highlight, Underline, Rectangle, Comment or Pen. Draw on the preview or use Placement controls.',
    sign: 'Type a signature or Use drawing, then draw a placement area on the PDF preview.',
    viewer: 'Open the PDF and use the page controls or arrow keys to navigate. Find text lists matching pages.',
    presentation:
        'Open a PDF and select Present. Focus the page and use the arrow keys. Press Escape or select Exit presentation to close.',
    compare:
        'Open two PDFs, select a comparison view, and check the current score or score all pages.',
    screenshot: 'Open the PDF, navigate to the page, and draw an area or capture the whole page.',
    'images-to-pdf':
        'In the toolbar, choose Paper size, Orientation, and Margin (pt). Orientation applies to fixed paper sizes. Select Process PDF to build the document.',
    'html-to-pdf': 'Paste HTML source or choose a local HTML file and select Prepare PDF.',
    'word-to-pdf': 'Open a DOCX and select Prepare PDF to preview its text, tables and images.',
    'powerpoint-to-pdf': 'Open a PPTX and select Prepare PDF to preview supported slide content.',
    compress:
        'After importing, review the source preview. Choose Lossless to preserve selectable text or Smaller images to set the image resolution and quality. Select Compress PDF beside the filename.',
    'metadata-info':
        'Read metadata first. Switch Action to Write to edit the prefilled fields and save.',
    booklet:
        'Choose paper size, gutter and binding. The sheet layout is intended for duplex printing and folding.',
    interleave:
        'Put the front scan first and the back scan second. Reverse the back scan if its pages were scanned in reverse order.',
};
const tours = new Set<PdfWorkflow>([
    'editor',
    'studio',
    'annotator',
    'sign',
    'compare',
    'screenshot',
    'split',
    'compress',
    'metadata-info',
    'n-up',
    'booklet',
    'crop',
    'interleave',
    'html-to-pdf',
    'word-to-pdf',
    'powerpoint-to-pdf',
    'images-to-pdf',
]);
const optionsForEditor = [
    { name: 'Mark', about: 'Choose what to place on the current page.' },
    { name: 'Mark color', about: 'Set the color used for the current mark.' },
    {
        name: 'Placement controls',
        about: 'Use percentage coordinates and Apply area to place a mark without dragging.',
    },
];

export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    PDF_WORKFLOW_TASKS.map((task) => {
        const slug = pdfWorkflowSlug(task),
            isReader = READ_PDF.includes(slug),
            editor = EDIT_PDF.includes(slug),
            tour = tours.has(slug);
        const settings = (PDF_FIELDS[slug] ?? []).map((field) => ({
            name: field.label,
            about:
                field.key === 'mode'
                    ? slug === 'split'
                        ? 'Split into ranges, single pages, or fixed-size groups.'
                        : 'Use lossless compaction or a raster image export.'
                    : (explain[field.key] ?? 'Set this option before processing the document.'),
        }));
        if (!office.includes(slug) && slug !== 'images-to-pdf')
            settings.push({
                name: 'PDF password',
                about: 'Enter the open password if the source is protected.',
            });
        if (editor) {
            settings.push(
                ...optionsForEditor.filter((field) => slug !== 'sign' || field.name !== 'Mark'),
            );
            if (slug === 'editor' || slug === 'studio')
                settings.push(
                    {
                        name: 'Fill form fields',
                        about: 'Fill supported text, checkbox and selection fields from the first document.',
                    },
                    {
                        name: 'Crop selected page',
                        about: 'Mark the portion of the current page to keep.',
                    },
                );
        }
        if (slug === 'compare')
            settings.push(
                {
                    name: 'Comparison view',
                    about: 'Choose side by side, overlay, blink, or differences.',
                },
                { name: 'Opacity (%)', about: 'Change the blend in Overlay mode.' },
            );
        if (slug === 'viewer' || slug === 'presentation')
            settings.push(
                { name: 'Zoom', about: 'Fit the page to the panel or choose a magnification.' },
                { name: 'Find text', about: 'Find matching pages in the selectable text layer.' },
            );
        if (slug === 'screenshot')
            settings.push({ name: 'Capture DPI', about: 'Set the output image resolution.' });
        if (slug === 'html-to-pdf')
            settings.push({
                name: 'HTML source',
                about: 'Paste document markup. Active code and external resources are excluded from the print preview.',
            });
        const guide: Guide = {
            intro: labelForPdf(slug) + ' in your browser.',
            steps: [
                {
                    title: 'Choose the source',
                    body:
                        slug === 'html-to-pdf'
                            ? 'Paste HTML or choose a local HTML file.'
                            : acceptsManyPdfs(slug)
                              ? 'Browse for files or drop them into the workspace. Expand the source file list to check or change their processing order. Use Import for a file URL.'
                              : 'Browse for a local file, drop it into the workspace, or use Import for a file URL.',
                    target: tour ? 'pdf-source' : undefined,
                },
                {
                    title: 'Set up the result',
                    body:
                        setup[slug] ??
                        (INSPECT_PDF.includes(slug)
                            ? 'Select Inspect PDF to read document details.'
                            : 'After importing, set any output options and select Process PDF in the workspace header.'),
                    target: tour ? 'pdf-result' : undefined,
                },
                {
                    title: 'Review the result',
                    body: office.includes(slug)
                        ? 'Choose Print to PDF and select Save as PDF in the browser print dialog.'
                        : editor
                          ? 'Select Prepare PDF, then download the prepared copy.'
                          : isReader
                            ? slug === 'screenshot'
                                ? 'Choose Capture area or Capture page, then download the PNG.'
                                : 'Use the preview and page navigation to review the document.'
                            : 'Review the result and use Download to save the output. Use Full screen to inspect the preview when available.',
                    target: tour ? 'pdf-result' : undefined,
                },
            ],
            settings,
            tips: [
                'Your files stay on this device.',
                ...(slug === 'sign'
                    ? [
                          'This adds a visual signature. It does not create a certificate-based digital signature.',
                      ]
                    : []),
                ...(slug === 'editor' || slug === 'studio'
                    ? [
                          'Redaction flattens all pages and removes the original text layer. Use the Redact PDF task to search for text.',
                      ]
                    : []),
                ...(slug === 'compress'
                    ? [
                          'Smaller images rasterizes the document. Pick Lossless to preserve selectable text.',
                      ]
                    : []),
                ...(office.includes(slug)
                    ? [
                          'Office conversion supports basic document content and browser fonts. Complex Office layouts may look different.',
                      ]
                    : []),
            ],
        };
        return [task, guide];
    }),
);
