export type ListedFile = { path: string; size: number; modified: number };

export const folderOf = (path: string) => {
    const slash = path.lastIndexOf('/');
    return slash < 0 ? '' : path.slice(0, slash);
};

export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

export const extOf = (path: string) => {
    const name = nameOf(path);
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
};

const CATEGORIES: [string, string[]][] = [
    [
        'Images',
        [
            'jpg',
            'jpeg',
            'png',
            'gif',
            'webp',
            'avif',
            'heic',
            'heif',
            'bmp',
            'tif',
            'tiff',
            'svg',
            'ico',
            'psd',
            'raw',
            'cr2',
            'cr3',
            'nef',
            'arw',
            'dng',
            'jxl',
        ],
    ],
    [
        'Videos',
        [
            'mp4',
            'mov',
            'm4v',
            'mkv',
            'webm',
            'avi',
            'wmv',
            'flv',
            'mpg',
            'mpeg',
            '3gp',
            'mts',
            'ts',
        ],
    ],
    [
        'Audio',
        [
            'mp3',
            'wav',
            'flac',
            'aac',
            'm4a',
            'ogg',
            'opus',
            'wma',
            'aiff',
            'aif',
            'mid',
            'midi',
            'amr',
        ],
    ],
    [
        'Documents',
        [
            'pdf',
            'doc',
            'docx',
            'odt',
            'rtf',
            'pages',
            'xls',
            'xlsx',
            'ods',
            'csv',
            'numbers',
            'ppt',
            'pptx',
            'odp',
            'key',
            'epub',
            'md',
            'txt',
            'tex',
        ],
    ],
    ['Archives', ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'zst', 'iso', 'dmg', 'cab']],
    [
        'Code',
        [
            'js',
            'mjs',
            'cjs',
            'ts',
            'tsx',
            'jsx',
            'json',
            'html',
            'htm',
            'css',
            'scss',
            'py',
            'rb',
            'go',
            'rs',
            'java',
            'kt',
            'swift',
            'c',
            'h',
            'cpp',
            'hpp',
            'cs',
            'php',
            'sql',
            'sh',
            'ps1',
            'bat',
            'yaml',
            'yml',
            'toml',
            'xml',
            'vue',
            'svelte',
            'lua',
            'dart',
            'r',
            'ipynb',
        ],
    ],
    ['Fonts', ['ttf', 'otf', 'woff', 'woff2', 'ttc', 'eot']],
    [
        'Programs',
        [
            'exe',
            'dll',
            'msi',
            'app',
            'apk',
            'ipa',
            'deb',
            'rpm',
            'so',
            'dylib',
            'wasm',
            'jar',
            'bin',
        ],
    ],
];

const CATEGORY_OF = new Map(
    CATEGORIES.flatMap(([name, exts]) => exts.map((ext) => [ext, name] as const)),
);

export const categoryOf = (path: string) => {
    const ext = extOf(path);
    return ext ? (CATEGORY_OF.get(ext) ?? 'Other') : 'No extension';
};

export type Group = { name: string; files: number; bytes: number };

export function groupBy(files: ListedFile[], key: (file: ListedFile) => string) {
    const groups = new Map<string, Group>();
    for (const file of files) {
        const name = key(file);
        const group = groups.get(name) ?? { name, files: 0, bytes: 0 };
        group.files++;
        group.bytes += file.size;
        groups.set(name, group);
    }
    return [...groups.values()].sort(
        (a, b) => b.bytes - a.bytes || b.files - a.files || a.name.localeCompare(b.name),
    );
}

export type FolderSize = Group & { depth: number };

export function folderSizes(files: ListedFile[], maxDepth: number) {
    const folders = new Map<string, FolderSize>();
    for (const file of files) {
        const parts = folderOf(file.path).split('/').filter(Boolean);
        const chain = ['', ...parts.map((_, index) => parts.slice(0, index + 1).join('/'))];
        for (const [depth, folder] of chain.entries()) {
            if (depth > maxDepth) break;
            const entry = folders.get(folder) ?? { name: folder, files: 0, bytes: 0, depth };
            entry.files++;
            entry.bytes += file.size;
            folders.set(folder, entry);
        }
    }
    return [...folders.values()].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

console.assert(
    (() => {
        const sizes = folderSizes(
            [
                { path: 'a/b/x.txt', size: 5, modified: 0 },
                { path: 'a/y.txt', size: 3, modified: 0 },
                { path: 'z.txt', size: 1, modified: 0 },
            ],
            5,
        );
        return (
            sizes.find((entry) => entry.name === '')?.bytes === 9 &&
            sizes.find((entry) => entry.name === 'a')?.bytes === 8 &&
            sizes.find((entry) => entry.name === 'a/b')?.files === 1
        );
    })(),
    'folder sizes include everything inside them',
);

export const WINDOWS_PATH_LIMIT = 260;

export type FolderFacts = {
    files: number;
    folders: number;
    bytes: number;
    emptyFiles: number;
    hidden: number;
    deepest: string;
    depth: number;
    longPaths: number;
    oldest?: ListedFile;
    newest?: ListedFile;
    largest?: ListedFile;
};

export function folderFacts(files: ListedFile[]): FolderFacts {
    const folders = new Set<string>();
    let deepest = '';
    let depth = 0;
    for (const file of files) {
        const parts = folderOf(file.path).split('/').filter(Boolean);
        parts.forEach((_, index) => folders.add(parts.slice(0, index + 1).join('/')));
        if (parts.length > depth) {
            depth = parts.length;
            deepest = file.path;
        }
    }
    const dated = files.filter((file) => file.modified > 0);
    return {
        files: files.length,
        folders: folders.size,
        bytes: files.reduce((sum, file) => sum + file.size, 0),
        emptyFiles: files.filter((file) => file.size === 0).length,
        hidden: files.filter((file) => file.path.split('/').some((part) => part.startsWith('.')))
            .length,
        deepest,
        depth,
        longPaths: files.filter((file) => file.path.length > WINDOWS_PATH_LIMIT).length,
        oldest: dated.reduce<ListedFile | undefined>(
            (best, file) => (!best || file.modified < best.modified ? file : best),
            undefined,
        ),
        newest: dated.reduce<ListedFile | undefined>(
            (best, file) => (!best || file.modified > best.modified ? file : best),
            undefined,
        ),
        largest: files.reduce<ListedFile | undefined>(
            (best, file) => (!best || file.size > best.size ? file : best),
            undefined,
        ),
    };
}

export type RenameCase = 'keep' | 'lower' | 'upper' | 'title' | 'kebab' | 'snake';

export type RenameRule = {
    pattern: string;
    find: string;
    replace: string;
    regex: boolean;
    matchCase: boolean;
    letterCase: RenameCase;
    start: number;
    step: number;
    digits: number;
    keepFolders: boolean;
};

export type RenamedRow = { from: string; to: string; changed: boolean; problem?: string };

const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
const BAD_CHARS = /[<>:"/\\|?*\p{Cc}]/u;

export const RENAME_TOKENS = '{name}, {ext}, {dotext}, {n}, {date}, {folder} or {original}';

export function nameProblem(name: string) {
    if (!name.trim()) return 'The new name is empty';
    const token = /\{[^}]*\}?/.exec(name)?.[0];
    if (token) return `${token} isn’t a pattern part. Use ${RENAME_TOKENS}`;
    if (BAD_CHARS.test(name))
        return `“${name.match(BAD_CHARS)?.[0] ?? ''}” isn’t allowed in file names`;
    if (/[. ]$/.test(name)) return 'Names can’t end with a dot or a space on Windows';
    if (RESERVED.test(name)) return `${name.split('.')[0]} is a name Windows reserves`;
    if (new TextEncoder().encode(name).length > 255) return 'Longer than 255 bytes';
    return undefined;
}

const words = (text: string) => text.split(/[\s_-]+|(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean);

function caseOf(stem: string, letterCase: RenameCase) {
    if (letterCase === 'lower') return stem.toLowerCase();
    if (letterCase === 'upper') return stem.toUpperCase();
    if (letterCase === 'title')
        return words(stem)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    if (letterCase === 'kebab') return words(stem).join('-').toLowerCase();
    if (letterCase === 'snake') return words(stem).join('_').toLowerCase();
    return stem;
}

const pad = (value: number, digits: number) =>
    value < 0 ? `-${String(-value).padStart(digits, '0')}` : String(value).padStart(digits, '0');

const dateText = (ms: number) => {
    if (!ms) return '';
    const date = new Date(ms);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export class RenameError extends Error {}

export function finderOf(rule: Pick<RenameRule, 'find' | 'regex' | 'matchCase'>) {
    if (!rule.find) return undefined;
    if (!rule.regex)
        return new RegExp(
            rule.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            rule.matchCase ? 'g' : 'gi',
        );
    try {
        return new RegExp(rule.find, rule.matchCase ? 'gu' : 'giu');
    } catch (error) {
        throw new RenameError(error instanceof Error ? error.message : 'Check the pattern');
    }
}

const NAMES_EXTENSION = /\{(ext|\.ext|dotext|original)\}|\.[a-z]\w{0,9}$/i;

const withExtension = (pattern: string) =>
    NAMES_EXTENSION.test(pattern) ? pattern : `${pattern}{dotext}`;

export function renameFiles(files: ListedFile[], rule: RenameRule): RenamedRow[] {
    const finder = finderOf(rule);
    const rows = files.map((file, index) => {
        const name = nameOf(file.path);
        const dot = name.lastIndexOf('.');
        const stem = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot + 1) : '';
        const found = finder ? stem.replace(finder, rule.replace) : stem;
        const shaped = caseOf(found, rule.letterCase);
        const folder = folderOf(file.path);
        const built = withExtension(rule.pattern || '{name}').replace(
            /\{(name|ext|\.ext|dotext|n|date|folder|original)\}/g,
            (_, token: string) =>
                token === 'name'
                    ? shaped
                    : token === 'ext'
                      ? ext
                      : token === '.ext' || token === 'dotext'
                        ? ext
                            ? `.${ext}`
                            : ''
                        : token === 'n'
                          ? pad(rule.start + index * rule.step, rule.digits)
                          : token === 'date'
                            ? dateText(file.modified)
                            : token === 'folder'
                              ? nameOf(folder) || 'root'
                              : name,
        );
        const to = rule.keepFolders && folder ? `${folder}/${built}` : built;
        return { from: file.path, to, changed: to !== file.path, problem: nameProblem(built) };
    });
    const seen = new Map<string, number>();
    for (const row of rows)
        seen.set(row.to.toLowerCase(), (seen.get(row.to.toLowerCase()) ?? 0) + 1);
    return rows.map((row) =>
        !row.problem && (seen.get(row.to.toLowerCase()) ?? 0) > 1
            ? { ...row, problem: 'Another file gets the same name' }
            : row,
    );
}

const RULE: RenameRule = {
    pattern: '{name}{.ext}',
    find: '',
    replace: '',
    regex: false,
    matchCase: false,
    letterCase: 'keep',
    start: 1,
    step: 1,
    digits: 2,
    keepFolders: true,
};

console.assert(
    renameFiles([{ path: 'a/IMG 1.JPG', size: 1, modified: 0 }], {
        ...RULE,
        pattern: 'photo-{n}{.ext}',
    })[0]?.to === 'a/photo-01.JPG' &&
        renameFiles([{ path: 'My File.txt', size: 1, modified: 0 }], {
            ...RULE,
            letterCase: 'kebab',
        })[0]?.to === 'my-file.txt' &&
        renameFiles(
            [
                { path: 'a.txt', size: 1, modified: 0 },
                { path: 'b.txt', size: 1, modified: 0 },
            ],
            { ...RULE, pattern: 'same{.ext}' },
        ).every((row) => row.problem === 'Another file gets the same name') &&
        ['trip-{n}', 'trip.md', '{n}.{ext}']
            .map(
                (pattern) =>
                    renameFiles([{ path: 'x.txt', size: 1, modified: 0 }], { ...RULE, pattern })[0]
                        ?.to,
            )
            .join() === 'trip-01.txt,trip.md,01.txt' &&
        renameFiles([{ path: 'x.txt', size: 1, modified: 0 }], { ...RULE, pattern: 'a:b' })[0]
            ?.problem === '“:” isn’t allowed in file names' &&
        renameFiles([{ path: 'report v1.txt', size: 1, modified: 0 }], {
            ...RULE,
            find: 'V1',
            replace: 'final',
        })[0]?.to === 'report final.txt',
    'rename patterns number, change case, find and replace, and flag clashes and bad names',
);
