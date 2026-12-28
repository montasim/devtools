import { z } from 'zod';

import DESCRIPTIONS from '@/data/tool-descriptions.json' with { type: 'json' };
import { commonFolder, pathOf } from '@/lib/file-paths';
import { uniqueNames } from '@/lib/file-formats';
import { noteRun } from '@/lib/model-runs';
import { modelsChanged } from '@/lib/model-storage';
import { defineTool, ToolError, type RunContext } from '@/tools/define';
import type { Face, ReadFaces } from '@/tools/images/face-engine';
import { MATCHER_MODEL, MATCHER_NEED } from '@/tools/images/model-needs';
import { FACES_JOB, type Area } from '@/tools/images/options';
import { runInWorker } from '@/tools/worker-pool';

export type PersonInput = { photos: File[]; person?: File };
export type PersonMatch = { file: File; path: string; likeness: number; box: Area } & Pick<
    ReadFaces,
    'width' | 'height' | 'thumb'
>;
export type PersonFound = {
    input: PersonInput;
    matches: PersonMatch[];
    photos: number;
    faceless: number;
    unreadable: string[];
    personFaces: number;
};

export const PERSON_FINDER = 'find-photos-of-a-person';
const MOST_AT_ONCE = 4;

const read = new WeakMap<File, ReadFaces>();

export const isPhoto = ({ name, type }: File) =>
    (type.startsWith('image/') && type !== 'image/svg+xml') || /\.(heic|heif|avif)$/i.test(name);

export const noPhotos = () =>
    new ToolError(
        'No photos here',
        'Choose a folder or files with JPG, PNG, WebP, AVIF or HEIC photos.',
    );

const alike = (one: Float32Array, other: Float32Array) =>
    one.reduce((sum, value, index) => sum + value * (other[index] ?? 0), 0);

const sizeOf = ({ box }: Face) => box.width * box.height;

export const largestFace = (faces: Face[]) =>
    faces.reduce<Face | undefined>(
        (best, face) => (best && sizeOf(best) >= sizeOf(face) ? best : face),
        undefined,
    );

export function bestMatch(faces: Face[], person: Float32Array) {
    let best: { box: Area; likeness: number } | undefined;
    for (const { box, vector } of faces) {
        const likeness = alike(vector, person) * 100;
        if (!best || likeness > best.likeness) best = { box, likeness };
    }
    return best;
}

export function photoPaths(files: File[]) {
    const paths = files.map(pathOf);
    const top = commonFolder(paths);
    return uniqueNames(paths.map((path) => (top ? path.slice(top.length + 1) : path)));
}

async function facesIn(file: File, signal: AbortSignal) {
    const known = read.get(file);
    if (known) return known;
    const faces = (await runInWorker(
        FACES_JOB,
        file,
        {},
        { signal, progress: () => undefined },
    )) as ReadFaces;
    read.set(file, faces);
    void noteRun({ model: MATCHER_MODEL, place: PERSON_FINDER, ms: faces.ms });
    return faces;
}

async function readAll(files: File[], { signal, progress }: RunContext) {
    const waiting = files.filter((file) => !read.has(file));
    const total = files.length;
    let done = total - waiting.length;
    progress(done, total);
    const lane = async () => {
        for (let file = waiting.shift(); file; file = waiting.shift()) {
            await facesIn(file, signal);
            done += 1;
            progress(done, total);
        }
    };
    const lanes = Math.min(MOST_AT_ONCE, Math.max(1, navigator.hardwareConcurrency - 1));
    await Promise.all(Array.from({ length: lanes }, lane));
}

async function find(
    input: PersonInput,
    { strictness }: { strictness: number },
    context: RunContext,
): Promise<PersonFound> {
    const { photos: given, person } = input;
    const photos = given.filter(isPhoto);
    if (!photos.length) throw noPhotos();
    if (!person)
        throw new ToolError('Add a photo of the person', 'Their face should be clear in it.');
    if ([person, ...photos].some((file) => !read.has(file))) {
        const { matcherFiles } = await import('@/tools/images/face-engine');
        await matcherFiles(context.progress);
        context.signal.throwIfAborted();
        modelsChanged();
        context.stage?.('Looking for faces');
    }
    const asked = await facesIn(person, context.signal);
    if (asked.unreadable)
        throw new ToolError(
            'This photo of the person can’t be opened',
            'Choose a JPG, PNG, WebP, AVIF or HEIC photo.',
        );
    const face = largestFace(asked.faces);
    if (!face)
        throw new ToolError(
            'No face found in the photo of the person',
            'Choose a clear, well-lit photo that shows their face from the front.',
        );
    await readAll(photos, context);
    const paths = photoPaths(photos);
    const found: PersonFound = {
        input,
        matches: [],
        photos: photos.length,
        faceless: 0,
        unreadable: [],
        personFaces: asked.faces.length,
    };
    for (const [index, file] of photos.entries()) {
        const { faces, unreadable, width, height, thumb } = await facesIn(file, context.signal);
        const path = paths[index] ?? file.name;
        const best = bestMatch(faces, face.vector);
        if (unreadable) found.unreadable.push(path);
        else if (!best) found.faceless += 1;
        else if (best.likeness >= strictness)
            found.matches.push({ file, path, width, height, thumb, ...best });
    }
    found.matches.sort((one, other) => other.likeness - one.likeness);
    return found;
}

export const foundLine = ({ matches, photos }: PersonFound) =>
    `Found in ${matches.length} of ${photos} photo${photos === 1 ? '' : 's'}`;

export const personFinder = defineTool({
    id: PERSON_FINDER,
    description: (DESCRIPTIONS as Record<string, string>)[PERSON_FINDER] ?? '',
    input: 'files',
    output: 'files',
    options: z.object({
        strictness: z.preprocess(
            (value) => (typeof value === 'string' && value.trim() ? Number(value) : value),
            z.number().min(20).max(70).default(36),
        ),
    }),
    run: find,
    summary: (result: PersonFound) => [foundLine(result)],
    downloads: ['ZIP'],
    emailText: (result: PersonFound) =>
        [
            foundLine(result),
            'Most alike first',
            ...result.matches.map(
                ({ path, likeness }) => `${path} · likeness ${Math.round(likeness)}`,
            ),
        ].join('\n'),
    effects: 'none',
    runsIn: 'page',
    varies: true,
    models: () => [MATCHER_NEED],
    examples: [],
});

const area = (width: number): Area => ({ x: 0, y: 0, width, height: width });
const near = { box: area(0.1), vector: Float32Array.of(1, 0) };
const far = { box: area(0.5), vector: Float32Array.of(0.6, 0.8) };
console.assert(
    largestFace([near, far]) === far &&
        Math.round(bestMatch([far, near], near.vector)?.likeness ?? 0) === 100 &&
        bestMatch([], near.vector) === undefined,
    'the largest face is the person, and the most alike face is marked',
);
