import { z } from 'zod';

import { openArchiveOnce, type ArchiveEntry, type OpenedArchive } from '@/lib/archive';
import type { PathFile } from '@/lib/file-paths';
import { folderOf } from '@/lib/folder-files';
import { ZipProblem } from '@/lib/zip';
import { defineTool, ToolError, type RunContext } from '@/tools/define';
import {
    countText,
    dateText,
    GB,
    needFile,
    percentText,
    reportText,
    sizeOf,
    type FilesReport,
} from '@/tools/files/report';

export const ARCHIVE_LIMIT = 4 * GB;

export async function openChosenArchive(input: PathFile[], context?: Partial<RunContext>) {
    const { file } = needFile(input, ARCHIVE_LIMIT);
    try {
        return { file, archive: await openArchiveOnce(file, context ?? {}) };
    } catch (error) {
        if (error instanceof ZipProblem) throw new ToolError(error.message, error.detail);
        throw error;
    }
}

export type ArchiveListing = FilesReport & {
    kind: OpenedArchive['kind'];
    entries: ArchiveEntry[];
};

function archiveFacts(archive: OpenedArchive) {
    const files = archive.entries.filter((entry) => !entry.directory);
    const folders = new Set(
        archive.entries.flatMap((entry) => {
            const parts = (entry.directory ? entry.path.replace(/\/$/, '') : folderOf(entry.path))
                .split('/')
                .filter(Boolean);
            return parts.map((_, index) => parts.slice(0, index + 1).join('/'));
        }),
    );
    const size = files.reduce((sum, entry) => sum + entry.size, 0);
    const packed = files.reduce((sum, entry) => sum + (entry.packed ?? entry.size), 0);
    const methods = [...new Set(files.map((entry) => entry.method))].join(', ') || '—';
    const locked = files.filter((entry) => entry.unreadable === 'Password-protected').length;
    const unreadable = files.filter((entry) => entry.unreadable).length;
    return { files, folders, size, packed, methods, locked, unreadable };
}

function listing(file: File, archive: OpenedArchive, withModified: boolean): ArchiveListing {
    const facts = archiveFacts(archive);
    const compressed = archive.kind === 'ZIP';
    return {
        name: file.name,
        detail: `${countText(facts.files.length, 'file')} · ${sizeOf(file.size)}`,
        columns: withModified
            ? ['Path', 'Size', 'Packed', 'Modified']
            : ['Path', 'Bytes', 'Compressed bytes', 'Ratio'],
        rows: facts.files.map((entry) =>
            withModified
                ? [
                      entry.path,
                      sizeOf(entry.size),
                      compressed ? sizeOf(entry.packed ?? entry.size) : '—',
                      dateText(entry.modified ?? 0),
                  ]
                : [
                      entry.path,
                      entry.size.toLocaleString('en-US'),
                      compressed ? (entry.packed ?? entry.size).toLocaleString('en-US') : '—',
                      compressed && entry.size
                          ? percentText(entry.packed ?? entry.size, entry.size)
                          : '—',
                  ],
        ),
        status: [
            `${countText(facts.files.length, 'entry', 'entries')} in ${countText(facts.folders.size, 'folder')}`,
            facts.unreadable
                ? `${countText(facts.unreadable, 'file')} can’t be extracted here${facts.locked ? ' (password-protected)' : ''}`
                : compressed
                  ? `${sizeOf(facts.size)} → ${sizeOf(facts.packed)} packed`
                  : sizeOf(facts.size),
        ],
        tone: facts.unreadable ? 'warning' : undefined,
        sections: [
            {
                title: 'Archive',
                facts: [
                    ['Format', archive.kind],
                    ['Files', facts.files.length.toLocaleString('en-US')],
                    ['Folders', facts.folders.size.toLocaleString('en-US')],
                    ['Unpacked', sizeOf(facts.size)],
                    ['Method', facts.methods],
                    ['Encrypted', facts.locked ? countText(facts.locked, 'file') : 'No'],
                    ['Comment', archive.comment.trim() || 'None'],
                ],
            },
        ],
        kind: archive.kind,
        entries: archive.entries,
    };
}

const browseOptions = z.object({});

export const archiveBrowser = defineTool<typeof browseOptions, PathFile[], ArchiveListing>({
    id: 'archive-browser',
    description:
        'List every entry in a ZIP, TAR, TAR.GZ or GZ archive with its size, packed size and ratio, without extracting it.',
    input: 'files',
    output: 'files',
    options: browseOptions,
    run: async (input, _options, context) => {
        const { file, archive } = await openChosenArchive(input, context);
        return listing(file, archive, false);
    },
    summary: (result) => [result.status[0]],
    downloads: ['Entry list (.tsv)', 'Entry list (.csv)', 'Report (.txt)'],
    emailText: (result) => reportText({ ...result, rows: result.rows.slice(0, 2000) }),
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

export const zipExtractor = defineTool<typeof browseOptions, PathFile[], ArchiveListing>({
    id: 'zip-extractor',
    description:
        'Open a ZIP, TAR, TAR.GZ or GZ archive, browse its folders and extract some or all of its files.',
    input: 'files',
    output: 'files',
    options: browseOptions,
    run: async (input, _options, context) => {
        const { file, archive } = await openChosenArchive(input, context);
        return listing(file, archive, true);
    },
    summary: (result) => [result.status[0]],
    downloads: ['All files (.zip)', 'Entry list (.csv)'],
    emailText: (result) => reportText({ ...result, rows: result.rows.slice(0, 2000) }),
    effects: 'none',
    runsIn: 'page',
    examples: [],
});
