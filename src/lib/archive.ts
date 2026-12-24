import {
    METHOD_NAMES,
    readZipDirectory,
    readZipEntry,
    unreadableReason,
    ZipProblem,
    type ZipRecord,
} from '@/lib/zip';

export type ArchiveKind = 'ZIP' | 'TAR' | 'TAR.GZ' | 'GZ';

export type ArchiveEntry = {
    path: string;
    size: number;
    packed?: number;
    method: string;
    modified?: number;
    crc?: number;
    directory: boolean;
    unreadable?: string;
    comment?: string;
};

export type OpenedArchive = {
    kind: ArchiveKind;
    entries: ArchiveEntry[];
    comment: string;
    read: (index: number, signal?: AbortSignal) => Promise<Uint8Array>;
};

export type ArchiveContext = {
    signal?: AbortSignal;
    progress?: (done: number, total: number) => void;
};

export const MAX_ENTRIES = 50_000;
export const MAX_UNPACKED = 2 * 1024 ** 3;

const sig = (bytes: Uint8Array, at: number, values: number[]) =>
    values.every((value, index) => bytes[at + index] === value);

const OTHER_FORMATS: [number[], string][] = [
    [[0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], '7-Zip'],
    [[0x52, 0x61, 0x72, 0x21, 0x1a, 0x07], 'RAR'],
    [[0x42, 0x5a, 0x68], 'BZIP2'],
    [[0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00], 'XZ'],
    [[0x28, 0xb5, 0x2f, 0xfd], 'Zstandard'],
    [[0x4d, 0x53, 0x43, 0x46], 'Microsoft Cabinet'],
];

export function otherArchiveName(head: Uint8Array) {
    return OTHER_FORMATS.find(([magic]) => sig(head, 0, magic))?.[1];
}

const octal = (bytes: Uint8Array, at: number, length: number) => {
    if ((bytes[at] ?? 0) & 0x80) {
        let value = (bytes[at] ?? 0) & 0x7f;
        for (let index = 1; index < length; index++) value = value * 256 + (bytes[at + index] ?? 0);
        return value;
    }
    const text = new TextDecoder()
        .decode(bytes.subarray(at, at + length))
        .replace(/\0.*$/s, '')
        .trim();
    return text ? parseInt(text, 8) : 0;
};

const cString = (bytes: Uint8Array, at: number, length: number) =>
    new TextDecoder().decode(bytes.subarray(at, at + length)).replace(/\0.*$/s, '');

function paxRecords(bytes: Uint8Array) {
    const found: Record<string, string> = {};
    const decoder = new TextDecoder();
    let at = 0;
    while (at < bytes.length) {
        const space = bytes.indexOf(0x20, at);
        const length = Number(decoder.decode(bytes.subarray(at, space)));
        if (!(length > 0) || space < 0 || at + length > bytes.length) break;
        const record = decoder.decode(bytes.subarray(space + 1, at + length - 1));
        const equals = record.indexOf('=');
        if (equals > 0) found[record.slice(0, equals)] = record.slice(equals + 1);
        at += length;
    }
    return found;
}

console.assert(
    paxRecords(new TextEncoder().encode('18 path=ü/é.txt\n9 size=5\n')).path === 'ü/é.txt' &&
        paxRecords(new TextEncoder().encode('18 path=ü/é.txt\n9 size=5\n')).size === '5',
    'pax record lengths count bytes, so names with accents are read whole',
);

function headerValid(block: Uint8Array) {
    const stored = octal(block, 148, 8);
    let sum = 0;
    for (let index = 0; index < 512; index++)
        sum += index >= 148 && index < 156 ? 32 : (block[index] ?? 0);
    return sum === stored;
}

type TarEntry = ArchiveEntry & { start: number };

export async function readTar(blob: Blob, context: ArchiveContext = {}) {
    const entries: TarEntry[] = [];
    let at = 0;
    let longName: string | undefined;
    let pax: Record<string, string> = {};
    let global: Record<string, string> = {};
    let ended = false;
    while (at + 512 <= blob.size) {
        context.signal?.throwIfAborted();
        const block = new Uint8Array(await blob.slice(at, at + 512).arrayBuffer());
        if (block.every((byte) => byte === 0)) {
            ended = true;
            break;
        }
        if (!headerValid(block))
            throw new ZipProblem(
                entries.length ? 'Damaged TAR' : 'Not a TAR archive',
                entries.length
                    ? `The header after ${entries.at(-1)?.path ?? 'the start'} is damaged.`
                    : 'The first header doesn’t check out.',
            );
        const size = octal(block, 124, 12);
        const type = String.fromCharCode(block[156] ?? 0);
        const start = at + 512;
        const next = start + Math.ceil(size / 512) * 512;
        if (start + size > blob.size)
            throw new ZipProblem('Damaged TAR', 'The archive is cut short.');
        if (type === 'L' || type === 'x' || type === 'g') {
            const body = new Uint8Array(await blob.slice(start, start + size).arrayBuffer());
            if (type === 'L') longName = new TextDecoder().decode(body).replace(/\0.*$/s, '');
            else if (type === 'x') pax = paxRecords(body);
            else global = { ...global, ...paxRecords(body) };
            at = next;
            continue;
        }
        const magic = cString(block, 257, 6);
        const prefix = magic.startsWith('ustar') ? cString(block, 345, 155) : '';
        const name = cString(block, 0, 100);
        const path = pax.path ?? global.path ?? longName ?? (prefix ? `${prefix}/${name}` : name);
        const directory = type === '5' || path.endsWith('/');
        const regular = type === '0' || type === '\0' || type === '7';
        const mtime = Number(pax.mtime ?? global.mtime ?? octal(block, 136, 12));
        const realSize = Number(pax.size ?? size);
        entries.push({
            path,
            size: directory ? 0 : realSize,
            method: 'Stored',
            modified: Number.isFinite(mtime) && mtime > 0 ? mtime * 1000 : undefined,
            directory,
            unreadable: directory
                ? 'A folder'
                : regular
                  ? undefined
                  : type === '2' || type === '1'
                    ? 'A link to another file'
                    : 'A special file (device or pipe)',
            start,
        });
        if (entries.length > MAX_ENTRIES)
            throw new ZipProblem(
                'Too many entries',
                `The tools read up to ${MAX_ENTRIES.toLocaleString('en')} entries.`,
            );
        longName = undefined;
        pax = {};
        at = next;
        context.progress?.(at, blob.size);
    }
    if (!ended && entries.length)
        throw new ZipProblem(
            'Damaged TAR',
            `The archive is cut short after ${entries.at(-1)?.path ?? 'the start'}.`,
        );
    return entries;
}

async function gunzip(blob: Blob, context: ArchiveContext) {
    const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    try {
        for (;;) {
            context.signal?.throwIfAborted();
            const { done, value } = await reader.read();
            if (done) break;
            total += value.length;
            if (total > MAX_UNPACKED)
                throw new ZipProblem(
                    'Too large to unpack',
                    'It unpacks to more than 2 GB, more than a browser tab can hold.',
                );
            parts.push(value);
        }
    } catch (error) {
        if (error instanceof ZipProblem || context.signal?.aborted) throw error;
        throw new ZipProblem(
            'Damaged GZ',
            'The compressed data is damaged or cut short, so it can’t be unpacked.',
        );
    } finally {
        await reader.cancel().catch(() => undefined);
    }
    return new Blob(parts.map((part) => part.slice().buffer as ArrayBuffer));
}

function gzipName(head: Uint8Array, fileName: string) {
    if ((head[3] ?? 0) & 0x08) {
        let at = 10;
        if ((head[3] ?? 0) & 0x04) at += 2 + (head[10] ?? 0) + (head[11] ?? 0) * 256;
        const end = head.indexOf(0, at);
        if (end > at) return new TextDecoder('latin1').decode(head.subarray(at, end));
    }
    return fileName.replace(/\.(gz|gzip)$/i, '').replace(/\.tgz$/i, '.tar') || 'file';
}

const zipEntry = (record: ZipRecord): ArchiveEntry => ({
    path: record.path,
    size: record.size,
    packed: record.packed,
    method: METHOD_NAMES[record.method] ?? `Method ${record.method}`,
    modified: record.modified,
    crc: record.crc,
    directory: record.directory,
    unreadable: unreadableReason(record),
    comment: record.comment || undefined,
});

async function tarArchive(blob: Blob, kind: ArchiveKind, context: ArchiveContext) {
    const entries = await readTar(blob, context);
    return {
        kind,
        comment: '',
        entries: entries.map((entry) => ({ ...entry, start: undefined })),
        read: async (index: number) => {
            const entry = entries[index];
            if (!entry) throw new ZipProblem('No such entry', 'Choose a file from the list.');
            if (entry.unreadable)
                throw new ZipProblem(`Can’t extract ${entry.path}`, `${entry.unreadable}.`);
            return new Uint8Array(
                await blob.slice(entry.start, entry.start + entry.size).arrayBuffer(),
            );
        },
    } satisfies OpenedArchive;
}

export async function openArchive(
    file: File,
    context: ArchiveContext = {},
): Promise<OpenedArchive> {
    if (file.size === 0)
        throw new ZipProblem('Empty file', `${file.name} has 0 bytes, so there’s nothing to open.`);
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    if (sig(head, 0, [0x1f, 0x8b])) {
        const inner = await gunzip(file, context);
        const start = new Uint8Array(await inner.slice(0, 512).arrayBuffer());
        if (inner.size >= 512 && cString(start, 257, 5) === 'ustar')
            return tarArchive(inner, 'TAR.GZ', context);
        if (inner.size >= 512 && headerValid(start)) return tarArchive(inner, 'TAR.GZ', context);
        const name = gzipName(head, file.name);
        return {
            kind: 'GZ',
            comment: '',
            entries: [
                {
                    path: name,
                    size: inner.size,
                    packed: file.size,
                    method: 'Deflate',
                    modified: undefined,
                    directory: false,
                },
            ],
            read: async () => new Uint8Array(await inner.arrayBuffer()),
        };
    }
    if (head.length >= 512 && (cString(head, 257, 5) === 'ustar' || headerValid(head)))
        return tarArchive(file, 'TAR', context);
    const other = otherArchiveName(head);
    if (other)
        throw new ZipProblem(
            `${other} archives aren’t supported`,
            `${file.name} is a ${other} archive. The browser can open ZIP, TAR, TAR.GZ and GZ. Convert it to ZIP with 7-Zip or your system’s archive tool.`,
        );
    let directory;
    try {
        directory = await readZipDirectory(file, MAX_ENTRIES);
    } catch (error) {
        if (
            error instanceof ZipProblem &&
            error.message === 'Not a ZIP file' &&
            head[0] === 0x50 &&
            head[1] === 0x4b &&
            head[2] === 0x03 &&
            head[3] === 0x04
        )
            throw new ZipProblem(
                'The ZIP is cut off',
                `${file.name} starts like a ZIP, but the list of files at its end is missing, so it was cut off while downloading or copying. Get it again.`,
            );
        if (error instanceof ZipProblem && error.message === 'Not a ZIP file')
            throw new ZipProblem(
                'Not an archive',
                `${file.name} isn’t a ZIP, TAR, TAR.GZ or GZ archive, so there’s nothing to list.`,
            );
        throw error;
    }
    const { records, comment } = directory;
    return {
        kind: 'ZIP',
        comment,
        entries: records.map(zipEntry),
        read: (index, signal) => {
            const record = records[index];
            if (!record) throw new ZipProblem('No such entry', 'Choose a file from the list.');
            return readZipEntry(file, record, signal);
        },
    };
}

export function safeArchivePath(path: string) {
    const parts = path
        .replace(/\\/g, '/')
        .split('/')
        .filter((part) => part && part !== '.' && part !== '..')
        .map((part) =>
            part
                .replace(/^[a-z]:$/i, '')
                .replace(/[<>:"|?*\p{Cc}]/gu, '_')
                .replace(/[. ]+$/, '')
                .replace(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i, '_$1$2'),
        )
        .filter(Boolean);
    return parts.join('/');
}

console.assert(
    safeArchivePath('../../etc/passwd') === 'etc/passwd' &&
        safeArchivePath('C:\\Windows\\a?.txt') === 'Windows/a_.txt' &&
        safeArchivePath('/abs/./con.txt') === 'abs/_con.txt' &&
        safeArchivePath('dir/') === 'dir',
    'archive paths can’t escape the destination or use names Windows refuses',
);

export function uniquePaths(paths: string[]) {
    const used = new Set<string>();
    return paths.map((path) => {
        const slash = path.lastIndexOf('/');
        const folder = path.slice(0, slash + 1);
        const name = path.slice(slash + 1);
        const dot = name.lastIndexOf('.');
        const stem = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot) : '';
        let candidate = path;
        for (let count = 2; used.has(candidate.toLowerCase()); count++)
            candidate = `${folder}${stem} (${count})${ext}`;
        used.add(candidate.toLowerCase());
        return candidate;
    });
}

console.assert(
    uniquePaths(['a/x.txt', 'a/X.txt', 'a/x.txt', 'b']).join() ===
        'a/x.txt,a/X (2).txt,a/x (3).txt,b',
    'paths that differ only by case get numbers so no file overwrites another',
);

const OPENED = new WeakMap<Blob, Promise<OpenedArchive>>();

export function openArchiveOnce(file: File, context: ArchiveContext = {}) {
    const known = OPENED.get(file);
    if (known) return known;
    const made = openArchive(file, context);
    OPENED.set(file, made);
    made.catch(() => OPENED.delete(file));
    return made;
}
