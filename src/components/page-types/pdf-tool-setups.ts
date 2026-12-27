import { Doc01Icon, Pdf01Icon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { FILE_LIMITS } from '@/lib/file-limits';
import type { PdfMarkKind } from '@/tools/pdf/options';

export type PdfView = 'result' | 'pick' | 'order' | 'report' | 'words' | 'images' | 'marks';

export type PdfToolSetup = {
    view: PdfView;
    icon: IconSvgElement;
    accept: string;
    most: number;
    least: number;
    pdf: boolean;
    kinds?: PdfMarkKind[];
    drop: { title: string; detail: string; action: string; limit: string };
    work: string;
    guide: { steps: string[]; tip: string };
};

const VIEWS: Record<PdfView, string[]> = {
    result: [],
    pick: [
        'extract-pages',
        'delete-pages',
        'remove-pages-by-range',
        'duplicate-pages',
        'rotate-pdf-pages',
        'split-pdf',
    ],
    order: ['merge-pdf', 'reorder-pdf-pages'],
    report: [
        'pdf-metadata-viewer',
        'pdf-size-analyzer',
        'pdf-structure-inspector',
        'pdf-page-counter',
        'pdf-page-size',
        'pdf-version-checker',
        'pdf-font-inspector',
        'pdf-attachment-extractor',
        'pdf-color-space-inspector',
        'pdf-word-counter',
    ],
    words: ['pdf-to-text', 'pdf-to-html', 'pdf-to-markdown'],
    images: ['pdf-to-jpg', 'pdf-to-png', 'pdf-to-webp'],
    marks: [
        'pdf-editor',
        'pdf-studio',
        'pdf-annotator',
        'sign-pdf',
        'redact-pdf',
        'pdf-screenshot',
        'edit-pdf-text',
    ],
};

const VIEW_OF = new Map(
    (Object.keys(VIEWS) as PdfView[]).flatMap((view) =>
        VIEWS[view].map((id): [string, PdfView] => [id, view]),
    ),
);

const KINDS: Record<string, PdfMarkKind[]> = {
    'sign-pdf': ['Signature'],
    'edit-pdf-text': ['Edit text'],
    'redact-pdf': ['Redact'],
    'pdf-annotator': ['Highlight', 'Underline', 'Comment', 'Pen', 'Rectangle'],
};

type Source = { title: string; action: string; accept: string; detail?: string };

const ANY_FILE =
    '.docx,.xlsx,.xlsm,.xlsb,.xls,.ods,.csv,.tsv,.pptx,.epub,.html,.htm,.md,.markdown,.rtf,.txt';
const PICTURES = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg,.heic,.heif';

const SOURCES: Record<string, Source> = {
    'word-to-pdf': {
        title: 'Drop a Word document',
        action: 'Choose document',
        accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        detail: 'A .docx file. It stays on this device.',
    },
    'excel-to-pdf': {
        title: 'Drop a spreadsheet',
        action: 'Choose spreadsheet',
        accept: '.xlsx,.xlsm,.xlsb,.xls,.ods,.numbers,.csv,.tsv',
        detail: 'Excel, OpenDocument or CSV. It stays on this device.',
    },
    'powerpoint-to-pdf': {
        title: 'Drop a PowerPoint file',
        action: 'Choose presentation',
        accept: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
        detail: 'A .pptx file. It stays on this device.',
    },
    'html-to-pdf': {
        title: 'Drop an HTML file',
        action: 'Choose HTML',
        accept: '.html,.htm,text/html',
        detail: 'Or paste the HTML in the settings. It stays on this device.',
    },
    'epub-to-pdf': {
        title: 'Drop an e-book',
        action: 'Choose books',
        accept: '.epub,application/epub+zip',
        detail: 'One or more .epub files. They stay on this device.',
    },
    'repair-pdf': {
        title: 'Drop a damaged PDF',
        action: 'Choose PDFs',
        accept: 'application/pdf,.pdf',
        detail: 'One or more PDFs that won’t open. They stay on this device.',
    },
    'file-to-pdf': {
        title: 'Drop files of any kind',
        action: 'Choose files',
        accept: `.pdf,${ANY_FILE},${PICTURES}`,
        detail: 'Word, Excel, PowerPoint, EPUB, web, text or images. They stay on this device.',
    },
    'file-to-images': {
        title: 'Drop documents or slides',
        action: 'Choose files',
        accept: `.pdf,${ANY_FILE}`,
        detail: 'Word, Excel, PowerPoint, EPUB, web, text or PDF. They stay on this device.',
    },
};

const MANY: Record<string, [number, string]> = {
    'merge-pdf': [100, 'Drop the PDFs to join'],
    'pdf-page-counter': [100, 'Drop one or more PDFs'],
    'merge-front-and-back-scans': [2, 'Drop the fronts, then the backs'],
    'reorder-pdf-pages': [100, 'Drop a PDF'],
    ...Object.fromEntries(
        [
            'pdf-to-word',
            'pdf-to-excel',
            'pdf-to-powerpoint',
            'pdf-to-epub',
            'pdf-to-pdfa',
            'ocr-pdf',
        ].map((id) => [id, [100, 'Drop one or more PDFs']]),
    ),
    'epub-to-pdf': [100, 'Drop an e-book'],
    'repair-pdf': [100, 'Drop a damaged PDF'],
    'file-to-pdf': [100, 'Drop files of any kind'],
    'file-to-images': [100, 'Drop documents or slides'],
};

const TIPS: Record<string, string> = {
    'redact-pdf':
        'The saved pages are pictures, so nothing under a black box is left to copy or search.',
    'compress-pdf':
        'Lossless keeps everything sharp and selectable. Smaller images helps most with scans.',
    'protect-pdf':
        'Keep the password somewhere safe. Nobody can open the PDF without it, and it can’t be reset.',
    'restrict-pdf-permissions':
        'Limits are a request that PDF apps follow. Use Protect PDF to stop people opening it.',
    'remove-pdf-watermark':
        'It removes marks added by PDF software. Marks that are part of a scan stay. Use it only on documents you may edit.',
    'sign-pdf': 'This places a picture of your signature. It isn’t a certified digital signature.',
    'edit-pdf-text':
        'The PDF’s own font is kept when it holds the letters you type. Scans are pictures, so their words can’t be edited.',
    'pdf-to-word':
        'Drawings such as charts may be left out. Compare the document with the PDF before you send it.',
    'pdf-to-pdfa':
        'PDF/A-2b suits most offices. If one asks for proof, check the file with a PDF/A validator.',
    'ocr-pdf': 'Straight, sharp scans read best. Check names and numbers before you rely on them.',
    'repair-pdf': 'If a file is cut short, its missing pages can’t be brought back.',
    'word-to-pdf': 'Charts and WordArt may be left out. Look through the pages before you send it.',
};

const VIEW_STEPS: Record<PdfView, string[]> = {
    result: ['Change the settings: the pages update as you go'],
    pick: ['Click the pages, or type them in Pages, like 1-3, 5'],
    order: [
        'Drag pages into order. Click pages to choose them, then turn, copy or delete them with the buttons above',
    ],
    report: ['Read the report beside the pages'],
    words: ['Read the result beside the pages'],
    images: ['Set the resolution. Click a picture to see it larger'],
    marks: [
        'Drag or click on a page to add a mark. Drag a mark to move it, or its corner to resize it',
    ],
};

const OFFICE = new Set(['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf']);

const sizeLimit = (id: string, most: number, pdf: boolean) =>
    pdf
        ? most > 2
            ? FILE_LIMITS.pdfs
            : FILE_LIMITS.pdf
        : OFFICE.has(id)
          ? FILE_LIMITS.office
          : FILE_LIMITS.documents;

export function pdfToolSetup(id: string): PdfToolSetup {
    const view = VIEW_OF.get(id) ?? 'result';
    const source = SOURCES[id];
    const [most, title] = MANY[id] ?? [1, source?.title ?? 'Drop a PDF'];
    const pictures = view === 'order';
    return {
        view,
        icon: source ? Doc01Icon : Pdf01Icon,
        accept:
            source?.accept ??
            (pictures ? `application/pdf,.pdf,image/*,${ANY_FILE}` : 'application/pdf,.pdf'),
        most,
        least: id === 'merge-front-and-back-scans' ? 2 : 1,
        pdf: !source,
        ...(view === 'marks' ? { kinds: KINDS[id] } : {}),
        drop: {
            title,
            detail:
                source?.detail ??
                (pictures
                    ? 'Images, Word, Excel and PowerPoint files can be added too. They stay on this device.'
                    : `${most > 1 ? 'They stay' : 'It stays'} on this device.`),
            action: source?.action ?? (most > 1 ? 'Choose PDFs' : 'Choose PDF'),
            limit: id === 'html-to-pdf' ? FILE_LIMITS.text : sizeLimit(id, most, !source),
        },
        work: source ? 'Laying out the pages' : 'Working on the PDF',
        guide: {
            steps: [
                `${title}, or choose from your device`,
                ...(source ? [] : ['If a PDF is locked, type its password to open it']),
                ...(id === 'edit-pdf-text'
                    ? ['Click an outlined line and type in Details, or use Find and Replace with']
                    : VIEW_STEPS[view]),
                'Download the result. Download options has the other formats',
            ],
            tip: TIPS[id] ?? 'Everything runs on this device. Nothing is uploaded.',
        },
    };
}

console.assert(
    pdfToolSetup('merge-pdf').view === 'order' &&
        pdfToolSetup('add-watermark').view === 'result' &&
        !pdfToolSetup('word-to-pdf').pdf,
    'each PDF tool has its own view',
);
