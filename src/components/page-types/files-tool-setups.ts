import {
    BinaryIcon,
    Copy01Icon,
    FileEditIcon,
    FileSearchIcon,
    FingerPrintIcon,
    FolderDetailsIcon,
    GitCompareIcon,
    PieChartIcon,
    SquareLock02Icon,
    SquareUnlock02Icon,
    Zip01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

export type FilesToolSetup = {
    icon: IconSvgElement;
    drop: { title: string; detail: string; action: string; limit: string; folder?: string };
    multiple: boolean;
    two?: boolean;
    work: string;
    secret?: string;
    filter?: boolean;
    guide: { steps: string[]; tip: string };
};

const LOCAL = 'Everything is read on this device. Nothing is uploaded.';

const FOLDER = {
    detail: LOCAL,
    action: 'Choose files',
    folder: 'Choose folder',
    limit: 'Up to 50,000 files',
};

export const FILES_TOOL_SETUPS: Record<string, FilesToolSetup> = {
    'zip-creator': {
        guide: {
            steps: [
                'Drop files or a whole folder, or use Choose files or Choose folder',
                'Set the Archive name, and turn Compress files off for photos and videos that are already compressed',
                'Check the list: each file shows its size in the ZIP and what it saved',
                'Download the ZIP, or the report and file list',
            ],
            tip: 'Folders keep their paths inside the ZIP. The ZIP is made on this device, up to 2 GB in all.',
        },
        icon: Zip01Icon,
        drop: {
            ...FOLDER,
            title: 'Drop the files or folder to put in a ZIP',
            limit: 'Up to 50,000 files and 2 GB in all',
        },
        multiple: true,
        work: 'Creating the ZIP',
        filter: true,
    },
    'file-size-analyzer': {
        guide: {
            steps: [
                'Drop a folder or files, or use Choose folder',
                'Read the biggest files first, with each one’s share of the total',
                'Filter results to find a name, type or folder',
                'Download the report or the file list as CSV',
            ],
            tip: 'Details shows the totals by type and by folder. Nothing is uploaded.',
        },
        icon: PieChartIcon,
        drop: { ...FOLDER, title: 'Drop a folder or files to measure' },
        multiple: true,
        work: 'Measuring',
        filter: true,
    },
    'batch-rename': {
        guide: {
            steps: [
                'Drop the files to rename, or choose a folder',
                'Write the Filename pattern with parts like {name}, {n}, {date}, {folder} and {dotext}',
                'Use Find in name and Replace with, and Find as a regular expression for patterns',
                'Pick a Letter case, a Start number and a Number width',
                'Download renamed copies as a ZIP once every row says Ready',
            ],
            tip: 'Your original files aren’t changed. Clashing or invalid names are flagged in the Status column.',
        },
        icon: FileEditIcon,
        drop: {
            ...FOLDER,
            title: 'Drop the files to rename',
            limit: 'Up to 50,000 files · renamed copies up to 2 GB',
        },
        multiple: true,
        work: 'Renaming',
        filter: true,
    },
    'duplicate-file-finder': {
        guide: {
            steps: [
                'Drop a folder or files',
                'Files of the same size are compared by their SHA-256 content hash',
                'Each group lists the copies, the first one is the one to keep',
                'Download the report or the duplicate list as CSV',
            ],
            tip: 'Names don’t matter: only identical contents count as duplicates.',
        },
        icon: Copy01Icon,
        drop: { ...FOLDER, title: 'Drop a folder to find duplicates in' },
        multiple: true,
        work: 'Comparing contents',
        filter: true,
    },
    'folder-overview': {
        guide: {
            steps: [
                'Drop a folder, or use Choose folder',
                'See each folder’s files, size and newest change',
                'Details shows the totals, the largest and newest files and the depth',
                'Download the report or the folder list as CSV',
            ],
            tip: 'Hidden system files are counted like any other file.',
        },
        icon: FolderDetailsIcon,
        drop: { ...FOLDER, title: 'Drop a folder' },
        multiple: true,
        work: 'Reading the folder',
        filter: true,
    },
    'archive-browser': {
        guide: {
            steps: [
                'Drop a ZIP, TAR, TAR.GZ or GZ file',
                'See every entry with its size, packed size and ratio, without extracting',
                'Details shows the format, method, encryption, comment and any warnings',
                'Download the entry list as TSV or CSV, or the report',
            ],
            tip: '7z and RAR files are named but can’t be opened in the browser.',
        },
        icon: Zip01Icon,
        drop: {
            title: 'Drop an archive',
            detail: 'See every entry and its size without extracting. Nothing is uploaded.',
            action: 'Choose file',
            limit: 'ZIP, TAR, TAR.GZ or GZ up to 4 GB',
        },
        multiple: false,
        work: 'Reading the archive',
        filter: true,
    },
    'file-inspector': {
        guide: {
            steps: [
                'Drop any file',
                'Read its real type from its bytes, its signature and how random its contents are',
                'Documents, programs, PDFs, images and archives get their own facts in Details',
                'Download the report as text or JSON',
            ],
            tip: 'A high randomness score usually means compressed or encrypted contents.',
        },
        icon: FileSearchIcon,
        drop: {
            title: 'Drop any file',
            detail: LOCAL,
            action: 'Choose file',
            limit: 'Any file up to 10 GB',
        },
        multiple: false,
        work: 'Inspecting',
    },
    'file-type-detector': {
        guide: {
            steps: [
                'Drop any file',
                'Its type is read from its first bytes, not from its name',
                'The status says whether the extension fits the contents',
                'Download the report as text or JSON',
            ],
            tip: 'A mismatch can mean a renamed file, or one that pretends to be something else.',
        },
        icon: FileSearchIcon,
        drop: {
            title: 'Drop any file',
            detail: 'Its type is read from its bytes, not its name. Nothing is uploaded.',
            action: 'Choose file',
            limit: 'Any file up to 10 GB',
        },
        multiple: false,
        work: 'Reading the file',
    },
    'file-compare': {
        guide: {
            steps: [
                'Drop two files, or choose one and then the second',
                'They’re compared byte by byte on this device',
                'Each range that differs shows its offset and the bytes on both sides',
                'Download the report as text or JSON',
            ],
            tip: 'Up to 500 differing ranges are counted; the first 200 are listed.',
        },
        icon: GitCompareIcon,
        drop: {
            title: 'Drop the two files to compare',
            detail: 'They’re compared byte by byte on this device.',
            action: 'Choose files',
            limit: 'Two files up to 10 GB each',
        },
        multiple: true,
        two: true,
        work: 'Comparing',
    },
    'file-checksum': {
        guide: {
            steps: [
                'Drop the file to check',
                'Pick the Algorithm: SHA-256, SHA-384, SHA-512, SHA-1 or MD5',
                'Paste the Expected digest from the download page to see whether it matches',
                'Download a checksum file like name.sha256, or the report',
            ],
            tip: 'A sha256sum line or a base64 digest can be pasted as it is.',
        },
        icon: FingerPrintIcon,
        drop: {
            title: 'Drop the file to check',
            detail: 'It’s hashed on this device in parts. Nothing is uploaded.',
            action: 'Choose file',
            limit: 'Any file up to 10 GB',
        },
        multiple: false,
        work: 'Hashing',
    },
    'encrypt-file': {
        guide: {
            steps: [
                'Drop the file to encrypt',
                'Type a Password: it is never saved, and shared only if you turn on Include secrets',
                'Pick the Format: AES-256-GCM, or OpenSSL (AES-256-CBC) to open it with openssl',
                'Download the .enc file',
            ],
            tip: 'Keep the password: without it the file can’t be opened again.',
        },
        icon: SquareLock02Icon,
        drop: {
            title: 'Drop the file to encrypt',
            detail: 'It’s locked with your password on this device.',
            action: 'Choose file',
            limit: 'Up to 1 GB',
        },
        multiple: false,
        work: 'Encrypting',
        secret: 'password',
    },
    'decrypt-file': {
        guide: {
            steps: [
                'Drop a file made by Encrypt file, Encrypt text or openssl enc -aes-256-cbc -pbkdf2',
                'Type the Password it was encrypted with',
                'Download the decrypted file, named after the original',
            ],
            tip: 'A wrong password and a changed file give the same error, on purpose.',
        },
        icon: SquareUnlock02Icon,
        drop: {
            title: 'Drop the encrypted file',
            detail: 'From Encrypt file, Encrypt text or OpenSSL. It’s opened on this device.',
            action: 'Choose file',
            limit: 'Up to 1 GB',
        },
        multiple: false,
        work: 'Decrypting',
        secret: 'password',
    },
    'hex-viewer': {
        guide: {
            steps: [
                'Drop any file',
                'Find bytes in hex or text, then use Previous and Next to move between hits',
                'Type an offset in Go to, or page through with Previous page and Next page',
                'Position reads the bytes at the cursor as numbers, dates and text, in either byte order',
                'Download this page as a hex dump or as raw bytes',
            ],
            tip: 'Files are read a page at a time, so even very large files open instantly.',
        },
        icon: BinaryIcon,
        drop: {
            title: 'Drop any file',
            detail: 'See its bytes as hex and text. Nothing is uploaded.',
            action: 'Choose file',
            limit: 'Any file up to 10 GB',
        },
        multiple: false,
        work: 'Reading bytes',
    },
};
