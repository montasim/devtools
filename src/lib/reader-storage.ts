const DATABASE = 'keyval-store';
const STORE = 'keyval';
const FILE = /(?:^|\/)([^/]+)\.traineddata$/;

async function openStore() {
    const known = await globalThis.indexedDB?.databases?.().catch(() => []);
    if (!known?.some((one) => one.name === DATABASE)) return null;
    return new Promise<IDBDatabase | null>((resolve) => {
        const opening = indexedDB.open(DATABASE);
        opening.onsuccess = () => {
            const database = opening.result;
            if (database.objectStoreNames.contains(STORE)) return resolve(database);
            database.close();
            resolve(null);
        };
        opening.onerror = () => resolve(null);
    });
}

async function eachFile(mode: IDBTransactionMode, visit: (cursor: IDBCursorWithValue) => void) {
    const database = await openStore();
    if (!database) return;
    try {
        await new Promise<void>((resolve, reject) => {
            const work = database.transaction(STORE, mode);
            work.objectStore(STORE).openCursor().onsuccess = ({ target }) => {
                const cursor = (target as IDBRequest<IDBCursorWithValue | null>).result;
                if (!cursor) return;
                if (FILE.test(String(cursor.key))) visit(cursor);
                cursor.continue();
            };
            work.oncomplete = () => resolve();
            work.onerror = () => reject(work.error);
        });
    } finally {
        database.close();
    }
}

export async function readerFiles() {
    const files: { language: string; bytes: number }[] = [];
    await eachFile('readonly', ({ key, value }) =>
        files.push({
            language: FILE.exec(String(key))?.[1] ?? '',
            bytes: (value as { byteLength?: number }).byteLength ?? 0,
        }),
    );
    return files;
}

export const removeReaderFiles = () => eachFile('readwrite', (cursor) => void cursor.delete());
