export type ZipFile = { name: string; data: Uint8Array };

const TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

export const crc32Start = () => 0xffffffff;

export function crc32Update(state: number, data: Uint8Array) {
    let crc = state;
    for (let i = 0; i < data.length; i++)
        crc = (TABLE[(crc ^ (data[i] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
    return crc >>> 0;
}

export const crc32End = (state: number) => (state ^ 0xffffffff) >>> 0;

export const crc32 = (data: Uint8Array) => crc32End(crc32Update(crc32Start(), data));

console.assert(
    crc32(new TextEncoder().encode('123456789')) === 0xcbf43926,
    'crc32 matches the standard check value',
);

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const END64 = 0x06064b50;
const LOCATOR64 = 0x07064b50;
const MAX32 = 0xffffffff;
const MAX16 = 0xffff;
const UTF8_FLAG = 0x0800;

export const METHOD_NAMES: Record<number, string> = {
    0: 'Stored',
    1: 'Shrunk',
    6: 'Imploded',
    8: 'Deflate',
    9: 'Deflate64',
    12: 'BZIP2',
    14: 'LZMA',
    93: 'Zstandard',
    95: 'XZ',
    98: 'PPMd',
    99: 'AES encrypted',
};

export function dosDateTime(ms: number) {
    const date = new Date(ms);
    if (!Number.isFinite(ms) || date.getFullYear() < 1980) return { date: 0x21, time: 0 };
    const year = Math.min(date.getFullYear(), 2107);
    return {
        date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
        time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    };
}

export function fromDosDateTime(date: number, time: number) {
    if (!date) return undefined;
    return new Date(
        ((date >> 9) & 0x7f) + 1980,
        ((date >> 5) & 0x0f) - 1,
        date & 0x1f,
        (time >> 11) & 0x1f,
        (time >> 5) & 0x3f,
        (time & 0x1f) * 2,
    ).getTime();
}

console.assert(
    (() => {
        const at = new Date(2024, 4, 17, 13, 45, 30).getTime();
        const { date, time } = dosDateTime(at);
        return fromDosDateTime(date, time) === at && dosDateTime(0).date === 0x21;
    })(),
    'DOS dates round-trip and dates before 1980 become 1 Jan 1980',
);

function bytesOf(size: number, fill: (view: DataView) => void) {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
}

const setU64 = (view: DataView, at: number, value: number) => {
    view.setUint32(at, value % 2 ** 32, true);
    view.setUint32(at + 4, Math.floor(value / 2 ** 32), true);
};

const getU64 = (view: DataView, at: number) =>
    view.getUint32(at, true) + view.getUint32(at + 4, true) * 2 ** 32;

const encoder = new TextEncoder();

export type ZipInput = {
    path: string;
    data?: Blob | Uint8Array;
    modified?: number;
    directory?: boolean;
};

export type ZipWritten = { path: string; size: number; packed: number; method: number };

type Prepared = {
    name: Uint8Array;
    body: Uint8Array | Blob;
    crc: number;
    size: number;
    packed: number;
    method: number;
    modified: number;
    directory: boolean;
};

function localHeader(entry: Prepared) {
    const big = entry.size >= MAX32 || entry.packed >= MAX32;
    const { date, time } = dosDateTime(entry.modified);
    const extra = big
        ? bytesOf(20, (view) => {
              view.setUint16(0, 0x0001, true);
              view.setUint16(2, 16, true);
              setU64(view, 4, entry.size);
              setU64(view, 12, entry.packed);
          })
        : new Uint8Array(0);
    const head = bytesOf(30, (view) => {
        view.setUint32(0, LOCAL, true);
        view.setUint16(4, big ? 45 : 20, true);
        view.setUint16(6, UTF8_FLAG, true);
        view.setUint16(8, entry.method, true);
        view.setUint16(10, time, true);
        view.setUint16(12, date, true);
        view.setUint32(14, entry.crc, true);
        view.setUint32(18, big ? MAX32 : entry.packed, true);
        view.setUint32(22, big ? MAX32 : entry.size, true);
        view.setUint16(26, entry.name.length, true);
        view.setUint16(28, extra.length, true);
    });
    return [head, entry.name, extra];
}

function centralHeader(entry: Prepared, offset: number) {
    const fields = [
        entry.size >= MAX32 ? entry.size : undefined,
        entry.packed >= MAX32 ? entry.packed : undefined,
        offset >= MAX32 ? offset : undefined,
    ].filter((value): value is number => value !== undefined);
    const extra = fields.length
        ? bytesOf(4 + fields.length * 8, (view) => {
              view.setUint16(0, 0x0001, true);
              view.setUint16(2, fields.length * 8, true);
              fields.forEach((value, index) => setU64(view, 4 + index * 8, value));
          })
        : new Uint8Array(0);
    const { date, time } = dosDateTime(entry.modified);
    const mode = entry.directory ? 0o040755 : 0o100644;
    const head = bytesOf(46, (view) => {
        view.setUint32(0, CENTRAL, true);
        view.setUint16(4, 0x0314, true);
        view.setUint16(6, fields.length ? 45 : 20, true);
        view.setUint16(8, UTF8_FLAG, true);
        view.setUint16(10, entry.method, true);
        view.setUint16(12, time, true);
        view.setUint16(14, date, true);
        view.setUint32(16, entry.crc, true);
        view.setUint32(20, entry.packed >= MAX32 ? MAX32 : entry.packed, true);
        view.setUint32(24, entry.size >= MAX32 ? MAX32 : entry.size, true);
        view.setUint16(28, entry.name.length, true);
        view.setUint16(30, extra.length, true);
        view.setUint32(38, ((mode << 16) | (entry.directory ? 0x10 : 0)) >>> 0, true);
        view.setUint32(42, offset >= MAX32 ? MAX32 : offset, true);
    });
    return [head, entry.name, extra];
}

function endRecords(count: number, size: number, start: number, comment: Uint8Array) {
    const big = count >= MAX16 || size >= MAX32 || start >= MAX32;
    const records: Uint8Array[] = [];
    if (big) {
        records.push(
            bytesOf(56, (view) => {
                view.setUint32(0, END64, true);
                setU64(view, 4, 44);
                view.setUint16(12, 45, true);
                view.setUint16(14, 45, true);
                setU64(view, 24, count);
                setU64(view, 32, count);
                setU64(view, 40, size);
                setU64(view, 48, start);
            }),
            bytesOf(20, (view) => {
                view.setUint32(0, LOCATOR64, true);
                setU64(view, 8, start + size);
                view.setUint32(16, 1, true);
            }),
        );
    }
    records.push(
        bytesOf(22, (view) => {
            view.setUint32(0, END, true);
            view.setUint16(8, big ? MAX16 : count, true);
            view.setUint16(10, big ? MAX16 : count, true);
            view.setUint32(12, big ? MAX32 : size, true);
            view.setUint32(16, big ? MAX32 : start, true);
            view.setUint16(20, comment.length, true);
        }),
        comment,
    );
    return records;
}

function assemble(entries: Prepared[], comment = '') {
    const parts: (Uint8Array | Blob)[] = [];
    const central: Uint8Array[] = [];
    let offset = 0;
    for (const entry of entries) {
        const local = localHeader(entry);
        central.push(...centralHeader(entry, offset));
        parts.push(...local, entry.body);
        offset += local.reduce((sum, part) => sum + part.length, 0) + entry.packed;
    }
    const size = central.reduce((sum, part) => sum + part.length, 0);
    const note = encoder.encode(comment).slice(0, MAX16);
    return new Blob(
        [...parts, ...central, ...endRecords(entries.length, size, offset, note)].map((part) =>
            part instanceof Blob ? part : (part.slice().buffer as ArrayBuffer),
        ),
        { type: 'application/zip' },
    );
}

const asDirectory = (path: string) => (path.endsWith('/') ? path : `${path}/`);

export function makeZip(files: ZipFile[]) {
    return assemble(
        files.map((file) => ({
            name: encoder.encode(file.name),
            body: file.data,
            crc: crc32(file.data),
            size: file.data.length,
            packed: file.data.length,
            method: 0,
            modified: Date.now(),
            directory: false,
        })),
    );
}

export async function deflateRaw(data: Uint8Array) {
    const stream = new Blob([data.slice().buffer as ArrayBuffer])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

export type ZipBuildContext = {
    signal?: AbortSignal;
    progress?: (done: number, total: number) => void;
};

export async function buildZip(
    inputs: ZipInput[],
    compress: boolean,
    context: ZipBuildContext = {},
    comment = '',
) {
    const total = inputs.reduce(
        (sum, input) =>
            sum + (input.data instanceof Blob ? input.data.size : (input.data?.length ?? 0)),
        0,
    );
    let done = 0;
    const prepared: Prepared[] = [];
    for (const input of inputs) {
        context.signal?.throwIfAborted();
        const directory = Boolean(input.directory);
        const name = encoder.encode(directory ? asDirectory(input.path) : input.path);
        const modified = input.modified ?? Date.now();
        if (directory || !input.data) {
            prepared.push({
                name,
                body: new Uint8Array(0),
                crc: 0,
                size: 0,
                packed: 0,
                method: 0,
                modified,
                directory,
            });
            continue;
        }
        const raw =
            input.data instanceof Uint8Array
                ? input.data
                : new Uint8Array(await input.data.arrayBuffer());
        const crc = crc32(raw);
        const packed = compress && raw.length > 0 ? await deflateRaw(raw) : undefined;
        const smaller = packed && packed.length < raw.length ? packed : undefined;
        prepared.push({
            name,
            body: smaller ?? (input.data instanceof Blob ? input.data : raw),
            crc,
            size: raw.length,
            packed: (smaller ?? raw).length,
            method: smaller ? 8 : 0,
            modified,
            directory: false,
        });
        done += raw.length;
        context.progress?.(done, total);
    }
    const written: ZipWritten[] = prepared.map((entry, index) => ({
        path: inputs[index]?.path ?? '',
        size: entry.size,
        packed: entry.packed,
        method: entry.method,
    }));
    return { blob: assemble(prepared, comment), written };
}

export type ZipRecord = {
    path: string;
    size: number;
    packed: number;
    crc: number;
    method: number;
    flags: number;
    modified?: number;
    directory: boolean;
    symlink: boolean;
    encrypted: boolean;
    offset: number;
    comment: string;
};

export type ZipDirectory = { records: ZipRecord[]; comment: string; zip64: boolean };

export class ZipProblem extends Error {
    readonly detail: string;

    constructor(title: string, detail: string) {
        super(title);
        this.name = 'ZipProblem';
        this.detail = detail;
    }
}

const NOT_ZIP = () =>
    new ZipProblem(
        'Not a ZIP file',
        'It has no ZIP directory. Check that it is a complete .zip, not part of a split archive.',
    );

const CP437 =
    'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';

export function decodeZipName(bytes: Uint8Array, utf8: boolean) {
    if (utf8) return new TextDecoder().decode(bytes);
    if (bytes.every((byte) => byte < 0x80)) return String.fromCharCode(...bytes);
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return Array.from(bytes, (byte) =>
            byte < 0x80 ? String.fromCharCode(byte) : (CP437[byte - 0x80] ?? '?'),
        ).join('');
    }
}

console.assert(
    decodeZipName(Uint8Array.of(0x81, 0x62), false) === 'üb' &&
        decodeZipName(encoder.encode('café'), false) === 'café',
    'legacy names are read as CP437 unless they are valid UTF-8',
);

async function slice(blob: Blob, start: number, end: number) {
    return new DataView(await blob.slice(start, end).arrayBuffer());
}

type Extra = { zip64?: DataView; unicodePath?: string; mtime?: number };

function readExtras(view: DataView, start: number, length: number): Extra {
    const found: Extra = {};
    let at = start;
    while (at + 4 <= start + length) {
        const id = view.getUint16(at, true);
        const size = view.getUint16(at + 2, true);
        const body = at + 4;
        if (body + size > start + length) break;
        if (id === 0x0001) found.zip64 = new DataView(view.buffer, view.byteOffset + body, size);
        if (id === 0x7075 && size > 5)
            found.unicodePath = new TextDecoder().decode(
                new Uint8Array(view.buffer, view.byteOffset + body + 5, size - 5),
            );
        if (id === 0x5455 && size >= 5 && view.getUint8(body) & 1)
            found.mtime = view.getUint32(body + 1, true) * 1000;
        at = body + size;
    }
    return found;
}

export async function readZipDirectory(blob: Blob, maxEntries = 50_000): Promise<ZipDirectory> {
    if (blob.size < 22) throw NOT_ZIP();
    const tailStart = Math.max(0, blob.size - (22 + MAX16));
    const tail = await slice(blob, tailStart, blob.size);
    let end = -1;
    for (let at = tail.byteLength - 22; at >= 0; at--) {
        if (tail.getUint32(at, true) !== END) continue;
        if (at + 22 + tail.getUint16(at + 20, true) <= tail.byteLength) {
            end = at;
            break;
        }
    }
    if (end < 0) throw NOT_ZIP();
    if (tail.getUint16(end + 4, true) !== tail.getUint16(end + 6, true))
        throw new ZipProblem(
            'Split ZIP archive',
            'This is one part of a multi-part (spanned) archive. Join the parts into one .zip first.',
        );
    const commentBytes = new Uint8Array(
        tail.buffer,
        tail.byteOffset + end + 22,
        tail.getUint16(end + 20, true),
    );
    let count = tail.getUint16(end + 10, true);
    let size = tail.getUint32(end + 12, true);
    let start = tail.getUint32(end + 16, true);
    let zip64 = false;
    const locatorAt = end - 20;
    if (locatorAt >= 0 && tail.getUint32(locatorAt, true) === LOCATOR64) {
        const at = getU64(tail, locatorAt + 8);
        const record = await slice(blob, at, at + 56);
        if (record.byteLength < 56 || record.getUint32(0, true) !== END64) throw NOT_ZIP();
        count = getU64(record, 32);
        size = getU64(record, 40);
        start = getU64(record, 48);
        zip64 = true;
    }
    const endOffset = tailStart + end;
    const shift = Math.max(0, endOffset - (zip64 ? 76 : 0) - (start + size));
    start += shift;
    if (start + size > endOffset || size < count * 46) throw NOT_ZIP();
    if (count > maxEntries)
        throw new ZipProblem(
            'Too many entries',
            `This ZIP lists ${count.toLocaleString('en')} entries. The tools read up to ${maxEntries.toLocaleString('en')}.`,
        );
    const central = await slice(blob, start, start + size);
    const records: ZipRecord[] = [];
    let at = 0;
    for (let index = 0; index < count; index++) {
        if (at + 46 > central.byteLength || central.getUint32(at, true) !== CENTRAL)
            throw new ZipProblem(
                'Damaged ZIP',
                `Entry ${index + 1} of ${count} in the ZIP directory can’t be read. The file may be cut short or damaged.`,
            );
        const madeBy = central.getUint16(at + 4, true) >> 8;
        const flags = central.getUint16(at + 8, true);
        const method = central.getUint16(at + 10, true);
        const time = central.getUint16(at + 12, true);
        const date = central.getUint16(at + 14, true);
        const crc = central.getUint32(at + 16, true);
        let packed = central.getUint32(at + 20, true);
        let entrySize = central.getUint32(at + 24, true);
        const nameLength = central.getUint16(at + 28, true);
        const extraLength = central.getUint16(at + 30, true);
        const commentLength = central.getUint16(at + 32, true);
        const external = central.getUint32(at + 38, true);
        let offset = central.getUint32(at + 42, true);
        const nameStart = at + 46;
        const next = nameStart + nameLength + extraLength + commentLength;
        if (next > central.byteLength)
            throw new ZipProblem(
                'Damaged ZIP',
                'The ZIP directory ends in the middle of an entry.',
            );
        const extra = readExtras(central, nameStart + nameLength, extraLength);
        if (extra.zip64) {
            let field = 0;
            const take = () => {
                const value =
                    field + 8 <= (extra.zip64?.byteLength ?? 0)
                        ? getU64(extra.zip64 as DataView, field)
                        : undefined;
                field += 8;
                return value;
            };
            if (entrySize === MAX32) entrySize = take() ?? entrySize;
            if (packed === MAX32) packed = take() ?? packed;
            if (offset === MAX32) offset = take() ?? offset;
        }
        const name = new Uint8Array(central.buffer, central.byteOffset + nameStart, nameLength);
        const path = (extra.unicodePath ?? decodeZipName(name, Boolean(flags & UTF8_FLAG))).replace(
            /\\/g,
            '/',
        );
        const mode = madeBy === 3 ? external >>> 16 : 0;
        records.push({
            path,
            size: entrySize,
            packed,
            crc,
            method,
            flags,
            modified: extra.mtime ?? fromDosDateTime(date, time),
            directory: path.endsWith('/') || (external & 0x10) !== 0 || (mode & 0xf000) === 0x4000,
            symlink: (mode & 0xf000) === 0xa000,
            encrypted: (flags & 1) !== 0 || method === 99,
            offset: offset + shift,
            comment: decodeZipName(
                new Uint8Array(
                    central.buffer,
                    central.byteOffset + nameStart + nameLength + extraLength,
                    commentLength,
                ),
                Boolean(flags & UTF8_FLAG),
            ),
        });
        at = next;
    }
    return {
        records,
        comment: decodeZipName(commentBytes, false),
        zip64,
    };
}

export function unreadableReason(record: ZipRecord) {
    if (record.directory) return 'A folder';
    if (record.encrypted) return 'Password-protected';
    if (record.symlink) return 'A link to another file';
    if (record.method !== 0 && record.method !== 8)
        return `Uses ${METHOD_NAMES[record.method] ?? `method ${record.method}`} compression, which the browser can’t unpack`;
    return undefined;
}

export async function readZipEntry(
    blob: Blob,
    record: ZipRecord,
    signal?: AbortSignal,
    onBytes?: (bytes: number) => void,
) {
    const reason = unreadableReason(record);
    if (reason) throw new ZipProblem(`Can’t extract ${record.path}`, `${reason}.`);
    const head = await slice(blob, record.offset, record.offset + 30);
    if (head.byteLength < 30 || head.getUint32(0, true) !== LOCAL)
        throw new ZipProblem(
            'Damaged ZIP',
            `${record.path} doesn’t start where the directory says. The file may be damaged.`,
        );
    const start = record.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
    if (start + record.packed > blob.size)
        throw new ZipProblem('Damaged ZIP', `${record.path} is cut short.`);
    const body = blob.slice(start, start + record.packed);
    const stream =
        record.method === 8
            ? body.stream().pipeThrough(new DecompressionStream('deflate-raw'))
            : body.stream();
    const out = new Uint8Array(record.size);
    const reader = stream.getReader();
    let at = 0;
    let crc = crc32Start();
    try {
        for (;;) {
            signal?.throwIfAborted();
            const { done, value } = await reader.read();
            if (done) break;
            if (at + value.length > out.length)
                throw new ZipProblem('Damaged ZIP', `${record.path} is larger than the ZIP says.`);
            out.set(value, at);
            crc = crc32Update(crc, value);
            at += value.length;
            onBytes?.(value.length);
        }
    } catch (error) {
        if (error instanceof ZipProblem || signal?.aborted) throw error;
        throw new ZipProblem(
            'Damaged ZIP',
            `${record.path} can’t be unpacked: its data is damaged.`,
        );
    } finally {
        await reader.cancel().catch(() => undefined);
    }
    if (at !== out.length || crc32End(crc) !== record.crc)
        throw new ZipProblem(
            'Damaged ZIP',
            `${record.path} fails its checksum, so its contents would be wrong.`,
        );
    return out;
}
