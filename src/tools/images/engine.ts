import { imagePdf, placeImage, type PdfPicture } from '@/lib/image-pdf';
import { uniquePaths } from '@/lib/archive';
import { byteLabel } from '@/lib/text-counts';
import { buildZip } from '@/lib/zip';
import { ToolError, type RunContext } from '@/tools/define';
import {
    canvasFrom,
    canvasOf,
    copyOf,
    encode,
    EXTENSION,
    kindOf,
    MIME,
    onColor,
    openImage,
    pixelsOf,
    type Canvas,
    type Format,
    type Opened,
} from '@/tools/images/canvas';
import {
    contactSheet,
    cover,
    cropToShape,
    edit,
    frame,
    crop,
    join,
    mockup,
    rotate,
    split,
    transform,
    watermark,
    type Shell,
} from '@/tools/images/compose';
import { appIcons, favicons, htmlText, icoIcons, spriteSheet } from '@/tools/images/icons';
import { rebuild } from '@/tools/images/inpaint';
import { stripMetadata } from '@/tools/images/metadata';
import type { Options } from '@/tools/images/options';
import { editObjects } from '@/tools/images/object-edits';
import {
    applyEffect,
    borderColor,
    colorText,
    difference,
    hexRgb,
    liftInk,
    luma,
    palette,
    removeColor,
    removeScreen,
    rgbHex,
    seenAs,
    shade,
    type EffectOptions,
    type Pixels,
} from '@/tools/images/pixels';
import {
    changeText,
    count,
    factsOf,
    sizeOf,
    type ImageResult,
    type ImageSection,
    type MadeFile,
} from '@/tools/images/report';

export type Engine = (files: File[], o: Options, context: RunContext) => Promise<ImageResult>;

const stemOf = (name: string) => name.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '') || 'image';

function uniqueNames(files: MadeFile[]) {
    const seen = new Map<string, number>();
    return files.map((file) => {
        const times = (seen.get(file.name.toLowerCase()) ?? 0) + 1;
        seen.set(file.name.toLowerCase(), times);
        return times === 1
            ? file
            : { ...file, name: file.name.replace(/(\.[^.]+)?$/, (end) => ` (${times})${end}`) };
    });
}

type Each = (opened: Opened) => Promise<MadeFile> | MadeFile;

async function eachImage(files: File[], context: RunContext, work: Each) {
    const made: MadeFile[] = [];
    const skipped: [string, string][] = [];
    let failure: unknown;
    for (const [index, file] of files.entries()) {
        context.signal.throwIfAborted();
        try {
            made.push(await work(await openImage(file)));
        } catch (error) {
            failure = error;
            skipped.push([
                file.name,
                error instanceof ToolError ? error.detail : 'This image couldn’t be processed.',
            ]);
        }
        if (files.length > 1) context.progress(index + 1, files.length);
    }
    if (!made.length) throw failure;
    return { files: uniqueNames(made), skipped };
}

function finished(
    files: MadeFile[],
    skipped: [string, string][],
    done: string,
    more: Partial<ImageResult> = {},
): ImageResult {
    const first = files[0];
    const before = files.reduce((sum, file) => sum + (file.from?.bytes ?? 0), 0);
    const after = files.reduce((sum, file) => sum + file.blob.size, 0);
    const sections: ImageSection[] =
        files.length === 1 && first
            ? [{ title: 'Result', facts: factsOf(first) }]
            : [
                  {
                      title: 'Result',
                      facts: [
                          ['Images', files.length.toLocaleString('en-US')],
                          ['Before', byteLabel(before)],
                          ['After', byteLabel(after)],
                      ],
                  },
              ];
    return {
        files,
        status: [
            skipped.length
                ? `${done} · ${count(skipped.length, 'image')} skipped`
                : files.length > 1
                  ? `${done} · ${count(files.length, 'image')}`
                  : done,
            first && files.length === 1
                ? `${sizeOf(first.width, first.height)} px`
                : byteLabel(after),
        ],
        tone: skipped.length ? 'warning' : 'success',
        ...more,
        sections: [
            ...(more.sections ?? []),
            ...sections,
            ...(skipped.length ? [{ title: 'Skipped', facts: skipped }] : []),
        ],
    };
}

const fromOf = ({ file, canvas }: Opened) => ({
    bytes: file.size,
    width: canvas.width,
    height: canvas.height,
});

const PHOTO_FORMATS: Record<string, { format: Format; ending: string }> = {
    jpeg: { format: 'JPEG', ending: 'jpg' },
    heic: { format: 'JPEG', ending: 'jpg' },
    avif: { format: 'JPEG', ending: 'jpg' },
    webp: { format: 'WebP', ending: 'webp' },
};
const WORTH_IT = 0.6;

function isOpaque(canvas: Canvas) {
    const { data } = pixelsOf(canvas);
    for (let at = 3; at < data.length; at += 4) if (data[at] !== 255) return false;
    return true;
}

async function edited(opened: Opened, canvas: Canvas, ending: string): Promise<MadeFile> {
    const { width, height } = canvas;
    const stem = `${stemOf(opened.file.name)}${ending}`;
    const png = await encode(canvas, 'PNG');
    const made = { width, height, from: fromOf(opened) };
    const photo = PHOTO_FORMATS[opened.kind ?? ''];
    if (photo && isOpaque(canvas)) {
        const blob = await encode(canvas, photo.format, 95).catch(() => undefined);
        if (blob && blob.size < png.size * WORTH_IT)
            return { name: `${stem}.${photo.ending}`, blob, full: png, ...made };
    }
    return { name: `${stem}.png`, blob: png, ...made };
}

const asPng = async (opened: Opened, canvas: Canvas, ending: string): Promise<MadeFile> => ({
    name: `${stemOf(opened.file.name)}${ending}.png`,
    blob: await encode(canvas, 'PNG'),
    width: canvas.width,
    height: canvas.height,
    from: fromOf(opened),
});

const editing =
    (done: string, ending: string, change: (canvas: Canvas, o: Options) => Canvas): Engine =>
    async (files, o, context) => {
        const { files: made, skipped } = await eachImage(files, context, (opened) =>
            edited(opened, change(opened.canvas, o), ending),
        );
        return finished(made, skipped, done);
    };

const withModel =
    (
        done: string,
        ending: string,
        change: (canvas: Canvas, o: Options, context: RunContext) => Promise<Canvas>,
    ): Engine =>
    async (files, o, context) => {
        const { files: made, skipped } = await eachImage(files, context, async (opened) =>
            edited(opened, await change(opened.canvas, o, context), ending),
        );
        return finished(made, skipped, done);
    };

const onPixels = (change: (pixels: Pixels, o: Options) => Pixels) => (canvas: Canvas, o: Options) =>
    canvasFrom(change(pixelsOf(canvas), o));

const effect = (name?: string) =>
    editing(
        'Effect applied',
        `-${name ?? 'effect'}`,
        onPixels((pixels, o) =>
            applyEffect(pixels, name ?? o.s('effect'), o.values as unknown as EffectOptions),
        ),
    );

const shell = (kind?: Shell) =>
    editing('Mockup ready', '-mockup', (canvas, o) =>
        mockup(canvas, kind ?? (o.s('frame') as Shell), o),
    );

function onSquare(canvas: Canvas) {
    const side = Math.max(canvas.width, canvas.height);
    const [square, paint] = canvasOf(side, side);
    paint.drawImage(canvas, (side - canvas.width) / 2, (side - canvas.height) / 2);
    return square;
}

function keptShare(canvas: Canvas) {
    const { data } = pixelsOf(canvas);
    let kept = 0;
    for (let at = 3; at < data.length; at += 4) if ((data[at] ?? 0) > 127) kept++;
    return kept / (data.length / 4);
}

const cutting =
    (
        done: string,
        nothingLeft: string,
        change: (canvas: Canvas, o: Options, context: RunContext) => Canvas | Promise<Canvas>,
        shape: (cut: Canvas, o: Options) => Canvas = (cut) => cut,
    ): Engine =>
    async (files, o, context) => {
        const { files: made, skipped } = await eachImage(files, context, async (opened) => {
            const cut = await change(opened.canvas, o, context);
            const kept = keptShare(cut);
            const shaped = shape(cut, o);
            const file = await edited(
                opened,
                o.b('replace') ? onColor(shaped, o.s('background')) : shaped,
                '-cutout',
            );
            const note =
                kept < 0.005
                    ? nothingLeft
                    : kept > 0.995
                      ? 'Nothing was removed. Check the settings, or try another picture.'
                      : undefined;
            return note ? { ...file, note } : file;
        });
        const doubtful = made.filter((file) => file.note);
        const result = finished(made, skipped, done);
        if (!doubtful.length) return result;
        const [first] = doubtful;
        return {
            ...result,
            tone: 'warning',
            status: [
                made.length === 1
                    ? (first?.note?.split('. ')[0] ?? done)
                    : `${result.status[0]} · check ${doubtful.length}`,
                result.status[1],
            ],
            sections:
                made.length === 1
                    ? result.sections
                    : [
                          ...result.sections,
                          {
                              title: 'Check',
                              facts: doubtful.map((file): [string, string] => [
                                  file.name,
                                  file.note ?? '',
                              ]),
                          },
                      ],
        };
    };

const cutOut = (done: string, change: (pixels: Pixels, o: Options) => Pixels) =>
    cutting(
        done,
        'Almost everything was removed. Use a gentler setting, or try another picture.',
        (canvas, o) => canvasFrom(change(pixelsOf(canvas), o)),
    );

const SOURCE_FORMATS: Record<string, Format> = {
    jpeg: 'JPEG',
    png: 'PNG',
    webp: 'WebP',
    avif: 'AVIF',
    heic: 'JPEG',
};

export const formatFor = (chosen: string, kind?: string): Format =>
    chosen in MIME ? (chosen as Format) : (SOURCE_FORMATS[kind ?? ''] ?? 'PNG');

export function sizeFor(width: number, height: number, o: Options) {
    const scale = (by: number) => ({
        width: Math.max(1, Math.round(width * by)),
        height: Math.max(1, Math.round(height * by)),
    });
    const mode = o.s('resize') || o.s('unit') || 'None';
    if (mode === 'Percent') return scale(o.n('percent') / 100);
    if (mode === 'Longest side')
        return scale(Math.min(1, o.n('longest') / Math.max(width, height)));
    if (mode !== 'Exact size' && mode !== 'Pixels') return { width, height };
    const w = o.n('width');
    const h = o.n('height');
    if (!w && !h) return { width, height };
    if (!w || !h) return scale(w ? w / width : h / height);
    return o.b('lock') ? scale(Math.min(w / width, h / height)) : { width: w, height: h };
}

function presetSize(canvas: Canvas, o: Options): Canvas {
    const [, w = '0', h = '0'] = /(\d+)×(\d+)$/.exec(o.s('preset')) ?? [];
    const width = Number(w);
    const height = Number(h);
    if (!width || !height) return canvas;
    const fit = o.s('fit');
    if (fit === 'Crop to fill')
        return copyOf(cropToShape(canvas, width / height, 50, 50), width, height);
    if (fit === 'Stretch') return copyOf(canvas, width, height);
    const zoom = Math.min(width / canvas.width, height / canvas.height);
    return copyOf(canvas, Math.round(canvas.width * zoom), Math.round(canvas.height * zoom));
}

async function saved(
    opened: Opened,
    canvas: Canvas,
    format: Format,
    o: Options,
): Promise<MadeFile> {
    return {
        name: `${stemOf(opened.file.name)}${o.s('suffix').replace(/[\\/:*?"<>|]/g, '-')}.${EXTENSION[format]}`,
        blob: await encode(
            canvas,
            format,
            'quality' in o.values ? o.n('quality') : 92,
            o.s('background') || '#ffffff',
        ),
        width: canvas.width,
        height: canvas.height,
        from: fromOf(opened),
    };
}

const converting =
    (done: string, how: { to?: Format; keepSmaller?: boolean } = {}): Engine =>
    async (files, o, context) => {
        const { files: made, skipped } = await eachImage(files, context, async (opened) => {
            const { canvas, kind, file } = opened;
            const size = sizeFor(canvas.width, canvas.height, o);
            const resized =
                o.s('unit') === 'Preset'
                    ? presetSize(canvas, o)
                    : size.width === canvas.width && size.height === canvas.height
                      ? canvas
                      : copyOf(canvas, size.width, size.height);
            const format = how.to ?? formatFor(o.s('format'), kind);
            const out = await saved(opened, resized, format, o);
            const notes: string[] = [];
            if (
                how.keepSmaller &&
                out.blob.size >= file.size &&
                resized === canvas &&
                SOURCE_FORMATS[kind ?? ''] === format &&
                kind !== 'heic'
            ) {
                out.blob = file.slice(0, file.size, MIME[format]);
                notes.push('Already small, kept as it was');
            }
            if (kind === 'gif') notes.push('First frame of the GIF');
            if (format === 'JPEG' && opened.alpha) notes.push('Transparent areas were filled');
            return notes.length ? { ...out, note: notes.join('. ') } : out;
        });
        const before = made.reduce((sum, file) => sum + (file.from?.bytes ?? 0), 0);
        const after = made.reduce((sum, file) => sum + file.blob.size, 0);
        const result = finished(made, skipped, done, { exact: true });
        return { ...result, status: [result.status[0], changeText(before, after)] };
    };

const oneCanvas = async (
    canvas: Canvas,
    stem: string,
    o: Options,
    before: number,
): Promise<MadeFile> => {
    const format = formatFor(o.s('format'));
    return {
        name: `${stem}.${EXTENSION[format]}`,
        blob: await encode(canvas, format, 92, o.s('background') || '#ffffff'),
        width: canvas.width,
        height: canvas.height,
        from: { bytes: before, width: canvas.width, height: canvas.height },
    };
};

const totalBytes = (files: File[]) => files.reduce((sum, file) => sum + file.size, 0);

async function openAll(files: File[], context: RunContext) {
    const opened: Opened[] = [];
    for (const [index, file] of files.entries()) {
        context.signal.throwIfAborted();
        opened.push(await openImage(file));
        context.progress(index + 1, files.length + 1);
    }
    return opened;
}

const several = (files: File[], least: number, what: string) => {
    if (files.length < least)
        throw new ToolError(
            `Add ${least === 2 ? 'another image' : `${least} images`}`,
            `${what} needs at least ${least} images. Add more, then drag them into order.`,
        );
};

const joining =
    (stem: string, direction: 'across' | 'down' | 'chosen'): Engine =>
    async (files, o, context) => {
        several(files, 2, 'Joining images');
        const opened = await openAll(files, context);
        const across =
            direction === 'chosen' ? o.s('direction') === 'Side by side' : direction === 'across';
        const made = await oneCanvas(
            join(
                opened.map((one) => one.canvas),
                across,
                o,
            ),
            stem,
            o,
            totalBytes(files),
        );
        return finished([made], [], `${files.length} images joined`, { exact: true });
    };

const cssName = (index: number) => `--color-${index + 1}`;

const colorTexts = (colors: { hex: string; text: string }[]) => [
    {
        label: 'CSS variables (.css)',
        name: 'palette.css',
        type: 'text/css',
        content: `:root {\n${colors.map((color, index) => `    ${cssName(index)}: ${color.text};`).join('\n')}\n}\n`,
    },
    {
        label: 'Tailwind theme (.css)',
        name: 'tailwind-palette.css',
        type: 'text/css',
        content: `@theme {\n${colors.map((color, index) => `    --color-image-${index + 1}: ${color.text};`).join('\n')}\n}\n`,
    },
    {
        label: 'JSON (.json)',
        name: 'palette.json',
        type: 'application/json',
        content: `${JSON.stringify(
            colors.map((color) => color.text),
            null,
            2,
        )}\n`,
    },
    {
        label: 'Text (.txt)',
        name: 'palette.txt',
        type: 'text/plain',
        content: `${colors.map((color) => color.text).join('\n')}\n`,
    },
];

const viewable = async (file: File, canvas: Canvas): Promise<Blob> =>
    (await kindOf(file)) === 'heic' ? encode(canvas, 'JPEG', 90) : file;

const extractColors: Engine = async (files, o) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose an image to read its colors.');
    const { canvas } = await openImage(file);
    const zoom = Math.min(1, 400 / Math.max(canvas.width, canvas.height));
    const small = zoom < 1 ? copyOf(canvas, canvas.width * zoom, canvas.height * zoom) : canvas;
    const colors = palette(pixelsOf(small), o.n('count')).map(({ color, share }) => ({
        hex: rgbHex(color),
        text: colorText(color, o.s('as')),
        note: `${share >= 0.01 ? Math.round(share * 100) : '< 1'}%`,
    }));
    if (!colors.length)
        throw new ToolError('No colors to read', 'The image is completely transparent.');
    return {
        files: [
            {
                name: file.name,
                blob: await viewable(file, canvas),
                width: canvas.width,
                height: canvas.height,
                source: true,
            },
        ],
        status: [count(colors.length, 'color'), `${sizeOf(canvas.width, canvas.height)} px`],
        tone: 'success',
        sections: [],
        shown: 'colors',
        colors,
        texts: colorTexts(colors),
        base: stemOf(file.name),
    };
};

const greatest = (a: number, b: number): number => (b ? greatest(b, a % b) : a);

const NEAR_RATIOS = [
    '1:1',
    '5:4',
    '4:3',
    '3:2',
    '16:10',
    '16:9',
    '21:9',
    '4:5',
    '3:4',
    '2:3',
    '9:16',
];

export function ratioText(width: number, height: number) {
    const by = greatest(width, height);
    const exact = `${width / by}:${height / by}`;
    if (width / by <= 21 && height / by <= 21) return exact;
    const near = NEAR_RATIOS.find((ratio) => {
        const [a = 1, b = 1] = ratio.split(':').map(Number);
        return Math.abs(width / height / (a / b) - 1) < 0.01;
    });
    return near ? `about ${near}` : `${(width / height).toFixed(2)}:1`;
}

const printSize = (width: number, height: number, dpi: number) =>
    `${((width / dpi) * 2.54).toFixed(1)} × ${((height / dpi) * 2.54).toFixed(1)} cm (${(width / dpi).toFixed(1)} × ${(height / dpi).toFixed(1)} in)`;

const describeImages: Engine = async (files, _o, context) => {
    const sections: ImageSection[] = [];
    const { files: made, skipped } = await eachImage(files, context, async (opened) => {
        const { file, canvas, kind, alpha } = opened;
        const { width, height } = canvas;
        sections.push({
            title: files.length > 1 ? file.name : 'Image',
            facts: [
                ['Width', `${width} px`],
                ['Height', `${height} px`],
                ['Aspect ratio', ratioText(width, height)],
                [
                    'Orientation',
                    width === height ? 'Square' : width > height ? 'Landscape' : 'Portrait',
                ],
                ['Megapixels', ((width * height) / 1e6).toFixed(2)],
                ['Format', kind?.toUpperCase() ?? (file.type || 'Unknown')],
                ['Transparency', alpha ? 'Yes' : 'No'],
                ['File', byteLabel(file.size)],
                ['Print at 300 DPI', printSize(width, height, 300)],
                ['Print at 150 DPI', printSize(width, height, 150)],
            ],
        });
        return {
            name: file.name,
            blob: await viewable(file, canvas),
            width,
            height,
            from: fromOf(opened),
            source: true,
        };
    });
    const first = made[0];
    return {
        files: made,
        status: [
            made.length === 1 && first
                ? `${sizeOf(first.width, first.height)} px`
                : count(made.length, 'image'),
            byteLabel(totalBytes(files)),
        ],
        tone: skipped.length ? 'warning' : 'success',
        sections: [...sections, ...(skipped.length ? [{ title: 'Skipped', facts: skipped }] : [])],
        exact: true,
        texts: [
            {
                label: 'Details (.json)',
                name: `${stemOf(files[0]?.name ?? 'image')}-details.json`,
                type: 'application/json',
                content: `${JSON.stringify(
                    made.map((file) => ({
                        name: file.name,
                        width: file.width,
                        height: file.height,
                        ratio: ratioText(file.width, file.height),
                        bytes: file.from?.bytes,
                    })),
                    null,
                    2,
                )}\n`,
            },
        ],
    };
};

const TAG_GROUPS: Record<string, string> = {
    ifd0: 'Camera and image',
    exif: 'Shooting details',
    gps: 'Location',
    interop: 'Compatibility',
    ifd1: 'Thumbnail',
    iptc: 'Caption and credits (IPTC)',
    xmp: 'Editing data (XMP)',
    icc: 'Color profile',
    jfif: 'JFIF',
    ihdr: 'PNG header',
};

function tagText(value: unknown): string {
    if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19);
    if (value instanceof Uint8Array)
        return value.length > 12
            ? `${value.length.toLocaleString('en-US')} bytes`
            : [...value].join(' ');
    if (Array.isArray(value)) return value.map(tagText).join(', ');
    if (typeof value === 'number') return String(Math.round(value * 1e6) / 1e6);
    if (typeof value === 'object' && value !== null) return JSON.stringify(value);
    return String(value).replaceAll('\0', '').trim();
}

const words = (tag: string) =>
    tag
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/^./, (letter) => letter.toUpperCase());

async function webpExif(file: Blob) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(bytes.buffer);
    for (let at = 12; at + 8 <= bytes.length;) {
        const size = view.getUint32(at + 4, true);
        if (String.fromCharCode(...bytes.subarray(at, at + 4)) === 'EXIF') {
            const start = bytes[at + 8] === 0x45 ? at + 14 : at + 8;
            return bytes.slice(start, at + 8 + size).buffer;
        }
        at += 8 + size + (size % 2);
    }
    return undefined;
}

export async function readTags(file: Blob): Promise<Record<string, Record<string, unknown>>> {
    const { default: exifr } = await import('exifr');
    const source = (await kindOf(file)) === 'webp' ? await webpExif(file) : file;
    if (!source) return {};
    const found: unknown = await exifr
        .parse(source, {
            tiff: true,
            ifd0: {},
            exif: true,
            gps: true,
            interop: true,
            xmp: true,
            iptc: true,
            icc: true,
            jfif: true,
            ihdr: true,
            mergeOutput: false,
        })
        .catch(() => undefined);
    return typeof found === 'object' && found !== null
        ? (found as Record<string, Record<string, unknown>>)
        : {};
}

const TECHNICAL = new Set(['ihdr', 'jfif', 'icc']);

const personalTags = (groups: Record<string, Record<string, unknown>>) =>
    Object.entries(groups)
        .filter(([group]) => !TECHNICAL.has(group))
        .reduce((sum, [, tags]) => sum + Object.keys(tags).length, 0);

const viewTags: Engine = async (files) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose a photo to read its details.');
    const opened = await openImage(file);
    const groups = await readTags(file);
    const total = personalTags(groups);
    const located =
        typeof groups.gps?.latitude === 'number' && typeof groups.gps.longitude === 'number';
    const sections = Object.entries(groups)
        .sort(([a], [b]) => Object.keys(TAG_GROUPS).indexOf(a) - Object.keys(TAG_GROUPS).indexOf(b))
        .map(([group, tags]) => ({
            title: TAG_GROUPS[group] ?? words(group),
            facts: Object.entries(tags)
                .filter(([, value]) => value !== undefined && typeof value !== 'function')
                .map(([tag, value]): [string, string] => [words(tag), tagText(value)]),
        }))
        .filter((section) => section.facts.length);
    return {
        files: [
            {
                name: file.name,
                blob: await viewable(file, opened.canvas),
                width: opened.canvas.width,
                height: opened.canvas.height,
                source: true,
            },
        ],
        status: [
            located
                ? `${count(total, 'detail')}, including where it was taken`
                : total
                  ? count(total, 'detail')
                  : 'No camera or location details in this image',
            `${sizeOf(opened.canvas.width, opened.canvas.height)} px · ${byteLabel(file.size)}`,
        ],
        tone: located ? 'warning' : total ? 'success' : 'muted',
        sections: sections.length
            ? sections
            : [{ title: 'Details', facts: [['Found', 'Nothing. This image holds no EXIF data.']] }],
        exact: true,
        texts: [
            {
                label: 'Details (.json)',
                name: `${stemOf(file.name)}-exif.json`,
                type: 'application/json',
                content: `${JSON.stringify(
                    groups,
                    (_key, value: unknown) =>
                        value instanceof Uint8Array ? tagText(value) : value,
                    2,
                )}\n`,
            },
            {
                label: 'Details (.txt)',
                name: `${stemOf(file.name)}-exif.txt`,
                type: 'text/plain',
                content: `${sections
                    .map((section) =>
                        [section.title, ...section.facts.map((fact) => fact.join(': '))].join('\n'),
                    )
                    .join('\n\n')}\n`,
            },
        ],
    };
};

const removeTags: Engine = async (files, o, context) => {
    let removed = 0;
    const same = o.s('format') === 'Same as original';
    const { files: made, skipped } = await eachImage(files, context, async (opened) => {
        const { file, canvas, kind } = opened;
        const groups = await readTags(file);
        const before = personalTags(groups);
        const { default: exifr } = await import('exifr');
        const orientation: unknown =
            same && kind === 'jpeg' && o.b('keepOrientation')
                ? await exifr.orientation(file).catch(() => undefined)
                : undefined;
        const stripped = same
            ? stripMetadata(new Uint8Array(await file.arrayBuffer()), {
                  orientation: typeof orientation === 'number' ? orientation : undefined,
                  profile: o.b('keepColorProfile'),
              })
            : undefined;
        const format = formatFor(o.s('format'), kind);
        const blob = stripped
            ? new Blob([stripped.bytes], { type: MIME[format] })
            : await encode(canvas, format, same ? 95 : o.n('quality'));
        const left = personalTags(await readTags(blob));
        const kept = typeof orientation === 'number' && orientation > 1 ? 1 : 0;
        removed += Math.max(0, before - left);
        return {
            name: `${stemOf(file.name)}-clean.${EXTENSION[format]}`,
            blob,
            width: canvas.width,
            height: canvas.height,
            from: fromOf(opened),
            note: [
                before
                    ? `${count(Math.max(0, before - left), 'detail')} removed`
                    : 'Nothing to remove',
                kept ? 'orientation kept' : '',
                stripped ? 'picture untouched' : 'saved again',
            ]
                .filter(Boolean)
                .join(', '),
        };
    });
    const result = finished(made, skipped, `${count(removed, 'detail')} removed`, { exact: true });
    return result;
};

const compareImages: Engine = async (files, o) => {
    several(files, 2, 'Comparing');
    const [one, two] = files;
    if (!one || !two) throw new ToolError('Add another image', 'Comparing needs two images.');
    const a = await openImage(one);
    const b = await openImage(two);
    const { width, height } = a.canvas;
    const same = b.canvas.width === width && b.canvas.height === height;
    const second = same ? b.canvas : copyOf(b.canvas, width, height);
    const { pixels, share } = difference(
        pixelsOf(a.canvas),
        pixelsOf(second),
        o.n('threshold') / 100,
    );
    const changed = `${share > 0 && share < 0.0001 ? '< 0.01' : (share * 100).toFixed(2)}%`;
    const shown = async (opened: Opened, canvas: Canvas) => ({
        name: opened.file.name,
        blob: await encode(canvas, 'PNG'),
        width: opened.canvas.width,
        height: opened.canvas.height,
        from: fromOf(opened),
        source: true,
    });
    const map = canvasFrom(pixels);
    return {
        files: [
            await shown(a, a.canvas),
            await shown(b, second),
            {
                name: `${stemOf(one.name)}-difference.png`,
                blob: await encode(map, 'PNG'),
                width,
                height,
            },
        ],
        pair: true,
        exact: true,
        status: [
            share === 0 ? 'The images are the same' : `${changed} of the pixels differ`,
            `${sizeOf(width, height)} px`,
        ],
        tone: share === 0 ? 'success' : 'warning',
        sections: [
            {
                title: 'Comparison',
                facts: [
                    ['Pixels that differ', changed],
                    ['First', `${sizeOf(width, height)} px, ${byteLabel(one.size)}`],
                    [
                        'Second',
                        `${sizeOf(b.canvas.width, b.canvas.height)} px, ${byteLabel(two.size)}`,
                    ],
                    ...(same
                        ? []
                        : [
                              ['Note', 'The second was scaled to the first one’s size'] as [
                                  string,
                                  string,
                              ],
                          ]),
                ],
            },
        ],
    };
};

const NOTHING_MARKED = 'Drag on the picture to mark an area';

const covering =
    (stem: string): Engine =>
    async (files, o, context) => {
        const mode = o.s('mode');
        const how =
            stem === 'pixelated'
                ? 'pixelate'
                : mode === 'Blur'
                  ? 'blur'
                  : mode === 'Pixelate'
                    ? 'pixelate'
                    : 'black';
        const { files: made, skipped } = await eachImage(files, context, (opened) => {
            const short = Math.min(opened.canvas.width, opened.canvas.height);
            const amount =
                stem === 'pixelated'
                    ? o.n('block')
                    : how === 'pixelate'
                      ? Math.max(8, Math.round((short * o.n('amount')) / 900))
                      : o.n('amount');
            return edited(
                opened,
                o.areas.length ? cover(opened.canvas, o.areas, how, amount) : opened.canvas,
                `-${stem}`,
            );
        });
        return o.areas.length
            ? finished(made, skipped, `${count(o.areas.length, 'area')} covered`)
            : { ...finished(made, skipped, NOTHING_MARKED), tone: 'muted' };
    };

const removeMark: Engine = async (files, o, context) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose the image with the mark.');
    const opened = await openImage(file);
    if (!o.strokes.length)
        return {
            ...finished([await edited(opened, opened.canvas, '-clean')], [], 'Paint over the mark'),
            tone: 'muted',
        };
    const { width, height } = opened.canvas;
    const [painted, pen] = canvasOf(width, height);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.strokeStyle = '#000000';
    for (const stroke of o.strokes) {
        pen.lineWidth = Math.max(2, stroke.size * Math.min(width, height));
        pen.beginPath();
        stroke.points.forEach(([x, y], index) =>
            index ? pen.lineTo(x * width, y * height) : pen.moveTo(x * width, y * height),
        );
        if (stroke.points.length === 1) {
            const [x = 0, y = 0] = stroke.points[0] ?? [];
            pen.lineTo(x * width + 0.01, y * height);
        }
        pen.stroke();
    }
    const marked = pixelsOf(painted);
    const mask = Uint8Array.from({ length: width * height }, (_, at) =>
        (marked.data[at * 4 + 3] ?? 0) > 20 ? 1 : 0,
    );
    const total = mask.reduce((sum, value) => sum + value, 0);
    const pixels = pixelsOf(opened.canvas);
    if (total > width * height * 0.6)
        throw new ToolError(
            'Too much is painted',
            'More than 60% of the picture is painted, so there is too little left to rebuild it from. Paint only over the mark.',
        );
    if (o.b('erase')) {
        const data = new Uint8ClampedArray(pixels.data);
        mask.forEach((value, at) => {
            if (value) data[at * 4 + 3] = 0;
        });
        return finished(
            [await edited(opened, canvasFrom({ width, height, data }), '-erased')],
            [],
            'Painted areas erased',
        );
    }
    const rebuilt = rebuild(pixels, mask, context.progress);
    return finished(
        [await edited(opened, canvasFrom(rebuilt), '-clean')],
        [],
        'Painted areas rebuilt from what is around them',
    );
};

const RAMPS: Record<string, string> = {
    Standard: ' .:-=+*#%@',
    Detailed: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
    Binary: ' 01',
    Dots: ' ·•●',
};
const BLOCKS = ' ░▒▓█';

export function asciiLines({ width, height, data }: Pixels, ramp: string, invert: boolean) {
    const letters = [...ramp];
    return Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_letter, x) => {
            const at = (y * width + x) * 4;
            const alpha = (data[at + 3] ?? 0) / 255;
            const light =
                (luma(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0) / 255) * alpha +
                (1 - alpha);
            const dark = invert ? light : 1 - light;
            return letters[Math.round(dark * (letters.length - 1))] ?? ' ';
        }),
    );
}

const asciiArt: Engine = async (files, o) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose an image to draw with characters.');
    const { canvas } = await openImage(file);
    const columns = o.n('columns');
    const rows = Math.max(1, Math.round((columns * canvas.height * 0.5) / canvas.width));
    const pixels = pixelsOf(copyOf(canvas, columns, rows));
    const mode = o.s('mode');
    const colored = mode === 'Colored HTML';
    const ramp = mode === 'Unicode blocks' ? BLOCKS : (RAMPS[o.s('characters')] ?? ' .:-=+*#%@');
    const lines = asciiLines(pixels, ramp, o.b('invert'));
    const text = lines.map((line) => line.join('').trimEnd()).join('\n');
    const colorAt = (x: number, y: number) => {
        const at = (y * columns + x) * 4;
        return rgbHex([pixels.data[at] ?? 0, pixels.data[at + 1] ?? 0, pixels.data[at + 2] ?? 0]);
    };
    const spans = colored
        ? lines
              .map((line, y) =>
                  line
                      .map((letter, x) =>
                          letter === ' '
                              ? ' '
                              : `<span style="color:${colorAt(x, y)}">${htmlText(letter)}</span>`,
                      )
                      .join(''),
              )
              .join('\n')
        : htmlText(text);
    const html = `<!doctype html>\n<meta charset="utf-8">\n<title>${htmlText(stemOf(file.name))}</title>\n<pre style="font:12px/1 monospace;letter-spacing:0">${spans}</pre>\n`;
    const letterWidth = 8;
    const letterHeight = 16;
    const [drawn, pen] = canvasOf(columns * letterWidth, rows * letterHeight);
    pen.fillStyle = '#ffffff';
    pen.fillRect(0, 0, drawn.width, drawn.height);
    pen.font = '13px Consolas, Menlo, monospace';
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    lines.forEach((line, y) =>
        line.forEach((letter, x) => {
            if (letter === ' ') return;
            pen.fillStyle = colored ? colorAt(x, y) : '#111827';
            pen.fillText(letter, (x + 0.5) * letterWidth, (y + 0.5) * letterHeight);
        }),
    );
    const stem = stemOf(file.name);
    return {
        files: [
            {
                name: `${stem}-ascii.png`,
                blob: await encode(drawn, 'PNG'),
                width: drawn.width,
                height: drawn.height,
            },
        ],
        status: [
            `${columns} × ${rows} characters`,
            count(text.replace(/\s/g, '').length, 'character'),
        ],
        tone: 'success',
        sections: [],
        exact: true,
        ...(colored ? {} : { shown: 'text' as const }),
        texts: [
            {
                label: 'Text (.txt)',
                name: `${stem}-ascii.txt`,
                type: 'text/plain',
                content: `${text}\n`,
            },
            {
                label: 'HTML (.html)',
                name: `${stem}-ascii.html`,
                type: 'text/html',
                content: html,
            },
        ],
    };
};

const TYPES: Record<string, string> = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    bmp: 'image/bmp',
    heic: 'image/heic',
};

export function base64Of(bytes: Uint8Array) {
    const parts: string[] = [];
    for (let at = 0; at < bytes.length; at += 0x6000)
        parts.push(btoa(String.fromCharCode(...bytes.subarray(at, at + 0x6000))));
    return parts.join('');
}

const isSvgFile = (file: File) => file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);

const asBase64: Engine = async (files, o) => {
    const [file] = files;
    if (!file) throw new ToolError('Add an image', 'Choose an image to turn into Base64.');
    if (file.size > 20_000_000)
        throw new ToolError(
            'This image is too large to embed',
            'Base64 is for small images. Compress it below 20 MB first.',
            { tool: 'image-compressor' },
        );
    const vector = isSvgFile(file);
    const { canvas, kind } = vector
        ? { canvas: { width: 0, height: 0 }, kind: undefined }
        : await openImage(file);
    const plain = base64Of(new Uint8Array(await file.arrayBuffer()));
    const type = vector
        ? 'image/svg+xml'
        : (TYPES[kind ?? ''] ?? (file.type || 'application/octet-stream'));
    const url = `data:${type};base64,${plain}`;
    const output = o.s('b64Output');
    const text =
        output === 'Data URL'
            ? url
            : output === 'Base64URL'
              ? plain.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
              : plain;
    const stem = stemOf(file.name);
    return {
        files: [
            {
                name: file.name,
                blob: vector ? file : await viewable(file, canvas as Canvas),
                width: canvas.width || 512,
                height: canvas.height || 512,
                source: true,
            },
        ],
        status: [
            `${text.length.toLocaleString('en-US')} characters`,
            changeText(file.size, text.length),
        ],
        tone: file.size > 500_000 ? 'warning' : 'success',
        sections: [],
        shown: 'text',
        sealed: true,
        exact: true,
        texts: [
            { label: `${output} (.txt)`, name: `${stem}.txt`, type: 'text/plain', content: text },
            {
                label: 'CSS (.css)',
                name: `${stem}.css`,
                type: 'text/css',
                content: `.image {\n    background-image: url("${url}");\n}\n`,
            },
            {
                label: 'HTML (.html)',
                name: `${stem}.html`,
                type: 'text/html',
                content: `<img src="${url}" alt="${htmlText(stem)}"${canvas.width ? ` width="${canvas.width}" height="${canvas.height}"` : ''}>\n`,
            },
        ],
    };
};

const makeSprites: Engine = async (files, o, context) => {
    const opened = await openAll(files, context);
    const sheet = await spriteSheet(
        opened.map(({ file, canvas }) => ({ name: file.name, canvas })),
        o,
    );
    return finished(
        [
            {
                ...sheet.file,
                from: { bytes: totalBytes(files), width: sheet.width, height: sheet.height },
            },
        ],
        [],
        `${count(files.length, 'image')} on one sheet`,
        { exact: true, texts: sheet.texts },
    );
};

const makeGif: Engine = async (files, o, context) => {
    several(files, 2, 'A GIF');
    const { encode: encodeGif } = await import('modern-gif');
    const opened = await openAll(files, context);
    const first = opened[0]?.canvas;
    if (!first) throw new ToolError('Add images', 'A GIF needs at least two images.');
    const width = o.n('width');
    const height = Math.max(1, Math.round((width * first.height) / first.width));
    const frames = opened.map(({ canvas }) => {
        const [drawn, pen] = canvasOf(width, height);
        pen.fillStyle = o.s('background');
        pen.fillRect(0, 0, width, height);
        const fill = o.s('fit') === 'Crop to fill';
        const zoom = (fill ? Math.max : Math.min)(width / canvas.width, height / canvas.height);
        const w = canvas.width * zoom;
        const h = canvas.height * zoom;
        pen.drawImage(canvas, (width - w) / 2, (height - h) / 2, w, h);
        return { data: pixelsOf(drawn).data, delay: o.n('delay') };
    });
    const made = await encodeGif({
        width,
        height,
        frames: frames as { data: Uint8ClampedArray<ArrayBuffer>; delay: number }[],
        maxColors: Math.min(255, Number(o.s('colors'))),
        looped: o.b('loop'),
        loopCount: 0,
        format: 'blob',
    });
    const seconds = (files.length * o.n('delay')) / 1000;
    return finished(
        [
            {
                name: 'animation.gif',
                blob: new Blob([made], { type: 'image/gif' }),
                width,
                height,
                from: { bytes: totalBytes(files), width, height },
            },
        ],
        [],
        `${count(files.length, 'frame')}, ${seconds.toFixed(seconds < 10 ? 1 : 0)} seconds`,
        { exact: true },
    );
};

const gifFrames: Engine = async (files, _o, context) => {
    const [file] = files;
    if (!file) throw new ToolError('Add a GIF', 'Choose an animated GIF.');
    if ((await kindOf(file)) !== 'gif')
        throw new ToolError(
            'This isn’t a GIF',
            `${file.name} is another kind of image. Choose a .gif file.`,
        );
    const { decode, decodeFrames } = await import('modern-gif');
    const bytes = await file.arrayBuffer();
    const gif = decode(bytes);
    if (gif.width * gif.height * gif.frames.length > 400_000_000)
        throw new ToolError(
            'This GIF is too large to unpack',
            `It has ${gif.frames.length} frames of ${gif.width} × ${gif.height} pixels, more than fits in memory.`,
        );
    const frames = decodeFrames(bytes, { gif });
    const digits = String(frames.length).length;
    const made: MadeFile[] = [];
    for (const [index, one] of frames.entries()) {
        context.signal.throwIfAborted();
        made.push({
            name: `${stemOf(file.name)}-${String(index + 1).padStart(digits, '0')}.png`,
            blob: await encode(canvasFrom(one), 'PNG'),
            width: one.width,
            height: one.height,
            note: `${one.delay} ms`,
        });
        context.progress(index + 1, frames.length);
    }
    const total = frames.reduce((sum, one) => sum + one.delay, 0);
    return {
        files: made,
        status: [
            count(frames.length, 'frame'),
            `${sizeOf(gif.width, gif.height)} px · ${(total / 1000).toFixed(2)} s`,
        ],
        tone: 'success',
        exact: true,
        sections: [
            {
                title: 'GIF',
                facts: [
                    ['Frames', String(frames.length)],
                    ['Size', `${sizeOf(gif.width, gif.height)} px`],
                    ['Length', `${(total / 1000).toFixed(2)} s`],
                    [
                        'Repeats',
                        gif.looped
                            ? gif.loopCount
                                ? `${gif.loopCount} times`
                                : 'Forever'
                            : 'Once',
                    ],
                    ['File', byteLabel(file.size)],
                ],
            },
        ],
    };
};

const splitImage: Engine = async (files, o, context) => {
    const format = formatFor(o.s('format'));
    const made: MadeFile[] = [];
    const { skipped } = await eachImage(files, context, async (opened) => {
        const { canvas, file } = opened;
        if (canvas.width < o.n('columns') || canvas.height < o.n('rows'))
            throw new ToolError(
                'Too many pieces',
                `${file.name} is ${sizeOf(canvas.width, canvas.height)} pixels, too small for that many pieces.`,
            );
        for (const part of split(canvas, o.n('columns'), o.n('rows')))
            made.push({
                name: `${stemOf(file.name)}-r${part.row}-c${part.column}.${EXTENSION[format]}`,
                blob: await encode(part.canvas, format),
                width: part.canvas.width,
                height: part.canvas.height,
            });
        return { name: file.name, blob: file, width: canvas.width, height: canvas.height };
    });
    const bytes = made.reduce((sum, part) => sum + part.blob.size, 0);
    return {
        files: made,
        status: [
            `${o.n('columns')} × ${o.n('rows')} grid · ${count(made.length, 'piece')}`,
            byteLabel(bytes),
        ],
        tone: skipped.length ? 'warning' : 'success',
        exact: true,
        sections: [
            {
                title: 'Pieces',
                facts: [
                    ['Pieces', String(made.length)],
                    ['Piece size', `${sizeOf(made[0]?.width ?? 0, made[0]?.height ?? 0)} px`],
                    ['All pieces', byteLabel(bytes)],
                ],
            },
            ...(skipped.length ? [{ title: 'Skipped', facts: skipped }] : []),
        ],
    };
};

const makeSheet: Engine = async (files, o, context) => {
    const opened = await openAll(files, context);
    const made = await oneCanvas(
        contactSheet(
            opened.map(({ file, canvas }) => ({ name: file.name, canvas })),
            o,
        ),
        'contact-sheet',
        o,
        totalBytes(files),
    );
    return finished([made], [], `${count(files.length, 'image')} on the sheet`, { exact: true });
};

const zlibbed = async (data: Uint8Array<ArrayBuffer>) =>
    new Uint8Array(
        await new Response(
            new Blob([data]).stream().pipeThrough(new CompressionStream('deflate')),
        ).arrayBuffer(),
    );

const LOSSLESS = new Set(['png', 'gif', 'bmp']);
const PAGE_PREVIEW = 1400;

const toPdf: Engine = async (files, o, context) => {
    const pages: PdfPicture[] = [];
    const shown: MadeFile[] = [];
    for (const [index, file] of files.entries()) {
        const { canvas } = await openImage(file);
        const flat = onColor(canvas, '#ffffff');
        const { width, height } = flat;
        const { page, box } = placeImage(
            width,
            height,
            o.s('paper'),
            o.s('orientation') === 'Landscape',
            o.n('margin'),
        );
        const exact = LOSSLESS.has((await kindOf(file)) ?? '');
        const rgb = exact ? new Uint8Array(width * height * 3) : undefined;
        if (rgb) {
            const { data } = pixelsOf(flat);
            for (let from = 0, to = 0; from < data.length; from += 4) {
                rgb[to++] = data[from] ?? 0;
                rgb[to++] = data[from + 1] ?? 0;
                rgb[to++] = data[from + 2] ?? 0;
            }
        }
        pages.push({
            page,
            box,
            width,
            height,
            data: rgb
                ? await zlibbed(rgb)
                : new Uint8Array(await (await encode(flat, 'JPEG', 92)).arrayBuffer()),
            filter: rgb ? 'FlateDecode' : 'DCTDecode',
        });
        const scale = Math.min(1, PAGE_PREVIEW / Math.max(...page));
        const [sheet, pen] = canvasOf(page[0] * scale, page[1] * scale);
        pen.fillStyle = '#ffffff';
        pen.fillRect(0, 0, sheet.width, sheet.height);
        const [x, y, wide, tall] = box;
        pen.drawImage(flat, x * scale, y * scale, wide * scale, tall * scale);
        shown.push({
            name: `Page ${index + 1}`,
            blob: await encode(sheet, 'JPEG', 90),
            width: sheet.width,
            height: sheet.height,
            source: true,
        });
        context.progress(index + 1, files.length);
    }
    const apart = o.s('together') === 'One PDF for each image' && pages.length > 1;
    const own = apart ? pages.map((page) => imagePdf([page])) : [];
    const names = uniquePaths(files.map((file) => `${stemOf(file.name)}.pdf`));
    const blob = apart
        ? (
              await buildZip(
                  own.map((data, index) => ({ path: names[index] ?? `${index + 1}.pdf`, data })),
                  false,
              )
          ).blob
        : imagePdf(pages);
    const [first] = pages;
    const paper = o.s('paper');
    return {
        files: shown,
        exact: true,
        extras: apart
            ? [
                  { label: 'Every PDF (.zip)', name: 'images-pdf.zip', blob },
                  ...own.slice(0, 20).map((data, index) => ({
                      label: names[index] ?? `${index + 1}.pdf`,
                      name: names[index] ?? `${index + 1}.pdf`,
                      blob: data,
                  })),
              ]
            : [
                  {
                      label: 'PDF (.pdf)',
                      name: `${files.length === 1 ? stemOf(files[0]?.name ?? '') : 'images'}.pdf`,
                      blob,
                  },
              ],
        status: [
            apart ? count(pages.length, 'PDF') : `PDF with ${count(pages.length, 'page')}`,
            byteLabel(blob.size),
        ],
        tone: 'success',
        sections: [
            {
                title: 'PDF',
                facts: [
                    ['Pages', String(pages.length)],
                    [
                        'Paper',
                        paper === 'Image size'
                            ? paper
                            : `${paper}, ${o.s('orientation').toLowerCase()}`,
                    ],
                    [
                        'First page',
                        `${sizeOf(...((first?.page ?? [0, 0]).map((side) => Math.round((side / 72) * 25.4)) as [number, number]))} mm`,
                    ],
                    ['File', byteLabel(blob.size)],
                ],
            },
        ],
    };
};

const icons =
    (kind: 'favicon' | 'ico' | 'app'): Engine =>
    async (files, o) => {
        const [file] = files;
        if (!file) throw new ToolError('Add an image', 'Choose a logo or picture.');
        const { canvas } = await openImage(file);
        const small =
            Math.max(canvas.width, canvas.height) < (kind === 'app' ? 1024 : 256)
                ? 'The picture is small, so the largest icons look soft'
                : undefined;
        const facts: [string, string][] = [
            ['Source', `${sizeOf(canvas.width, canvas.height)} px`],
            ...(small ? [['Note', small] as [string, string]] : []),
        ];
        const tone = small ? 'warning' : 'success';
        if (kind === 'app') {
            const set = await appIcons(canvas, o);
            return {
                files: set.files,
                texts: set.texts,
                status: [
                    `${count(set.files.length, 'icon')} for iOS and Android`,
                    'ZIP with folders',
                ],
                tone,
                exact: true,
                base: 'app-icons',
                sections: [{ title: 'Icons', facts }],
            };
        }
        const stem = stemOf(file.name);
        if (kind === 'ico') {
            const set = await icoIcons(canvas, o, stem);
            return {
                files: set.files,
                extras: [{ label: 'Icon (.ico)', name: `${stem}.ico`, blob: set.ico }],
                status: [`${count(set.sizes.length, 'size')} in one .ico`, byteLabel(set.ico.size)],
                tone,
                exact: true,
                base: `${stem}-icons`,
                sections: [
                    {
                        title: 'Icon',
                        facts: [
                            ['Sizes', set.sizes.join(', ')],
                            ['File', byteLabel(set.ico.size)],
                            ...facts,
                        ],
                    },
                ],
            };
        }
        const set = await favicons(canvas, o);
        return {
            files: set.files,
            texts: set.texts,
            extras: [{ label: 'Favicon (.ico)', name: 'favicon.ico', blob: set.ico }],
            status: [`${count(set.files.length + 1, 'icon')}, a manifest and the HTML`, 'ZIP'],
            tone,
            exact: true,
            base: 'favicons',
            sections: [{ title: 'Icons', facts }],
        };
    };

const simulate: Engine = async (files, o, context) => {
    const seen = seenAs(o.s('vision'));
    const { files: made, skipped } = await eachImage(files, context, (opened) =>
        edited(
            opened,
            canvasFrom(shade(pixelsOf(opened.canvas), seen, o.n('strength') / 100)),
            `-${o.s('vision')}`,
        ),
    );
    const asked = o.s('palette').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [];
    const facts = asked.slice(0, 24).map((hex): [string, string] => {
        const color = shade(
            { width: 1, height: 1, data: new Uint8ClampedArray([...hexRgb(hex), 255]) },
            seen,
            o.n('strength') / 100,
        ).data;
        return [hex, rgbHex([color[0] ?? 0, color[1] ?? 0, color[2] ?? 0])];
    });
    return finished(made, skipped, `Shown as ${o.s('vision')} sees it`, {
        sections: facts.length ? [{ title: 'Palette', facts }] : [],
    });
};

const exactEdit = editing('Edited', '-edited', (canvas, o) => {
    const width = o.n('width') || canvas.width - o.n('x');
    const height = o.n('height') || canvas.height - o.n('y');
    if (o.n('x') >= canvas.width || o.n('y') >= canvas.height)
        throw new ToolError(
            'The crop starts outside the picture',
            `This image is ${sizeOf(canvas.width, canvas.height)} pixels. Use a smaller Left and Top.`,
        );
    const cut = o.areas.length
        ? transform(canvas, o)
        : crop(canvas, o.n('x'), o.n('y'), width, height);
    return rotate(cut, Number.parseInt(o.s('turn'), 10), o.b('flipX'), o.b('flipY'));
});

const circle = (canvas: Canvas, o: Options) => {
    const round = { ...o, b: (key: string) => key === 'circle' || o.b(key) };
    return frame(cropToShape(canvas, 1, o.n('anchorX'), o.n('anchorY')), round);
};

const share = (o: Options, key: string) => o.n(key) / 100;

const keyed = (white: boolean) =>
    cutOut('Background removed', (pixels, o) =>
        removeColor(pixels, {
            key: white ? [255, 255, 255] : o.b('auto') ? borderColor(pixels) : hexRgb(o.s('key')),
            tolerance: share(o, 'tolerance'),
            softness: share(o, 'softness'),
            edgesOnly: o.s('method') === 'From the edges',
            fringe: o.b('fringe'),
        }),
    );

export const saveAs: Engine = async (files, o, context) => {
    const { files: made } = await eachImage(files, context, async (opened) =>
        saved(opened, opened.canvas, formatFor(o.s('format')), o),
    );
    return finished(made, [], 'Saved', { exact: true });
};

const readable: Engine = async (files, _o, context) => {
    const { files: made } = await eachImage(files, context, async (opened) =>
        asPng(opened, opened.canvas, ''),
    );
    return finished(made, [], 'Opened');
};

export const ENGINES: Record<string, Engine> = {
    'save-as': saveAs,
    'open-image': readable,
    'photo-editor': editing('Edited', '-edited', (canvas, o) => edit(editObjects(canvas, o), o)),
    'image-cropper': editing('Cropped', '-cropped', edit),
    'image-rotator': editing('Rotated', '-rotated', edit),
    'image-flipper': editing('Mirrored', '-mirrored', edit),
    'add-border-and-frame': editing('Framed', '-framed', edit),
    'rounded-corners': editing('Corners rounded', '-rounded', edit),
    'circle-crop': editing('Cropped to a circle', '-circle', circle),
    'add-text-to-image': editing('Text added', '-text', edit),
    'image-filters': editing('Look applied', '-look', edit),
    'edit-image': exactEdit,
    'batch-rotate-flip-crop': editing('Edited', '-edited', edit),
    'batch-rotate': editing('Rotated', '-rotated', edit),
    'batch-crop-to-ratio': editing('Cropped', '-cropped', edit),
    'image-watermark': editing('Watermark added', '-watermark', watermark),
    'image-effects': effect(),
    'grayscale-image': effect('grayscale'),
    'sepia-filter': effect('sepia'),
    'invert-colors': effect('invert'),
    'duotone-effect': effect('duotone'),
    'posterize-image': effect('posterize'),
    'black-and-white-threshold': effect('threshold'),
    'emboss-effect': effect('emboss'),
    'edge-detection': effect('edges'),
    'photo-to-pencil-sketch': effect('sketch'),
    'halftone-generator': effect('halftone'),
    'pixelate-image': effect('pixelate'),
    'colorize-image': effect('colorize'),
    vignette: effect('vignette'),
    'film-grain': effect('grain'),
    'blur-image': effect('blur'),
    'sharpen-image': effect('sharpen'),
    'gamma-correction': effect('gamma'),
    'hue-shift': effect('hue'),
    solarize: effect('solarize'),
    'color-blindness-simulator': simulate,
    'screenshot-studio': shell(),
    'browser-mockup': shell('Browser'),
    'macos-window-frame': shell('macOS'),
    'windows-window-frame': shell('Windows'),
    'phone-mockup': shell('Phone'),
    'laptop-mockup': shell('Laptop'),
    'remove-solid-background': keyed(false),
    'remove-white-background': keyed(true),
    'remove-background': cutting(
        'Background removed',
        'No clear subject was found. It works on a person, animal or object that stands out.',
        async (canvas, _o, context) => {
            const { cutOutSubject } = await import('@/tools/images/models');
            return cutOutSubject(canvas, context);
        },
        (cut, o) => (o.b('square') ? onSquare(cut) : cut),
    ),
    'portrait-background-blur': withModel(
        'Background blurred',
        '-portrait',
        async (canvas, o, context) => {
            const { blurBehind } = await import('@/tools/images/models');
            return blurBehind(canvas, o.n('blur'), share(o, 'focus'), context);
        },
    ),
    'upscale-image': withModel('Enlarged 2×', '-2x', async (canvas, _o, context) => {
        const { doubleSize } = await import('@/tools/images/models');
        return doubleSize(canvas, context);
    }),
    'signature-extractor': cutOut('Signature lifted', (pixels, o) =>
        liftInk(pixels, {
            cutoff: share(o, 'cutoff'),
            softness: share(o, 'softness'),
            ...(o.b('recolor') ? { ink: hexRgb(o.s('ink')) } : {}),
        }),
    ),
    'green-screen-remover': cutOut('Screen removed', (pixels, o) =>
        removeScreen(pixels, {
            blue: o.s('screen') === 'Blue',
            tolerance: share(o, 'tolerance'),
            softness: share(o, 'softness'),
            spill: share(o, 'spill'),
        }),
    ),
    'blur-and-redact': covering('redacted'),
    'pixelate-area': covering('pixelated'),
    'image-watermark-remover': removeMark,
    'image-color-extractor': extractColors,
    'image-dimensions': describeImages,
    'image-viewer': describeImages,
    'exif-viewer': viewTags,
    'exif-remover': removeTags,
    'image-compare': compareImages,
    'image-compressor': converting('Compressed', { keepSmaller: true }),
    'image-optimizer': converting('Optimized', { keepSmaller: true }),
    'batch-compressor': converting('Compressed', { keepSmaller: true }),
    'image-converter': converting('Converted'),
    'batch-converter': converting('Converted'),
    'image-resizer': converting('Resized'),
    'batch-resize': converting('Resized'),
    'batch-image-processor': converting('Processed'),
    'jpg-to-png': converting('Converted', { to: 'PNG' }),
    'png-to-jpg': converting('Converted', { to: 'JPEG' }),
    'jpg-to-webp': converting('Converted', { to: 'WebP' }),
    'png-to-webp': converting('Converted', { to: 'WebP' }),
    'webp-to-jpg': converting('Converted', { to: 'JPEG' }),
    'webp-to-png': converting('Converted', { to: 'PNG' }),
    'avif-to-jpg': converting('Converted', { to: 'JPEG' }),
    'avif-to-png': converting('Converted', { to: 'PNG' }),
    'heic-to-jpg': converting('Converted', { to: 'JPEG' }),
    'bmp-to-png': converting('Converted', { to: 'PNG' }),
    'gif-to-png': converting('Converted', { to: 'PNG' }),
    'image-splitter': splitImage,
    'image-combiner': joining('combined', 'chosen'),
    'stitch-screenshots': joining('stitched', 'down'),
    'stitch-images-side-by-side': joining('side-by-side', 'across'),
    'contact-sheet': makeSheet,
    'images-to-pdf': toPdf,
    'gif-maker': makeGif,
    'gif-frame-extractor': gifFrames,
    'favicon-generator': icons('favicon'),
    'image-to-ico': icons('ico'),
    'app-icon-generator': icons('app'),
    'sprite-sheet-generator': makeSprites,
    'image-to-ascii-art': asciiArt,
    'image-to-base64': asBase64,
};

console.assert(
    ratioText(1920, 1080) === '16:9' && ratioText(1366, 768) === 'about 16:9',
    'ratios are named',
);
console.assert(base64Of(new TextEncoder().encode('Man')) === 'TWFu', 'Base64 matches RFC 4648');
console.assert(
    asciiLines(
        { width: 2, height: 1, data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]) },
        ' @',
        false,
    )[0]?.join('') === '@ ',
    'black is dense and white is blank',
);
