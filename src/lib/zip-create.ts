import { uniqueNames, zip } from '@/lib/file-formats';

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
