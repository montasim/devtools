import { crc32, zip } from '@/features/image/image';

import { MAX_FILE_BYTES, MAX_FILE_COUNT, safeArchivePath, uniquePaths } from './file-operations';

export interface ZipEntry {
    name: string;
    directory: boolean;
    extractable: boolean;
    size: number;
    packed: number;
    crc: number;
    method: number;
    offset: number;
}

async function read(file: Blob, start: number, end: number) {
    return new DataView(await file.slice(start, end).arrayBuffer());
}

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const ZIP64 = 0xffffffff;
const INVALID = 'The ZIP directory could not be read. Choose a complete ZIP archive.';
const decoder = new TextDecoder();
const cp437 =
    'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐' +
    '└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';

function decodeName(bytes: Uint8Array, utf8: boolean) {
    if (utf8) return decoder.decode(bytes);
    return Array.from(bytes, (byte) =>
        byte < 128 ? String.fromCharCode(byte) : cp437[byte - 128],
    ).join('');
}

export async function readZip(file: File) {
    const tailStart = Math.max(0, file.size - 65_557);
    const tail = await read(file, tailStart, file.size);
    let offset = tail.byteLength - 22;
    while (offset >= 0) {
        if (
            tail.getUint32(offset, true) === EOCD &&
            offset + 22 + tail.getUint16(offset + 20, true) === tail.byteLength
        )
            break;
        offset--;
    }
    if (offset < 0) throw new Error(INVALID);
    const count = tail.getUint16(offset + 10, true);
    const length = tail.getUint32(offset + 12, true);
    const start = tail.getUint32(offset + 16, true);
    if (
        tail.getUint16(offset + 4, true) ||
        tail.getUint16(offset + 6, true) ||
        tail.getUint16(offset + 8, true) !== count ||
        length === ZIP64 ||
        start === ZIP64
    )
        throw new Error('Choose a standard ZIP. Split and ZIP64 archives are unsupported.');
    if (count > MAX_FILE_COUNT || length > 4 * 1024 * 1024)
        throw new Error(
            'Choose a ZIP with at most 2,000 entries and a directory smaller than 4 MB.',
        );
    if (start + length > tailStart + offset) throw new Error(INVALID);
    const central = await read(file, start, start + length);
    const entries: ZipEntry[] = [];
    let cursor = 0;
    for (let i = 0; i < count; i++) {
        if (cursor + 46 > length || central.getUint32(cursor, true) !== CENTRAL)
            throw new Error(INVALID);
        const flags = central.getUint16(cursor + 8, true);
        const method = central.getUint16(cursor + 10, true);
        const crc = central.getUint32(cursor + 16, true);
        const packed = central.getUint32(cursor + 20, true);
        const size = central.getUint32(cursor + 24, true);
        const nameLength = central.getUint16(cursor + 28, true);
        const end = cursor + 46 + nameLength;
        const next =
            end + central.getUint16(cursor + 30, true) + central.getUint16(cursor + 32, true);
        if (next > length) throw new Error(INVALID);
        const nameBytes = new Uint8Array(central.buffer, cursor + 46, nameLength);
        const name = decodeName(nameBytes, Boolean(flags & 0x800)).replace(/\\/g, '/');
        const localOffset = central.getUint32(cursor + 42, true);
        const mode = central.getUint32(cursor + 38, true) >>> 16;
        const directory = name.endsWith('/');
        entries.push({
            name,
            directory,
            size,
            method,
            packed,
            crc,
            offset: localOffset,
            extractable:
                !directory &&
                safeArchivePath(name) &&
                (mode & 0xf000) !== 0xa000 &&
                (method === 0 || method === 8) &&
                !(flags & 0x41) &&
                !central.getUint16(cursor + 34, true) &&
                localOffset + 30 <= start &&
                size <= MAX_FILE_BYTES &&
                packed <= MAX_FILE_BYTES,
        });
        cursor = next;
    }
    return { entries, start };
}

export async function extractEntry(
    file: File,
    entry: ZipEntry,
    directoryOffset: number,
    signal: AbortSignal,
) {
    if (!entry.extractable) throw new Error('This entry cannot be extracted.');
    const header = await read(file, entry.offset, entry.offset + 30);
    if (header.getUint32(0, true) !== LOCAL || header.getUint16(8, true) !== entry.method)
        throw new Error('Invalid local ZIP header for ' + entry.name + '.');
    const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    if (start + entry.packed > directoryOffset)
        throw new Error('Truncated ZIP entry: ' + entry.name);
    const blob = file.slice(start, start + entry.packed);
    const data = new Uint8Array(entry.size);
    const stream =
        entry.method === 8
            ? blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))
            : blob.stream();
    const reader = stream.getReader();
    let position = 0;
    try {
        for (;;) {
            signal.throwIfAborted();
            const { done, value } = await reader.read();
            if (done) break;
            if (position + value.length > data.length)
                throw new Error('Incorrect ZIP entry size: ' + entry.name);
            data.set(value, position);
            position += value.length;
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
    if (position !== data.length || crc32(data) !== entry.crc)
        throw new Error('ZIP checksum mismatch: ' + entry.name);
    return data;
}

export async function exportEntries(
    file: File,
    entries: ZipEntry[],
    directoryOffset: number,
    signal: AbortSignal,
) {
    if (!entries.length) throw new Error('Choose at least one entry to extract.');
    if (entries.reduce((total, entry) => total + entry.size, 0) > MAX_FILE_BYTES)
        throw new Error('Select up to 160 MB of uncompressed files at a time.');
    if (entries.length === 1) {
        const [entry] = entries;
        const data = await extractEntry(file, entry, directoryOffset, signal);
        return new File([data], entry.name.split('/').at(-1)!);
    }
    const paths = uniquePaths(entries.map((entry) => entry.name));
    const items = [];
    for (const [index, entry] of entries.entries()) {
        const data = await extractEntry(file, entry, directoryOffset, signal);
        items.push({ name: paths[index], data });
    }
    const stem = file.name.replace(/\.zip$/i, '');
    return new File([await zip(items)], (stem || 'archive') + '-selected.zip', {
        type: 'application/zip',
    });
}
