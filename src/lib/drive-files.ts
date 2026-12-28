import { catchDownloads } from '@/lib/download';
import { fileNameFor, kindFor } from '@/lib/shown-result';
import { buildZip } from '@/lib/zip';

export type FileChoice = { label: string; onSelect?: () => unknown };

const ONE_FILE = new Set(['file', 'pdf', 'docx', 'ico', 'zip']);

export const driveChoices = (items: FileChoice[]) =>
    items.filter(({ label }) => ONE_FILE.has(kindFor(label)) && !/^(open|copy) /i.test(label));

export async function fileFrom(choice: FileChoice, title: string) {
    const files = await catchDownloads(() => (choice.onSelect ? choice.onSelect() : false));
    const [first] = files;
    if (!first)
        throw new Error('This file couldn’t be made. Choose another type, or use Download.');
    if (files.length === 1) return first;
    const { blob } = await buildZip(
        files.map((file) => ({ path: file.name, data: file })),
        false,
    );
    return new File([blob], fileNameFor(title, 'zip'), { type: 'application/zip' });
}

export const textFile = (title: string, text: string) =>
    new File([`${text}\n`], fileNameFor(title, 'txt'), { type: 'text/plain;charset=utf-8' });

console.assert(
    driveChoices(
        ['PDF (.pdf)', 'Print', 'Open in Gmail', 'Text (.txt)', 'Each separately'].map((label) => ({
            label,
        })),
    ).length === 2,
    'only choices that make one file go to Google Drive',
);
