/*
 * Image tools, all in the browser (images never leave it): read a picture, draw it at a new size
 * and save it as PNG, JPEG or WebP; build favicons (PNGs, a multi-size .ico and the HTML and
 * manifest to use them) and pack them in a ZIP. No dependency: the .ico and ZIP writers are here,
 * and the ZIP's compression is the browser's own (CompressionStream).
 */

export const OUTPUT_TYPES = [
    { value: 'image/png', label: 'PNG', ext: 'png', lossy: false },
    { value: 'image/jpeg', label: 'JPEG', ext: 'jpg', lossy: true },
    { value: 'image/webp', label: 'WebP', ext: 'webp', lossy: true },
    { value: 'image/avif', label: 'AVIF', ext: 'avif', lossy: true },
] as const;
export type OutputType = (typeof OUTPUT_TYPES)[number]['value'];
export const extOf = (type: string) => OUTPUT_TYPES.find((t) => t.value === type)?.ext ?? 'png';

export interface Picture {
    bitmap: ImageBitmap;
    width: number;
    height: number;
    type: string;
    bytes: number;
    name: string;
    /** For <img>: revoke with URL.revokeObjectURL when done. */
    url: string;
}

export const MAX_BYTES = 30 * 1024 * 1024;

/** Read an image file the browser can decode (PNG, JPEG, WebP, GIF's first frame, SVG, AVIF…). */
export async function readPicture(file: File): Promise<Picture> {
    if (file.size > MAX_BYTES) throw new Error('Choose an image smaller than 30 MB');
    let bitmap: ImageBitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        // SVG files have no pixel size of their own to createImageBitmap: draw them through <img>
        if (!/svg/.test(file.type))
            throw new Error('This file isn’t an image the browser can open');
        bitmap = await svgBitmap(file);
    }
    return {
        bitmap,
        width: bitmap.width,
        height: bitmap.height,
        type: file.type || 'image',
        bytes: file.size,
        name: file.name.replace(/\.[^.]+$/, '') || 'image',
        url: URL.createObjectURL(file),
    };
}

async function svgBitmap(file: File): Promise<ImageBitmap> {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return await createImageBitmap(img, {
            resizeWidth: img.naturalWidth || 512,
            resizeHeight: img.naturalHeight || 512,
        });
    } catch {
        throw new Error('This SVG couldn’t be drawn');
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** The picture's RGBA pixels, drawn at most `maxSide` px on its longer side. */
export function pixelsOf(
    bitmap: ImageBitmap,
    maxSide: number,
): { data: Uint8ClampedArray; width: number; height: number } {
    const s = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * s));
    const h = Math.max(1, Math.round(bitmap.height * s));
    const canvas: OffscreenCanvas | HTMLCanvasElement =
        typeof OffscreenCanvas !== 'undefined'
            ? new OffscreenCanvas(w, h)
            : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as
        OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
    if (!ctx) throw new Error('This browser can’t draw images');
    ctx.drawImage(bitmap, 0, 0, w, h);
    return { data: ctx.getImageData(0, 0, w, h).data, width: w, height: h };
}

/** The size that keeps the ratio when only one side is given (or both are, with keep ratio: fit inside). */
export function fitSize(
    w0: number,
    h0: number,
    w: number,
    h: number,
    keep: boolean,
): [number, number] {
    const ok = (n: number) => Number.isFinite(n) && n > 0;
    if (!keep) return [Math.round(ok(w) ? w : w0), Math.round(ok(h) ? h : h0)];
    if (ok(w) && ok(h)) {
        const s = Math.min(w / w0, h / h0);
        return [Math.max(1, Math.round(w0 * s)), Math.max(1, Math.round(h0 * s))];
    }
    if (ok(w)) return [Math.round(w), Math.max(1, Math.round((h0 * w) / w0))];
    if (ok(h)) return [Math.max(1, Math.round((w0 * h) / h0)), Math.round(h)];
    return [w0, h0];
}

export const MAX_SIDE = 8192;

export interface ImageEdit {
    x: number;
    y: number;
    width: number;
    height: number;
    turn: number;
    flipX: boolean;
    flipY: boolean;
}

let avifEncoder: Promise<typeof import('@jsquash/avif/encode.js')> | undefined;
function loadAvifEncoder() {
    return (avifEncoder ??= import('@jsquash/avif/encode.js').catch((error: unknown) => {
        avifEncoder = undefined;
        throw error;
    }));
}

/** Draw the picture at w × h and encode it. JPEG has no transparency: it gets a white background. */
export async function render(
    bitmap: ImageBitmap,
    w: number,
    h: number,
    type: OutputType,
    quality = 0.85,
    edit?: ImageEdit,
): Promise<Blob> {
    if (w > MAX_SIDE || h > MAX_SIDE) throw new Error(`Each side can be at most ${MAX_SIDE} px`);
    const canvas: OffscreenCanvas | HTMLCanvasElement =
        typeof OffscreenCanvas !== 'undefined'
            ? new OffscreenCanvas(w, h)
            : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d') as
        OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
    if (!ctx) throw new Error('This browser can’t draw images');
    if (type === 'image/jpeg') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingQuality = 'high';
    if (edit) {
        ctx.translate(w / 2, h / 2);
        ctx.scale(edit.flipX ? -1 : 1, edit.flipY ? -1 : 1);
        ctx.rotate((edit.turn * Math.PI) / 2);
        ctx.drawImage(
            bitmap,
            edit.x,
            edit.y,
            edit.width,
            edit.height,
            -edit.width / 2,
            -edit.height / 2,
            edit.width,
            edit.height,
        );
    } else {
        ctx.drawImage(bitmap, 0, 0, w, h);
    }
    if (type === 'image/avif') {
        const { default: encode } = await loadAvifEncoder();
        return new Blob(
            [
                await encode(ctx.getImageData(0, 0, w, h), {
                    quality: Math.round(quality * 100),
                    speed: 8,
                }),
            ],
            { type },
        );
    }
    const blob =
        'convertToBlob' in canvas
            ? await canvas.convertToBlob({ type, quality })
            : await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
    if (!blob) throw new Error('The image couldn’t be encoded');
    // Browsers that can't write a type quietly write PNG instead
    if (blob.type !== type)
        throw new Error(`This browser can’t save ${type.replace('image/', '').toUpperCase()}`);
    return blob;
}

// ---------- Favicons ----------

export const FAVICON_SIZES = [16, 32, 48, 180, 192, 512] as const;
const ICO_SIZES = [16, 32, 48];

export const faviconName = (size: number) =>
    size === 180
        ? 'apple-touch-icon.png'
        : size >= 192
          ? `icon-${size}.png`
          : `favicon-${size}x${size}.png`;

/** A .ico holding PNG images (allowed since Windows Vista; every browser reads it). */
export function ico(images: { size: number; png: Uint8Array }[]): Uint8Array {
    const head = 6 + 16 * images.length;
    const total = head + images.reduce((n, i) => n + i.png.length, 0);
    const out = new Uint8Array(total);
    const v = new DataView(out.buffer);
    v.setUint16(2, 1, true); // type: icon
    v.setUint16(4, images.length, true);
    let offset = head;
    images.forEach((img, i) => {
        const e = 6 + 16 * i;
        out[e] = img.size >= 256 ? 0 : img.size;
        out[e + 1] = img.size >= 256 ? 0 : img.size;
        v.setUint16(e + 4, 1, true); // planes
        v.setUint16(e + 6, 32, true); // bits per pixel
        v.setUint32(e + 8, img.png.length, true);
        v.setUint32(e + 12, offset, true);
        out.set(img.png, offset);
        offset += img.png.length;
    });
    return out;
}

export const FAVICON_HTML = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export const manifest = (name: string) =>
    JSON.stringify(
        {
            name,
            short_name: name,
            icons: [
                { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            ],
            theme_color: '#ffffff',
            background_color: '#ffffff',
            display: 'standalone',
        },
        null,
        2,
    );

export interface FaviconSet {
    pngs: { size: number; name: string; blob: Blob }[];
    ico: Blob;
}

/** Every favicon size, drawn square (a picture that isn't square is centred, not stretched). */
export async function favicons(p: Picture): Promise<FaviconSet> {
    const side = Math.min(p.width, p.height);
    const square = await createImageBitmap(
        p.bitmap,
        (p.width - side) / 2,
        (p.height - side) / 2,
        side,
        side,
    );
    const pngs = await Promise.all(
        FAVICON_SIZES.map(async (size) => ({
            size,
            name: faviconName(size),
            blob: await render(square, size, size, 'image/png'),
        })),
    );
    const icoImages = await Promise.all(
        pngs
            .filter((p) => ICO_SIZES.includes(p.size))
            .map(async (p) => ({ size: p.size, png: new Uint8Array(await p.blob.arrayBuffer()) })),
    );
    return { pngs, ico: new Blob([ico(icoImages) as BlobPart], { type: 'image/x-icon' }) };
}

// ---------- ZIP ----------

const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();

export function crc32(data: Uint8Array): number {
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
    const stream = new Blob([data as BlobPart])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A ZIP of the files (deflated when that is smaller, else stored). */
export async function zip(
    files: { name: string; data: Uint8Array }[],
    compress = true,
): Promise<Blob> {
    const enc = new TextEncoder();
    const parts: Uint8Array[] = [];
    const central: Uint8Array[] = [];
    let offset = 0;
    for (const f of files) {
        const name = enc.encode(f.name);
        const packed = compress ? await deflate(f.data) : f.data;
        const stored = packed.length >= f.data.length;
        const body = stored ? f.data : packed;
        const crc = crc32(f.data);
        const local = new Uint8Array(30 + name.length);
        const l = new DataView(local.buffer);
        l.setUint32(0, 0x04034b50, true);
        l.setUint16(4, 20, true);
        l.setUint16(6, 0x0800, true); // names are UTF-8
        l.setUint16(8, stored ? 0 : 8, true);
        l.setUint32(14, crc, true);
        l.setUint32(18, body.length, true);
        l.setUint32(22, f.data.length, true);
        l.setUint16(26, name.length, true);
        local.set(name, 30);
        const dir = new Uint8Array(46 + name.length);
        const d = new DataView(dir.buffer);
        d.setUint32(0, 0x02014b50, true);
        d.setUint16(4, 20, true);
        d.setUint16(6, 20, true);
        d.setUint16(8, 0x0800, true);
        d.setUint16(10, stored ? 0 : 8, true);
        d.setUint32(16, crc, true);
        d.setUint32(20, body.length, true);
        d.setUint32(24, f.data.length, true);
        d.setUint16(28, name.length, true);
        d.setUint32(42, offset, true);
        dir.set(name, 46);
        parts.push(local, body);
        central.push(dir);
        offset += local.length + body.length;
    }
    const size = central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true);
    e.setUint16(10, files.length, true);
    e.setUint32(12, size, true);
    e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' });
}

export const sizeLabel = (bytes: number) =>
    bytes >= 1048576
        ? `${(bytes / 1048576).toFixed(1)} MB`
        : bytes >= 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${bytes} B`;
