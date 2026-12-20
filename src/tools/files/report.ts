import { byteLabel } from '@/lib/text-counts';
import { MAX_FOLDER_FILES, type PathFile } from '@/lib/file-paths';
import { ToolError } from '@/tools/define';

export type Fact = [string, string];

export type FilesReport = {
    name: string;
    detail: string;
    columns: string[];
    rows: string[][];
    status: [string, string];
    tone?: 'success' | 'warning' | 'danger';
    sections: { title: string; facts: Fact[] }[];
    lines?: string[];
    paneTitle?: string;
};

export const sizeOf = byteLabel;

export const countText = (value: number, one: string, many = `${one}s`) =>
    `${value.toLocaleString('en-US')} ${value === 1 ? one : many}`;

export const percentText = (part: number, whole: number) =>
    whole ? `${Math.round((part / whole) * 1000) / 10}%` : '0%';

export const dateText = (ms: number) =>
    ms
        ? new Date(ms).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : '—';

export function reportText(report: FilesReport) {
    const width = Math.max(
        0,
        ...report.sections.flatMap((section) => section.facts.map(([label]) => label.length)),
    );
    const table = report.rows.length
        ? [report.columns.join('\t'), ...report.rows.map((row) => row.join('\t'))]
        : [];
    return [
        report.name,
        report.detail,
        '',
        ...(report.lines?.length ? [...report.lines, ''] : []),
        ...report.sections.flatMap((section) => [
            section.title,
            ...section.facts.map(([label, value]) => `  ${label.padEnd(width)}  ${value}`),
            '',
        ]),
        ...(table.length ? [...table, ''] : []),
        report.status.filter(Boolean).join(' · '),
    ]
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export const reportCsv = (report: FilesReport) =>
    [report.columns, ...report.rows].map((row) => row.map(cell).join(',')).join('\n');

export const reportTsv = (report: FilesReport) =>
    [report.columns, ...report.rows]
        .map((row) => row.map((value) => value.replace(/[\t\n]/g, ' ')).join('\t'))
        .join('\n');

export const GB = 1024 ** 3;

export function needFiles(input: PathFile[] | undefined, noun = 'files') {
    const files = (input ?? []).filter((item) => item && item.file instanceof Blob);
    if (!files.length)
        throw new ToolError(`Choose ${noun}`, 'Drop files or a folder, or choose them.');
    if (files.length > MAX_FOLDER_FILES)
        throw new ToolError(
            'Too many files',
            `${countText(files.length, 'file')} were chosen. Choose up to ${MAX_FOLDER_FILES.toLocaleString('en-US')} at a time.`,
        );
    return files;
}

export function needFile(input: PathFile[] | undefined, limit: number) {
    const first = needFiles(input, 'a file')[0];
    if (!first) throw new ToolError('Choose a file', 'Drop a file here or choose one.');
    if (first.file.size > limit)
        throw new ToolError(
            'This file is too large',
            `${first.file.name} is ${sizeOf(first.file.size)}. This tool works with files up to ${sizeOf(limit)}.`,
        );
    return first;
}

export const notEmpty = (item: PathFile, what: string) => {
    if (item.file.size === 0)
        throw new ToolError(
            'Empty file',
            `${item.file.name} has 0 bytes, so there’s nothing to ${what}.`,
        );
    return item;
};

console.assert(
    reportCsv({
        name: '',
        detail: '',
        columns: ['Name', 'Size'],
        rows: [['a,b.txt', '1 B']],
        status: ['', ''],
        sections: [],
    }) === 'Name,Size\n"a,b.txt",1 B',
    'report rows become CSV with quoted cells',
);
