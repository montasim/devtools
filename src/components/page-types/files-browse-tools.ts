import type { WorkPlan } from '@/hooks/use-work-progress';
import { FILE_LIMITS } from '@/lib/file-limits';

type Message = { title: string; detail: string; action?: string };

export type FilesBrowseTool = {
    file: { name: string; detail: string };
    columns: string[];
    rows: string[][];
    status: [string, string];
    sections: { title: string; facts: [string, string][] }[];
    downloads: string[];
    states: {
        drop: { title: string; detail: string; action: string; limit: string };
        work: WorkPlan;
        error: Message;
        warning: Message;
    };
};

const FOLDER_DROP = {
    title: 'Drop files or a folder',
    detail: 'Everything is read on this device. Nothing is uploaded.',
    action: 'Choose folder',
    limit: FILE_LIMITS.folder,
};

const PHOTOS = { name: 'photos', detail: '48 files · 210 MB' };

export const FILES_BROWSE_TOOLS: Record<string, FilesBrowseTool> = {
    'zip-creator': {
        file: { name: 'IMG_0101.jpg + 4 more', detail: '97.1 MB' },
        columns: ['Name', 'Size', 'Compressed', 'Saved'],
        rows: [
            ['IMG_0101.jpg', '4.1 MB', '4.0 MB', '2%'],
            ['IMG_0102.jpg', '3.8 MB', '3.7 MB', '3%'],
            ['notes.txt', '2 KB', '0.8 KB', '60%'],
            ['clip.mov', '88 MB', '87.4 MB', '1%'],
            ['scan.pdf', '1.2 MB', '1.1 MB', '8%'],
        ],
        status: ['archive.zip', '96.2 MB · 1% smaller'],
        sections: [
            {
                title: 'Archive',
                facts: [
                    ['Format', 'ZIP · Deflate'],
                    ['Paths', 'Kept as dropped'],
                ],
            },
        ],
        downloads: ['ZIP archive (.zip)'],
        states: {
            drop: { ...FOLDER_DROP, title: 'Drop the files to put in a ZIP' },
            work: {
                title: 'Creating the ZIP',
                steps: [
                    { label: 'Read the files', seconds: 2, total: 5, unit: 'files' },
                    { label: 'Compress and write', seconds: 5, total: 97, unit: 'MB' },
                ],
            },
            error: {
                title: 'A file couldn’t be read',
                detail: 'clip.mov was moved or is open in another app. Choose it again or leave it out.',
                action: 'Choose files',
            },
            warning: {
                title: 'Close to the limit',
                detail: '148 of 160 MB used. Adding more files may stop the ZIP.',
            },
        },
    },
    'file-size-analyzer': {
        file: PHOTOS,
        columns: ['Name', 'Size', 'Share', 'Type'],
        rows: [
            ['clip.mov', '88 MB', '42%', 'Video'],
            ['2025/', '61 MB', '29%', 'Folder'],
            ['2026/', '52 MB', '25%', 'Folder'],
            ['IMG_0101.jpg', '4.1 MB', '2%', 'JPEG'],
            ['IMG_0102.jpg', '3.8 MB', '2%', 'JPEG'],
        ],
        status: ['Largest first', 'clip.mov is 42% of the total'],
        sections: [
            {
                title: 'By type',
                facts: [
                    ['Video', '88 MB · 1 file'],
                    ['JPEG', '119 MB · 41 files'],
                    ['PDF', '2.4 MB · 3 files'],
                    ['Text', '6 KB · 3 files'],
                ],
            },
        ],
        downloads: ['file-report.txt'],
        states: {
            drop: FOLDER_DROP,
            work: {
                title: 'Measuring',
                steps: [{ label: 'Read file sizes', seconds: 2, total: 48, unit: 'files' }],
            },
            error: {
                title: 'The folder is empty',
                detail: 'There are no files to measure. Choose another folder.',
                action: 'Choose folder',
            },
            warning: {
                title: 'Many files',
                detail: '12,400 files. The list shows the largest first.',
            },
        },
    },
    'batch-rename': {
        file: { name: 'photos', detail: '5 files' },
        columns: ['Current name', 'New name', 'Status'],
        rows: [
            ['IMG_0101.jpg', 'trip-001.jpg', 'Ready'],
            ['IMG_0102.jpg', 'trip-002.jpg', 'Ready'],
            ['IMG_0103.jpg', 'trip-003.jpg', 'Ready'],
            ['IMG_0104.jpg', 'trip-004.jpg', 'Ready'],
            ['notes.txt', 'notes.txt', 'Unchanged'],
        ],
        status: ['4 of 5 files renamed', 'No name clashes'],
        sections: [],
        downloads: ['renamed-files.zip'],
        states: {
            drop: { ...FOLDER_DROP, title: 'Drop the files to rename' },
            work: {
                title: 'Renaming',
                steps: [{ label: 'Write renamed copies', seconds: 3, total: 5, unit: 'files' }],
            },
            error: {
                title: 'The pattern makes an invalid name',
                detail: 'Names can’t be empty or contain / \\ { or }. Change the filename pattern.',
            },
            warning: {
                title: 'Name clashes',
                detail: 'Two files would get the same name. Add {n} to the pattern to keep them apart.',
            },
        },
    },
    'duplicate-file-finder': {
        file: PHOTOS,
        columns: ['Name', 'Size', 'Group', 'Folder'],
        rows: [
            ['IMG_0101.jpg', '4.1 MB', 'A', 'photos/2025'],
            ['IMG_0101 copy.jpg', '4.1 MB', 'A', 'photos'],
            ['scan.pdf', '1.2 MB', 'B', 'docs'],
            ['scan (1).pdf', '1.2 MB', 'B', 'docs'],
            ['scan-final.pdf', '1.2 MB', 'B', 'photos'],
        ],
        status: ['2 groups · 5 files', '6.5 MB can be freed'],
        sections: [
            {
                title: 'Group A',
                facts: [
                    ['Files', '2'],
                    ['SHA-256', '9f2c7a1e5b3d8c4f0a6e2b9d7c1f3e5a8b4d6c2e0f9a7b3d5c1e8f4a2b6d41ab'],
                    ['Keep', 'photos/2025'],
                ],
            },
        ],
        downloads: ['file-report.txt'],
        states: {
            drop: FOLDER_DROP,
            work: {
                title: 'Finding duplicates',
                steps: [
                    { label: 'Group files by size', seconds: 1, total: 48, unit: 'files' },
                    { label: 'Compare contents', seconds: 4, total: 210, unit: 'MB' },
                ],
            },
            error: {
                title: 'The folder is empty',
                detail: 'There are no files to compare. Choose another folder.',
                action: 'Choose folder',
            },
            warning: {
                title: 'No duplicates',
                detail: 'Every file is different. Nothing can be freed.',
            },
        },
    },
    'folder-overview': {
        file: PHOTOS,
        columns: ['Folder', 'Files', 'Size', 'Newest'],
        rows: [
            ['photos', '7', '97 MB', '9 Mar'],
            ['photos/2025', '22', '61 MB', '30 Dec'],
            ['photos/2026', '16', '52 MB', '8 Mar'],
            ['docs', '3', '1.2 MB', '9 Mar'],
        ],
        status: ['Most files: photos/2025 · 22', '3 levels deep'],
        sections: [
            {
                title: 'Overview',
                facts: [
                    ['Files', '48'],
                    ['Folders', '4'],
                    ['Total size', '210 MB'],
                    ['Oldest', '2 Jan 2025'],
                ],
            },
        ],
        downloads: ['file-report.txt'],
        states: {
            drop: { ...FOLDER_DROP, title: 'Drop a folder' },
            work: {
                title: 'Reading the folder',
                steps: [{ label: 'List files and folders', seconds: 2, total: 48, unit: 'files' }],
            },
            error: {
                title: 'The folder is empty',
                detail: 'There’s nothing to show. Choose another folder.',
                action: 'Choose folder',
            },
            warning: {
                title: 'Deep folder',
                detail: '24 levels deep. The list shows every folder; long paths are shortened.',
            },
        },
    },
    'archive-browser': {
        file: { name: 'release-2.4.zip', detail: '18 entries · 6.2 MB' },
        columns: ['Path', 'Bytes', 'Compressed bytes', 'Ratio'],
        rows: [
            ['app/index.html', '4,812', '1,604', '33%'],
            ['app/main.js', '1,204,330', '311,092', '26%'],
            ['app/styles.css', '88,410', '14,206', '16%'],
            ['assets/logo.png', '52,118', '51,870', '100%'],
            ['README.md', '3,140', '1,388', '44%'],
            ['LICENSE', '1,071', '642', '60%'],
        ],
        status: ['18 entries in 3 folders', '6.2 → 2.1 MB packed'],
        sections: [
            {
                title: 'Archive',
                facts: [
                    ['Method', 'Deflate'],
                    ['Encrypted', 'No'],
                    ['Comment', 'None'],
                ],
            },
        ],
        downloads: ['zip-entries.tsv'],
        states: {
            drop: {
                title: 'Drop a ZIP',
                detail: 'See every entry and its size without extracting. Nothing is uploaded.',
                action: 'Choose file',
                limit: FILE_LIMITS.archive,
            },
            work: {
                title: 'Reading the archive',
                steps: [{ label: 'Read the entry list', seconds: 1, total: 18, unit: 'entries' }],
            },
            error: {
                title: 'Not a ZIP',
                detail: 'The file doesn’t start with a ZIP signature. Choose a .zip file.',
                action: 'Choose another',
            },
            warning: {
                title: 'Many entries',
                detail: '40,000 entries. The list shows them all; filter to find one.',
            },
        },
    },
};
