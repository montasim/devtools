import type { FilesBrowseTool } from '@/components/page-types/files-browse-tools';
import { uniqueNames, zip } from '@/lib/file-formats';
import { bytesText } from '@/lib/recording';

export async function zipFiles(files: File[]) {
    const names = uniqueNames(files.map((file) => file.name));
    return zip(
        await Promise.all(
            files.map(async (file, index) => ({
                name: names[index] ?? file.name,
                data: new Uint8Array(await file.arrayBuffer()),
            })),
        ),
    );
}

export function chosenZip(tool: FilesBrowseTool, files: File[]): FilesBrowseTool {
    const bytes = files.reduce((sum, file) => sum + file.size, 0);
    const name =
        files.length > 1 ? `${files[0]?.name} + ${files.length - 1} more` : (files[0]?.name ?? '');
    return {
        ...tool,
        file: { name, detail: bytesText(bytes) },
        rows: files.map((file) => [file.name, bytesText(file.size), bytesText(file.size), '0%']),
        status: ['archive.zip', `${bytesText(bytes)} · stored, not compressed`],
        sections: [
            {
                title: 'Archive',
                facts: [
                    ['Format', 'ZIP · Stored'],
                    ['Files', String(files.length)],
                ],
            },
        ],
    };
}
