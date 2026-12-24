export type PathFile = { path: string; file: File };

const PATHS = new WeakMap<File, string>();

export const pathOf = (file: File) => PATHS.get(file) ?? (file.webkitRelativePath || file.name);

export const withPaths = (files: File[]): PathFile[] =>
    files.map((file) => ({ path: pathOf(file), file }));

type Entry = {
    isFile: boolean;
    isDirectory: boolean;
    fullPath: string;
    file?: (done: (file: File) => void, fail: (error: unknown) => void) => void;
    createReader?: () => {
        readEntries: (done: (entries: Entry[]) => void, fail: (error: unknown) => void) => void;
    };
};

export const MAX_FOLDER_FILES = 50_000;

async function walk(entry: Entry, found: File[]) {
    if (found.length >= MAX_FOLDER_FILES) return;
    if (entry.isFile && entry.file) {
        const file = await new Promise<File>((done, fail) => entry.file?.(done, fail));
        PATHS.set(file, entry.fullPath.replace(/^\//, ''));
        found.push(file);
        return;
    }
    const reader = entry.isDirectory ? entry.createReader?.() : undefined;
    if (!reader) return;
    for (;;) {
        const batch = await new Promise<Entry[]>((done, fail) => reader.readEntries(done, fail));
        if (!batch.length) return;
        for (const child of batch) await walk(child, found);
    }
}

export function droppedFiles(data: DataTransfer | null): Promise<File[]> | File[] {
    const items = [...(data?.items ?? [])].filter((item) => item.kind === 'file');
    const entries = items.map((item) => item.webkitGetAsEntry?.() as Entry | null);
    if (!entries.some((entry) => entry?.isDirectory)) return [...(data?.files ?? [])];
    const loose = items.map((item) => item.getAsFile());
    return (async () => {
        const found: File[] = [];
        for (const [index, entry] of entries.entries()) {
            const file = loose[index];
            if (entry) await walk(entry, found).catch(() => undefined);
            else if (file) found.push(file);
        }
        return found;
    })();
}

export function pickFolder(onFiles: (files: File[]) => void) {
    const input = document.createElement('input');
    input.type = 'file';
    input.webkitdirectory = true;
    input.addEventListener('change', () => {
        const files = [...(input.files ?? [])];
        if (files.length) onFiles(files);
    });
    input.click();
}

export const commonFolder = (paths: string[]) => {
    const first = paths[0]?.split('/') ?? [];
    let depth = first.length - 1;
    for (const path of paths) {
        const parts = path.split('/');
        let same = 0;
        while (same < depth && parts[same] === first[same]) same++;
        depth = same;
    }
    return first.slice(0, depth).join('/');
};

console.assert(
    commonFolder(['photos/a.jpg', 'photos/2025/b.jpg']) === 'photos' &&
        commonFolder(['a.txt', 'b.txt']) === '' &&
        commonFolder(['x/y/z.txt']) === 'x/y',
    'the shared top folder of dropped files',
);

export function chosenLabel(files: File[]) {
    const top = commonFolder(files.map(pathOf));
    if (top && files.length > 1) return top.split('/').pop() ?? top;
    return files.length > 1
        ? `${files.length.toLocaleString('en-US')} files`
        : (files[0]?.name ?? 'File');
}
