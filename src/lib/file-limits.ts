import { TEXT_LIMIT } from '@/lib/text-import';

export const MAX_READ_BYTES = 10 * 1024 ** 3;

export const FILE_LIMITS = {
    text: TEXT_LIMIT,
    latex: '.tex files up to 1 MB',
    image: 'Up to 30 MB',
    images: 'Up to 100 images, 30 MB each, 160 MB in all',
    table: 'Up to 50 MB',
    json: 'Up to 50 MB',
    pdf: 'Up to 80 MB',
    pdfs: 'Up to 80 MB each',
    email: 'Up to 50 MB',
    audio: 'Up to 500 MB',
    video: 'Up to 2 GB',
    archive: 'Up to 2 GB',
    folder: 'Up to 2 GB in all',
    encrypt: 'Up to 1 GB',
    any: 'Up to 10 GB, read in parts',
    anyEach: 'Up to 10 GB each, read in parts',
    checksum: 'Files up to 10 GB, read on this device in parts',
} as const;
