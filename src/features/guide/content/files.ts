import { FILE_SPECS, FILE_TASK_IDS, type LocalFilesTask } from '@/features/files/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

const details: Record<
    LocalFilesTask,
    { action: string; use: string; settings?: [string, string][] }
> = {
    'file-type': {
        action: 'Choose a file. Its opening bytes are inspected right away.',
        use: 'Compare the signature and detected MIME type with the browser-reported type.',
    },
    'file-hex': {
        action: 'Once a file is open, the bar at the top finds hex bytes or text, goes to an offset, and pages with Previous and Next. Change file opens another one.',
        use: 'Read signed, unsigned and floating-point values at the current offset, and the file’s name, size, type and signature, on the right. The status bar shows the offset and the bytes on screen. Copy or download the visible page.',
        settings: [
            ['Hex · Text', 'Search for exact hex bytes or for UTF-8 text.'],
            ['Find bytes or text', 'Use Find next to continue from the current match.'],
            ['Go to', 'Enter the address in hexadecimal, with or without 0x.'],
            ['Byte order', 'Choose little-endian or big-endian for multi-byte values.'],
        ],
    },
    'file-compare': {
        action: 'Choose the first and second files. They are compared as soon as both are there.',
        use: 'Read the first differing byte offset, if any, or download the comparison report.',
    },
    'zip-create': {
        action: 'Name the archive in Result, then choose Create ZIP.',
        use: 'Download the ZIP. Paths from selected folders are preserved.',
        settings: [
            ['Archive name', 'Set the download name with or without .zip.'],
            ['Compress files', 'Use Deflate when it saves space, or store all entries unchanged.'],
        ],
    },
    'zip-extract': {
        action: 'Choose your ZIP. Its entries are listed right away; filter them by name in the bar at the top if needed.',
        use: 'Pick a folder on the left of the contents to list only its files. Select a file name to see its size, compression and CRC-32 checksum. Extract one file, or select several and choose Extract selected at the right of the bar. The status bar counts files, folders and what you selected. Use Download to save the result.',
        settings: [
            [
                'Filter results',
                'Show matching archive paths. Select visible entries affects only the filtered list.',
            ],
            ['Folders', 'All files, or one folder and everything inside it.'],
        ],
    },
    'zip-browse': {
        action: 'Choose a ZIP. Its directory is read right away.',
        use: 'Filter paths or pick a folder, select a file for its size, compression and checksum, or download the directory as TSV.',
        settings: [['Filter results', 'Search archive paths without reading the entry contents.']],
    },
    'file-sizes': {
        action: 'Choose files or a folder. Folder totals and file sizes are calculated right away.',
        use: 'Review the largest folders and files. Copy the results or download the report.',
        settings: [['Filter results', 'Match folder names, file paths or size labels.']],
    },
    'file-folder': {
        action: 'Choose a folder or drop one onto Source files. It is summarized right away.',
        use: 'Review counts and sizes grouped by file extension.',
        settings: [['Filter results', 'Show only matching extensions or size labels.']],
    },
    'file-duplicates': {
        action: 'Choose files or a folder. Files with matching sizes are hashed right away.',
        use: 'Review the matching paths grouped by SHA-256 and check how much space extra copies occupy.',
        settings: [['Filter results', 'Match paths, size labels or SHA-256 digests.']],
    },
    'file-rename': {
        action: 'Set the pattern and inspect the Rename preview. Choose Package renamed files when it looks right.',
        use: 'Download a ZIP of renamed copies. The original files stay intact.',
        settings: [
            [
                'Filename pattern',
                '{name} uses the filename stem, {ext} the extension, {dotext} the extension with dot and {n} the sequence number.',
            ],
            ['Find in name', 'Text to replace in the original filename stem.'],
            ['Replace with', 'Text to replace it with, or leave empty to remove it.'],
            ['Letter case', 'Keep the case or convert the new name to uppercase or lowercase.'],
            ['Start number', 'Set the first sequence number.'],
            ['Number width', 'Pad sequence numbers with leading zeroes.'],
            ['Filter results', 'Match original or new names in the preview.'],
        ],
    },
    'image-batch': {
        action: 'Choose a format, dimensions and quality, then select Process images.',
        use: 'Review the new dimensions and sizes, then download the ZIP.',
        settings: [
            ['Output format', 'Export PNG, JPEG, WebP or AVIF.'],
            ['Width (px)', 'Set the width or leave blank for automatic sizing.'],
            ['Height (px)', 'Set the height or leave blank for automatic sizing.'],
            ['Keep aspect ratio', 'Fit the image into the requested bounds.'],
            ['Quality (%)', 'Set compression quality for lossy formats.'],
            ['Filter results', 'Match processed filenames, dimensions or sizes.'],
        ],
    },
    'image-contact-sheet': {
        action: 'Set the grid and choose Build sheet.',
        use: 'Review the preview and download PNG or JPEG.',
        settings: [
            ['Columns', 'Set how many images fit in each row.'],
            ['Tile size (px)', 'Set the pixel dimensions of each square tile.'],
            ['Filename captions', 'Print the filenames under their images.'],
            ['Background', 'Choose a white or dark ground.'],
        ],
    },
};

function guide(task: LocalFilesTask): Guide {
    const { action, use, settings } = details[task];
    const tour = [
        'zip-create',
        'zip-extract',
        'file-rename',
        'image-batch',
        'image-contact-sheet',
    ].includes(task);
    return {
        intro: FILE_SPECS[task][3] + '.',
        steps: [
            {
                title: 'Choose local files',
                body:
                    task === 'image-batch' || task === 'image-contact-sheet'
                        ? 'Drop images into the workspace or use Import in the Result toolbar.'
                        : 'Choose or drop the files you want to work with.',
                target: tour ? 'files-source' : undefined,
            },
            {
                title: 'Set up the result',
                body: action,
                target: tour
                    ? task === 'zip-extract'
                        ? 'files-source'
                        : 'files-settings'
                    : undefined,
            },
            { title: 'Review and download', body: use, target: tour ? 'files-result' : undefined },
        ],
        settings: settings?.map(([name, about]) => ({ name, about })) ?? [],
        tips: [
            'Source files and results stay on your device.',
            ...(task === 'zip-extract' || task === 'zip-browse'
                ? [
                      'Standard ZIP files can be browsed. Extraction supports stored and Deflate entries. Encrypted, unsafe and oversized entries stay unavailable.',
                  ]
                : []),
        ],
    };
}

export const tools: Partial<Record<ToolId, Guide>> = {
    zip: guide('zip-extract'),
    'file-organizer': guide('file-sizes'),
};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    FILE_TASK_IDS.map((task) => [task, guide(task)]),
);
