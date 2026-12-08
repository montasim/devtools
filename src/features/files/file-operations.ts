import { sizeLabel, zip } from '@/features/image/image';
import { hashFile } from '@/features/security/local-file';

export const MAX_FILE_COUNT = 2000;
export const MAX_FILE_BYTES = 160 * 1024 * 1024;
export const READ_BLOCK = 512 * 1024;

export interface SourceFile {
    file: File;
    path: string;
}

export interface FileRow {
    name: string;
    detail: string;
    bytes?: number;
}

export const sourceFile = (file: File): SourceFile => ({
    file,
    path: file.webkitRelativePath || file.name,
});

export async function droppedFiles(event: DataTransfer): Promise<SourceFile[]> {
    const entries = Array.from(event.items)
        .filter((item) => item.kind === 'file')
        .map((item) => ({ entry: item.webkitGetAsEntry?.(), file: item.getAsFile() }));
    if (!entries.some(({ entry }) => entry?.isDirectory))
        return Array.from(event.files, sourceFile);
    const result: SourceFile[] = [];
    async function visit(entry: FileSystemEntry, depth: number) {
        if (depth > 64) throw new Error('Choose a folder with fewer levels.');
        if (entry.isFile) {
            if (result.length >= MAX_FILE_COUNT) throw new Error('Choose at most 2,000 files.');
            const file = await new Promise<File>((resolve, reject) =>
                (entry as FileSystemFileEntry).file(resolve, reject),
            );
            result.push({ file, path: entry.fullPath.replace(/^\//, '') });
        } else if (entry.isDirectory) {
            const reader = (entry as FileSystemDirectoryEntry).createReader();
            for (;;) {
                const page = await new Promise<FileSystemEntry[]>((resolve, reject) =>
                    reader.readEntries(resolve, reject),
                );
                if (!page.length) break;
                for (const child of page) await visit(child, depth + 1);
            }
        }
    }
    for (const { entry, file } of entries) {
        if (entry) await visit(entry, 0);
        else if (file) result.push(sourceFile(file));
    }
    return result;
}

export function pathParts(path: string) {
    const index = path.lastIndexOf('/');
    const directory = path.slice(0, index + 1);
    const name = path.slice(index + 1);
    const dot = name.lastIndexOf('.');
    return {
        directory,
        name,
        stem: dot > 0 ? name.slice(0, dot) : name,
        ext: dot > 0 ? name.slice(dot + 1) : '',
    };
}

export function safeArchivePath(path: string) {
    const clean = path.replace(/\\/g, '/');
    return (
        clean.length <= 1024 &&
        clean
            .split('/')
            .every(
                (part) =>
                    part.length > 0 &&
                    part !== '.' &&
                    part !== '..' &&
                    !/[:*?"<>|\p{Cc}]/u.test(part) &&
                    !/[. ]$/.test(part) &&
                    !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part),
            )
    );
}

/** Preserve folder paths and give case-insensitive collisions a numbered suffix. */
export function uniquePaths(paths: string[]) {
    const used = new Set<string>();
    const files = new Set<string>();
    const folders = new Set<string>();
    return paths.map((original) => {
        const path = original.replace(/\\/g, '/');
        if (!safeArchivePath(path)) throw new Error('Invalid ZIP path: ' + path);
        const { directory, name, stem, ext } = pathParts(path);
        let current = path;
        let suffix = 2;
        while (used.has(current.toLowerCase()))
            current = directory + stem + ' (' + suffix++ + ')' + (ext ? '.' + ext : '');
        if (!safeArchivePath(current)) throw new Error('Invalid ZIP path: ' + current);
        const key = current.toLowerCase();
        const segments = key.split('/');
        for (let end = 1; end < segments.length; end++) {
            const parent = segments.slice(0, end).join('/');
            if (files.has(parent))
                throw new Error('A file and folder share the path ' + parent + '.');
            folders.add(parent);
        }
        if (folders.has(key)) throw new Error('A file and folder share the path ' + key + '.');
        files.add(key);
        used.add(key);
        if (!name) throw new Error('Provide a filename for each entry.');
        return current;
    });
}

export type CaseMode = 'keep' | 'lower' | 'upper';
export interface RenameOptions {
    pattern: string;
    find: string;
    replacement: string;
    letterCase: CaseMode;
    start: number;
    padding: number;
}
export const RENAME_DEFAULTS: RenameOptions = {
    pattern: '{name}{dotext}',
    find: '',
    replacement: '',
    letterCase: 'keep',
    start: 1,
    padding: 2,
};

export function renamePaths(files: SourceFile[], options: RenameOptions) {
    const paths = files.map(({ path }, index) => {
        const { directory, stem, ext } = pathParts(path);
        const name = options.find ? stem.split(options.find).join(options.replacement) : stem;
        const tokens = {
            name,
            ext,
            dotext: ext ? '.' + ext : '',
            n: String(index + options.start).padStart(options.padding, '0'),
        };
        const renamed = options.pattern
            .replace(/\{(name|ext|dotext|n)\}/g, (_, key: keyof typeof tokens) => tokens[key])
            .trim();
        if (
            renamed.length > 240 ||
            !renamed ||
            /[{}\\/]/.test(renamed) ||
            !safeArchivePath(renamed)
        )
            throw new Error('The pattern produces an invalid filename for ' + path + '.');
        return (
            directory +
            (options.letterCase === 'upper'
                ? renamed.toUpperCase()
                : options.letterCase === 'lower'
                  ? renamed.toLowerCase()
                  : renamed)
        );
    });
    return uniquePaths(paths);
}

export async function zipSources(
    sources: SourceFile[],
    paths: string[],
    filename: string,
    signal: AbortSignal,
    compress = true,
) {
    const entries = [];
    for (const [index, source] of sources.entries()) {
        signal.throwIfAborted();
        entries.push({ name: paths[index], data: new Uint8Array(await source.file.arrayBuffer()) });
    }
    signal.throwIfAborted();
    return new File([await zip(entries, compress)], filename, { type: 'application/zip' });
}

export async function compareFiles(first: File, second: File, signal: AbortSignal) {
    const shared = Math.min(first.size, second.size);
    for (let offset = 0; offset < shared; offset += READ_BLOCK) {
        signal.throwIfAborted();
        const end = Math.min(shared, offset + READ_BLOCK);
        const [a, b] = await Promise.all([
            first.slice(offset, end).arrayBuffer(),
            second.slice(offset, end).arrayBuffer(),
        ]);
        const right = new Uint8Array(b);
        const index = new Uint8Array(a).findIndex((value, i) => value !== right[i]);
        if (index !== -1) return offset + index;
    }
    return first.size === second.size ? undefined : shared;
}

export async function duplicates(sources: SourceFile[], signal: AbortSignal) {
    const sizes = new Map<number, SourceFile[]>();
    for (const source of sources) {
        const group = sizes.get(source.file.size) ?? [];
        group.push(source);
        sizes.set(source.file.size, group);
    }
    const groups: { digest: string; members: SourceFile[] }[] = [];
    for (const files of sizes.values()) {
        if (files.length < 2) continue;
        const hashes = new Map<string, SourceFile[]>();
        for (const source of files) {
            signal.throwIfAborted();
            const { digest } = await hashFile(await source.file.arrayBuffer(), 'SHA-256', '');
            const matches = hashes.get(digest) ?? [];
            matches.push(source);
            hashes.set(digest, matches);
        }
        for (const [digest, members] of hashes) {
            if (members.length > 1) groups.push({ digest, members });
        }
    }
    return groups.sort(
        (a, b) =>
            b.members[0].file.size * (b.members.length - 1) -
            a.members[0].file.size * (a.members.length - 1),
    );
}

export function summarizeFiles(sources: SourceFile[], by: 'type' | 'folder') {
    const groups = new Map<string, { count: number; bytes: number }>();
    for (const { path, file } of sources) {
        const { ext, directory } = pathParts(path);
        const name =
            by === 'type'
                ? ext
                    ? '.' + ext.toLowerCase()
                    : 'No extension'
                : directory.split('/')[0] || 'Top-level files';
        const group = groups.get(name) ?? { count: 0, bytes: 0 };
        group.count++;
        group.bytes += file.size;
        groups.set(name, group);
    }
    return Array.from(groups, ([name, group]) => ({
        name,
        detail:
            group.count.toLocaleString() +
            (group.count === 1 ? ' file · ' : ' files · ') +
            sizeLabel(group.bytes),
        bytes: group.bytes,
        count: group.count,
    })).sort(
        (a, b) =>
            (by === 'type' ? b.count - a.count : b.bytes - a.bytes) || a.name.localeCompare(b.name),
    );
}
