import { readZipDirectory, readZipEntry } from '@/lib/zip';

export type FileCategory =
    | 'Image'
    | 'Audio'
    | 'Video'
    | 'Document'
    | 'Archive'
    | 'Program'
    | 'Font'
    | 'Data'
    | 'Text'
    | 'Unknown';

export type FileKind = {
    name: string;
    mime: string;
    extensions: string[];
    category: FileCategory;
    by: 'signature' | 'contents' | 'text' | 'none';
    detail?: string;
};

type Rule = {
    at?: number;
    bytes: (number | null)[];
    kind: Omit<FileKind, 'by'>;
    also?: (head: Uint8Array) => boolean;
};

const ascii = (text: string) => Array.from(text, (char) => char.charCodeAt(0));

const kind = (
    name: string,
    mime: string,
    extensions: string[],
    category: FileCategory,
): Omit<FileKind, 'by'> => ({ name, mime, extensions, category });

const textOf = (head: Uint8Array, at: number, length: number) =>
    String.fromCharCode(...head.subarray(at, at + length));

const u32be = (head: Uint8Array, at: number) =>
    (((head[at] ?? 0) << 24) |
        ((head[at + 1] ?? 0) << 16) |
        ((head[at + 2] ?? 0) << 8) |
        (head[at + 3] ?? 0)) >>>
    0;

const RULES: Rule[] = [
    {
        bytes: [0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a],
        kind: kind('PNG image', 'image/png', ['png'], 'Image'),
    },
    {
        bytes: [0xff, 0xd8, 0xff],
        kind: kind('JPEG image', 'image/jpeg', ['jpg', 'jpeg', 'jfif'], 'Image'),
    },
    { bytes: ascii('GIF87a'), kind: kind('GIF image', 'image/gif', ['gif'], 'Image') },
    { bytes: ascii('GIF89a'), kind: kind('GIF image', 'image/gif', ['gif'], 'Image') },
    {
        bytes: [...ascii('RIFF'), null, null, null, null, ...ascii('WEBP')],
        kind: kind('WebP image', 'image/webp', ['webp'], 'Image'),
    },
    {
        bytes: [...ascii('RIFF'), null, null, null, null, ...ascii('WAVE')],
        kind: kind('WAV audio', 'audio/x-wav', ['wav'], 'Audio'),
    },
    {
        bytes: [...ascii('RIFF'), null, null, null, null, ...ascii('ACON')],
        kind: kind('Animated cursor', 'application/x-navi-animation', ['ani'], 'Image'),
    },
    {
        at: 36,
        bytes: ascii('acsp'),
        kind: kind('ICC colour profile', 'application/vnd.iccprofile', ['icc', 'icm'], 'Data'),
    },
    {
        bytes: [...ascii('RIFF'), null, null, null, null, ...ascii('AVI ')],
        kind: kind('AVI video', 'video/x-msvideo', ['avi'], 'Video'),
    },
    {
        bytes: [0x49, 0x49, 0x2a, 0x00],
        kind: kind('TIFF image', 'image/tiff', ['tif', 'tiff'], 'Image'),
    },
    {
        bytes: [0x4d, 0x4d, 0x00, 0x2a],
        kind: kind('TIFF image', 'image/tiff', ['tif', 'tiff'], 'Image'),
    },
    {
        bytes: ascii('8BPS'),
        kind: kind('Photoshop image', 'image/vnd.adobe.photoshop', ['psd'], 'Image'),
    },
    {
        bytes: [0x00, 0x00, 0x01, 0x00],
        kind: kind('Windows icon', 'image/vnd.microsoft.icon', ['ico'], 'Image'),
        also: (head) => (head[4] ?? 0) > 0 && head[5] === 0,
    },
    {
        bytes: [0x00, 0x00, 0x02, 0x00],
        kind: kind('Windows cursor', 'image/x-win-bitmap', ['cur'], 'Image'),
        also: (head) => (head[4] ?? 0) > 0 && head[5] === 0,
    },
    {
        bytes: ascii('BM'),
        kind: kind('BMP image', 'image/bmp', ['bmp'], 'Image'),
        also: (head) => head[6] === 0 && head[7] === 0 && head[8] === 0 && head[9] === 0,
    },
    {
        bytes: [0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20],
        kind: kind('JPEG 2000 image', 'image/jp2', ['jp2'], 'Image'),
    },
    { bytes: [0xff, 0x0a], kind: kind('JPEG XL image', 'image/jxl', ['jxl'], 'Image') },
    { bytes: ascii('%PDF-'), kind: kind('PDF document', 'application/pdf', ['pdf'], 'Document') },
    { bytes: ascii('{\\rtf'), kind: kind('Rich Text document', 'text/rtf', ['rtf'], 'Document') },
    {
        bytes: ascii('%!PS'),
        kind: kind('PostScript document', 'application/postscript', ['ps', 'eps'], 'Document'),
    },
    {
        bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
        kind: kind(
            'Microsoft Office 97–2003 file',
            'application/x-ole-storage',
            ['doc', 'xls', 'ppt', 'msg', 'msi'],
            'Document',
        ),
    },
    {
        bytes: [0x1f, 0x8b],
        kind: kind('GZIP archive', 'application/gzip', ['gz', 'tgz'], 'Archive'),
    },
    {
        bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c],
        kind: kind('7-Zip archive', 'application/x-7z-compressed', ['7z'], 'Archive'),
    },
    {
        bytes: [...ascii('Rar!'), 0x1a, 0x07],
        kind: kind('RAR archive', 'application/x-rar', ['rar'], 'Archive'),
    },
    { bytes: ascii('BZh'), kind: kind('BZIP2 archive', 'application/x-bzip2', ['bz2'], 'Archive') },
    {
        bytes: [0xfd, ...ascii('7zXZ'), 0x00],
        kind: kind('XZ archive', 'application/x-xz', ['xz'], 'Archive'),
    },
    {
        bytes: [0x28, 0xb5, 0x2f, 0xfd],
        kind: kind('Zstandard archive', 'application/zstd', ['zst'], 'Archive'),
    },
    {
        bytes: ascii('MSCF'),
        kind: kind('Cabinet archive', 'application/vnd.ms-cab-compressed', ['cab'], 'Archive'),
    },
    {
        at: 257,
        bytes: ascii('ustar'),
        kind: kind('TAR archive', 'application/x-tar', ['tar'], 'Archive'),
    },
    {
        at: 0x8001,
        bytes: ascii('CD001'),
        kind: kind('ISO disc image', 'application/x-iso9660-image', ['iso'], 'Archive'),
    },
    { bytes: ascii('ID3'), kind: kind('MP3 audio', 'audio/mpeg', ['mp3'], 'Audio') },
    { bytes: ascii('fLaC'), kind: kind('FLAC audio', 'audio/flac', ['flac'], 'Audio') },
    {
        bytes: ascii('OggS'),
        kind: kind('Ogg media', 'audio/ogg', ['ogg', 'oga', 'opus', 'ogv'], 'Audio'),
    },
    { bytes: ascii('MThd'), kind: kind('MIDI audio', 'audio/midi', ['mid', 'midi'], 'Audio') },
    {
        bytes: ascii('FORM'),
        kind: kind('AIFF audio', 'audio/x-aiff', ['aif', 'aiff'], 'Audio'),
        also: (head) => textOf(head, 8, 4).startsWith('AIF'),
    },
    { bytes: ascii('#!AMR'), kind: kind('AMR audio', 'audio/amr', ['amr'], 'Audio') },
    {
        bytes: [0x1a, 0x45, 0xdf, 0xa3],
        kind: kind('Matroska video', 'video/x-matroska', ['mkv', 'mka', 'webm'], 'Video'),
    },
    {
        bytes: [0x00, 0x00, 0x01, 0xba],
        kind: kind('MPEG video', 'video/mpeg', ['mpg', 'mpeg'], 'Video'),
    },
    { bytes: ascii('FLV'), kind: kind('Flash video', 'video/x-flv', ['flv'], 'Video') },
    { bytes: ascii('wOFF'), kind: kind('WOFF font', 'font/woff', ['woff'], 'Font') },
    { bytes: ascii('wOF2'), kind: kind('WOFF2 font', 'font/woff2', ['woff2'], 'Font') },
    { bytes: ascii('OTTO'), kind: kind('OpenType font', 'font/otf', ['otf'], 'Font') },
    {
        bytes: [0x00, 0x01, 0x00, 0x00, 0x00],
        kind: kind('TrueType font', 'font/ttf', ['ttf'], 'Font'),
    },
    {
        bytes: ascii('ttcf'),
        kind: kind('TrueType font collection', 'font/collection', ['ttc'], 'Font'),
    },
    {
        bytes: [0x7f, ...ascii('ELF')],
        kind: kind('ELF program (Linux)', 'application/x-executable', ['', 'so', 'elf'], 'Program'),
    },
    {
        bytes: ascii('MZ'),
        kind: kind(
            'Windows program',
            'application/vnd.microsoft.portable-executable',
            ['exe', 'dll', 'sys', 'scr', 'fon', 'mui', 'cpl', 'ocx', 'efi', 'drv', 'com'],
            'Program',
        ),
    },
    {
        bytes: [0xfe, 0xed, 0xfa, 0xce],
        kind: kind('Mach-O program (macOS)', 'application/x-mach-binary', ['', 'dylib'], 'Program'),
    },
    {
        bytes: [0xfe, 0xed, 0xfa, 0xcf],
        kind: kind('Mach-O program (macOS)', 'application/x-mach-binary', ['', 'dylib'], 'Program'),
    },
    {
        bytes: [0xce, 0xfa, 0xed, 0xfe],
        kind: kind('Mach-O program (macOS)', 'application/x-mach-binary', ['', 'dylib'], 'Program'),
    },
    {
        bytes: [0xcf, 0xfa, 0xed, 0xfe],
        kind: kind('Mach-O program (macOS)', 'application/x-mach-binary', ['', 'dylib'], 'Program'),
    },
    {
        bytes: [0xca, 0xfe, 0xba, 0xbe],
        kind: kind(
            'Mach-O universal program (macOS)',
            'application/x-mach-binary',
            ['', 'dylib'],
            'Program',
        ),
        also: (head) => u32be(head, 4) < 30,
    },
    {
        bytes: [0xca, 0xfe, 0xba, 0xbe],
        kind: kind('Java class file', 'application/x-java-applet', ['class'], 'Program'),
    },
    {
        bytes: [0x00, ...ascii('asm')],
        kind: kind('WebAssembly module', 'application/wasm', ['wasm'], 'Program'),
    },
    {
        bytes: [...ascii('dex'), 0x0a],
        kind: kind('Android DEX file', 'application/vnd.android.dex', ['dex'], 'Program'),
    },
    {
        bytes: [0x4c, 0x00, 0x00, 0x00, 0x01, 0x14, 0x02, 0x00],
        kind: kind('Windows shortcut', 'application/x-ms-shortcut', ['lnk'], 'Program'),
    },
    {
        bytes: ascii('SQLite format 3'),
        kind: kind(
            'SQLite database',
            'application/vnd.sqlite3',
            ['sqlite', 'sqlite3', 'db'],
            'Data',
        ),
    },
    {
        bytes: [...ascii('PAR1')],
        kind: kind('Parquet data', 'application/vnd.apache.parquet', ['parquet'], 'Data'),
    },
    {
        bytes: ascii('PK'),
        kind: kind('ZIP archive', 'application/zip', ['zip'], 'Archive'),
        also: (head) => [0x0304, 0x0506, 0x0708].includes(((head[2] ?? 0) << 8) | (head[3] ?? 0)),
    },
];

const FTYP: [RegExp, Omit<FileKind, 'by'>][] = [
    [
        /^(heic|heix|hevc|heim|heis|mif1|msf1)/,
        kind('HEIC image', 'image/heic', ['heic', 'heif'], 'Image'),
    ],
    [/^avi[fs]/, kind('AVIF image', 'image/avif', ['avif'], 'Image')],
    [/^(M4A |M4B )/, kind('M4A audio', 'audio/mp4', ['m4a', 'm4b'], 'Audio')],
    [/^qt {2}/, kind('QuickTime video', 'video/quicktime', ['mov'], 'Video')],
    [/^(3gp|3g2)/, kind('3GP video', 'video/3gpp', ['3gp', '3g2'], 'Video')],
    [/^crx /, kind('Canon raw photo', 'image/x-canon-cr3', ['cr3'], 'Image')],
    [/./, kind('MP4 video', 'video/mp4', ['mp4', 'm4v'], 'Video')],
];

const matches = (head: Uint8Array, rule: Rule) =>
    rule.bytes.every((byte, index) => byte === null || head[(rule.at ?? 0) + index] === byte) &&
    (!rule.also || rule.also(head));

const ZIP_KINDS: [(paths: Set<string>, mimetype: string) => boolean, Omit<FileKind, 'by'>][] = [
    [
        (_, type) => type === 'application/epub+zip',
        kind('EPUB e-book', 'application/epub+zip', ['epub'], 'Document'),
    ],
    [
        (_, type) => type === 'application/vnd.oasis.opendocument.text',
        kind('OpenDocument text', type0('text'), ['odt'], 'Document'),
    ],
    [
        (_, type) => type === 'application/vnd.oasis.opendocument.spreadsheet',
        kind('OpenDocument spreadsheet', type0('spreadsheet'), ['ods'], 'Document'),
    ],
    [
        (_, type) => type === 'application/vnd.oasis.opendocument.presentation',
        kind('OpenDocument presentation', type0('presentation'), ['odp'], 'Document'),
    ],
    [
        (paths) => paths.has('word/document.xml'),
        kind(
            'Word document',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            ['docx', 'docm', 'dotx'],
            'Document',
        ),
    ],
    [
        (paths) => paths.has('xl/workbook.xml') || paths.has('xl/workbook.bin'),
        kind(
            'Excel workbook',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ['xlsx', 'xlsm', 'xltx', 'xlsb'],
            'Document',
        ),
    ],
    [
        (paths) => paths.has('ppt/presentation.xml'),
        kind(
            'PowerPoint presentation',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            ['pptx', 'pptm', 'potx'],
            'Document',
        ),
    ],
    [
        (paths) => paths.has('visio/document.xml'),
        kind('Visio drawing', 'application/vnd.ms-visio.drawing', ['vsdx'], 'Document'),
    ],
    [
        (paths) => paths.has('androidmanifest.xml') && paths.has('classes.dex'),
        kind('Android app', 'application/vnd.android.package-archive', ['apk'], 'Program'),
    ],
    [
        (paths) => [...paths].some((path) => /^payload\/[^/]+\.app\//.test(path)),
        kind('iOS app', 'application/x-ios-app', ['ipa'], 'Program'),
    ],
    [
        (paths) => paths.has('extension.vsixmanifest'),
        kind('VS Code extension', 'application/vsix', ['vsix'], 'Program'),
    ],
    [
        (paths) =>
            paths.has('manifest.json') &&
            [...paths].some((path) => path.startsWith('_locales/') || path.endsWith('.js')),
        kind('Browser extension', 'application/x-xpinstall', ['xpi', 'crx'], 'Program'),
    ],
    [
        (paths) => paths.has('meta-inf/manifest.mf'),
        kind('Java archive', 'application/java-archive', ['jar', 'war', 'ear'], 'Program'),
    ],
    [
        (paths) => [...paths].some((path) => path.endsWith('.dist-info/metadata')),
        kind('Python wheel', 'application/zip', ['whl'], 'Program'),
    ],
    [
        (paths) => paths.has('3d/3dmodel.model'),
        kind('3D manufacturing model', 'model/3mf', ['3mf'], 'Data'),
    ],
    [
        (paths) => paths.has('doc.kml'),
        kind('KMZ map', 'application/vnd.google-earth.kmz', ['kmz'], 'Data'),
    ],
];

function type0(name: string) {
    return `application/vnd.oasis.opendocument.${name}`;
}

async function zipKind(file: Blob): Promise<Omit<FileKind, 'by'> | undefined> {
    try {
        const { records } = await readZipDirectory(file, 100_000);
        const paths = new Set(records.map((record) => record.path.toLowerCase()));
        const typeRecord = records.find((record) => record.path === 'mimetype');
        const mimetype =
            typeRecord && typeRecord.size < 200
                ? new TextDecoder().decode(await readZipEntry(file, typeRecord)).trim()
                : '';
        return ZIP_KINDS.find(([test]) => test(paths, mimetype))?.[1];
    } catch {
        return undefined;
    }
}

const BOMS: [number[], string][] = [
    [[0xef, 0xbb, 0xbf], 'UTF-8 with BOM'],
    [[0xff, 0xfe, 0x00, 0x00], 'UTF-32 LE'],
    [[0x00, 0x00, 0xfe, 0xff], 'UTF-32 BE'],
    [[0xff, 0xfe], 'UTF-16 LE'],
    [[0xfe, 0xff], 'UTF-16 BE'],
];

export function textEncoding(head: Uint8Array, complete: boolean) {
    const bom = BOMS.find(([bytes]) => bytes.every((byte, index) => head[index] === byte));
    if (bom) return bom[1];
    let control = 0;
    for (const byte of head)
        if (byte === 0 || (byte < 9 && byte !== 0) || (byte > 13 && byte < 32 && byte !== 27))
            control++;
    if (control > head.length * 0.01 || head.includes(0)) return undefined;
    let cut = head.length;
    if (!complete)
        for (let back = 1; back <= 3 && head.length - back >= 0; back++) {
            const byte = head[head.length - back] ?? 0;
            if ((byte & 0xc0) === 0xc0) {
                cut = head.length - back;
                break;
            }
            if ((byte & 0x80) === 0) break;
        }
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(head.subarray(0, cut));
        return [...text].some((char) => char.charCodeAt(0) > 0x7f) ? 'UTF-8' : 'ASCII';
    } catch {
        return head.every((byte) => byte >= 0x20 || byte === 9 || byte === 10 || byte === 13)
            ? 'Windows-1252 or Latin-1'
            : undefined;
    }
}

const TEXT_KINDS: [RegExp, Omit<FileKind, 'by'>][] = [
    [
        /^\s*<\?xml[^>]*>\s*(<!--[\s\S]*?-->\s*)*(<!doctype svg|<svg)/i,
        kind('SVG image', 'image/svg+xml', ['svg'], 'Image'),
    ],
    [/^\s*<svg[\s>]/i, kind('SVG image', 'image/svg+xml', ['svg'], 'Image')],
    [
        /^\s*(<!doctype html|<html[\s>]|<head[\s>]|<body[\s>])/i,
        kind('HTML page', 'text/html', ['html', 'htm'], 'Text'),
    ],
    [/^\s*<\?xml/i, kind('XML file', 'text/xml', ['xml'], 'Data')],
    [/^#!.*\b(ba|z|da|k)?sh\b/, kind('Shell script', 'text/x-shellscript', ['sh', ''], 'Program')],
    [/^#!.*\bpython/, kind('Python script', 'text/x-script.python', ['py', ''], 'Program')],
    [
        /^#!.*\bnode\b/,
        kind('Node.js script', 'text/javascript', ['js', 'mjs', 'cjs', ''], 'Program'),
    ],
    [/^#!/, kind('Script', 'text/plain', ['', 'sh'], 'Program')],
    [
        /^-----BEGIN [A-Z0-9 ]+-----/,
        kind(
            'PEM key or certificate',
            'application/x-pem-file',
            ['pem', 'crt', 'cer', 'key', 'pub'],
            'Data',
        ),
    ],
    [/^ssh-(rsa|ed25519|dss) |^ecdsa-sha2-/, kind('SSH public key', 'text/plain', ['pub'], 'Data')],
    [/^BEGIN:VCARD/i, kind('vCard contact', 'text/vcard', ['vcf'], 'Data')],
    [/^BEGIN:VCALENDAR/i, kind('Calendar file', 'text/calendar', ['ics'], 'Data')],
    [
        /^(From |Return-Path:|Received:|MIME-Version:|Delivered-To:)/m,
        kind('Email message', 'message/rfc822', ['eml'], 'Document'),
    ],
    [/^%PDF/, kind('PDF document', 'application/pdf', ['pdf'], 'Document')],
];

function jsonLike(text: string) {
    const trimmed = text.trim();
    if (!/^[[{]/.test(trimmed)) return false;
    try {
        JSON.parse(trimmed);
        return true;
    } catch {
        return /^[[{]\s*("|\[|\{|\]|\}|\d|true|false|null)/.test(trimmed);
    }
}

export async function detectKind(file: Blob): Promise<FileKind> {
    const head = new Uint8Array(await file.slice(0, 0x8010).arrayBuffer());
    if (!head.length)
        return { ...kind('Empty file', 'application/x-empty', [], 'Unknown'), by: 'none' };
    const rule = RULES.find((candidate) => matches(head, candidate));
    if (rule?.kind.name === 'ZIP archive') {
        const inner = await zipKind(file);
        return inner ? { ...inner, by: 'contents' } : { ...rule.kind, by: 'signature' };
    }
    if (rule) return { ...rule.kind, by: 'signature' };
    if (textOf(head, 4, 4) === 'ftyp') {
        const brand = textOf(head, 8, 4);
        const found = FTYP.find(([test]) => test.test(brand))?.[1];
        if (found) return { ...found, by: 'signature', detail: `Brand “${brand.trim()}”` };
    }
    if (tarHeader(head))
        return { ...kind('TAR archive', 'application/x-tar', ['tar'], 'Archive'), by: 'signature' };
    const bom = BOMS.some(([bytes]) => bytes.every((byte, index) => head[index] === byte));
    if (
        !bom &&
        head[0] === 0xff &&
        ((head[1] ?? 0) & 0xe0) === 0xe0 &&
        ((head[1] ?? 0) & 0x06) !== 0 &&
        (head[2] ?? 0) >> 4 !== 15 &&
        ((head[2] ?? 0) >> 2) % 4 !== 3
    )
        return { ...kind('MP3 audio', 'audio/mpeg', ['mp3'], 'Audio'), by: 'signature' };
    if (!bom && head[0] === 0xff && ((head[1] ?? 0) & 0xf6) === 0xf0)
        return { ...kind('AAC audio', 'audio/aac', ['aac'], 'Audio'), by: 'signature' };
    const encoding = textEncoding(head.subarray(0, 8192), file.size <= 8192);
    if (encoding) {
        const text = new TextDecoder(
            encoding.startsWith('UTF-16 BE')
                ? 'utf-16be'
                : encoding.startsWith('UTF-16')
                  ? 'utf-16le'
                  : 'utf-8',
        ).decode(head.subarray(0, 8192));
        const special = TEXT_KINDS.find(([test]) => test.test(text.replace(/^\ufeff/, '')))?.[1];
        if (special) return { ...special, by: 'text', detail: encoding };
        if (jsonLike(text.replace(/^\ufeff/, '')))
            return {
                ...kind('JSON data', 'application/json', ['json'], 'Data'),
                by: 'text',
                detail: encoding,
            };
        return {
            ...kind('Plain text', 'text/plain', ['txt'], 'Text'),
            by: 'text',
            detail: encoding,
        };
    }
    return {
        ...kind('Unknown binary data', 'application/octet-stream', [], 'Unknown'),
        by: 'none',
    };
}

function tarHeader(head: Uint8Array) {
    if (head.length < 512 || !head[0]) return false;
    const stored = parseInt(
        String.fromCharCode(...head.subarray(148, 156)).replace(/[^0-7]/g, ''),
        8,
    );
    let sum = 0;
    for (let index = 0; index < 512; index++)
        sum += index >= 148 && index < 156 ? 32 : (head[index] ?? 0);
    return sum === stored;
}

export const extensionOf = (name: string) => {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
};

const SAME_FAMILY: Record<string, string[]> = {
    txt: [
        'md',
        'csv',
        'tsv',
        'log',
        'ini',
        'cfg',
        'conf',
        'env',
        'yaml',
        'yml',
        'toml',
        'js',
        'ts',
        'tsx',
        'jsx',
        'mjs',
        'cjs',
        'css',
        'scss',
        'less',
        'py',
        'rb',
        'go',
        'rs',
        'java',
        'c',
        'h',
        'cpp',
        'hpp',
        'cs',
        'php',
        'sql',
        'sh',
        'bat',
        'ps1',
        'srt',
        'vtt',
        'tex',
        'properties',
        'gitignore',
        'lock',
        'svg',
        'xml',
        'json',
        'html',
        'htm',
        'rtf',
        'eml',
        'ics',
        'vcf',
        'pem',
        'crt',
        'key',
        'pub',
        'kt',
        'swift',
        'dart',
        'lua',
        'r',
        'pl',
        'vue',
        'svelte',
        'astro',
        'graphql',
        'gql',
        'proto',
        'diff',
        'patch',
        'ipynb',
        'webmanifest',
        'map',
        'jsonc',
        'json5',
        'ndjson',
        'geojson',
    ],
    json: ['ipynb', 'webmanifest', 'map', 'jsonc', 'json5', 'geojson', 'har', 'lock'],
    xml: [
        'svg',
        'xsd',
        'xsl',
        'xslt',
        'rss',
        'atom',
        'plist',
        'csproj',
        'config',
        'resx',
        'kml',
        'gpx',
        'xaml',
        'drawio',
    ],
    zip: [
        'jar',
        'apk',
        'docx',
        'xlsx',
        'pptx',
        'odt',
        'epub',
        'whl',
        'nupkg',
        'vsix',
        'xpi',
        'ipa',
        'cbz',
        'kmz',
        '3mf',
        'sketch',
        'fig',
        'xd',
    ],
    gz: ['tgz'],
    mp4: ['m4v', 'mov', 'm4a'],
    'x-matroska': ['webm', 'mkv'],
    ogg: ['opus', 'oga', 'ogv', 'spx'],
    exe: ['dll', 'sys', 'scr', 'ocx', 'cpl', 'efi', 'mui'],
    ttf: ['otf'],
};

const KNOWN = new Map<string, Omit<FileKind, 'by'>[]>();
for (const found of [
    ...RULES.map((rule) => rule.kind),
    ...FTYP.map(([, found]) => found),
    ...ZIP_KINDS.map(([, found]) => found),
    ...TEXT_KINDS.map(([, found]) => found),
])
    for (const ext of found.extensions) KNOWN.set(ext, [...(KNOWN.get(ext) ?? []), found]);

export function extensionFits(found: FileKind, name: string) {
    const ext = extensionOf(name);
    if (found.by === 'none' || found.extensions.includes(ext)) return true;
    if (found.extensions.some((known) => SAME_FAMILY[known]?.includes(ext))) return true;
    const text = found.by === 'text' || found.category === 'Text';
    if (text)
        return !KNOWN.get(ext)?.some(
            (other) =>
                other.category !== 'Text' &&
                other.mime !== found.mime &&
                !TEXT_KINDS.some(([, kind]) => kind.mime === other.mime),
        );
    if (!ext) return found.extensions.includes('');
    return !KNOWN.has(ext) && !SAME_FAMILY.txt?.includes(ext);
}

console.assert(
    textEncoding(new TextEncoder().encode('café\n'), true) === 'UTF-8' &&
        textEncoding(Uint8Array.of(0xff, 0xfe, 0x41, 0x00), true) === 'UTF-16 LE' &&
        textEncoding(Uint8Array.of(0x00, 0x01, 0x02, 0x03), true) === undefined,
    'text encodings are told apart from binary data',
);

console.assert(
    extensionFits(
        { ...kind('Plain text', 'text/plain', ['txt'], 'Text'), by: 'text' },
        'notes.md',
    ) &&
        !extensionFits(
            { ...kind('PNG image', 'image/png', ['png'], 'Image'), by: 'signature' },
            'photo.jpg',
        ),
    'a Markdown file is text, a PNG named .jpg is a mismatch',
);
