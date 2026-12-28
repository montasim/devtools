import { downloadBlob } from '@/lib/download';
import { buildZip } from '@/lib/zip';
import { useChosenFiles } from '@/stores/chosen-files';
import { PERSON_FINDER, type PersonMatch } from '@/tools/images/person-finder';

export const PERSON = `${PERSON_FINDER}:person`;

export const choosePerson = (files: File[]) =>
    useChosenFiles.getState().choose(PERSON, files.slice(0, 1));

export function handPhotos(files: File[]) {
    if (files.length === 1) return choosePerson(files);
    const { files: chosen, choose } = useChosenFiles.getState();
    const now = chosen[PERSON_FINDER] ?? [];
    if (files.length === now.length && files.every((file) => now.includes(file))) return;
    choosePerson([]);
    choose(PERSON_FINDER, files);
}

export async function saveFoundPhotos(matches: PersonMatch[]) {
    const { blob } = await buildZip(
        matches.map(({ path, file }) => ({ path, data: file, modified: file.lastModified })),
        false,
    );
    downloadBlob('found-photos.zip', blob);
}
