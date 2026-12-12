import { numberField, type DesignValues, type Field } from '@/features/design/specs';
import type { OutputType } from './image';

const labels = {
    'photo-editor': 'Photo Editor',
    'screenshot-studio': 'Screenshot Studio',
    crop: 'Image Cropper',
    rotate: 'Image Rotator',
    optimize: 'Image Optimizer',
    'batch-resize': 'Batch Resize',
    'batch-convert': 'Batch Converter',
    'batch-compress': 'Batch Compressor',
    'pixelate-region': 'Image Pixelate',
    split: 'Image Splitter',
    combine: 'Image Combiner',
    dimensions: 'Image Dimensions',
    compare: 'Image Compare',
    watermark: 'Image Watermark',
    filters: 'Image Filters',
    effects: 'Image Effects',
    grayscale: 'Grayscale Image',
    sepia: 'Sepia Filter',
    invert: 'Invert Colors',
    duotone: 'Duotone Effect',
    posterize: 'Posterize Image',
    threshold: 'Black & White Threshold',
    emboss: 'Emboss Effect',
    edges: 'Edge Detection',
    sketch: 'Photo to Pencil Sketch',
    halftone: 'Halftone Generator',
    pixelate: 'Pixelate Image',
    colorize: 'Colorize Image',
    vignette: 'Vignette',
    grain: 'Film Grain',
    blur: 'Blur Image',
    sharpen: 'Sharpen Image',
    'portrait-blur': 'Portrait Background Blur',
    upscale: 'Upscale Image 2×',
    ocr: 'Image to Text (OCR)',
    gamma: 'Gamma Correction',
    hue: 'Hue Shift',
    solarize: 'Solarize',
    viewer: 'Image Viewer',
    'batch-transform': 'Rotate, Flip & Crop (Batch)',
    flip: 'Image Flipper',
    'batch-rotate': 'Batch Rotate',
    'batch-crop': 'Batch Crop to Ratio',
    frame: 'Add Border & Frame',
    rounded: 'Rounded Corners',
    circle: 'Circle Crop',
    'stitch-vertical': 'Stitch Screenshots (Vertical)',
    'stitch-horizontal': 'Stitch Images (Side by Side)',
    'browser-frame': 'Browser Mockup',
    'macos-frame': 'macOS Window Frame',
    'windows-frame': 'Windows Window Frame',
    'phone-frame': 'Phone Mockup',
    'laptop-frame': 'Laptop Mockup',
    'jpg-to-png': 'JPG to PNG',
    'png-to-jpg': 'PNG to JPG',
    'jpg-to-webp': 'JPG to WebP',
    'png-to-webp': 'PNG to WebP',
    'webp-to-jpg': 'WebP to JPG',
    'webp-to-png': 'WebP to PNG',
    'avif-to-jpg': 'AVIF to JPG',
    'avif-to-png': 'AVIF to PNG',
    'bmp-to-png': 'BMP to PNG',
    'gif-to-png': 'GIF to PNG',
    'gif-maker': 'GIF Maker',
    ico: 'Image to ICO',
    'app-icons': 'App Icon Generator',
    cutout: 'Remove Background',
    'remove-background': 'Remove Solid Background',
    'remove-white': 'Remove White Background',
    signature: 'Signature Extractor',
    'green-screen': 'Green Screen Remover',
    'add-text': 'Add Text to Image',
    'extract-images': 'Extract PDF Images',
    'gif-frames': 'GIF Frame Extractor',
    webcam: 'Webcam Photo',
} as const;

export type ImageWorkflow = keyof typeof labels;
export const AUTOMATIC_IMAGE_TASKS: readonly ImageWorkflow[] = [
    'photo-editor',
    'screenshot-studio',
    'crop',
    'rotate',
    'flip',
    'pixelate-region',
    'dimensions',
    'compare',
    'filters',
    'effects',
    'frame',
    'rounded',
    'circle',
    'browser-frame',
    'macos-frame',
    'windows-frame',
    'phone-frame',
    'laptop-frame',
    'remove-background',
    'remove-white',
    'signature',
    'green-screen',
    'add-text',
    'optimize',
];
export type ImageWorkflowTask = `image-workflow-${ImageWorkflow}`;
export const IMAGE_WORKFLOWS = Object.keys(labels) as ImageWorkflow[];
export const IMAGE_WORKFLOW_TASKS = IMAGE_WORKFLOWS.map(
    (slug) => `image-workflow-${slug}` as const,
);
export const imageWorkflowSlug = (task: ImageWorkflowTask) => task.slice(15) as ImageWorkflow;
export const isImageWorkflow = (task: string): task is ImageWorkflowTask =>
    task.startsWith('image-workflow-') && Object.hasOwn(labels, task.slice(15));

const n = numberField;
const c = (
    key: string,
    label: string,
    initial: string,
    choices: readonly string[],
): Extract<Field, { kind: 'choice' }> => ({
    kind: 'choice',
    key,
    label,
    initial,
    choices,
});
const h = (key: string, label: string, initial: string): Field => ({
    kind: 'color',
    key,
    label,
    initial,
});
const t = (key: string, label: string, initial = ''): Field => ({
    kind: 'text',
    key,
    label,
    initial,
    max: 140,
});
const yes = (key: string, label: string, initial = 'Off') => c(key, label, initial, ['Off', 'On']);
export const EXACT_CROP = 'Exact size';
const crop = c('ratio', 'Aspect ratio', 'Original', [
    'Original',
    '1:1',
    '4:5',
    '3:2',
    '4:3',
    '16:9',
    '9:16',
]);
// The Photo editor and the Crop tool also crop to an exact pixel rectangle
const exactCropChoice = { ...crop, choices: [...crop.choices, EXACT_CROP] };
// Exact size: the crop rectangle in pixels (0 width or height = to the image's edge)
const exactCrop = [
    n('cropLeft', 'Left (px)', 0, 0, 20000),
    n('cropTop', 'Top (px)', 0, 0, 20000),
    n('cropWidth', 'Width (px)', 0, 0, 20000),
    n('cropHeight', 'Height (px)', 0, 0, 20000),
];
const offset = [n('anchorX', 'Horizontal focus (%)', 50), n('anchorY', 'Vertical focus (%)', 50)];
const turn = [
    n('angle', 'Rotation (°)', 0, -180, 180),
    yes('flipX', 'Mirror horizontally'),
    yes('flipY', 'Mirror vertically'),
];
// Rotate tools start with a quarter turn, like Flip starts mirrored: the default already does the job.
const quarterTurn = [n('angle', 'Rotation (°)', 90, -180, 180), ...turn.slice(1)];
const color = h('color', 'Color', '#ffffff');
const strength = n('strength', 'Strength (%)', 65);
// Named conversions do the whole job by default; the slider still softens them.
const full = n('strength', 'Strength (%)', 100);
const size = n('block', 'Block size (px)', 12, 2, 96);
const radius = n('radius', 'Corner radius (px)', 28, 0, 512);
const padding = n('padding', 'Padding (px)', 40, 0, 300);
const bg = h('background', 'Background', '#eef2ff');
const border = n('border', 'Border width (px)', 0, 0, 60);
const shadow = n('shadow', 'Shadow (px)', 20, 0, 72);
const text = [
    t('text', 'Text'),
    c('font', 'Font', 'system-ui', ['system-ui', 'serif', 'monospace']),
    n('fontSize', 'Font size (px)', 36, 8, 256),
    color,
    h('outline', 'Outline color', '#172033'),
    n('outlineWidth', 'Outline width (px)', 2, 0, 20),
    ...offset,
    n('opacity', 'Opacity (%)', 100),
];
const watermark = [
    t('text', 'Watermark text', 'Watermark'),
    n('fontSize', 'Font size (px)', 28, 8, 256),
    color,
    n('opacity', 'Opacity (%)', 45),
    ...offset,
    yes('repeat', 'Repeat across image'),
];
const frame = [padding, radius, border, h('borderColor', 'Border color', '#ffffff'), shadow, bg];
const title = [t('title', 'Window title', 'Preview'), t('address', 'Address', 'example.com')];
const composition = [n('gap', 'Gap (px)', 0, 0, 100), bg];
const target = c('format', 'Output format', 'WebP', ['PNG', 'JPEG', 'WebP', 'AVIF']);
const quality = n('quality', 'Quality (%)', 82, 1, 100);
const dimensions = [
    n('width', 'Width (px, 0 = auto)', 1200, 0, 8192),
    n('height', 'Height (px, 0 = auto)', 0, 0, 8192),
    yes('lock', 'Keep aspect ratio', 'On'),
];
const keying = [
    n('tolerance', 'Tolerance', 40, 0, 255),
    n('softness', 'Edge softness', 35, 0, 128),
];
const effectFields = {
    grayscale: [full],
    sepia: [full],
    invert: [full],
    duotone: [h('dark', 'Shadow color', '#26134e'), h('light', 'Highlight color', '#fbbf24')],
    posterize: [n('levels', 'Color levels', 4, 2, 32)],
    threshold: [n('cutoff', 'Cutoff', 128, 0, 255)],
    emboss: [strength],
    edges: [strength],
    sketch: [strength],
    halftone: [size, h('ink', 'Ink color', '#172033')],
    pixelate: [size],
    colorize: [h('color', 'Tint color', '#c05bfb'), strength],
    vignette: [strength],
    grain: [strength, n('seed', 'Seed', 19, 0, 99999)],
    blur: [n('blur', 'Blur radius (px)', 6, 0, 50)],
    sharpen: [strength],
    gamma: [n('gamma', 'Gamma', 1.4, 0.1, 4, 0.1)],
    hue: [n('hue', 'Hue rotation (°)', 70, -180, 180)],
    solarize: [n('cutoff', 'Cutoff', 128, 0, 255)],
    contrast: [strength],
    saturation: [strength],
} satisfies Record<string, readonly Field[]>;
export type Effect = keyof typeof effectFields;
export const effects = Object.keys(effectFields) as Effect[];
const looks = c('look', 'Look', 'Noir', [
    'Original',
    'Noir',
    'Warm',
    'Matte',
    'Cool',
    'Vintage',
    'Punch',
]);
const retouch = [
    n('brightness', 'Brightness (%)', 100, 0, 200),
    n('contrast', 'Contrast (%)', 100, 0, 200),
    n('saturation', 'Saturation (%)', 100, 0, 250),
];
const layers = [
    n('layerSize', 'Overlay width (%)', 32, 5, 100),
    n('layerOpacity', 'Overlay opacity (%)', 80),
    n('layerX', 'Overlay X (%)', 80),
    n('layerY', 'Overlay Y (%)', 80),
];
const extraFields: Partial<Record<ImageWorkflow, readonly Field[]>> = {
    'photo-editor': [
        exactCropChoice,
        ...exactCrop,
        ...offset,
        ...turn,
        ...retouch,
        { ...looks, initial: 'Original' },
        ...layers,
        ...text.filter((field) => !offset.includes(field)),
    ],
    'screenshot-studio': [
        ...frame,
        c('frame', 'Window style', 'Browser', ['Plain', 'Browser', 'macOS', 'Windows']),
        ...title,
        ...text,
        n('markerSize', 'Marker width (px)', 4, 1, 20),
        h('markerColor', 'Marker color', '#ff3b63'),
    ],
    crop: [exactCropChoice, ...exactCrop, ...offset],
    rotate: quarterTurn,
    flip: [yes('flipX', 'Mirror horizontally', 'On'), yes('flipY', 'Mirror vertically')],
    optimize: [],
    'batch-resize': [...dimensions, target, quality],
    'batch-convert': [target, quality],
    'batch-compress': [target, quality],
    'pixelate-region': [size],
    split: [n('columns', 'Columns', 3, 1, 12), n('rows', 'Rows', 3, 1, 12)],
    combine: [
        c('direction', 'Direction', 'Horizontal', ['Horizontal', 'Vertical']),
        ...composition,
    ],
    compare: [
        c('mode', 'View', 'Slider', ['Slider', 'Difference']),
        n('position', 'Reveal (%)', 50),
    ],
    watermark,
    filters: [looks],
    effects: [c('effect', 'Effect', 'duotone', effects)],
    'batch-transform': [crop, ...offset, ...turn, ...frame],
    'batch-rotate': quarterTurn,
    'batch-crop': [crop, ...offset],
    frame,
    rounded: [radius],
    circle: offset,
    'stitch-vertical': composition,
    'stitch-horizontal': composition,
    'browser-frame': [...frame, ...title],
    'macos-frame': [...frame, title[0]],
    'windows-frame': [...frame, title[0]],
    'phone-frame': [padding, bg, c('device', 'Device color', 'Dark', ['Dark', 'Light'])],
    'laptop-frame': [padding, bg, c('device', 'Device color', 'Dark', ['Dark', 'Light'])],
    'gif-maker': [
        n('width', 'GIF width (px)', 480, 32, 1024),
        n('delay', 'Frame delay (ms)', 150, 20, 5000, 10),
        yes('loop', 'Loop animation', 'On'),
        bg,
    ],
    'portrait-blur': [
        n('blur', 'Background blur (px)', 14, 2, 40),
        n('focus', 'Subject depth (%)', 50, 5, 95),
    ],
    'remove-background': [
        h('key', 'Background color', '#ffffff'),
        ...keying,
        yes('sample', 'Use top-left pixel'),
    ],
    'remove-white': keying,
    signature: [
        n('cutoff', 'Paper brightness cutoff', 210, 10, 255),
        h('ink', 'Ink color', '#161616'),
    ],
    'green-screen': [
        c('screen', 'Screen color', 'Green', ['Green', 'Blue']),
        ...keying,
        n('spill', 'Spill suppression (%)', 75),
    ],
    'add-text': text,
    webcam: [n('delay', 'Countdown (seconds)', 3, 0, 10), yes('flipX', 'Mirror photo')],
};
export type ImageGroup =
    | 'Edit and inspect'
    | 'Effects'
    | 'Arrange and frame'
    | 'Batch and convert'
    | 'Animation and icons';
const edit = [
    'photo-editor',
    'crop',
    'rotate',
    'flip',
    'viewer',
    'dimensions',
    'compare',
    'pixelate-region',
    'add-text',
    'watermark',
    'ocr',
    'upscale',
    'cutout',
    'remove-background',
    'remove-white',
    'signature',
    'green-screen',
];
const arrange = [
    'screenshot-studio',
    'split',
    'combine',
    'frame',
    'rounded',
    'circle',
    'stitch-vertical',
    'stitch-horizontal',
    'browser-frame',
    'macos-frame',
    'windows-frame',
    'phone-frame',
    'laptop-frame',
];
const animated = ['gif-maker', 'gif-frames', 'ico', 'app-icons', 'webcam'];
const batch = [
    'batch-resize',
    'batch-convert',
    'batch-compress',
    'batch-transform',
    'batch-rotate',
    'batch-crop',
];
export const IMAGE_GROUPS: readonly ImageGroup[] = [
    'Edit and inspect',
    'Effects',
    'Arrange and frame',
    'Batch and convert',
    'Animation and icons',
];
const mime = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    bmp: 'image/bmp',
    gif: 'image/gif',
} as const;
type FormatName = keyof typeof mime;
const outputNames: Record<string, OutputType> = {
    PNG: 'image/png',
    JPEG: 'image/jpeg',
    WebP: 'image/webp',
    AVIF: 'image/avif',
};

export function imageConversion(slug: ImageWorkflow) {
    if (slug === 'optimize') return { output: 'image/webp' as const };
    const [from, to] = slug.split('-to-') as [FormatName, FormatName?];
    if (!to || !Object.hasOwn(mime, from) || !Object.hasOwn(mime, to)) return;
    return { input: mime[from], output: mime[to] as OutputType, extension: from };
}
/** The file types a workflow takes, as an input's accept list. */
export function imageAccept(slug: ImageWorkflow) {
    if (slug === 'extract-images') return '.pdf,application/pdf';
    if (slug === 'gif-frames') return '.gif,image/gif';
    const conversion = imageConversion(slug);
    if (!conversion?.input) return 'image/*';
    return conversion.extension === 'jpg'
        ? '.jpg,.jpeg,image/jpeg'
        : '.' + conversion.extension + ',' + conversion.input;
}
export const outputType = (values: DesignValues) =>
    outputNames[String(values.format)] ?? 'image/png';
export const imageEffect = (slug: ImageWorkflow): Effect | undefined =>
    Object.hasOwn(effectFields, slug) ? (slug as Effect) : undefined;
export const isBatch = (slug: ImageWorkflow) =>
    batch.includes(slug) || Boolean(imageConversion(slug)?.input);
export const isMultiImage = (slug: ImageWorkflow) =>
    isBatch(slug) ||
    [
        'photo-editor',
        'viewer',
        'watermark',
        'gif-maker',
        'compare',
        'combine',
        'stitch-horizontal',
        'stitch-vertical',
    ].includes(slug);
export const usesRegion = (slug: ImageWorkflow) =>
    ['photo-editor', 'screenshot-studio', 'crop', 'pixelate-region'].includes(slug);

export function imageFields(slug: ImageWorkflow, effect?: Effect): readonly Field[] {
    if (slug === 'effects') return [...extraFields.effects!, ...effectFields[effect ?? 'duotone']];
    const one = imageEffect(slug);
    if (one) return effectFields[one];
    const conversion = imageConversion(slug);
    if (conversion?.input && conversion.output !== 'image/png') return [quality];
    return extraFields[slug] ?? [];
}

const imageSettingGroups: Partial<Record<ImageWorkflow, Readonly<Record<string, string[]>>>> = {
    'photo-editor': {
        Crop: ['ratio', 'cropLeft', 'cropTop', 'cropWidth', 'cropHeight', 'anchorX', 'anchorY'],
        'Rotate & flip': ['angle', 'flipX', 'flipY'],
        Adjust: ['brightness', 'contrast', 'saturation', 'look'],
        Overlay: ['layerSize', 'layerOpacity', 'layerX', 'layerY'],
        Text: ['text', 'font', 'fontSize', 'color', 'outline', 'outlineWidth', 'opacity'],
    },
    'screenshot-studio': {
        Frame: ['padding', 'radius', 'border', 'borderColor', 'shadow', 'background'],
        Window: ['frame', 'title', 'address'],
        Text: [
            'text',
            'font',
            'fontSize',
            'color',
            'outline',
            'outlineWidth',
            'anchorX',
            'anchorY',
            'opacity',
        ],
        Markers: ['markerSize', 'markerColor'],
    },
    'batch-transform': {
        Crop: ['ratio', 'anchorX', 'anchorY'],
        Rotate: ['angle', 'flipX', 'flipY'],
        Frame: ['padding', 'radius', 'border', 'borderColor', 'shadow', 'background'],
    },
    'batch-resize': {
        Size: ['width', 'height', 'lock'],
        Export: ['format', 'quality'],
    },
    'browser-frame': {
        Frame: ['padding', 'radius', 'border', 'borderColor', 'shadow', 'background'],
        Window: ['title', 'address'],
    },
    'macos-frame': {
        Frame: ['padding', 'radius', 'border', 'borderColor', 'shadow', 'background'],
        Window: ['title'],
    },
    'windows-frame': {
        Frame: ['padding', 'radius', 'border', 'borderColor', 'shadow', 'background'],
        Window: ['title'],
    },
    'add-text': {
        Text: ['text', 'font', 'fontSize', 'color', 'outline', 'outlineWidth'],
        Placement: ['anchorX', 'anchorY', 'opacity'],
    },
    watermark: {
        Text: ['text', 'fontSize', 'color', 'opacity'],
        Placement: ['anchorX', 'anchorY', 'repeat'],
    },
};

export function imageSettingsLayout(slug: ImageWorkflow, values: DesignValues) {
    const fields = imageFields(slug, values.effect as Effect | undefined).filter(({ key }) => {
        if (key === 'quality') return values.format !== 'PNG';
        if (key === 'position') return values.mode === 'Slider';
        // Exact size: pixel fields instead of the focus sliders
        if (key.startsWith('crop')) return values.ratio === EXACT_CROP;
        if ((key === 'anchorX' || key === 'anchorY') && values.ratio === EXACT_CROP)
            return slug === 'circle';
        if (slug === 'screenshot-studio') {
            if (key === 'title') return values.frame !== 'Plain';
            if (key === 'address') return values.frame === 'Browser';
        }
        return true;
    });
    const groups = imageSettingGroups[slug];
    return {
        fields,
        groups:
            groups &&
            Object.entries(groups).map(([label, keys]) => ({
                label,
                fields: fields.filter(({ key }) => keys.includes(key)),
            })),
    };
}

export function imageDefaults(slug: ImageWorkflow, effect?: Effect): DesignValues {
    return Object.fromEntries(
        imageFields(slug, effect).map(({ key, initial }) => [
            key,
            key === 'effect' && effect ? effect : initial,
        ]),
    );
}

const AI_DESCRIPTIONS = {
    cutout: 'Cut a person out of a photo with an on-device model and export a transparent PNG',
    upscale: 'Enlarge a small image 2× with an on-device model that adds detail',
    'portrait-blur': 'Blur a photo’s background like a portrait lens, using on-device depth',
    ocr: 'Read the English text in an image on this device and copy or download it',
};

export function imageSpec(slug: ImageWorkflow) {
    const group: ImageGroup = edit.includes(slug)
        ? 'Edit and inspect'
        : arrange.includes(slug)
          ? 'Arrange and frame'
          : animated.includes(slug)
            ? 'Animation and icons'
            : imageEffect(slug) ||
                slug === 'effects' ||
                slug === 'filters' ||
                slug === 'portrait-blur'
              ? 'Effects'
              : 'Batch and convert';
    const label = labels[slug];
    const description =
        slug === 'extract-images'
            ? 'Export embedded raster images from a local PDF'
            : slug === 'webcam'
              ? 'Capture a photo with a local camera and countdown'
              : slug in AI_DESCRIPTIONS
                ? AI_DESCRIPTIONS[slug as keyof typeof AI_DESCRIPTIONS]
                : group === 'Effects'
                  ? 'Preview and export the image effect'
                  : isBatch(slug)
                    ? 'Process multiple images locally and export the results'
                    : 'Open a local image and use ' + label.toLowerCase();
    return { label, description, group };
}

/** The AI tasks' action buttons. */
export const AI_ACTIONS: Partial<Record<ImageWorkflow, string>> = {
    cutout: 'Remove background',
    upscale: 'Upscale 2×',
    'portrait-blur': 'Blur background',
    ocr: 'Read text',
};

/** The settings a job may run with: numbers clamped to their fields, colors checked. */
export function safeControls(slug: ImageWorkflow, values: DesignValues) {
    return Object.fromEntries(
        imageFields(slug, values.effect as Effect | undefined).map((field) => {
            const value = values[field.key] ?? field.initial;
            if (field.kind === 'number') {
                const n = Number.isFinite(value) ? Number(value) : field.initial;
                return [
                    field.key,
                    Math.max(
                        field.min,
                        Math.min(field.max, field.step && field.step < 1 ? n : Math.round(n)),
                    ),
                ];
            }
            if (field.kind === 'color') {
                if (!/^#[a-f0-9]{6}$/i.test(String(value)))
                    throw new Error('Enter a six-digit color for ' + field.label + '.');
            }
            return [field.key, value];
        }),
    );
}

/**
 * The Photo editor's tool rail (the spec's Images editor): its own setting groups, then the tasks
 * that open with the same picture. Each task keeps its address; the rail only moves between them.
 */
export const EDITOR_RAIL = [
    { id: 'Crop', label: 'Crop', task: 'photo-editor', key: 'C' },
    { id: 'Rotate & flip', label: 'Rotate', task: 'photo-editor', key: 'R' },
    { id: 'Adjust', label: 'Adjust', task: 'photo-editor', key: 'A' },
    { id: 'Overlay', label: 'Overlay', task: 'photo-editor', key: 'O' },
    { id: 'Text', label: 'Text', task: 'photo-editor', key: 'T' },
    { id: 'Redact', label: 'Redact', task: 'pixelate-region', key: 'B' },
    { id: 'Frame', label: 'Frame', task: 'frame', key: 'F' },
    { id: 'AI', label: 'AI', task: 'cutout', key: '' },
] as const satisfies readonly { id: string; label: string; task: ImageWorkflow; key: string }[];
export type EditorTool = (typeof EDITOR_RAIL)[number]['id'];

const FRAMES = new Set<ImageWorkflow>(['frame', 'rounded', 'circle', 'screenshot-studio']);
const AI_TASKS = new Set<ImageWorkflow>([
    'cutout',
    'upscale',
    'portrait-blur',
    'remove-background',
    'remove-white',
    'green-screen',
    'signature',
]);
const ADJUSTS = new Set<ImageWorkflow>(['filters', 'effects', 'gamma', 'hue', 'solarize']);

/** Which rail tool a single-image task belongs to (none for tasks outside the editor). */
export function editorTool(slug: ImageWorkflow): EditorTool | undefined {
    if (slug === 'crop') return 'Crop';
    if (slug === 'rotate' || slug === 'flip') return 'Rotate & flip';
    if (ADJUSTS.has(slug) || imageEffect(slug)) return 'Adjust';
    if (slug === 'watermark') return 'Overlay';
    if (slug === 'add-text') return 'Text';
    if (slug === 'pixelate-region') return 'Redact';
    if (FRAMES.has(slug) || slug.endsWith('-frame')) return 'Frame';
    if (AI_TASKS.has(slug)) return 'AI';
    return undefined;
}

/** Tasks that show their pictures as a grid (several sources) rather than one canvas. */
export const showsGrid = (slug: ImageWorkflow) =>
    isBatch(slug) ||
    ['gif-maker', 'compare', 'combine', 'stitch-horizontal', 'stitch-vertical'].includes(slug);
