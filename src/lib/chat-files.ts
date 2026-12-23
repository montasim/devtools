const KEPT = new Map<string, File>();

export type KeptFile = { id: string; label: string; image: boolean };

export function keepChatFiles(files: File[]): KeptFile[] {
    return files.map((file) => {
        const id = crypto.randomUUID();
        KEPT.set(id, file);
        return { id, label: file.name, image: file.type.startsWith('image/') };
    });
}

export function chatFiles(ids: string[]) {
    return ids.flatMap((id) => KEPT.get(id) ?? []);
}

const ARCHIVE = /\.(zip|tar|tgz|gz|tar\.gz|jar|apk|epub)$/i;
const LOCKED = /\.(enc|aes)$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|bmp|avif|hei[cf]|svg|ico)$/i;

const OFFICE: [RegExp, string][] = [
    [/\.docx$/i, 'word-to-pdf'],
    [/\.(?:xlsx?|xlsm|xlsb|ods)$/i, 'excel-to-pdf'],
    [/\.pptx$/i, 'powerpoint-to-pdf'],
    [/\.epub$/i, 'epub-to-pdf'],
    [/\.rtf$/i, 'file-to-pdf'],
];

export const allImages = (names: string[]) =>
    names.length > 0 && names.every((name) => IMAGE.test(name));

export const allPdfs = (names: string[]) =>
    names.length > 0 && names.every((name) => /\.pdf$/i.test(name));

const FILM = /\.(mp4|m4v|mov|mkv|webm)$/i;
const SOUND = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|weba|webm)$/i;

export const allFilms = (names: string[]) =>
    names.length > 0 && names.every((name) => FILM.test(name));

export const allSounds = (names: string[]) =>
    names.length > 0 && names.every((name) => SOUND.test(name));

export function toolsForFiles(names: string[]) {
    if (!names.length) return [];
    if (names.every((name) => /\.hei[cf]$/i.test(name)))
        return ['heic-to-jpg', 'image-compressor', 'image-viewer'];
    if (allImages(names))
        return names.length === 1
            ? ['image-compressor', 'image-resizer', 'remove-background']
            : ['batch-resize', 'batch-converter', 'batch-compressor'];
    if (names.length === 1 && allPdfs(names))
        return ['compress-pdf', 'pdf-to-images', 'pdf-to-text'];
    if (allPdfs(names)) return ['merge-pdf', 'compare-pdfs', 'pdf-page-counter'];
    if (names.length === 1 && allFilms(names))
        return ['compress-video', 'trim-video', 'extract-audio-from-video'];
    if (names.length === 1 && allSounds(names))
        return ['audio-trimmer', 'normalize-audio', 'speech-to-text'];
    if (allSounds(names)) return ['audio-joiner', 'duplicate-file-finder', 'file-checksum'];
    if (names.length === 2) return ['file-compare', 'duplicate-file-finder', 'file-checksum'];
    if (names.length > 2) return ['file-size-analyzer', 'duplicate-file-finder', 'zip-creator'];
    const [name = ''] = names;
    if (LOCKED.test(name)) return ['decrypt-file', 'file-inspector', 'hex-viewer'];
    const office = OFFICE.find(([kind]) => kind.test(name));
    if (office) return [office[1], 'file-to-images', 'file-inspector'];
    if (ARCHIVE.test(name)) return ['zip-extractor', 'archive-browser', 'file-inspector'];
    return ['file-inspector', 'file-checksum', 'hex-viewer'];
}

console.assert(
    toolsForFiles(['a.zip'])[0] === 'zip-extractor' &&
        toolsForFiles(['a.txt', 'b.txt'])[0] === 'file-compare' &&
        toolsForFiles(['data.json.enc'])[0] === 'decrypt-file' &&
        toolsForFiles(['photo.jpg'])[0] === 'image-compressor' &&
        toolsForFiles(['a.heic'])[0] === 'heic-to-jpg' &&
        toolsForFiles(['a.pdf', 'b.pdf'])[0] === 'merge-pdf' &&
        !allImages(['a.png', 'b.pdf']) &&
        toolsForFiles(['a.mp4'])[0] === 'compress-video' &&
        toolsForFiles(['a.mp3', 'b.wav'])[0] === 'audio-joiner' &&
        toolsForFiles(['book.epub'])[0] === 'epub-to-pdf' &&
        toolsForFiles(['setup.exe'])[0] === 'file-inspector',
    'attached files suggest the tools that open their kind',
);
