import RENAMES from '@/data/tool-renames.json';
import type { PdfImagesFound } from '@/lib/pdf-images';
import { megabytes, ratioOf } from '@/lib/photo-effects';
import type { HistorySeed } from '@/lib/tool-history';
import { valueText, type SettingField } from '@/lib/tool-settings';
import type { WorkPlan } from '@/hooks/use-work-progress';

type Value = string | number | boolean;

export type BatchThumb = {
    transform?: string;
    aspect?: string;
    radius?: number;
    pad?: number;
    padColor?: string;
    border?: number;
    borderColor?: string;
    shadow?: number;
    image?: string;
};

export type BatchSource = {
    name: string;
    width: number;
    height: number;
    bytes: number;
    url?: string;
    pdf?: PdfImagesFound;
    files?: BatchSource[];
};

export type BatchPlan = {
    files: string;
    filesDetail: string;
    count: number;
    columns?: number;
    gap?: number;
    background?: string;
    thumb?: BatchThumb;
    captions: string[];
    summary: string;
    facts: [string, string][];
    code?: string[];
    action: string;
    note?: string;
    same?: boolean;
    left?: string;
};

const SOURCE = { width: 4032, height: 3024, bytes: 3.6 * 1024 * 1024, count: 24 };

export const SAMPLE_IMAGE: BatchSource = {
    name: 'IMG_0120.jpg',
    width: SOURCE.width,
    height: SOURCE.height,
    bytes: SOURCE.bytes,
};

const PER_PIXEL: Record<string, number> = { PNG: 1.1, JPEG: 0.36, WebP: 0.2, AVIF: 0.13 };

const EXT: Record<string, string> = { PNG: 'png', JPEG: 'jpg', WebP: 'webp', AVIF: 'avif' };

const FORMAT_OF: Record<string, string> = {
    png: 'PNG',
    jpg: 'JPEG',
    webp: 'WebP',
    avif: 'AVIF',
    bmp: 'BMP',
    gif: 'GIF',
};

export function encodedBytes(width: number, height: number, format: string, quality = 82) {
    const lossy = format !== 'PNG';
    const q = Math.min(Math.max(quality, 1), 100) / 100;
    return width * height * (PER_PIXEL[format] ?? 1.1) * (lossy ? 0.15 + q * q : 1);
}

const name = (index: number, ext = 'jpg') => `IMG_0${120 + index}.${ext}`;

const on = (value: Value | undefined) => value === true || value === 'On';

function fitSize(
    width: number | undefined,
    height: number | undefined,
    keep: boolean,
    from: { width: number; height: number } = SOURCE,
): [number, number] {
    const ratio = from.width / from.height;
    if ((width || height) && !keep) return [width ?? from.width, height ?? from.height];
    if (width && height)
        return width / height > ratio
            ? [Math.round(height * ratio), height]
            : [width, Math.round(width / ratio)];
    if (width) return [width, Math.round(width / ratio)];
    if (height) return [Math.round(height * ratio), height];
    return [from.width, from.height];
}

export function batchPlan(
    kind: string,
    fields: SettingField[],
    values: Record<string, Value>,
    source: BatchSource = SAMPLE_IMAGE,
): BatchPlan {
    const sourceFiles = source.files ?? [];
    const raw = (key: string) =>
        key in values ? values[key] : fields.find((field) => field.key === key)?.i;
    const num = (key: string, fallback = 0) => {
        const value = Number(raw(key));
        return raw(key) !== undefined && raw(key) !== '' && Number.isFinite(value)
            ? value
            : fallback;
    };
    const text = (key: string, fallback = '') => String(raw(key) ?? fallback);
    const quality = num('quality', 82);
    const many = (
        format: string,
        size: [number, number],
        source = 'jpg',
        extra: Partial<BatchPlan> = {},
    ): BatchPlan => {
        const each = encodedBytes(size[0], size[1], format, quality);
        const ext = EXT[format] ?? format.toLowerCase();
        const lossy = format !== 'PNG' && fields.some((field) => field.key === 'quality');
        const actualFiles = sourceFiles;
        const count = actualFiles.length || SOURCE.count;
        const before = actualFiles.length
            ? actualFiles.reduce((sum, file) => sum + file.bytes, 0)
            : SOURCE.bytes * SOURCE.count;
        const detail = `${size[0]} × ${size[1]} · ${format}${lossy ? ` ${quality}%` : ''}`;
        const captions = actualFiles.length
            ? actualFiles.map(
                  (file) =>
                      `${file.name} → .${ext} · ${file.width} × ${file.height} → ${size[0]} × ${size[1]}`,
              )
            : Array.from(
                  { length: SOURCE.count },
                  (_, index) =>
                      `${name(index, ext)} · ${megabytes(SOURCE.bytes)} → ${megabytes(each * (1 + (index % 5) * 0.06))}`,
              ).map((caption, index) =>
                  source === ext
                      ? caption
                      : caption.replace(name(index, ext), `${name(index, source)} → .${ext}`),
              );
        return {
            files: `${count} images`,
            filesDetail: megabytes(before),
            count,
            captions,
            summary: `${megabytes(before)} → ≈ ${megabytes(each * count * 1.12)} · ${detail}`,
            facts: [
                ['Images', String(count)],
                ['Each', detail],
                ['Before', megabytes(before)],
                ['After, estimated', `≈ ${megabytes(each * count * 1.12)}`],
            ],
            action: `Export ${count}`,
            ...extra,
        };
    };
    const pair = (format: string, size: [number, number], note?: string): BatchPlan => {
        const bytes = encodedBytes(size[0], size[1], format, quality);
        const ext = EXT[format] ?? 'png';
        const lossy = format !== 'PNG' && fields.some((field) => field.key === 'quality');
        const stem = source.name.replace(/\.[^.]+$/, '');
        const original = `${source.width} × ${source.height} · ${megabytes(source.bytes)}`;
        return {
            files: source.name,
            filesDetail: original,
            count: 2,
            columns: 2,
            left: 'Original and result',
            thumb: { aspect: `${size[0]} / ${size[1]}`, image: source.url },
            captions: [
                `Original · ${source.name} · ${original}`,
                `Result · ${stem}.${ext} · ${size[0]} × ${size[1]} · ${megabytes(bytes)}`,
            ],
            summary: [
                `${megabytes(source.bytes)} → ${megabytes(bytes)}`,
                `${format}${lossy ? ` ${quality}%` : ''}`,
                note,
            ]
                .filter(Boolean)
                .join(' · '),
            facts: [
                ['Original', original],
                ['Result', `${size[0]} × ${size[1]} · ${megabytes(bytes)}`],
                ['File', `${stem}.${ext}`],
            ],
            action: 'Download',
        };
    };
    const converted = /^(\w+)-to-(\w+)$/.exec(kind);
    if (converted) {
        const from = converted[1] ?? 'jpg';
        const format = FORMAT_OF[converted[2] ?? 'png'] ?? 'PNG';
        return many(format, [SOURCE.width, SOURCE.height], from, {
            files: `24 ${FORMAT_OF[from] ?? from.toUpperCase()} images`,
        });
    }
    switch (kind) {
        case 'batch-resize':
        case 'batch-image-processor': {
            const width = num('width', kind === 'batch-resize' ? 1200 : 0) || undefined;
            const height = num('height') || undefined;
            const format = text(kind === 'batch-resize' ? 'format' : 'type', 'PNG');
            const plan = many(
                format,
                fitSize(width, height, on(raw(kind === 'batch-resize' ? 'lock' : 'keep'))),
            );
            const typos = ['Width', 'Height'].filter((label) => {
                const typed = text(label.toLowerCase()).trim();
                return typed !== '' && !Number.isFinite(Number(typed));
            });
            if (typos.length)
                plan.summary = `${typos.join(' and ')} must be a number of pixels · ${plan.summary}`;
            const filter = text('filter-results').trim().toLowerCase();
            if (!filter) return plan;
            const captions = plan.captions.filter((caption) =>
                caption.toLowerCase().includes(filter),
            );
            return {
                ...plan,
                captions,
                count: captions.length,
                note: captions.length ? undefined : `No file names match “${filter}”`,
            };
        }
        case 'batch-convert':
        case 'batch-compress':
            return many(text('format', 'WebP'), [SOURCE.width, SOURCE.height]);
        case 'optimize':
            return many('JPEG', [SOURCE.width, SOURCE.height], 'jpg', {
                summary: '86 MB → ≈ 61 MB · metadata removed · same size and format',
            });
        case 'image-compressor':
            return pair(text('type', 'WebP'), [source.width, source.height]);
        case 'image-converter':
            return pair(text('type', 'WebP'), [source.width, source.height]);
        case 'image-resizer': {
            const percent = text('unit', 'Pixels') === 'Percent';
            const scale = num('percent', 50) / 100;
            const size: [number, number] = percent
                ? [Math.round(source.width * scale), Math.round(source.height * scale)]
                : fitSize(
                      num('width') || undefined,
                      num('height') || undefined,
                      on(raw('keep')),
                      source,
                  );
            return pair(
                text('type', 'PNG'),
                size,
                percent
                    ? `${Math.round(scale * 100)}%`
                    : on(raw('keep'))
                      ? 'ratio kept'
                      : 'stretched',
            );
        }
        case 'split': {
            const columns = Math.min(Math.max(Math.round(num('columns', 3)), 1), 12);
            const rows = Math.min(Math.max(Math.round(num('rows', 3)), 1), 12);
            const tile = [Math.round(SOURCE.width / columns), Math.round(SOURCE.height / rows)];
            return {
                files: 'IMG_0120.jpg',
                filesDetail: '4032 × 3024 · 3.6 MB',
                count: columns * rows,
                columns,
                same: true,
                gap: 2,
                thumb: { aspect: `${tile[0]} / ${tile[1]}`, radius: 0 },
                captions: Array.from(
                    { length: columns * rows },
                    (_, index) =>
                        `tile-${Math.floor(index / columns) + 1}-${(index % columns) + 1}.png`,
                ),
                summary: `${columns * rows} tiles · ${tile[0]} × ${tile[1]} px each`,
                facts: [
                    ['Grid', `${columns} × ${rows}`],
                    ['Tile', `${tile[0]} × ${tile[1]} px`],
                    ['Files', `${columns * rows} PNG in a ZIP`],
                ],
                action: 'Export tiles',
            };
        }
        case 'combine':
        case 'stitch-vertical':
        case 'stitch-horizontal': {
            const vertical =
                kind === 'stitch-vertical' ||
                (kind === 'combine' && text('direction', 'Horizontal') === 'Vertical');
            const gap = Math.max(0, num('gap'));
            const count = kind === 'combine' ? 4 : 5;
            const width = vertical ? 1290 : 1290 * count + gap * (count - 1);
            const height = vertical ? 2796 * count + gap * (count - 1) : 2796;
            const label = kind === 'stitch-vertical' ? 'Screenshot' : 'IMG_01';
            return {
                files: `${count} images`,
                filesDetail: `${(count * 2.4).toFixed(1)} MB`,
                count,
                columns: vertical ? 1 : count,
                gap: gap / 4,
                background: text('background', '#eef2ff'),
                thumb: {
                    aspect: vertical ? '1290 / 400' : '1290 / 2796',
                    radius: 0,
                },
                captions: Array.from({ length: count }, () => ''),
                summary: `${count} images → 1 · ${width} × ${height} px · gap ${gap} px`,
                facts: [
                    [
                        'Order',
                        label === 'Screenshot'
                            ? `Screenshot 1–${count}.png`
                            : `${label}40–${39 + count}.png`,
                    ],
                    ['Direction', vertical ? 'Top to bottom' : 'Left to right'],
                    ['Result', `${width} × ${height} px`],
                    ['Gap', `${gap} px · ${text('background', '#eef2ff')}`],
                ],
                action: 'Download',
            };
        }
        case 'contact-sheet': {
            const columns = Math.min(Math.max(Math.round(num('columns', 4)), 1), 12);
            const tile = num('tile', 180);
            const rows = Math.ceil(SOURCE.count / columns);
            const captions = on(raw('captions'));
            const dark = text('background', 'White') === 'Dark';
            const count = sourceFiles.length || SOURCE.count;
            const before = sourceFiles.length
                ? sourceFiles.reduce((sum, file) => sum + file.bytes, 0)
                : SOURCE.bytes * SOURCE.count;
            const actualRows = Math.ceil(count / columns);
            return {
                files: `${count} images`,
                filesDetail: megabytes(before),
                count,
                columns,
                gap: 4,
                background: dark ? '#1f2937' : '#ffffff',
                captions: sourceFiles.length
                    ? sourceFiles.map((file) => (captions ? file.name : ''))
                    : Array.from({ length: SOURCE.count }, (_, index) =>
                          captions ? name(index) : '',
                      ),
                summary: `1 sheet · ${columns} × ${actualRows || rows} · ${columns * tile} × ${actualRows * (tile + (captions ? 24 : 0))} px`,
                facts: [
                    ['Images', String(count)],
                    ['Grid', `${columns} × ${actualRows || rows}`],
                    ['Tile', `${tile} px · ${captions ? 'with' : 'no'} file names`],
                ],
                action: 'Download',
            };
        }
        case 'batch-transform':
        case 'batch-rotate':
        case 'batch-crop': {
            const angle = num('angle');
            const turns = [
                angle ? `rotate(${angle}deg)` : '',
                on(raw('flipX')) ? 'scaleX(-1)' : '',
                on(raw('flipY')) ? 'scaleY(-1)' : '',
            ].filter(Boolean);
            const ratio = ratioOf(text('ratio'));
            const anchored = fields.some((field) => field.key === 'anchorX');
            const pad = num('padding') / 8;
            return many('JPEG', [SOURCE.width, SOURCE.height], 'jpg', {
                thumb: {
                    transform: turns.join(' ') || undefined,
                    aspect: ratio ? String(ratio) : undefined,
                    radius: fields.some((field) => field.key === 'radius')
                        ? num('radius') / 4
                        : undefined,
                    pad: pad || undefined,
                    padColor: text('background', '#eef2ff'),
                    border: num('border') / 4 || undefined,
                    borderColor: text('borderColor', '#ffffff'),
                    shadow: num('shadow') || undefined,
                },
                summary: [
                    ratio ? `Crop ${text('ratio')}` : 'No crop',
                    anchored && ratio
                        ? `focus ${num('anchorX', 50)}% × ${num('anchorY', 50)}%`
                        : '',
                    fields.some((field) => field.key === 'angle') ? `turn ${angle}°` : '',
                    on(raw('flipX')) ? 'mirrored' : '',
                    on(raw('flipY')) ? 'flipped' : '',
                ]
                    .filter(Boolean)
                    .join(' · '),
            });
        }
        case 'gif-maker': {
            const width = num('width', 480);
            const delay = num('delay', 150);
            const frames = 12;
            const bytes = width * width * frames * 0.35;
            return {
                files: '12 frames',
                filesDetail: '9.6 MB',
                count: frames,
                background: text('background', '#eef2ff'),
                captions: Array.from(
                    { length: frames },
                    (_, index) => `Frame ${index + 1} · ${(delay / 1000).toFixed(2)} s`,
                ),
                summary: `GIF · ${width} px · ${((frames * delay) / 1000).toFixed(1)} s · ${on(raw('loop')) ? 'loops' : 'plays once'} · ≈ ${megabytes(bytes)}`,
                facts: [
                    ['Frames', String(frames)],
                    ['Delay', `${delay} ms`],
                    ['Size', `${width} × ${width}`],
                ],
                action: 'Download',
            };
        }
        case 'gif-frames':
            return {
                files: 'party.gif',
                filesDetail: '24 frames · 1.8 MB',
                count: 24,
                captions: Array.from(
                    { length: 24 },
                    (_, index) => `frame-${String(index + 1).padStart(2, '0')}.png`,
                ),
                summary: '24 frames from party.gif · ZIP ≈ 3.1 MB',
                facts: [
                    ['Source', 'party.gif · 24 frames'],
                    ['Each', '480 × 480 PNG'],
                    ['Length', '2.4 s'],
                ],
                action: 'Export 24',
            };
        case 'favicon-generator':
        case 'ico':
        case 'app-icons': {
            const sizes =
                kind === 'ico'
                    ? [16, 32, 48, 256]
                    : kind === 'app-icons'
                      ? [1024, 180, 167, 152, 120, 512, 192, 48]
                      : [16, 32, 48, 180, 192, 512];
            const file = (size: number) =>
                kind === 'ico'
                    ? `${size} × ${size} in favicon.ico`
                    : kind === 'app-icons'
                      ? `icon-${size}.png`
                      : size === 180
                        ? 'apple-touch-icon.png'
                        : `favicon-${size}x${size}.png`;
            const html = kind === 'favicon-generator' && text('view', 'Icons') === 'HTML';
            return {
                files: 'logo.png',
                filesDetail: '1024 × 1024 · 210 KB',
                count: html ? 0 : sizes.length,
                columns: 4,
                thumb: { aspect: '1', radius: kind === 'app-icons' ? 12 : 4 },
                captions: sizes.map(file),
                code: html
                    ? [
                          '<link rel="icon" href="/favicon.ico" sizes="48x48">',
                          '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
                          '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
                          '<link rel="manifest" href="/site.webmanifest">',
                      ]
                    : undefined,
                summary:
                    kind === 'ico'
                        ? 'favicon.ico · 4 sizes · ≈ 96 KB'
                        : kind === 'app-icons'
                          ? '8 icons for iOS and Android · ZIP ≈ 420 KB'
                          : html
                            ? 'HTML and manifest to paste into <head>'
                            : '6 PNG files, favicon.ico and site.webmanifest',
                facts: [
                    ['Source', 'logo.png · 1024 × 1024'],
                    ['Sizes', sizes.map(String).join(', ')],
                ],
                action: 'Download',
            };
        }
        case 'sprite-sheet-generator': {
            const columns = Math.min(Math.max(Math.round(num('columns', 4)), 1), 32);
            const padding = num('padding', 2);
            const count = 12;
            const rows = Math.ceil(count / columns);
            const cell = 64;
            return {
                files: '12 icons',
                filesDetail: '64 × 64 PNG',
                count,
                columns,
                gap: padding,
                thumb: { aspect: '1', radius: 0 },
                captions: Array.from({ length: count }, (_, index) => `icon-${index + 1}.png`),
                summary: `sprite.png · ${columns * cell + (columns + 1) * padding} × ${rows * cell + (rows + 1) * padding} px · ${columns} × ${rows}`,
                facts: [
                    ['Sprites', String(count)],
                    ['Grid', `${columns} × ${rows}`],
                    ['Padding', `${padding} px`],
                ],
                code: [
                    `.icon { background: url(sprite.png); width: ${cell}px; height: ${cell}px; }`,
                ],
                action: 'Download',
            };
        }
        case 'extract-images': {
            const pdf = source.pdf;
            if (pdf) {
                const captions = pdf.images.flatMap((count, page) =>
                    Array.from(
                        { length: count },
                        (_, index) => `page-${page + 1}-image-${index + 1}.png`,
                    ),
                );
                const withImages = pdf.images.filter(Boolean).length;
                const pages = `${pdf.pages} ${pdf.pages === 1 ? 'page' : 'pages'}`;
                const found = `${captions.length} ${captions.length === 1 ? 'image' : 'images'}`;
                return {
                    files: source.name,
                    filesDetail: `${pages} · ${megabytes(source.bytes)}`,
                    count: captions.length,
                    captions,
                    summary: `${found} from ${withImages} of ${pages} · PNG in a ZIP`,
                    facts: [
                        ['Source', `${source.name} · ${pages}`],
                        ['Found', found],
                    ],
                    action: captions.length ? `Export ${captions.length}` : 'Export',
                };
            }
            return {
                files: 'report.pdf',
                filesDetail: '12 pages · 8.4 MB',
                count: 18,
                captions: Array.from(
                    { length: 18 },
                    (_, index) =>
                        `page-${Math.floor(index / 2) + 1}-image-${(index % 2) + 1}.${index % 3 ? 'jpg' : 'png'}`,
                ),
                summary: '18 images from 12 pages · ZIP ≈ 6.2 MB',
                facts: [
                    ['Source', 'report.pdf · 12 pages'],
                    ['Found', '18 images'],
                ],
                action: 'Export 18',
            };
        }
        case 'svg-to-png': {
            const width = num('width', 1024);
            const height = num('height', 1024);
            const source = text('source').trim();
            const box = /viewBox="([\d.\s-]+)"/.exec(source)?.[1]?.trim().split(/\s+/).map(Number);
            const shapes = (
                source.match(/<(path|rect|circle|ellipse|polygon|line|polyline)\b/g) ?? []
            ).length;
            const svgRatio = box && box[2] && box[3] ? box[2] / box[3] : 1;
            const stretch = text('fit', 'contain') === 'stretch';
            const drawn = stretch
                ? [width, height]
                : svgRatio > width / height
                  ? [width, Math.round(width / svgRatio)]
                  : [Math.round(height * svgRatio), height];
            return {
                files: source ? 'Pasted SVG' : 'icon.svg',
                filesDetail: source ? `${source.length} characters` : '2 KB',
                count: 1,
                columns: 3,
                thumb: { aspect: `${width} / ${height}` },
                captions: [`icon.png · ${width} × ${height}`],
                summary: [
                    `icon.png · ${width} × ${height} px`,
                    stretch ? 'stretched' : `drawn ${drawn[0]} × ${drawn[1]}, centred`,
                    source
                        ? source.startsWith('<svg') || source.includes('<svg')
                            ? `${shapes} ${shapes === 1 ? 'shape' : 'shapes'}`
                            : 'not SVG markup'
                        : '',
                ]
                    .filter(Boolean)
                    .join(' · '),
                facts: [
                    ['Output', `${width} × ${height} PNG`],
                    ['Fit', stretch ? 'Stretch' : 'Contain'],
                ],
                action: 'Download',
            };
        }
        default:
            return many('WebP', [SOURCE.width, SOURCE.height]);
    }
}

const KIND_OF: Record<string, string> = Object.fromEntries(
    Object.entries(RENAMES as Record<string, string>)
        .filter(([old]) => old.startsWith('image-workflow-'))
        .map(([old, now]) => [now, old.replace(/^image-workflow-/, '')]),
);

export function batchKind(toolId: string) {
    return KIND_OF[toolId] ?? toolId.replace(/^image-workflow-/, '');
}

console.assert(
    batchKind('extract-pdf-images') === 'extract-images' &&
        batchKind('image-splitter') === 'split' &&
        batchKind('batch-resize') === 'batch-resize',
    'renamed batch tools keep their own plan',
);

export function batchHistory(
    title: string,
    plan: BatchPlan,
    fields: SettingField[],
): HistorySeed[] {
    const first = fields.find((field) => !['button', 'file'].includes(field.k) && !field.view);
    return [
        { label: `Add ${plan.files}`, kind: 'open', minutesAgo: 52 },
        ...(first
            ? [
                  {
                      label: `${first.l} ${valueText(first.i) || '—'}${first.u ?? ''}`,
                      kind: 'setting' as const,
                      minutesAgo: 50,
                  },
              ]
            : []),
        { label: title, kind: 'run', minutesAgo: 47 },
        { label: plan.action, kind: 'export', minutesAgo: 46 },
    ];
}

export function batchWork(title: string, plan: BatchPlan): WorkPlan {
    return {
        title: `${title} · ${plan.files}`,
        steps: [
            { label: `Read ${plan.files}`, seconds: 2 },
            { label: title, seconds: 6, total: Math.max(plan.count, 1), unit: 'files' },
            {
                label: plan.action === 'Download' ? 'Write the file' : 'Pack them into a ZIP',
                seconds: 2,
            },
        ],
    };
}

const field = (key: string, k: string, i?: Value): SettingField => ({ key, l: key, k, i });
console.assert(
    batchPlan('split', [field('columns', 'number', 3), field('rows', 'number', 2)], {}).count === 6,
    'split makes columns × rows tiles',
);
console.assert(
    encodedBytes(100, 100, 'WebP', 40) < encodedBytes(100, 100, 'WebP', 90),
    'lower quality is smaller',
);
console.assert(
    batchPlan('png-to-jpg', [field('quality', 'number', 82)], {}).captions[0]?.includes(
        '.png → .jpg',
    ) === true,
    'conversions name both formats',
);
console.assert(fitSize(1200, undefined, true).join() === '1200,900', 'width keeps the ratio');
console.assert(
    fitSize(1200, undefined, false).join() === '1200,3024',
    'width alone stretches when the ratio is free',
);

console.assert(
    batchPlan(
        'image-resizer',
        [{ key: 'keep', l: 'Keep ratio', k: 'switch', i: true }],
        { width: 100 },
        { name: 'a.png', width: 1000, height: 500, bytes: 1000 },
    ).facts[1]?.[1]?.startsWith('100 × 50') === true,
    'an opened image sets the size the resize keeps the ratio of',
);
