import { ToolError } from '@/tools/define';
import { canvasOf, copyOf, encode, type Canvas } from '@/tools/images/canvas';
import type { Options } from '@/tools/images/options';
import type { MadeFile, MadeText } from '@/tools/images/report';

const ROUNDING: Record<string, number> = { Square: 0, Rounded: 0.22, Circle: 0.5 };

export function drawIcon(source: Canvas, size: number, o: Options, maskable = false): Canvas {
    const [canvas, pen] = canvasOf(size, size);
    if (!maskable) {
        pen.beginPath();
        pen.roundRect(0, 0, size, size, size * (ROUNDING[o.s('shape')] ?? 0));
        pen.clip();
    }
    if (maskable || o.b('fill')) {
        pen.fillStyle = o.s('background');
        pen.fillRect(0, 0, size, size);
    }
    const inner = size * (1 - (Math.max(maskable ? 10 : 0, o.n('padding')) * 2) / 100);
    const zoom = Math.min(inner / source.width, inner / source.height);
    const width = Math.max(1, Math.round(source.width * zoom));
    const height = Math.max(1, Math.round(source.height * zoom));
    pen.drawImage(
        copyOf(source, width, height),
        Math.round((size - width) / 2),
        Math.round((size - height) / 2),
    );
    return canvas;
}

export function icoFile(images: { size: number; data: Uint8Array }[]) {
    const head = 6 + images.length * 16;
    const out = new Uint8Array(images.reduce((sum, image) => sum + image.data.length, head));
    const view = new DataView(out.buffer);
    view.setUint16(2, 1, true);
    view.setUint16(4, images.length, true);
    let at = head;
    images.forEach(({ size, data }, index) => {
        const entry = 6 + index * 16;
        out[entry] = size % 256;
        out[entry + 1] = size % 256;
        view.setUint16(entry + 4, 1, true);
        view.setUint16(entry + 6, 32, true);
        view.setUint32(entry + 8, data.length, true);
        view.setUint32(entry + 12, at, true);
        out.set(data, at);
        at += data.length;
    });
    return out;
}

const png = async (canvas: Canvas) => encode(canvas, 'PNG');

const made = async (name: string, canvas: Canvas): Promise<MadeFile> => ({
    name,
    blob: await png(canvas),
    width: canvas.width,
    height: canvas.height,
});

async function makeIco(source: Canvas, sizes: number[], o: Options) {
    const images = await Promise.all(
        sizes.map(async (size) => ({
            size,
            data: new Uint8Array(await (await png(drawIcon(source, size, o))).arrayBuffer()),
        })),
    );
    return new Blob([icoFile(images)], { type: 'image/x-icon' });
}

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

export async function icoIcons(source: Canvas, o: Options, stem: string) {
    const sizes = ICO_SIZES.filter((size) => o.b(`size${size}`));
    if (!sizes.length)
        throw new ToolError('Pick at least one size', 'Turn on one or more of the icon sizes.');
    return {
        files: await Promise.all(
            sizes.map((size) => made(`${stem}-${size}.png`, drawIcon(source, size, o))),
        ),
        ico: await makeIco(source, sizes, o),
        sizes,
    };
}

export const htmlText = (text: string) =>
    text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`);

export async function favicons(source: Canvas, o: Options) {
    const name = o.s('siteName').trim() || 'My site';
    const files = await Promise.all([
        made('favicon-16x16.png', drawIcon(source, 16, o)),
        made('favicon-32x32.png', drawIcon(source, 32, o)),
        made('favicon-48x48.png', drawIcon(source, 48, o)),
        made('apple-touch-icon.png', drawIcon(source, 180, o)),
        made('icon-192.png', drawIcon(source, 192, o)),
        made('icon-512.png', drawIcon(source, 512, o)),
        made('icon-maskable-512.png', drawIcon(source, 512, o, true)),
    ]);
    const manifest = `${JSON.stringify(
        {
            name,
            short_name: name.slice(0, 12).trim(),
            icons: [
                { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
                {
                    src: '/icon-maskable-512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                },
            ],
            theme_color: o.s('background'),
            background_color: o.s('background'),
            display: 'standalone',
        },
        null,
        2,
    )}\n`;
    const html = [
        '<link rel="icon" href="/favicon.ico" sizes="48x48">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '<link rel="manifest" href="/site.webmanifest">',
        `<meta name="application-name" content="${htmlText(name)}">`,
        '',
    ].join('\n');
    const texts: MadeText[] = [
        { label: 'HTML tags (.html)', name: 'favicon.html', type: 'text/html', content: html },
        {
            label: 'Web manifest (.webmanifest)',
            name: 'site.webmanifest',
            type: 'application/manifest+json',
            content: manifest,
        },
    ];
    return { files, texts, ico: await makeIco(source, [16, 32, 48], o) };
}

const APPLE = [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024];
const ANDROID = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

const APPLE_USES: [string, number, number][] = [
    ['iphone', 20, 2],
    ['iphone', 20, 3],
    ['iphone', 29, 2],
    ['iphone', 29, 3],
    ['iphone', 40, 2],
    ['iphone', 40, 3],
    ['iphone', 60, 2],
    ['iphone', 60, 3],
    ['ipad', 20, 1],
    ['ipad', 20, 2],
    ['ipad', 29, 1],
    ['ipad', 29, 2],
    ['ipad', 40, 1],
    ['ipad', 40, 2],
    ['ipad', 76, 1],
    ['ipad', 76, 2],
    ['ipad', 83.5, 2],
    ['ios-marketing', 1024, 1],
];

export async function appIcons(source: Canvas, o: Options) {
    const set = 'ios/AppIcon.appiconset';
    const files = await Promise.all([
        ...APPLE.map((size) => made(`${set}/Icon-${size}.png`, drawIcon(source, size, o))),
        ...Object.entries(ANDROID).map(([density, size]) =>
            made(`android/mipmap-${density}/ic_launcher.png`, drawIcon(source, size, o)),
        ),
        made('android/play-store-512.png', drawIcon(source, 512, o)),
    ]);
    const contents = `${JSON.stringify(
        {
            images: APPLE_USES.map(([idiom, size, scale]) => ({
                idiom,
                size: `${size}x${size}`,
                scale: `${scale}x`,
                filename: `Icon-${size * scale}.png`,
            })),
            info: { author: 'xcode', version: 1 },
        },
        null,
        2,
    )}\n`;
    const texts: MadeText[] = [
        {
            label: 'Xcode icon list (.json)',
            name: `${set}/Contents.json`,
            type: 'application/json',
            content: contents,
        },
    ];
    return { files, texts };
}

console.assert(
    APPLE_USES.every(([, size, scale]) => APPLE.includes(size * scale)),
    'every icon Xcode asks for is made',
);

const ico = icoFile([
    { size: 16, data: new Uint8Array([1, 2]) },
    { size: 256, data: new Uint8Array([3]) },
]);
console.assert(
    ico.length === 41 && ico[2] === 1 && ico[4] === 2 && ico[22] === 0 && ico[34] === 40,
    'an icon file lists each size and where it starts',
);

type Sprite = { name: string; canvas: Canvas };
type Placed = { name: string; x: number; y: number; width: number; height: number };

export function placeSprites(
    sizes: { name: string; width: number; height: number }[],
    layout: string,
    columns: number,
    padding: number,
) {
    const across = columns || Math.ceil(Math.sqrt(sizes.length));
    const placed: Placed[] = [];
    if (layout === 'Uniform grid') {
        const wide = Math.max(...sizes.map((size) => size.width)) + padding * 2;
        const tall = Math.max(...sizes.map((size) => size.height)) + padding * 2;
        sizes.forEach((size, index) =>
            placed.push({
                ...size,
                x: (index % across) * wide + Math.floor((wide - size.width) / 2),
                y: Math.floor(index / across) * tall + Math.floor((tall - size.height) / 2),
            }),
        );
        return {
            placed,
            width: Math.min(across, sizes.length) * wide,
            height: Math.ceil(sizes.length / across) * tall,
        };
    }
    const area = sizes.reduce(
        (sum, size) => sum + (size.width + padding * 2) * (size.height + padding * 2),
        0,
    );
    const limit = Math.max(
        ...sizes.map((size) => size.width + padding * 2),
        columns ? 0 : Math.ceil(Math.sqrt(area) * 1.1),
    );
    let x = 0;
    let y = 0;
    let tall = 0;
    let wide = 0;
    let inRow = 0;
    for (const size of [...sizes].sort((a, b) => b.height - a.height)) {
        const width = size.width + padding * 2;
        if (inRow && (columns ? inRow >= columns : x + width > limit)) {
            x = 0;
            y += tall;
            tall = 0;
            inRow = 0;
        }
        placed.push({ ...size, x: x + padding, y: y + padding });
        x += width;
        inRow += 1;
        tall = Math.max(tall, size.height + padding * 2);
        wide = Math.max(wide, x);
    }
    return { placed, width: wide, height: y + tall };
}

const classOf = (name: string) =>
    name
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'image';

export async function spriteSheet(sprites: Sprite[], o: Options) {
    const prefix = classOf(o.s('prefix') || 'sprite');
    const used = new Map<string, number>();
    const named = sprites.map(({ name, canvas }) => {
        const base = classOf(name);
        const seen = used.get(base) ?? 0;
        used.set(base, seen + 1);
        return { name: seen ? `${base}-${seen + 1}` : base, canvas };
    });
    const { placed, width, height } = placeSprites(
        named.map(({ name, canvas }) => ({ name, width: canvas.width, height: canvas.height })),
        o.s('layout'),
        o.n('columns'),
        o.n('padding'),
    );
    const [canvas, pen] = canvasOf(width, height);
    for (const spot of placed) {
        const sprite = named.find((one) => one.name === spot.name);
        if (sprite) pen.drawImage(sprite.canvas, spot.x, spot.y);
    }
    const css = [
        `.${prefix} {\n    display: inline-block;\n    background: url("${prefix}.png") no-repeat;\n}`,
        ...placed.map(
            (spot) =>
                `.${prefix}-${spot.name} {\n    width: ${spot.width}px;\n    height: ${spot.height}px;\n    background-position: ${-spot.x}px ${-spot.y}px;\n}`,
        ),
        '',
    ]
        .join('\n\n')
        .replaceAll('-0px', '0px');
    const json = `${JSON.stringify(
        {
            image: `${prefix}.png`,
            width,
            height,
            frames: Object.fromEntries(
                placed.map(({ name, ...spot }) => [
                    name,
                    { x: spot.x, y: spot.y, width: spot.width, height: spot.height },
                ]),
            ),
        },
        null,
        2,
    )}\n`;
    const texts: MadeText[] = [
        { label: 'CSS classes (.css)', name: `${prefix}.css`, type: 'text/css', content: css },
        {
            label: 'Positions (.json)',
            name: `${prefix}.json`,
            type: 'application/json',
            content: json,
        },
    ];
    return { file: await made(`${prefix}.png`, canvas), texts, width, height };
}

const packed = placeSprites(
    [
        { name: 'a', width: 10, height: 10 },
        { name: 'b', width: 20, height: 30 },
        { name: 'c', width: 10, height: 10 },
    ],
    'Packed rows',
    0,
    1,
).placed;
console.assert(
    packed.every((a) =>
        packed.every(
            (b) =>
                a === b ||
                a.x + a.width <= b.x ||
                b.x + b.width <= a.x ||
                a.y + a.height <= b.y ||
                b.y + b.height <= a.y,
        ),
    ),
    'packed sprites never overlap',
);
