export type Strip = { bytes: Uint8Array<ArrayBuffer>; removed: number };
type Keep = { orientation?: number; profile: boolean };

const ascii = (bytes: Uint8Array, at: number, length: number) =>
    String.fromCharCode(...bytes.subarray(at, at + length));

function joined(parts: Uint8Array[]) {
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
        out.set(part, at);
        at += part.length;
    }
    return out;
}

const orientationTiff = (orientation: number) =>
    new Uint8Array([
        0x4d,
        0x4d,
        0,
        42,
        0,
        0,
        0,
        8,
        0,
        1,
        0x01,
        0x12,
        0,
        3,
        0,
        0,
        0,
        1,
        0,
        orientation,
        0,
        0,
        0,
        0,
        0,
        0,
    ]);

function stripJpeg(bytes: Uint8Array, keep: Keep) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const parts = [bytes.subarray(0, 2)];
    if (keep.orientation && keep.orientation > 1) {
        const tiff = orientationTiff(keep.orientation);
        const length = tiff.length + 8;
        parts.push(
            new Uint8Array([0xff, 0xe1, length >> 8, length & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]),
            tiff,
        );
    }
    let at = 2;
    while (at + 4 <= bytes.length && bytes[at] === 0xff) {
        const marker = bytes[at + 1] ?? 0;
        if (marker === 0xff) {
            at += 1;
            continue;
        }
        if (marker === 0xda || marker === 0xd9) break;
        const next = at + 2 + view.getUint16(at + 2);
        const profile = marker === 0xe2 && ascii(bytes, at + 4, 11) === 'ICC_PROFILE';
        const personal = (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;
        if (profile ? keep.profile : !personal) parts.push(bytes.subarray(at, next));
        at = next;
    }
    const scan = bytes.subarray(at);
    let end = scan.length;
    for (let index = 0; index + 1 < scan.length; index++)
        if (scan[index] === 0xff && scan[index + 1] === 0xd9) {
            end = index + 2;
            break;
        }
    parts.push(scan.subarray(0, end));
    return joined(parts);
}

const PNG_PERSONAL = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);

function stripPng(bytes: Uint8Array, keep: Keep) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const parts = [bytes.subarray(0, 8)];
    for (let at = 8; at + 12 <= bytes.length;) {
        const next = at + 12 + view.getUint32(at);
        const type = ascii(bytes, at + 4, 4);
        if (!PNG_PERSONAL.has(type) && (keep.profile || type !== 'iCCP'))
            parts.push(bytes.subarray(at, next));
        at = next;
        if (type === 'IEND') break;
    }
    return joined(parts);
}

function stripWebp(bytes: Uint8Array, keep: Keep) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const parts = [new Uint8Array(bytes.subarray(0, 12))];
    for (let at = 12; at + 8 <= bytes.length;) {
        const size = view.getUint32(at + 4, true);
        const next = at + 8 + size + (size % 2);
        const type = ascii(bytes, at, 4);
        const dropped = type === 'EXIF' || type === 'XMP ' || (type === 'ICCP' && !keep.profile);
        if (!dropped) {
            const chunk = new Uint8Array(bytes.subarray(at, next));
            if (type === 'VP8X')
                chunk[8] = (chunk[8] ?? 0) & ~(0b1100 | (keep.profile ? 0 : 0b100000));
            parts.push(chunk);
        }
        at = next;
    }
    const out = joined(parts);
    new DataView(out.buffer).setUint32(4, out.length - 8, true);
    return out;
}

export function imageKind(bytes: Uint8Array) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
    if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG') return 'png';
    if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp';
    if (ascii(bytes, 0, 4) === 'GIF8') return 'gif';
    if (ascii(bytes, 0, 2) === 'BM') return 'bmp';
    if (ascii(bytes, 4, 4) === 'ftyp') {
        const brand = ascii(bytes, 8, 4);
        return /avi[fs]/.test(brand)
            ? 'avif'
            : /hei|hev|mif1|msf1/.test(brand)
              ? 'heic'
              : undefined;
    }
    return undefined;
}

export function stripMetadata(bytes: Uint8Array, keep: Keep): Strip | undefined {
    const kind = imageKind(bytes);
    const out =
        kind === 'jpeg'
            ? stripJpeg(bytes, keep)
            : kind === 'png'
              ? stripPng(bytes, keep)
              : kind === 'webp'
                ? stripWebp(bytes, keep)
                : undefined;
    return out && { bytes: out, removed: Math.max(0, bytes.length - out.length) };
}

const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe1, 0, 4, 1, 2, 0xff, 0xdb, 0, 3, 9, 0xff, 0xda, 0, 2, 7, 0xff, 0xd9, 5, 5,
]);
console.assert(
    [...(stripMetadata(jpeg, { profile: true })?.bytes ?? [])].join() ===
        '255,216,255,219,0,3,9,255,218,0,2,7,255,217',
    'EXIF and anything after the picture leave a JPEG, the picture data stays',
);
console.assert(
    imageKind(new TextEncoder().encode('\0\0\0\u0018ftypheic')) === 'heic',
    'HEIC is known by its content',
);
