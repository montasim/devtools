/**
 * Removing a picture's metadata without re-encoding it (no quality loss): the bytes of the image are
 * copied as they are, and only the metadata blocks are left out. The colour profile stays.
 *
 * - JPEG: APP1 (Exif, XMP), APP13 (Photoshop/IPTC) and COM segments.
 * - PNG: eXIf, tEXt, iTXt, zTXt and tIME chunks.
 * - WebP: EXIF and XMP chunks (and their flags in VP8X).
 */

export interface Removed {
    name: string;
    bytes: number;
}
export interface Stripped {
    bytes: Uint8Array;
    removed: Removed[];
}

const ascii = (b: Uint8Array, at: number, n: number) =>
    String.fromCharCode(...b.subarray(at, at + n));

const concat = (parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
        out.set(p, at);
        at += p.length;
    }
    return out;
};

/** Add a removed block to the list, merging blocks of the same kind. */
function note(list: Removed[], name: string, bytes: number) {
    const had = list.find((r) => r.name === name);
    if (had) had.bytes += bytes;
    else list.push({ name, bytes });
}

export type ImageFormat = 'jpeg' | 'png' | 'webp';

export function formatOf(b: Uint8Array): ImageFormat | null {
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
    if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
    return null;
}

function stripJpeg(b: Uint8Array): Stripped {
    const keep: Uint8Array[] = [b.subarray(0, 2)];
    const removed: Removed[] = [];
    let at = 2;
    while (at + 4 <= b.length) {
        if (b[at] !== 0xff)
            throw new Error('This JPEG is damaged: a segment doesn’t start where it should');
        const marker = b[at + 1];
        // Fill bytes before a marker
        if (marker === 0xff) {
            at++;
            continue;
        }
        // Start of scan: the image data runs to the end; copy the rest as it is
        if (marker === 0xda) break;
        // Markers without a length
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
            keep.push(b.subarray(at, at + 2));
            at += 2;
            continue;
        }
        const len = (b[at + 2] << 8) | b[at + 3];
        const end = at + 2 + len;
        if (len < 2 || end > b.length)
            throw new Error('This JPEG is damaged: a segment runs past the end');
        const seg = b.subarray(at, end);
        if (marker === 0xe1) {
            const id = ascii(b, at + 4, 29);
            note(
                removed,
                id.startsWith('Exif')
                    ? 'Exif'
                    : id.startsWith('http://ns.adobe.com/xap')
                      ? 'XMP'
                      : 'APP1',
                seg.length,
            );
        } else if (marker === 0xed) note(removed, 'IPTC (Photoshop)', seg.length);
        else if (marker === 0xfe) note(removed, 'Comment', seg.length);
        else keep.push(seg);
        at = end;
    }
    keep.push(b.subarray(at));
    return { bytes: concat(keep), removed };
}

const PNG_DROP: Record<string, string> = {
    eXIf: 'Exif',
    tEXt: 'Text',
    iTXt: 'Text (XMP and others)',
    zTXt: 'Text (compressed)',
    tIME: 'Last changed',
};

function stripPng(b: Uint8Array): Stripped {
    const keep: Uint8Array[] = [b.subarray(0, 8)];
    const removed: Removed[] = [];
    let at = 8;
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    while (at + 12 <= b.length) {
        const len = view.getUint32(at);
        const type = ascii(b, at + 4, 4);
        const end = at + 12 + len;
        if (end > b.length) throw new Error('This PNG is damaged: a chunk runs past the end');
        const chunk = b.subarray(at, end);
        if (PNG_DROP[type]) note(removed, PNG_DROP[type], chunk.length);
        else keep.push(chunk);
        at = end;
        if (type === 'IEND') break;
    }
    return { bytes: concat(keep), removed };
}

function stripWebp(b: Uint8Array): Stripped {
    const keep: Uint8Array[] = [];
    const removed: Removed[] = [];
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let at = 12;
    let vp8x = -1;
    while (at + 8 <= b.length) {
        const id = ascii(b, at, 4);
        const size = view.getUint32(at + 4, true);
        const end = Math.min(b.length, at + 8 + size + (size & 1));
        const chunk = b.subarray(at, end);
        if (id === 'EXIF') note(removed, 'Exif', chunk.length);
        else if (id === 'XMP ') note(removed, 'XMP', chunk.length);
        else {
            if (id === 'VP8X') vp8x = keep.reduce((n, c) => n + c.length, 0);
            keep.push(chunk);
        }
        at = end;
    }
    const body = concat(keep);
    // VP8X says which extra chunks follow: clear the Exif (0x08) and XMP (0x04) flags
    if (vp8x >= 0) body[vp8x + 8] &= ~0x0c;
    const head = new Uint8Array(12);
    head.set(b.subarray(0, 12));
    new DataView(head.buffer).setUint32(4, 4 + body.length, true);
    return { bytes: concat([head, body]), removed };
}

/** The picture without its metadata, and what was taken out. */
export function stripMetadata(b: Uint8Array): Stripped {
    const f = formatOf(b);
    if (f === 'jpeg') return stripJpeg(b);
    if (f === 'png') return stripPng(b);
    if (f === 'webp') return stripWebp(b);
    throw new Error('Removing metadata works on JPEG, PNG and WebP');
}

/** A WebP's Exif block as TIFF bytes (for the reader, which doesn't open WebP itself). */
export function webpExif(b: Uint8Array): Uint8Array | null {
    if (formatOf(b) !== 'webp') return null;
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
    for (let at = 12; at + 8 <= b.length;) {
        const size = view.getUint32(at + 4, true);
        if (ascii(b, at, 4) === 'EXIF') {
            const data = b.subarray(at + 8, at + 8 + size);
            // Some writers keep JPEG's "Exif\0\0" prefix
            return ascii(data, 0, 4) === 'Exif' ? data.subarray(6) : data;
        }
        at += 8 + size + (size & 1);
    }
    return null;
}
