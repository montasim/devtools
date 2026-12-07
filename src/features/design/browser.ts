import {
    FAVICON_HTML,
    favicons,
    manifest,
    readPicture,
    zip,
    type Picture,
} from '@/features/image/image';
import { canvasAt, encodeCanvas as encode } from '@/features/image/browser-canvas';
import { simulate, type GradientAsset } from './drawing';

const PIXEL_LIMIT = 24_000_000;
const bytes = (value: string) => new TextEncoder().encode(value);
export const svgUrl = (svg: string) =>
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

export async function rasterSvg(
    svg: string,
    width?: number,
    height?: number,
    fit = 'contain',
    mime = 'image/png',
) {
    const image = new Image();
    image.src = svgUrl(svg);
    await image.decode();
    const w = width ?? image.naturalWidth,
        h = height ?? image.naturalHeight;
    const { canvas, context } = canvasAt(w, h);
    try {
        if (mime === 'image/jpeg') {
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, w, h);
        }
        if (fit === 'stretch') context.drawImage(image, 0, 0, w, h);
        else {
            const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
            const sizeX = image.naturalWidth * scale,
                sizeY = image.naturalHeight * scale;
            context.drawImage(image, (w - sizeX) / 2, (h - sizeY) / 2, sizeX, sizeY);
        }
        return await encode(canvas, mime);
    } finally {
        canvas.width = 0;
    }
}

export async function rasterGradient({ kind, angle, stops, width, height }: GradientAsset) {
    const { canvas, context } = canvasAt(width, height);
    try {
        const x = width / 2,
            y = height / 2;
        const radians = ((angle - 90) * Math.PI) / 180;
        const dx = Math.cos(radians),
            dy = Math.sin(radians);
        const distance = Math.abs(x * dx) + Math.abs(y * dy);
        const gradient =
            kind === 'radial'
                ? context.createRadialGradient(x, y, 0, x, y, Math.hypot(x, y))
                : kind === 'conic'
                  ? context.createConicGradient(radians, x, y)
                  : context.createLinearGradient(
                        x - distance * dx,
                        y - distance * dy,
                        x + distance * dx,
                        y + distance * dy,
                    );
        stops.forEach(({ position, color }) => gradient.addColorStop(position / 100, color));
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);
        return await encode(canvas, 'image/png');
    } finally {
        canvas.width = 0;
    }
}

function release(picture?: Picture) {
    picture?.bitmap.close();
    if (picture) URL.revokeObjectURL(picture.url);
}

export async function faviconZip(svg: string) {
    const picture = await readPicture(new File([svg], 'favicon.svg', { type: 'image/svg+xml' }));
    try {
        const files = await favicons(picture);
        return await zip([
            ...(await Promise.all(
                files.pngs.map(async ({ name, blob }) => ({
                    name,
                    data: new Uint8Array(await blob.arrayBuffer()),
                })),
            )),
            { name: 'favicon.ico', data: new Uint8Array(await files.ico.arrayBuffer()) },
            { name: 'site.webmanifest', data: bytes(manifest('DevTools')) },
            { name: 'favicon.html', data: bytes(FAVICON_HTML) },
            { name: 'favicon.svg', data: bytes(svg) },
        ]);
    } finally {
        release(picture);
    }
}

export async function simulateImage(file: File, vision: string, strength: number) {
    const picture = await readPicture(file);
    try {
        const scale = Math.min(1, 4096 / Math.max(picture.width, picture.height));
        const w = Math.max(1, Math.round(picture.width * scale));
        const h = Math.max(1, Math.round(picture.height * scale));
        const { canvas, context } = canvasAt(w, h);
        try {
            context.drawImage(picture.bitmap, 0, 0, w, h);
            const data = context.getImageData(0, 0, w, h);
            const apply = simulate(vision, strength);
            for (let i = 0; i < data.data.length; i += 4) {
                const [r, g, b] = apply(data.data[i], data.data[i + 1], data.data[i + 2]);
                data.data[i] = r;
                data.data[i + 1] = g;
                data.data[i + 2] = b;
            }
            context.putImageData(data, 0, 0);
            return await encode(canvas, 'image/png');
        } finally {
            canvas.width = 0;
        }
    } finally {
        release(picture);
    }
}

export type SpriteAtlas = Awaited<ReturnType<typeof spriteAtlas>>;
export async function spriteAtlas(files: File[], columns: number, padding: number) {
    if (
        !files.length ||
        files.length > 64 ||
        files.reduce((sum, file) => sum + file.size, 0) > 60 * 1024 * 1024
    )
        throw new Error('Choose 1–64 images totaling at most 60 MB.');
    const pictures: Picture[] = [];
    try {
        for (const file of files) {
            const picture = await readPicture(file);
            pictures.push(picture);
            if (
                picture.width > 4096 ||
                picture.height > 4096 ||
                pictures.reduce((sum, item) => sum + item.width * item.height, 0) > PIXEL_LIMIT
            )
                throw new Error('Use images up to 4096 px per side and 24 megapixels total.');
        }
        const across = Math.min(columns, pictures.length);
        const cellWidth = Math.max(...pictures.map(({ width }) => width)) + padding * 2;
        const cellHeight = Math.max(...pictures.map(({ height }) => height)) + padding * 2;
        const width = cellWidth * across,
            height = cellHeight * Math.ceil(pictures.length / across);
        const { canvas, context } = canvasAt(width, height);
        try {
            const sprites = pictures.map((picture, index) => {
                const x = (index % across) * cellWidth + padding;
                const y = Math.floor(index / across) * cellHeight + padding;
                const safe = picture.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                context.drawImage(picture.bitmap, x, y);
                return {
                    className: 'sprite-' + (index + 1) + (safe ? '-' + safe : ''),
                    name: files[index].name,
                    x,
                    y,
                    width: picture.width,
                    height: picture.height,
                };
            });
            const css =
                '.sprite { display: inline-block; background-image: url("sprites.png"); background-repeat: no-repeat; }\n' +
                sprites
                    .map(
                        ({ className, x, y, width, height }) =>
                            '.' +
                            className +
                            ' { width: ' +
                            width +
                            'px; height: ' +
                            height +
                            'px; background-position: ' +
                            -x +
                            'px ' +
                            -y +
                            'px; }',
                    )
                    .join('\n');
            return {
                image: await encode(canvas, 'image/png'),
                css,
                json: JSON.stringify({ width, height, sprites }, null, 2),
            };
        } finally {
            canvas.width = 0;
        }
    } finally {
        pictures.forEach(release);
    }
}

export async function spriteZip(atlas: SpriteAtlas) {
    return zip([
        { name: 'sprites.png', data: new Uint8Array(await atlas.image.arrayBuffer()) },
        { name: 'sprites.css', data: bytes(atlas.css) },
        { name: 'sprites.json', data: bytes(atlas.json) },
    ]);
}
