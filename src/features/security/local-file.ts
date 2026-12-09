import { hexBytes } from './random-values';

export const LOCAL_FILE_LIMIT = 80 * 1024 * 1024;
export const FILE_HASH_ALGORITHMS = ['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as const;
export type FileHashAlgorithm = (typeof FILE_HASH_ALGORITHMS)[number];

const magic = new TextEncoder().encode('DEVTOOLS-AES1');
const encryptionHeader = magic.length + 16 + 12;

async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
    if (!password) throw new Error('Enter a password.');
    const base = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveKey'],
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 600_000, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
}

export async function encryptFile(bytes: ArrayBuffer, password: string) {
    const header = new Uint8Array(encryptionHeader);
    header.set(magic);
    crypto.getRandomValues(header.subarray(magic.length));
    const salt = header.subarray(magic.length, magic.length + 16);
    const iv = header.subarray(magic.length + 16);
    const key = await derive(password, salt);
    const result = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: header },
        key,
        bytes,
    );
    return new Blob([header, result], { type: 'application/octet-stream' });
}

export async function decryptFile(bytes: ArrayBuffer, password: string) {
    const input = new Uint8Array(bytes);
    if (input.length < encryptionHeader + 16 || !magic.every((v, index) => input[index] === v))
        throw new Error('Choose a complete .enc file made with DevTools.');
    const header = input.subarray(0, encryptionHeader);
    const key = await derive(password, header.subarray(magic.length, magic.length + 16));
    try {
        const result = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: header.subarray(magic.length + 16),
                additionalData: header,
            },
            key,
            input.subarray(encryptionHeader),
        );
        return new Blob([result], { type: 'application/octet-stream' });
    } catch {
        throw new Error('The password is incorrect or the encrypted file is damaged.');
    }
}

export async function hashFile(bytes: ArrayBuffer, algorithm: FileHashAlgorithm, expected: string) {
    const digest = hexBytes(new Uint8Array(await crypto.subtle.digest(algorithm, bytes)));
    const candidate = expected.replace(/\s+/g, '').toLowerCase();
    if (candidate && (candidate.length !== digest.length || !/^[0-9a-f]+$/.test(candidate)))
        throw new Error('Enter a valid hexadecimal digest for ' + algorithm + '.');
    return { digest, match: candidate ? candidate === digest : undefined };
}

const signatures = [
    ['255044462d', 'PDF', 'application/pdf'],
    ['89504e470d0a1a0a', 'PNG image', 'image/png'],
    ['ffd8ff', 'JPEG image', 'image/jpeg'],
    ['474946383761', 'GIF image', 'image/gif'],
    ['474946383961', 'GIF image', 'image/gif'],
    ['504b0304', 'ZIP container', 'application/zip'],
    ['504b0506', 'Empty ZIP archive', 'application/zip'],
    ['1f8b', 'Gzip archive', 'application/gzip'],
    ['377abcaf271c', '7-Zip archive', 'application/x-7z-compressed'],
    ['526172211a0700', 'RAR archive', 'application/vnd.rar'],
    ['526172211a070100', 'RAR archive', 'application/vnd.rar'],
    ['7f454c46', 'ELF binary', 'application/x-elf'],
    ['4d5a', 'DOS / Windows executable header', 'application/vnd.microsoft.portable-executable'],
    ['0061736d', 'WebAssembly binary', 'application/wasm'],
    ['53514c69746520666f726d6174203300', 'SQLite database', 'application/vnd.sqlite3'],
    ['494433', 'MP3 audio with ID3', 'audio/mpeg'],
    ['664c6143', 'FLAC audio', 'audio/flac'],
    ['4f676753', 'Ogg container', 'application/ogg'],
    ['49492a00', 'TIFF image', 'image/tiff'],
    ['4d4d002a', 'TIFF image', 'image/tiff'],
    ['d0cf11e0a1b11ae1', 'Compound document container', 'application/x-ole-storage'],
    ['1a45dfa3', 'EBML media container', 'application/ebml'],
] as const;

/** How many file types are recognised from their first bytes (shown on the page); +3 RIFF types below. */
export const FILE_TYPE_COUNT = new Set(signatures.map(([, name]) => name)).size + 3;

export async function inspectLocalFile(file: File) {
    const bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    const start = hexBytes(bytes.subarray(0, 16));
    const kind = signatures.find(([prefix]) => start.startsWith(prefix));
    const riffType = String.fromCharCode(...bytes.subarray(8, 12));
    const riff = start.startsWith('52494646');
    const alternate =
        riff && riffType === 'WEBP'
            ? ['WebP image', 'image/webp']
            : riff && riffType === 'WAVE'
              ? ['Wave audio', 'audio/wav']
              : riff && riffType === 'AVI '
                ? ['AVI video', 'video/x-msvideo']
                : riffType && start.slice(8, 16) === '66747970'
                  ? ['ISO Base Media container', 'application/mp4']
                  : undefined;
    const rows = [];
    for (let offset = 0; offset < Math.min(bytes.length, 256); offset += 16) {
        const line = bytes.subarray(offset, offset + 16);
        const values = Array.from(line, (value) => value.toString(16).padStart(2, '0')).join(' ');
        const printable = Array.from(line, (value) =>
            value >= 32 && value <= 126 ? String.fromCharCode(value) : '.',
        ).join('');
        rows.push(
            offset.toString(16).padStart(8, '0') + '  ' + values.padEnd(47) + '  ' + printable,
        );
    }
    return {
        signature:
            kind?.[1] ?? alternate?.[0] ?? (bytes.length ? 'Unrecognized signature' : 'Empty file'),
        detectedMime: kind?.[2] ?? alternate?.[1] ?? '',
        hex: rows.join('\n'),
    };
}
