export const FILE_SPECS = {
    'file-type': [
        'file-inspector',
        'type',
        'File Type Detector',
        'Identify formats by their byte signatures',
    ],
    'file-hex': [
        'file-inspector',
        'hex',
        'Hex Viewer',
        'Read raw bytes, search in hex or text, and inspect values',
    ],
    'file-compare': [
        'file-inspector',
        'compare',
        'File Compare',
        'Compare two files byte for byte',
    ],
    'zip-create': ['zip', 'create', 'ZIP Creator', 'Bundle files and folder paths into a ZIP'],
    'zip-extract': [
        'zip',
        'extract',
        'ZIP Extractor',
        'Extract individual files or selected entries from a ZIP',
    ],
    'zip-browse': [
        'zip',
        'browse',
        'Archive Browser',
        'List ZIP entries, sizes and compression without extracting',
    ],
    'file-sizes': [
        'file-organizer',
        'sizes',
        'File Size Analyzer',
        'Find the largest files and folders',
    ],
    'file-folder': [
        'file-organizer',
        'folder',
        'Folder Overview',
        'Summarize the contents of a folder by file type',
    ],
    'file-duplicates': [
        'file-organizer',
        'duplicates',
        'Duplicate File Finder',
        'Find matching files by SHA-256',
    ],
    'file-rename': [
        'file-organizer',
        'rename',
        'Batch Rename',
        'Preview new names and save the renamed copies as a ZIP',
    ],
    'image-batch': [
        'image',
        'batch',
        'Batch Image Processor',
        'Resize, convert and compress images in a ZIP',
    ],
    'image-contact-sheet': [
        'image',
        'contact-sheet',
        'Image Contact Sheet',
        'Make an image grid with filename captions',
    ],
} as const;

export type LocalFilesTask = keyof typeof FILE_SPECS;
export const FILE_TASK_IDS = Object.keys(FILE_SPECS) as LocalFilesTask[];
export const isLocalFilesTask = (task: string): task is LocalFilesTask =>
    Object.hasOwn(FILE_SPECS, task);

export const archiveReader = (task: LocalFilesTask) =>
    task === 'zip-extract' || task === 'zip-browse';
export const imageBatchTask = (task: LocalFilesTask) =>
    task === 'image-batch' || task === 'image-contact-sheet';
export const singleFileTask = (task: LocalFilesTask) =>
    archiveReader(task) || task === 'file-type' || task === 'file-hex';
export const folderTask = (task: LocalFilesTask) =>
    !singleFileTask(task) && !imageBatchTask(task) && task !== 'file-compare';
