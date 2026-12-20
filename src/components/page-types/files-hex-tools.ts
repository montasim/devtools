import type { WorkPlan } from '@/hooks/use-work-progress';
import { FILE_LIMITS } from '@/lib/file-limits';

type Message = { title: string; detail: string; action?: string };

export type FilesHexTool = {
    file: { name: string; detail: string };
    paneTitle: string;
    lines: string[];
    verdict: { tone: 'success' | 'warning' | 'neutral'; text: string };
    note: string;
    section: { title: string; facts: [string, string][] };
    downloads: string[];
    states: {
        drop: { title: string; detail: string; action: string; limit: string };
        work: WorkPlan;
        error: Message;
        warning: Message;
    };
};

const ANY_FILE = {
    title: 'Drop any file',
    detail: 'It’s read on this device. Nothing is uploaded.',
    action: 'Choose file',
    limit: FILE_LIMITS.any,
};

const LARGE = {
    title: 'Large file',
    detail: 'Over 50 MB. Reading it can take a little while on this device.',
};

export const FILES_HEX_TOOLS: Record<string, FilesHexTool> = {
    'file-inspector': {
        file: { name: 'report.docx', detail: '48 KB' },
        paneTitle: 'Inside the file',
        lines: [
            'Container   ZIP (Office Open XML)',
            'Parts       14',
            'word/document.xml     31 KB',
            'word/media/image1.png 12 KB',
            'docProps/core.xml     1 KB  · author, dates',
            'Macros      none',
        ],
        verdict: { tone: 'success', text: 'No macros or embedded programs' },
        note: 'Read on this device',
        section: {
            title: 'File',
            facts: [
                ['Type', 'Word document'],
                ['Signature', '50 4B 03 04'],
                ['Author', 'Ana Silva'],
                ['Created', '3 Mar 2027'],
            ],
        },
        downloads: ['Report (.txt)', 'Report (.json)'],
        states: {
            drop: { ...ANY_FILE, limit: FILE_LIMITS.inspect },
            work: {
                title: 'Inspecting',
                steps: [
                    { label: 'Read the file', seconds: 1, total: 48, unit: 'KB' },
                    { label: 'List the parts', seconds: 0.5 },
                ],
            },
            error: {
                title: 'Empty file',
                detail: 'The file has 0 bytes, so there’s nothing to inspect.',
                action: 'Choose another',
            },
            warning: LARGE,
        },
    },
    'file-type-detector': {
        file: { name: 'download', detail: '2.3 MB · no extension' },
        paneTitle: 'Detected type',
        lines: [
            'Type        PNG image',
            'MIME        image/png',
            'Extension   .png',
            'Signature   89 50 4E 47 0D 0A 1A 0A',
            'Dimensions  1920 × 1080',
        ],
        verdict: { tone: 'neutral', text: 'The name has no extension: rename it to .png' },
        note: 'Matched by the first 8 bytes',
        section: {
            title: 'Match',
            facts: [
                ['Confidence', 'Certain'],
                ['Checked', 'Magic bytes'],
                ['Other matches', 'None'],
            ],
        },
        downloads: ['Report (.txt)'],
        states: {
            drop: ANY_FILE,
            work: {
                title: 'Detecting the type',
                steps: [{ label: 'Read the first bytes', seconds: 0.5 }],
            },
            error: {
                title: 'Unknown type',
                detail: 'The first bytes don’t match a known signature. It may be plain data or text.',
                action: 'Choose another',
            },
            warning: {
                title: 'The extension doesn’t match',
                detail: 'The name says .jpg but the bytes are a PNG image.',
            },
        },
    },
    'file-compare': {
        file: { name: 'firmware-1.2.bin · 1.3.bin', detail: '512 KB each' },
        paneTitle: 'Differences',
        lines: [
            'Offset     1.2.bin      1.3.bin',
            '0x0018     C0 34 40 00  D8 34 40 00',
            '0x1A40     01           02',
            '0x7F00     00 00 00 00  4E 6F 72 74',
        ],
        verdict: { tone: 'warning', text: '3 ranges differ · 9 bytes' },
        note: 'Same size · SHA-256 differs',
        section: {
            title: 'Files',
            facts: [
                ['Same bytes', '99.998%'],
                ['First difference', '0x0018'],
                ['Last difference', '0x7F03'],
            ],
        },
        downloads: ['Differences (.txt)', 'Differences (.csv)'],
        states: {
            drop: {
                title: 'Drop two files',
                detail: 'Compared byte by byte on this device. Nothing is uploaded.',
                action: 'Choose files',
                limit: FILE_LIMITS.anyEach,
            },
            work: {
                title: 'Comparing',
                steps: [{ label: 'Compare the bytes', seconds: 2, total: 512, unit: 'KB' }],
            },
            error: {
                title: 'Only one file',
                detail: 'Drop the second file to compare them.',
                action: 'Choose the second file',
            },
            warning: {
                title: 'Different sizes',
                detail: 'The files differ in length, so everything after the shorter one’s end differs.',
            },
        },
    },
    'encrypt-file': {
        file: { name: 'tax-return.pdf', detail: '1.4 MB' },
        paneTitle: 'Encrypted file',
        lines: [
            'Output      tax-return.pdf.enc',
            'Size        1.4 MB',
            'Cipher      AES-256-GCM',
            'Key         PBKDF2-SHA256, 600,000 rounds',
            'Salt, IV    new for this file',
        ],
        verdict: { tone: 'success', text: 'Encrypted on this device' },
        note: 'The password is never saved or shared',
        section: {
            title: 'Output',
            facts: [
                ['Original', 'tax-return.pdf'],
                ['Added', '28 bytes · salt, IV, tag'],
            ],
        },
        downloads: ['Encrypted file (.enc)'],
        states: {
            drop: {
                title: 'Drop a file to encrypt',
                detail: 'It’s encrypted on this device with your password. Nothing is uploaded.',
                action: 'Choose file',
                limit: FILE_LIMITS.encrypt,
            },
            work: {
                title: 'Encrypting',
                steps: [
                    { label: 'Derive the key', seconds: 1 },
                    { label: 'Encrypt the file', seconds: 2, total: 1.4, unit: 'MB' },
                ],
            },
            error: {
                title: 'Empty file',
                detail: 'The file has 0 bytes, so there’s nothing to encrypt.',
                action: 'Choose another',
            },
            warning: LARGE,
        },
    },
    'decrypt-file': {
        file: { name: 'tax-return.pdf.enc', detail: '1.4 MB' },
        paneTitle: 'Decrypted file',
        lines: [
            'Output      tax-return.pdf',
            'Size        1.4 MB',
            'Type        PDF document',
            'Check       authentication tag matches',
        ],
        verdict: { tone: 'success', text: 'Decrypted · the file wasn’t changed' },
        note: 'The password is never saved or shared',
        section: {
            title: 'Output',
            facts: [
                ['Cipher', 'AES-256-GCM'],
                ['Key', 'PBKDF2-SHA256'],
            ],
        },
        downloads: ['Decrypted file'],
        states: {
            drop: {
                title: 'Drop an encrypted file',
                detail: 'A .enc file made by Encrypt file. It’s decrypted on this device.',
                action: 'Choose file',
                limit: FILE_LIMITS.encrypt,
            },
            work: {
                title: 'Decrypting',
                steps: [
                    { label: 'Derive the key', seconds: 1 },
                    { label: 'Decrypt and check', seconds: 2, total: 1.4, unit: 'MB' },
                ],
            },
            error: {
                title: 'Wrong password or changed file',
                detail: 'The authentication tag doesn’t match. Check the password and try again.',
                action: 'Try again',
            },
            warning: LARGE,
        },
    },
};
