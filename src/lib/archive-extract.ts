import { openArchiveOnce, safeArchivePath, uniquePaths } from '@/lib/archive';
import { buildZip } from '@/lib/zip';

export type Extracted = {
    blob: Blob;
    name: string;
    count: number;
    bytes: number;
    skipped: { path: string; why: string }[];
};

const stemOf = (name: string) => name.replace(/\.(tar\.gz|tgz|zip|tar|gz)$/i, '') || 'archive';

async function readChosen(
    file: File,
    indexes: number[],
    signal: AbortSignal | undefined,
    progress: (done: number, total: number) => void,
) {
    const archive = await openArchiveOnce(file);
    const picked = indexes
        .map((index) => ({ index, entry: archive.entries[index] }))
        .filter((item) => item.entry && !item.entry.directory);
    const skipped = picked
        .filter(({ entry }) => entry?.unreadable)
        .map(({ entry }) => ({ path: entry?.path ?? '', why: entry?.unreadable ?? '' }));
    const readable = picked.filter(({ entry }) => !entry?.unreadable);
    const total = readable.reduce((sum, { entry }) => sum + (entry?.size ?? 0), 0);
    const paths = uniquePaths(
        readable.map(({ entry }) => safeArchivePath(entry?.path ?? '') || 'file'),
    );
    const files: { path: string; data: Uint8Array; modified?: number }[] = [];
    let done = 0;
    progress(0, total);
    for (const [at, { index, entry }] of readable.entries()) {
        signal?.throwIfAborted();
        const data = await archive.read(index, signal);
        done += data.length;
        progress(done, total);
        files.push({ path: paths[at] ?? `file-${at}`, data, modified: entry?.modified });
    }
    return { files, skipped, total };
}

export async function extractEntries(
    file: File,
    indexes: number[],
    signal: AbortSignal | undefined,
    progress: (done: number, total: number) => void,
): Promise<Extracted> {
    const { files, skipped, total } = await readChosen(file, indexes, signal, progress);
    const only = files.length === 1 ? files[0] : undefined;
    if (only)
        return {
            blob: new Blob([only.data as Uint8Array<ArrayBuffer>]),
            name: only.path.split('/').pop() ?? only.path,
            count: 1,
            bytes: total,
            skipped,
        };
    const { blob } = await buildZip(
        files.map((item) => ({ path: item.path, data: item.data, modified: item.modified })),
        false,
        { signal },
    );
    return {
        blob,
        name: `${stemOf(file.name)}${files.length + skipped.length < (await openArchiveOnce(file)).entries.filter((entry) => !entry.directory).length ? '-selected' : ''}.zip`,
        count: files.length,
        bytes: total,
        skipped,
    };
}

type DirectoryHandle = {
    getDirectoryHandle: (name: string, options: { create: boolean }) => Promise<DirectoryHandle>;
    getFileHandle: (
        name: string,
        options: { create: boolean },
    ) => Promise<{
        createWritable: () => Promise<{
            write: (data: Blob) => Promise<void>;
            close: () => Promise<void>;
        }>;
    }>;
};

type FolderPicker = (options: { mode: 'readwrite' }) => Promise<DirectoryHandle>;

export const canWriteFolders = () =>
    typeof window !== 'undefined' && 'showDirectoryPicker' in window;

export async function extractToFolder(
    file: File,
    indexes: number[],
    signal: AbortSignal | undefined,
    progress: (done: number, total: number) => void,
) {
    const picker = (window as unknown as { showDirectoryPicker: FolderPicker }).showDirectoryPicker;
    const root = await picker({ mode: 'readwrite' });
    const { files, skipped, total } = await readChosen(file, indexes, signal, progress);
    for (const item of files) {
        const parts = item.path.split('/');
        const name = parts.pop() ?? 'file';
        let folder = root;
        for (const part of parts) folder = await folder.getDirectoryHandle(part, { create: true });
        const writable = await (
            await folder.getFileHandle(name, { create: true })
        ).createWritable();
        await writable.write(new Blob([item.data as Uint8Array<ArrayBuffer>]));
        await writable.close();
    }
    return { count: files.length, bytes: total, skipped };
}
