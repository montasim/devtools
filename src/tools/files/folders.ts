import { z } from 'zod';

import { commonFolder, type PathFile } from '@/lib/file-paths';
import {
    categoryOf,
    extOf,
    folderFacts,
    folderOf,
    folderSizes,
    groupBy,
    nameOf,
    RenameError,
    renameFiles,
    type ListedFile,
    type RenameCase,
} from '@/lib/folder-files';
import { hashBlob } from '@/lib/hashes';
import { buildZip } from '@/lib/zip';
import { defineTool, ToolError } from '@/tools/define';
import {
    countText,
    dateText,
    GB,
    needFiles,
    percentText,
    reportText,
    sizeOf,
    type FilesReport,
} from '@/tools/files/report';

const listed = (files: PathFile[]): ListedFile[] =>
    files.map(({ path, file }) => ({ path, size: file.size, modified: file.lastModified }));

function chosenName(files: PathFile[]) {
    const top = commonFolder(files.map((item) => item.path));
    if (top) return top.split('/').pop() ?? top;
    return files.length > 1
        ? `${files[0]?.file.name ?? 'File'} + ${countText(files.length - 1, 'more', 'more')}`
        : (files[0]?.file.name ?? 'File');
}

const chosenDetail = (files: PathFile[]) =>
    `${countText(files.length, 'file')} · ${sizeOf(files.reduce((sum, item) => sum + item.file.size, 0))}`;

const ZIP_LIMIT = 2 * GB;

const zipOptions = z.object({
    archiveName: z.string().max(200).default('archive'),
    compress: z.boolean().default(true),
});

export const archiveFileName = (name: string) => {
    const clean = name
        .trim()
        .replace(/\.zip$/i, '')
        .replace(/[<>:"/\\|?*\p{Cc}]/gu, '-')
        .replace(/[. ]+$/, '');
    return `${clean || 'archive'}.zip`;
};

console.assert(
    archiveFileName(' backup.zip ') === 'backup.zip' &&
        archiveFileName('a/b:c') === 'a-b-c.zip' &&
        archiveFileName('  ') === 'archive.zip',
    'archive names keep one .zip and lose characters files can’t have',
);

export type ZipCreated = FilesReport & { blob: Blob; fileName: string };

export const zipCreator = defineTool<typeof zipOptions, PathFile[], ZipCreated>({
    id: 'zip-creator',
    description:
        'Put files and folders into one ZIP archive, compressed or stored, on this device.',
    input: 'files',
    output: 'files',
    options: zipOptions,
    run: async (input, options, context) => {
        const files = needFiles(input);
        const total = files.reduce((sum, item) => sum + item.file.size, 0);
        if (total > ZIP_LIMIT)
            throw new ToolError(
                'Too much to put in one ZIP here',
                `The files add up to ${sizeOf(total)}. The browser can build ZIPs up to ${sizeOf(ZIP_LIMIT)}; choose fewer files.`,
            );
        const top = commonFolder(files.map((item) => item.path));
        const inside = (path: string) => (top && files.length > 1 ? path : nameOf(path));
        const { blob, written } = await buildZip(
            files.map(({ path, file }) => ({
                path: inside(path),
                data: file,
                modified: file.lastModified,
            })),
            options.compress,
            context,
        );
        const fileName = archiveFileName(options.archiveName);
        const packed = written.reduce((sum, entry) => sum + entry.packed, 0);
        const stored = written.filter((entry) => entry.method === 0 && entry.size > 0).length;
        return {
            name: chosenName(files),
            detail: chosenDetail(files),
            columns: ['Name', 'Size', 'In the ZIP', 'Saved'],
            rows: written.map((entry) => [
                entry.path,
                sizeOf(entry.size),
                sizeOf(entry.packed),
                entry.size ? percentText(Math.max(0, entry.size - entry.packed), entry.size) : '—',
            ]),
            status: [
                `${fileName} · ${sizeOf(blob.size)}`,
                options.compress
                    ? `${percentText(Math.max(0, total - blob.size), total)} smaller${stored ? ` · ${countText(stored, 'file')} stored as is (compressing wouldn’t make them smaller)` : ''}`
                    : 'Stored without compression',
            ],
            sections: [
                {
                    title: 'Archive',
                    facts: [
                        ['Name', fileName],
                        ['Files', countText(files.length, 'file')],
                        ['Size', sizeOf(blob.size)],
                        ['Method', options.compress ? 'Deflate' : 'Stored'],
                        ['Paths', top && files.length > 1 ? `Inside ${top}/` : 'Files at the top'],
                        ['Content', `${sizeOf(total)} → ${sizeOf(packed)}`],
                    ],
                },
            ],
            blob,
            fileName,
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['ZIP archive (.zip)', 'Report (.txt)', 'File list (.csv)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});

const listOptions = z.object({});

export const fileSizeAnalyzer = defineTool<typeof listOptions, PathFile[], FilesReport>({
    id: 'file-size-analyzer',
    description:
        'See which files and folders take the most space, largest first, with totals by type.',
    input: 'files',
    output: 'files',
    options: listOptions,
    run: (input) => {
        const files = listed(needFiles(input));
        const total = files.reduce((sum, file) => sum + file.size, 0);
        const sorted = [...files].sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
        const largest = sorted[0];
        const types = groupBy(files, (file) => categoryOf(file.path));
        const folders = folderSizes(files, 2).filter((folder) => folder.name && folder.depth === 1);
        return {
            name: chosenName(input),
            detail: chosenDetail(input),
            columns: ['Name', 'Size', 'Share', 'Type', 'Folder'],
            rows: sorted.map((file) => [
                nameOf(file.path),
                sizeOf(file.size),
                percentText(file.size, total),
                categoryOf(file.path),
                folderOf(file.path) || '—',
            ]),
            status: [
                `${countText(files.length, 'file')} · ${sizeOf(total)}`,
                largest && total
                    ? `${nameOf(largest.path)} is ${percentText(largest.size, total)} of the total`
                    : 'Every file is empty',
            ],
            sections: [
                {
                    title: 'By type',
                    facts: types.map((group) => [
                        group.name,
                        `${sizeOf(group.bytes)} · ${countText(group.files, 'file')}`,
                    ]),
                },
                ...(folders.length
                    ? [
                          {
                              title: 'Largest folders',
                              facts: folders
                                  .slice(0, 8)
                                  .map((folder): [string, string] => [
                                      folder.name,
                                      `${sizeOf(folder.bytes)} · ${percentText(folder.bytes, total)}`,
                                  ]),
                          },
                      ]
                    : []),
            ],
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['Report (.txt)', 'File list (.csv)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

export const folderOverview = defineTool<typeof listOptions, PathFile[], FilesReport>({
    id: 'folder-overview',
    description:
        'A summary of a folder: how many files and folders, their sizes, the newest and oldest files, and odd ones out.',
    input: 'files',
    output: 'files',
    options: listOptions,
    run: (input) => {
        const files = listed(needFiles(input));
        const facts = folderFacts(files);
        const newest = new Map<string, number>();
        for (const file of files) {
            const folder = folderOf(file.path) || '(top)';
            newest.set(folder, Math.max(newest.get(folder) ?? 0, file.modified));
        }
        const direct = groupBy(files, (file) => folderOf(file.path) || '(top)').sort((a, b) =>
            a.name.localeCompare(b.name),
        );
        const busiest = [...direct].sort((a, b) => b.files - a.files)[0];
        const odd: [string, string][] = [
            ...(facts.emptyFiles
                ? [['Empty files', countText(facts.emptyFiles, 'file')] as [string, string]]
                : []),
            ...(facts.hidden
                ? [['Hidden files', countText(facts.hidden, 'file')] as [string, string]]
                : []),
            ...(facts.longPaths
                ? [
                      ['Paths over 260 characters', countText(facts.longPaths, 'file')] as [
                          string,
                          string,
                      ],
                  ]
                : []),
        ];
        return {
            name: chosenName(input),
            detail: chosenDetail(input),
            columns: ['Folder', 'Files', 'Size', 'Newest'],
            rows: direct.map((group) => [
                group.name,
                group.files.toLocaleString('en-US'),
                sizeOf(group.bytes),
                dateText(newest.get(group.name) ?? 0),
            ]),
            status: [
                busiest
                    ? `Most files: ${busiest.name} · ${busiest.files.toLocaleString('en-US')}`
                    : '',
                facts.depth ? `${countText(facts.depth, 'level')} deep` : 'No subfolders',
            ],
            sections: [
                {
                    title: 'Overview',
                    facts: [
                        ['Files', facts.files.toLocaleString('en-US')],
                        ['Folders', facts.folders.toLocaleString('en-US')],
                        ['Total size', sizeOf(facts.bytes)],
                        [
                            'Average file',
                            sizeOf(Math.round(facts.bytes / Math.max(1, facts.files))),
                        ],
                        [
                            'Largest',
                            facts.largest
                                ? `${nameOf(facts.largest.path)} · ${sizeOf(facts.largest.size)}`
                                : '—',
                        ],
                        [
                            'Newest',
                            facts.newest
                                ? `${nameOf(facts.newest.path)} · ${dateText(facts.newest.modified)}`
                                : '—',
                        ],
                        [
                            'Oldest',
                            facts.oldest
                                ? `${nameOf(facts.oldest.path)} · ${dateText(facts.oldest.modified)}`
                                : '—',
                        ],
                        ...(facts.deepest ? [['Deepest', facts.deepest] as [string, string]] : []),
                    ],
                },
                ...(odd.length ? [{ title: 'Worth a look', facts: odd }] : []),
                {
                    title: 'By type',
                    facts: groupBy(files, (file) => extOf(file.path) || 'no extension')
                        .slice(0, 10)
                        .map((group) => [
                            group.name === 'no extension' ? 'No extension' : `.${group.name}`,
                            `${countText(group.files, 'file')} · ${sizeOf(group.bytes)}`,
                        ]),
                },
            ],
        };
    },
    summary: (result) => [result.detail],
    downloads: ['Report (.txt)', 'Folder list (.csv)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

const CASES: Record<string, RenameCase> = {
    Keep: 'keep',
    Lowercase: 'lower',
    Uppercase: 'upper',
    'Title case': 'title',
    'kebab-case': 'kebab',
    snake_case: 'snake',
};

const renameOptions = z.object({
    pattern: z.string().max(300).default('{name}{dotext}'),
    find: z.string().max(300).default(''),
    replacement: z.string().max(300).default(''),
    regex: z.boolean().default(false),
    letterCase: z.enum(Object.keys(CASES) as [string, ...string[]]).default('Keep'),
    start: z.number().int().min(0).max(999_999).default(1),
    padding: z.number().int().min(1).max(9).default(2),
});

export type RenamePlan = FilesReport & { names: string[]; ready: boolean };

export const batchRename = defineTool<typeof renameOptions, PathFile[], RenamePlan>({
    id: 'batch-rename',
    description:
        'Rename many files at once with a pattern ({name}, {n}, {date}…), find and replace and letter case, then download renamed copies as a ZIP.',
    input: 'files',
    output: 'files',
    options: renameOptions,
    run: (input, options) => {
        const files = needFiles(input);
        let rows;
        try {
            rows = renameFiles(listed(files), {
                pattern: options.pattern,
                find: options.find,
                replace: options.replacement,
                regex: options.regex,
                matchCase: false,
                letterCase: CASES[options.letterCase] ?? 'keep',
                start: options.start,
                step: 1,
                digits: options.padding,
                keepFolders: true,
            });
        } catch (error) {
            if (error instanceof RenameError)
                throw new ToolError('Find in name isn’t a valid pattern', error.message);
            throw error;
        }
        const problems = rows.filter((row) => row.problem);
        const changed = rows.filter((row) => !row.problem && row.changed).length;
        const first = problems[0]?.problem;
        return {
            name: chosenName(files),
            detail: chosenDetail(files),
            columns: ['Current name', 'New name', 'Status'],
            rows: rows.map((row) => [
                row.from,
                row.to,
                row.problem ?? (row.changed ? 'Ready' : 'Unchanged'),
            ]),
            status: [
                `${changed.toLocaleString('en-US')} of ${countText(rows.length, 'file')} renamed`,
                problems.length
                    ? `${countText(problems.length, 'name')} to fix: ${first}`
                    : 'No name clashes',
            ],
            tone: problems.length ? 'danger' : undefined,
            sections: [],
            names: rows.map((row) => row.to),
            ready: !problems.length && changed > 0,
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['Renamed copies (.zip)', 'Rename list (.csv)', 'Report (.txt)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

const HASH_LIMIT = 20 * GB;

export const duplicateFinder = defineTool<typeof listOptions, PathFile[], FilesReport>({
    id: 'duplicate-file-finder',
    description:
        'Find files with exactly the same content, whatever their names, by comparing sizes and then SHA-256 digests.',
    input: 'files',
    output: 'files',
    options: listOptions,
    run: async (input, _options, context) => {
        const files = needFiles(input);
        const bySize = new Map<number, PathFile[]>();
        for (const item of files)
            if (item.file.size > 0)
                bySize.set(item.file.size, [...(bySize.get(item.file.size) ?? []), item]);
        const candidates = [...bySize.values()].filter((group) => group.length > 1).flat();
        const toRead = candidates.reduce((sum, item) => sum + item.file.size, 0);
        if (toRead > HASH_LIMIT)
            throw new ToolError(
                'Too much to compare at once',
                `${sizeOf(toRead)} of same-size files would need reading. Choose one folder at a time.`,
            );
        let done = 0;
        context.progress(0, toRead);
        const byDigest = new Map<string, PathFile[]>();
        for (const item of candidates) {
            const [digest] = await hashBlob(item.file, ['SHA-256'], context.signal, (bytes) => {
                done += bytes;
                context.progress(done, toRead);
            });
            const key = `${item.file.size}:${digest?.hex ?? ''}`;
            byDigest.set(key, [...(byDigest.get(key) ?? []), item]);
        }
        const groups = [...byDigest.entries()]
            .filter(([, group]) => group.length > 1)
            .map(([key, group]) => ({
                digest: key.split(':')[1] ?? '',
                size: group[0]?.file.size ?? 0,
                items: [...group].sort(
                    (a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path),
                ),
            }))
            .sort((a, b) => b.size * (b.items.length - 1) - a.size * (a.items.length - 1));
        const label = (index: number) =>
            index < 26
                ? String.fromCharCode(65 + index)
                : `${String.fromCharCode(65 + Math.floor(index / 26) - 1)}${String.fromCharCode(65 + (index % 26))}`;
        const freed = groups.reduce((sum, group) => sum + group.size * (group.items.length - 1), 0);
        const copies = groups.reduce((sum, group) => sum + group.items.length, 0);
        const empties = files.filter((item) => item.file.size === 0).length;
        return {
            name: chosenName(files),
            detail: chosenDetail(files),
            columns: ['Name', 'Size', 'Group', 'Folder'],
            rows: groups.flatMap((group, index) =>
                group.items.map((item) => [
                    nameOf(item.path),
                    sizeOf(item.file.size),
                    label(index),
                    folderOf(item.path) || '—',
                ]),
            ),
            status: groups.length
                ? [
                      `${countText(groups.length, 'group')} · ${countText(copies, 'file')}`,
                      `${sizeOf(freed)} can be freed`,
                  ]
                : [
                      `No duplicates in ${countText(files.length, 'file')}`,
                      'Every file’s content is different',
                  ],
            tone: groups.length ? undefined : 'success',
            sections: [
                ...groups.slice(0, 12).map((group, index) => ({
                    title: `Group ${label(index)}`,
                    facts: [
                        ['Files', String(group.items.length)],
                        ['Size each', sizeOf(group.size)],
                        ['SHA-256', group.digest],
                        ['Keep', group.items[0]?.path ?? ''],
                    ] as [string, string][],
                })),
                ...(empties
                    ? [
                          {
                              title: 'Not compared',
                              facts: [['Empty files', countText(empties, 'file')]] as [
                                  string,
                                  string,
                              ][],
                          },
                      ]
                    : []),
            ],
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['Report (.txt)', 'Duplicate list (.csv)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});
