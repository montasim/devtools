import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export const SOURCE_LIMIT = 1_000_000;
export const PROJECT_LIMIT = 20 * 1024 * 1024;
export type LatexEngine = 'pdflatex' | 'xelatex';
export interface LatexProject {
    id: string;
    name: string;
    source: string;
    mainFile: string;
    engine: LatexEngine;
    files: File[];
}

function safePath(path: string) {
    return (
        path.length <= 240 &&
        !/[\\:\u0000-\u001f]/u.test(path) &&
        path
            .split('/')
            .every(
                (part) =>
                    part && !['.', '..', '__proto__', 'constructor', 'prototype'].includes(part),
            )
    );
}

async function projectRequest<T>(
    mode: IDBTransactionMode,
    request: (store: IDBObjectStore) => IDBRequest<T>,
) {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('devtools-latex', 1);
        opening.onupgradeneeded = () =>
            opening.result.createObjectStore('projects', { keyPath: 'id' });
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = () => reject(opening.error);
    });
    try {
        return await new Promise<T>((resolve, reject) => {
            const transaction = database.transaction('projects', mode);
            const operation = request(transaction.objectStore('projects'));
            transaction.oncomplete = () => resolve(operation.result);
            transaction.onabort = () => reject(transaction.error);
            transaction.onerror = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

export const latexProjects = (): Promise<LatexProject[]> =>
    projectRequest('readonly', (store) => store.getAll());

export const saveLatexProject = (project: LatexProject) =>
    projectRequest('readwrite', (store) => store.put(project));

export const removeLatexProject = (id: string) =>
    projectRequest('readwrite', (store) => store.delete(id));

export async function exportLatexProject(source: string, mainFile: string, files: File[]) {
    checkProjectFiles(files, mainFile);
    const dependencies = await Promise.all(
        files.map(async (file) => [file.name, new Uint8Array(await file.arrayBuffer())] as const),
    );
    return new Blob([zipSync(Object.fromEntries([...dependencies, [mainFile, strToU8(source)]]))], {
        type: 'application/zip',
    });
}

export function checkProjectFiles(files: File[], mainFile: string) {
    if (
        files.some(({ name }) => !safePath(name) || name === mainFile) ||
        new Set(files.map(({ name }) => name)).size !== files.length
    ) {
        throw new Error(
            'Choose supporting files with unique names that differ from the main file.',
        );
    }
    if (files.reduce((total, file) => total + file.size, 0) > PROJECT_LIMIT) {
        throw new Error('Choose supporting files totaling less than 20 MB.');
    }
}

export async function importLatexProject(file: File): Promise<LatexProject> {
    if (file.size > PROJECT_LIMIT + SOURCE_LIMIT)
        throw new Error('Choose a LaTeX project ZIP smaller than 21 MB.');
    let total = 0;
    let entries = 0;
    const compressed = await file.arrayBuffer();
    const contents = unzipSync(new Uint8Array(compressed), {
        filter: ({ name, originalSize }) => {
            if (name.endsWith('/')) return false;
            if (!safePath(name)) throw new Error('The ZIP includes an invalid file path.');
            total += originalSize;
            if (++entries > 250 || total > PROJECT_LIMIT + SOURCE_LIMIT)
                throw new Error('The unpacked ZIP exceeds the project size limit.');
            return true;
        },
    });
    const texFiles = Object.keys(contents).filter((name) => /\.tex$/i.test(name));
    const mainFile =
        texFiles.find((name) => /(?:^|\/)(main|document)\.tex$/i.test(name)) ??
        texFiles.find((name) => /\\documentclass\b/.test(strFromU8(contents[name]))) ??
        texFiles[0];
    if (!mainFile) throw new Error('The ZIP must contain a .tex source file.');
    if (contents[mainFile].length > SOURCE_LIMIT)
        throw new Error('The main source file is larger than 1 MB.');
    const files = Object.entries(contents)
        .filter(([name]) => name !== mainFile)
        .map(([name, bytes]) => new File([new Uint8Array(bytes)], name));
    checkProjectFiles(files, mainFile);
    return {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.zip$/i, ''),
        source: strFromU8(contents[mainFile]),
        mainFile,
        engine: 'pdflatex',
        files,
    };
}
