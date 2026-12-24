export const READ_PART = 4 * 1024 * 1024;

export type ByteContext = {
    signal?: AbortSignal;
    progress?: (done: number, total: number) => void;
};

export async function readPart(file: Blob, start: number, end: number) {
    return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

export async function findInFile(
    file: Blob,
    needle: number[],
    from: number,
    backwards: boolean,
    context: ByteContext = {},
) {
    if (!needle.length || needle.length > file.size) return undefined;
    const overlap = needle.length - 1;
    const first = needle[0] ?? 0;
    const at = (bytes: Uint8Array, index: number) =>
        needle.every((byte, offset) => bytes[index + offset] === byte);
    if (!backwards) {
        for (let start = Math.max(0, from); start < file.size; start += READ_PART) {
            context.signal?.throwIfAborted();
            const part = await readPart(file, start, start + READ_PART + overlap);
            for (
                let index = part.indexOf(first);
                index >= 0 && index < READ_PART;
                index = part.indexOf(first, index + 1)
            )
                if (index + needle.length <= part.length && at(part, index)) return start + index;
            context.progress?.(Math.min(file.size, start + READ_PART), file.size);
        }
        return undefined;
    }
    for (let end = Math.min(file.size, from + needle.length - 1); end > 0; end -= READ_PART) {
        context.signal?.throwIfAborted();
        const start = Math.max(0, end - READ_PART - overlap);
        const part = await readPart(file, start, end);
        for (
            let index = part.lastIndexOf(first);
            index >= 0;
            index = index ? part.lastIndexOf(first, index - 1) : -1
        )
            if (start + index < from && index + needle.length <= part.length && at(part, index))
                return start + index;
        context.progress?.(file.size - start, file.size);
    }
    return undefined;
}

export async function countInFile(
    file: Blob,
    needle: number[],
    limit: number,
    context: ByteContext = {},
) {
    let count = 0;
    let first: number | undefined;
    if (!needle.length) return { count, first, capped: false };
    const overlap = needle.length - 1;
    for (let start = 0; start < file.size; start += READ_PART) {
        context.signal?.throwIfAborted();
        const part = await readPart(file, start, start + READ_PART + overlap);
        for (
            let index = part.indexOf(needle[0] ?? 0);
            index >= 0 && index < READ_PART;
            index = part.indexOf(needle[0] ?? 0, index + 1)
        )
            if (
                index + needle.length <= part.length &&
                needle.every((byte, offset) => part[index + offset] === byte)
            ) {
                first ??= start + index;
                count++;
                if (count >= limit) return { count, first, capped: true };
            }
        context.progress?.(Math.min(file.size, start + READ_PART), file.size);
    }
    return { count, first, capped: false };
}

export type DiffRange = { start: number; length: number };

export type FileDiff = {
    identical: boolean;
    sizes: [number, number];
    differentBytes: number;
    ranges: DiffRange[];
    rangesCapped: boolean;
    firstDifference?: number;
};

export async function compareFiles(
    left: Blob,
    right: Blob,
    maxRanges: number,
    context: ByteContext = {},
): Promise<FileDiff> {
    const shared = Math.min(left.size, right.size);
    const ranges: DiffRange[] = [];
    let differentBytes = Math.abs(left.size - right.size);
    let open: DiffRange | undefined;
    let capped = false;
    for (let start = 0; start < shared; start += READ_PART) {
        context.signal?.throwIfAborted();
        const end = Math.min(shared, start + READ_PART);
        const [a, b] = await Promise.all([readPart(left, start, end), readPart(right, start, end)]);
        for (let index = 0; index < a.length; index++) {
            if (a[index] === b[index]) {
                if (open) {
                    if (ranges.length < maxRanges) ranges.push(open);
                    else capped = true;
                    open = undefined;
                }
                continue;
            }
            differentBytes++;
            if (open) open.length++;
            else open = { start: start + index, length: 1 };
        }
        context.progress?.(end, shared);
    }
    if (open) {
        if (ranges.length < maxRanges) ranges.push(open);
        else capped = true;
    }
    const tail =
        left.size === right.size
            ? undefined
            : { start: shared, length: Math.abs(left.size - right.size) };
    const last = ranges.at(-1);
    if (tail) {
        if (last && last.start + last.length === shared) last.length += tail.length;
        else if (ranges.length < maxRanges) ranges.push(tail);
        else capped = true;
    }
    return {
        identical: differentBytes === 0,
        sizes: [left.size, right.size],
        differentBytes,
        ranges,
        rangesCapped: capped,
        firstDifference: ranges[0]?.start,
    };
}

export type ByteValue = { label: string; value: string };

export function valuesAt(bytes: Uint8Array, littleEndian: boolean): ByteValue[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const values: ByteValue[] = [];
    const add = (size: number, label: string, read: () => string) => {
        if (bytes.length >= size) values.push({ label, value: read() });
    };
    add(1, 'Binary', () => (bytes[0] ?? 0).toString(2).padStart(8, '0'));
    add(1, 'Int8 / Uint8', () => `${view.getInt8(0)} / ${view.getUint8(0)}`);
    add(
        2,
        'Int16 / Uint16',
        () => `${view.getInt16(0, littleEndian)} / ${view.getUint16(0, littleEndian)}`,
    );
    add(
        4,
        'Int32 / Uint32',
        () => `${view.getInt32(0, littleEndian)} / ${view.getUint32(0, littleEndian)}`,
    );
    add(8, 'Int64', () => view.getBigInt64(0, littleEndian).toString());
    add(8, 'Uint64', () => view.getBigUint64(0, littleEndian).toString());
    add(4, 'Float32', () => String(view.getFloat32(0, littleEndian)));
    add(8, 'Float64', () => String(view.getFloat64(0, littleEndian)));
    add(4, 'Unix time (32-bit)', () => {
        const seconds = view.getUint32(0, littleEndian);
        return new Date(seconds * 1000).toISOString().replace('.000Z', 'Z');
    });
    add(1, 'UTF-8', () => {
        const lead = bytes[0] ?? 0;
        const length = lead < 0x80 ? 1 : lead >= 0xf0 ? 4 : lead >= 0xe0 ? 3 : lead >= 0xc0 ? 2 : 0;
        if (!length || bytes.length < length) return 'Not the start of a character';
        try {
            const char = new TextDecoder('utf-8', { fatal: true }).decode(
                bytes.subarray(0, length),
            );
            const code = char.codePointAt(0) ?? 0;
            return `${code < 0x20 || code === 0x7f ? 'control' : `“${char}”`} U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
        } catch {
            return 'Not valid UTF-8';
        }
    });
    return values;
}

console.assert(
    valuesAt(Uint8Array.of(0x01, 0x00, 0x00, 0x00), true).find(
        (value) => value.label === 'Int32 / Uint32',
    )?.value === '1 / 1' &&
        valuesAt(Uint8Array.of(0x01, 0x00, 0x00, 0x00), false).find(
            (value) => value.label === 'Int32 / Uint32',
        )?.value === '16777216 / 16777216' &&
        valuesAt(Uint8Array.of(0xc3, 0xa9), true).at(-1)?.value === '“é” U+00E9',
    'values read in either byte order and decode UTF-8',
);

export function entropyOf(bytes: Uint8Array) {
    if (!bytes.length) return 0;
    const counts = new Uint32Array(256);
    for (const byte of bytes) counts[byte] = (counts[byte] ?? 0) + 1;
    let bits = 0;
    for (const count of counts)
        if (count) {
            const p = count / bytes.length;
            bits -= p * Math.log2(p);
        }
    return bits;
}

console.assert(
    entropyOf(new Uint8Array(100)) === 0 &&
        Math.abs(entropyOf(Uint8Array.from({ length: 256 }, (_, i) => i)) - 8) < 1e-9,
    'entropy runs from 0 bits (one repeated byte) to 8 bits (every byte equally)',
);
