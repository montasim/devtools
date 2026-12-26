import { downloadBlob, downloadText } from '@/lib/download';
import type { PathFile } from '@/lib/file-paths';
import { saveSheet } from '@/lib/excel-saves';
import type { SheetPage } from '@/tools/data/excel';
import { EXCEL_FORMATS } from '@/tools/data/excel-jobs';
import { saveParquetRows } from '@/lib/parquet-saves';
import { buildZip } from '@/lib/zip';
import { reportCsv, reportText, reportTsv, type FilesReport } from '@/tools/files/report';
import type { ChecksumReport, CryptResult, HexPage } from '@/tools/files/single';
import type { RenamePlan, ZipCreated } from '@/tools/files/folders';

const base = (name: string) =>
    name
        .split(' ↔ ')
        .map((part) => part.replace(/\.[^./]+$/, ''))
        .join('-vs-') || 'files';

export type FilesDownload = { label: string; run: () => unknown };

export function filesDownloads(
    id: string,
    result: unknown,
    input: PathFile[],
    emailText: (result: unknown) => string,
    values: Record<string, unknown> = {},
): FilesDownload[] {
    const report = result as FilesReport;
    const stem = base(report.name ?? id);
    const text: FilesDownload = {
        label: 'Report (.txt)',
        run: () => downloadText(`${stem}-report.txt`, `${reportText(report)}\n`),
    };
    const json: FilesDownload = {
        label: 'Report (.json)',
        run: () =>
            downloadText(
                `${stem}-report.json`,
                `${JSON.stringify({ ...report, blob: undefined, entries: undefined }, null, 2)}\n`,
                'application/json',
            ),
    };
    const csv = (label: string) => ({
        label,
        run: () => downloadText(`${stem}.csv`, `${reportCsv(report)}\n`, 'text/csv'),
    });
    if (id === 'zip-creator') {
        const made = result as ZipCreated;
        return [
            { label: 'ZIP archive (.zip)', run: () => downloadBlob(made.fileName, made.blob) },
            text,
            csv('File list (.csv)'),
        ];
    }
    if (id === 'batch-rename') {
        const plan = result as RenamePlan;
        return [
            {
                label: 'Renamed copies (.zip)',
                run: async () => {
                    if (!plan.ready) throw new Error(plan.status[1]);
                    const { blob } = await buildZip(
                        input.map((item, index) => ({
                            path: plan.names[index] ?? item.path,
                            data: item.file,
                            modified: item.file.lastModified,
                        })),
                        false,
                    );
                    downloadBlob('renamed-files.zip', blob);
                },
            },
            csv('Rename list (.csv)'),
            text,
        ];
    }
    if (id === 'archive-browser')
        return [
            {
                label: 'Entry list (.tsv)',
                run: () =>
                    downloadText(
                        `${stem}-entries.tsv`,
                        `${reportTsv(report)}\n`,
                        'text/tab-separated-values',
                    ),
            },
            csv('Entry list (.csv)'),
            text,
        ];
    if (id === 'file-size-analyzer' || id === 'duplicate-file-finder' || id === 'folder-overview')
        return [
            text,
            csv(
                id === 'folder-overview'
                    ? 'Folder list (.csv)'
                    : id === 'duplicate-file-finder'
                      ? 'Duplicate list (.csv)'
                      : 'File list (.csv)',
            ),
        ];
    if (id === 'file-checksum') {
        const sum = result as ChecksumReport;
        const ext = sum.algorithm.toLowerCase().replace('-', '');
        return [
            {
                label: `Checksum file (.${ext})`,
                run: () => downloadText(`${report.name}.${ext}`, `${sum.digest}  ${report.name}\n`),
            },
            text,
        ];
    }
    if (id === 'encrypt-file' || id === 'decrypt-file') {
        const made = result as CryptResult;
        return [
            {
                label:
                    id === 'encrypt-file'
                        ? 'Encrypted file (.enc)'
                        : `Decrypted file (${made.fileName})`,
                run: () => downloadBlob(made.fileName, made.blob),
            },
        ];
    }
    if (id === 'excel-viewer')
        return EXCEL_FORMATS.map((label) => ({
            label,
            run: () => {
                const { sheets, sheet } = result as SheetPage;
                return input[0] && saveSheet(input[0].file, label, values, sheets[sheet]?.name);
            },
        }));
    if (id === 'parquet-viewer')
        return (['CSV', 'JSON'] as const).map((label) => ({
            label,
            run: () => input[0] && saveParquetRows(input[0].file, label),
        }));
    if (id === 'hex-viewer') {
        const page = result as HexPage;
        return [
            {
                label: 'Hex dump of this page (.txt)',
                run: () =>
                    downloadText(
                        `${base(page.name)}-${page.start.toString(16)}.txt`,
                        `${emailText(page)}\n`,
                    ),
            },
            {
                label: 'Bytes of this page (.bin)',
                run: () =>
                    downloadBlob(
                        `${base(page.name)}-${page.start.toString(16)}.bin`,
                        new Blob([Uint8Array.from(page.bytes)]),
                    ),
            },
        ];
    }
    return [text, json];
}
