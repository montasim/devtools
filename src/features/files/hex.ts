import { READ_BLOCK } from './file-operations';

export const HEX_PAGE = 256;

export function hexLines(bytes: Uint8Array, start = 0) {
    const lines = [];
    for (let index = 0; index < bytes.length; index += 16) {
        const line = bytes.subarray(index, index + 16);
        const hex = Array.from(line, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
        const ascii = Array.from(line, (byte) =>
            byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.',
        ).join('');
        lines.push(
            (start + index).toString(16).padStart(8, '0') + '  ' + hex.padEnd(47) + '  ' + ascii,
        );
    }
    return lines.join('\n');
}

export function searchBytes(query: string, mode: 'hex' | 'text') {
    if (mode === 'text') return new TextEncoder().encode(query);
    const hex = query.replace(/\s+/g, '');
    if (!/^(?:[0-9a-f]{2})+$/i.test(hex))
        throw new Error('Enter complete hex bytes, such as 50 4B.');
    return Uint8Array.from(hex.match(/../g)!, (byte) => Number.parseInt(byte, 16));
}

/** Search fixed-size windows with overlap so that a match can cross a read boundary. */
export async function findBytes(file: File, needle: Uint8Array, from: number, signal: AbortSignal) {
    if (!needle.length || needle.length > 1024) throw new Error('Search for 1 to 1,024 bytes.');
    for (let offset = from; offset <= file.size - needle.length; offset += READ_BLOCK) {
        signal.throwIfAborted();
        const data = new Uint8Array(
            await file.slice(offset, offset + READ_BLOCK + needle.length - 1).arrayBuffer(),
        );
        const last = Math.min(READ_BLOCK - 1, data.length - needle.length);
        for (
            let i = data.indexOf(needle[0]);
            i >= 0 && i <= last;
            i = data.indexOf(needle[0], i + 1)
        ) {
            if (needle.every((byte, index) => byte === data[i + index])) return offset + i;
        }
    }
}

export async function inspectOffset(file: File, offset: number, littleEndian: boolean) {
    const data = new DataView(await file.slice(offset, offset + 8).arrayBuffer());
    const values: { name: string; detail: string }[] = [];
    if (data.byteLength >= 1) {
        values.push({ name: 'Uint8', detail: String(data.getUint8(0)) });
        values.push({ name: 'Int8', detail: String(data.getInt8(0)) });
    }
    if (data.byteLength >= 2)
        values.push({
            name: 'Uint16 / Int16',
            detail: data.getUint16(0, littleEndian) + ' / ' + data.getInt16(0, littleEndian),
        });
    if (data.byteLength >= 4) {
        values.push({
            name: 'Uint32 / Int32',
            detail: data.getUint32(0, littleEndian) + ' / ' + data.getInt32(0, littleEndian),
        });
        values.push({ name: 'Float32', detail: String(data.getFloat32(0, littleEndian)) });
    }
    if (data.byteLength >= 8)
        values.push({ name: 'Float64', detail: String(data.getFloat64(0, littleEndian)) });
    return values;
}
