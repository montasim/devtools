import { FileImageIcon, Gif01Icon, Image01Icon, Pdf01Icon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { FILE_LIMITS } from '@/lib/file-limits';

export type ImageToolSetup = {
    icon: IconSvgElement;
    drop: { title: string; detail: string; action: string; limit: string };
    accept: string;
    most: number;
    least: number;
    ordered: boolean;
    marks?: 'areas' | 'area' | 'strokes' | 'pick';
    markOn: 'result' | 'original';
    work: string;
    guide: { steps: string[]; tip: string };
};

const PICTURES = 'image/*,.heic,.heif,.avif,.svg';
const LOCAL = 'It stays on this device.';

const ONE = new Set([
    'photo-editor',
    'screenshot-studio',
    'edit-image',
    'image-cropper',
    'blur-and-redact',
    'pixelate-area',
    'image-watermark-remover',
    'image-color-extractor',
    'image-to-text',
    'image-to-ascii-art',
    'image-to-base64',
    'exif-viewer',
    'favicon-generator',
    'image-to-ico',
    'app-icon-generator',
    'gif-frame-extractor',
    'extract-pdf-images',
    'pdf-to-images',
]);

const ORDERED: Record<string, string> = {
    'image-combiner': 'Drop the images to join',
    'stitch-screenshots': 'Drop the screenshots to stack',
    'stitch-images-side-by-side': 'Drop the images to put side by side',
    'gif-maker': 'Drop the frames of the GIF',
    'images-to-pdf': 'Drop the images for the PDF',
    'contact-sheet': 'Drop the images for the sheet',
    'sprite-sheet-generator': 'Drop the images for the sprite sheet',
};

const LEAST_TWO = new Set([
    'image-compare',
    'image-combiner',
    'stitch-screenshots',
    'stitch-images-side-by-side',
    'gif-maker',
]);

const MARKS: Record<string, ImageToolSetup['marks']> = {
    'photo-editor': 'area',
    'image-cropper': 'area',
    'edit-image': 'area',
    'screenshot-studio': 'areas',
    'blur-and-redact': 'areas',
    'pixelate-area': 'areas',
    'image-watermark-remover': 'strokes',
    'image-color-extractor': 'pick',
    'remove-solid-background': 'pick',
};

const MARK_ON_ORIGINAL = new Set([
    'photo-editor',
    'image-cropper',
    'edit-image',
    'screenshot-studio',
    'remove-solid-background',
]);

const MARK_STEPS: Record<string, string> = {
    area: 'Open Choose area and drag over the part to keep. Drag the area to move it, or its corner to resize it',
    areas: 'Drag over each area on the picture. Drag an area to move it, or its corner to resize it',
    strokes: 'Paint over the mark. It is rebuilt when you let go',
    pick: 'Click the picture to pick a color from it',
};

const KINDS: [RegExp, string, string][] = [
    [/^jpg-to-/, 'JPG images', 'image/jpeg'],
    [/^png-to-/, 'PNG images', 'image/png'],
    [/^webp-to-/, 'WebP images', 'image/webp'],
    [/^avif-to-/, 'AVIF images', 'image/avif,.avif'],
    [/^heic-to-/, 'HEIC photos', '.heic,.heif,image/heic,image/heif'],
    [/^bmp-to-/, 'BMP images', 'image/bmp'],
    [/^gif-to-/, 'GIF images', 'image/gif'],
    [/^svg-to-/, 'SVG files', 'image/svg+xml,.svg'],
];

const TIPS: Record<string, string> = {
    'blur-and-redact':
        'Solid black is the safest: blurred or pixelated text can sometimes be worked out.',
    'image-watermark-remover':
        'Use it only on images you own or may edit. It rebuilds the painted part from what is around it, so small marks on plain or textured areas come out best.',
    'exif-viewer':
        'Location details say where a photo was taken. Download has a copy without metadata.',
    'image-to-text': 'The reader knows English. Straight, sharp pictures read best.',
    'images-to-pdf':
        'Each image becomes one page. PNG, GIF and BMP images keep every pixel; photos are stored as JPEG.',
    'image-viewer':
        'Find objects outlines and names what is in the picture. Names can be wrong, so read them first.',
    'photo-editor':
        'Object action finds what is in the photo. Tick the objects to keep or crop to in the side panel.',
    'upscale-image': 'It works in parts on this device, and larger images can take minutes.',
    'gif-to-png': 'The first frame is saved. GIF frame extractor saves every frame.',
};

function titleFor(id: string, most: number) {
    const kind = KINDS.find(([pattern]) => pattern.test(id));
    if (kind) return `Drop ${kind[1]}`;
    if (id === 'image-compare') return 'Drop the two images to compare';
    if (id === 'gif-frame-extractor') return 'Drop an animated GIF';
    if (id === 'extract-pdf-images' || id === 'pdf-to-images') return 'Drop a PDF';
    return ORDERED[id] ?? (most === 1 ? 'Drop an image' : 'Drop one or more images');
}

export function imageToolSetup(id: string): ImageToolSetup {
    const most = ONE.has(id) ? 1 : id === 'image-compare' ? 2 : 100;
    const pdf = id === 'extract-pdf-images' || id === 'pdf-to-images';
    const gif = id === 'gif-frame-extractor';
    const marks = MARKS[id];
    const title = titleFor(id, most);
    const kind = KINDS.find(([pattern]) => pattern.test(id));
    const accept = kind?.[2] ?? (pdf ? 'application/pdf,.pdf' : gif ? 'image/gif' : PICTURES);
    return {
        icon: pdf ? Pdf01Icon : gif ? Gif01Icon : most > 1 ? FileImageIcon : Image01Icon,
        drop: {
            title,
            detail:
                pdf || gif || kind
                    ? `${most > 1 ? 'They stay' : 'It stays'} on this device.`
                    : `JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC. ${LOCAL}`,
            action: pdf
                ? 'Choose PDF'
                : gif
                  ? 'Choose GIF'
                  : kind
                    ? `Choose ${kind[1]}`
                    : most > 1
                      ? 'Choose images'
                      : 'Choose image',
            limit: pdf
                ? id === 'pdf-to-images'
                    ? FILE_LIMITS.pdf
                    : FILE_LIMITS.pdfExtract
                : id === 'image-to-base64'
                  ? 'Up to 20 MB'
                  : most > 2
                    ? 'Up to 100 images, 100 megapixels each'
                    : 'Up to 100 megapixels',
        },
        accept,
        most,
        least: LEAST_TWO.has(id) ? 2 : 1,
        ordered: id in ORDERED,
        marks,
        markOn: MARK_ON_ORIGINAL.has(id) ? 'original' : 'result',
        work: pdf ? 'Reading the PDF' : most > 1 ? 'Working on the images' : 'Working on the image',
        guide: {
            steps: [
                `${title}, choose from your device, or paste with Ctrl+V`,
                ...(marks ? [MARK_STEPS[marks] ?? ''] : []),
                ...(id in ORDERED
                    ? ['Put the images in order with the arrows in the side panel']
                    : []),
                'Change the settings: the result updates as you go',
                'Download the result. Download options has the other formats',
            ],
            tip: TIPS[id] ?? 'Everything runs on this device. Nothing is uploaded.',
        },
    };
}

console.assert(
    imageToolSetup('image-compare').least === 2 &&
        imageToolSetup('batch-resize').most === 100 &&
        imageToolSetup('jpg-to-png').drop.title === 'Drop JPG images',
    'each image tool says what it takes',
);
