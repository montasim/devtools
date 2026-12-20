import type { ToolValue } from '@/hooks/use-tool-values';
import type { WorkPlan } from '@/hooks/use-work-progress';
import { FILE_LIMITS } from '@/lib/file-limits';
import { markCount, type PhotoLook } from '@/lib/photo-look';
import type { HistorySeed } from '@/lib/tool-history';

type Setting = (key: string) => ToolValue | undefined;

export type PhotoEditorTool = {
    status: string | ((setting: Setting) => string);
    drop?: { title: string; detail: string; limit?: string };
    work?: WorkPlan;
    history?: HistorySeed[];
    result: string;
    look?: PhotoLook;
    text?: string[];
    textTitle?: string;
};

export const PHOTO_EDITOR_TOOLS: Record<string, PhotoEditorTool> = {
    'remove-background': {
        drop: {
            title: 'Drop a photo to remove its background',
            detail: 'The subject is cut out on this device. JPG, PNG, WebP or HEIC.',
        },
        work: {
            title: 'Removing the background',
            steps: [
                { label: 'Download the cut-out model', seconds: 3.5, total: 44, unit: 'MB' },
                { label: 'Find the subject', seconds: 2 },
                { label: 'Cut it out', seconds: 1 },
            ],
        },
        history: [
            { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 30 },
            { label: 'Remove background', kind: 'ai', minutesAgo: 29 },
            { label: 'Download PNG', kind: 'export', minutesAgo: 27 },
        ],
        status: 'Background removed · transparent PNG',
        result: '1290 × 2796 · 2.4 MB',
        look: { ai: 'Remove background' },
    },
    'portrait-background-blur': {
        status: (setting) =>
            `Background blur ${String(setting('blur'))} px · subject depth ${String(setting('focus'))}%`,
        result: '1290 × 2796 · 3.4 MB',
        drop: {
            title: 'Drop a portrait',
            detail: 'The person stays sharp and the background is blurred on this device.',
        },
        work: {
            title: 'Blurring the background',
            steps: [
                { label: 'Download the depth model', seconds: 3, total: 26, unit: 'MB' },
                { label: 'Find the person', seconds: 2 },
                { label: 'Blur the background', seconds: 1 },
            ],
        },
        history: [
            { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 40 },
            { label: 'Blur the background', kind: 'ai', minutesAgo: 39 },
            { label: 'Subject depth 50%', kind: 'setting', minutesAgo: 35 },
        ],
    },
    'upscale-image': {
        drop: {
            title: 'Drop an image to upscale',
            detail: 'Doubles the width and height on this device. JPG, PNG or WebP.',
        },
        work: {
            title: 'Upscaling 2×',
            steps: [
                { label: 'Download the upscaling model', seconds: 3, total: 18, unit: 'MB' },
                { label: 'Upscale in parts', seconds: 6, total: 12, unit: 'parts' },
                { label: 'Join the parts', seconds: 1 },
            ],
        },
        history: [
            { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 52 },
            { label: 'Upscale 2× · 2580 × 5592', kind: 'ai', minutesAgo: 50 },
        ],
        status: 'Result 2580 × 5592 px · 2×',
        result: '2580 × 5592 · 9.8 MB',
    },
    'image-to-text': {
        drop: {
            title: 'Drop an image with text',
            detail: 'Photos, scans and screenshots. The text is read on this device.',
        },
        work: {
            title: 'Reading the text',
            steps: [
                { label: 'Download the text model', seconds: 3, total: 12, unit: 'MB' },
                { label: 'Find the lines', seconds: 1.5 },
                { label: 'Read 4 lines', seconds: 2 },
            ],
        },
        history: [
            { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 15 },
            { label: 'Read text · 4 lines', kind: 'ai', minutesAgo: 14 },
            { label: 'Download TXT', kind: 'export', minutesAgo: 12 },
        ],
        status: '4 lines found · English',
        result: '4 lines · 18 words',
        text: [
            'Northwind Café',
            'Flat white      3.40',
            'Almond croissant 2.90',
            'Total           6.30',
        ],
    },
    'qr-code-scanner': {
        status: '1 QR code found · URL',
        textTitle: 'Decoded',
        result: 'QR · version 2 · error correction M',
        text: ['https://example.com/menu'],
    },

    'exif-viewer': {
        status: '24 fields · GPS location included',
        textTitle: 'Metadata',
        result: 'Read only · nothing changed',
        text: [
            'Camera      iPhone 15 Pro',
            'Taken       14 Dec 2026, 09:41',
            'Exposure    1/120 s · f/1.8 · ISO 80',
            'Location    48.2082, 16.3738',
            'Software    iOS 19.2',
        ],
    },

    'blur-and-redact': {
        drop: {
            title: 'Drop a photo to redact',
            detail: 'Find faces or drag boxes over what to hide. Nothing leaves this device.',
            limit: FILE_LIMITS.redact,
        },
        history: [
            { label: 'Open IMG_0160.png', kind: 'open', minutesAgo: 25 },
            { label: 'Find faces · 1 found', kind: 'ai', minutesAgo: 24 },
            { label: 'Download PNG', kind: 'export', minutesAgo: 18 },
        ],
        work: {
            title: 'Finding faces',
            steps: [
                { label: 'Download the face model', seconds: 3.5, total: 2, unit: 'MB' },
                { label: 'Find faces', seconds: 2 },
                { label: 'Mark 1 face', seconds: 1 },
            ],
        },
        status: (setting) => {
            const areas = 1 + markCount(setting('regions'));
            return `${areas} ${areas === 1 ? 'area' : 'areas'} ${setting('mode') === 'Blur' ? 'blurred' : 'blacked out'}`;
        },
        result: '1290 × 2796 · 3.0 MB',
    },
};
