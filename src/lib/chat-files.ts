import { isWorkbook } from '@/lib/workbook-types';
import { readTextFile, TEXT_FILE_TYPES } from '@/lib/text-import';

const KEPT = new Map<string, File>();
const TEXTS = new Map<string, string>();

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

const isText = (name: string, type: string) =>
    type === 'text/plain' || TEXT_FILE_TYPES.some((ending) => name.toLowerCase().endsWith(ending));

export async function readChatText(files: KeptFile[]) {
    const [only] = files;
    const file = only && KEPT.get(only.id);
    if (
        !file ||
        files.length > 1 ||
        only.image ||
        TEXTS.has(only.id) ||
        !isText(only.label, file.type)
    )
        return;
    const text = await readTextFile(file).catch(() => undefined);
    if (text?.trim()) TEXTS.set(only.id, text);
}

export const chatText = (files: { id: string }[]) =>
    files.length === 1 && files[0] ? TEXTS.get(files[0].id) : undefined;

const KIND_WORDS: Record<string, string> = {
    md: 'markdown',
    yml: 'yaml',
    htm: 'html',
    js: 'javascript',
};
const KINDS = /\.(csv|tsv|json|xml|ya?ml|html?|md|markdown|sql|toml|css|js|env)$/i;

export function withFileKind(ask: string, name: string) {
    const ending = name.match(KINDS)?.[1]?.toLowerCase();
    const kind = ending && (KIND_WORDS[ending] ?? ending);
    if (!ask || !kind || new RegExp(`\\b${kind}\\b`, 'i').test(ask)) return ask;
    const pointed = ask.replace(
        /\b(this|that|the|my|it)\b(?: (?:file|table|text|data)\b)?/i,
        `this ${kind}`,
    );
    return pointed === ask ? ask.replace(/^(\S+)/, `$1 ${kind}`) : pointed;
}

console.assert(
    withFileKind('convert this file to parquet', 'a.csv') === 'convert this csv to parquet' &&
        withFileKind('convert to json', 'a.CSV') === 'convert csv to json' &&
        withFileKind('format the json', 'a.json') === 'format the json' &&
        withFileKind('count the words', 'a.txt') === 'count the words',
    'a request about an attached text file names its kind',
);

const ARCHIVE = /\.(zip|tar|tgz|gz|tar\.gz|jar|apk|epub)$/i;
const LOCKED = /\.(enc|aes)$/i;
const IMAGE = /\.(png|jpe?g|gif|webp|bmp|avif|hei[cf]|svg|ico)$/i;

const OFFICE: [RegExp, string][] = [
    [/\.docx$/i, 'word-to-pdf'],
    [/\.pptx$/i, 'powerpoint-to-pdf'],
    [/\.epub$/i, 'epub-to-pdf'],
    [/\.rtf$/i, 'file-to-pdf'],
];

export const allImages = (names: string[]) =>
    names.length > 0 && names.every((name) => IMAGE.test(name));

export const allTables = (names: string[]) =>
    names.length > 0 && names.every((name) => isWorkbook(name) || /\.[ct]sv$/i.test(name));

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
    if (names.length === 2 && allTables(names))
        return ['compare-tables', 'combine-tables', 'file-compare'];
    if (names.length > 2 && allTables(names))
        return ['combine-tables', 'file-size-analyzer', 'zip-creator'];
    if (names.length === 2) return ['file-compare', 'duplicate-file-finder', 'file-checksum'];
    if (names.length > 2) return ['file-size-analyzer', 'duplicate-file-finder', 'zip-creator'];
    const [name = ''] = names;
    if (LOCKED.test(name)) return ['decrypt-file', 'file-inspector', 'hex-viewer'];
    const office = OFFICE.find(([kind]) => kind.test(name));
    if (isWorkbook(name)) return ['excel-viewer', 'excel-to-pdf', 'file-inspector'];
    if (office) return [office[1], 'file-to-images', 'file-inspector'];
    if (ARCHIVE.test(name)) return ['zip-extractor', 'archive-browser', 'file-inspector'];
    if (/\.(db3?|sqlite3?)$/i.test(name))
        return ['database-studio', 'file-inspector', 'hex-viewer'];
    if (/\.(parquet|pq)$/i.test(name)) return ['parquet-viewer', 'file-inspector', 'hex-viewer'];
    return ['file-inspector', 'file-checksum', 'hex-viewer'];
}

console.assert(
    toolsForFiles(['a.zip'])[0] === 'zip-extractor' &&
        toolsForFiles(['a.txt', 'b.txt'])[0] === 'file-compare' &&
        toolsForFiles(['a.csv', 'b.xlsx'])[0] === 'compare-tables' &&
        toolsForFiles(['data.json.enc'])[0] === 'decrypt-file' &&
        toolsForFiles(['photo.jpg'])[0] === 'image-compressor' &&
        toolsForFiles(['a.heic'])[0] === 'heic-to-jpg' &&
        toolsForFiles(['a.pdf', 'b.pdf'])[0] === 'merge-pdf' &&
        !allImages(['a.png', 'b.pdf']) &&
        toolsForFiles(['a.mp4'])[0] === 'compress-video' &&
        toolsForFiles(['a.mp3', 'b.wav'])[0] === 'audio-joiner' &&
        toolsForFiles(['sales.parquet'])[0] === 'parquet-viewer' &&
        toolsForFiles(['sales.XLSX'])[0] === 'excel-viewer' &&
        toolsForFiles(['book.epub'])[0] === 'epub-to-pdf' &&
        toolsForFiles(['setup.exe'])[0] === 'file-inspector',
    'attached files suggest the tools that open their kind',
);
