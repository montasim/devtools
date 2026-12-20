const KEPT = new Map<string, File>();

export function keepChatFile(id: string, file: File) {
    KEPT.set(id, file);
}

export function chatFiles(ids: string[]) {
    return ids.flatMap((id) => KEPT.get(id) ?? []);
}

const ARCHIVE = /\.(zip|tar|tgz|gz|tar\.gz|jar|apk|epub)$/i;
const LOCKED = /\.(enc|aes)$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|bmp|avif|heic|svg|ico)$/i;

export function toolsForFiles(names: string[]) {
    if (!names.length || names.every((name) => IMAGE.test(name))) return [];
    if (names.length === 2) return ['file-compare', 'duplicate-file-finder', 'file-checksum'];
    if (names.length > 2) return ['file-size-analyzer', 'duplicate-file-finder', 'zip-creator'];
    const [name = ''] = names;
    if (LOCKED.test(name)) return ['decrypt-file', 'file-inspector', 'hex-viewer'];
    if (ARCHIVE.test(name)) return ['zip-extractor', 'archive-browser', 'file-inspector'];
    return ['file-inspector', 'file-checksum', 'hex-viewer'];
}

console.assert(
    toolsForFiles(['a.zip'])[0] === 'zip-extractor' &&
        toolsForFiles(['a.txt', 'b.txt'])[0] === 'file-compare' &&
        toolsForFiles(['data.json.enc'])[0] === 'decrypt-file' &&
        toolsForFiles(['photo.jpg']).length === 0 &&
        toolsForFiles(['setup.exe'])[0] === 'file-inspector',
    'attached files suggest the tools that open their kind',
);
