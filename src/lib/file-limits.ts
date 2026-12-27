import { TEXT_LIMIT } from '@/lib/text-import';

export const MAX_READ_BYTES = 10 * 1024 ** 3;

export const FILE_LIMITS = {
    text: TEXT_LIMIT,
    latex: '.tex files up to 1 MB',
    image: 'Up to 30 MB',
    dataUrl: 'Up to 5 MB',
    images: 'Up to 100 images, 30 MB each, 160 MB in all',
    office: 'Word, Excel or PowerPoint files up to 100 MB',
    documents: 'Files up to 100 MB each',
    table: 'Up to 50 MB',
    workbook: 'Excel, OpenDocument or Numbers files up to 50 MB',
    json: 'Up to 50 MB',
    parquet: 'Up to 1 GB: only the rows shown are read',
    pdf: 'Up to 100 MB and 250 pages',
    pdfs: 'Up to 100 MB and 250 pages in all',
    pdfImages: 'Images up to 100 MB in all',
    pdfExtract: 'Up to 80 MB and 250 pages',
    email: 'Up to 20 MB',
    audio: 'Up to 100 MB',
    video: 'Up to 250 MB',
    cleanVideo: 'Up to 2 GB',
    redact: 'Up to 50 MB',
    archive: 'Up to 2,000 files and 160 MB unpacked',
    folder: 'Up to 2,000 files and 160 MB in all',
    encrypt: 'Up to 80 MB',
    any: 'Up to 160 MB',
    anyEach: 'Up to 160 MB each',
    inspect: 'Up to 10 GB: only the start is read',
    checksum: 'Files up to 10 GB, read on this device in parts',
} as const;

export const limitForFile = (name: string) =>
    /\.(docx?|xlsx?|pptx?|odt|ods|odp)$/i.test(name) ? FILE_LIMITS.office : FILE_LIMITS.text;

console.assert(
    limitForFile('proposal.docx') === FILE_LIMITS.office &&
        limitForFile('rates.xlsx') === FILE_LIMITS.office &&
        limitForFile('page.html') === FILE_LIMITS.text &&
        limitForFile('notes.md') === FILE_LIMITS.text,
    'office files get their own limit',
);
