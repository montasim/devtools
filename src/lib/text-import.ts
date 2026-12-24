import { z } from 'zod';

export const TEXT_FILE_TYPES = [
    '.txt',
    '.md',
    '.markdown',
    '.csv',
    '.tsv',
    '.json',
    '.html',
    '.htm',
    '.xml',
    '.yaml',
    '.yml',
    '.log',
    '.tex',
    '.toml',
    '.ini',
    '.env',
    '.sql',
    '.svg',
    '.css',
    '.js',
    '.ts',
    '.ndjson',
];

export const TEXT_FILE_ACCEPT = [...TEXT_FILE_TYPES, 'text/plain'].join(',');

export const MAX_TEXT_BYTES = 5 * 1024 * 1024;

export const TEXT_LIMIT = 'Text files up to 5 MB';

const TOO_BIG = 'is over the 5 MB limit. Open a smaller file.';

const textType = (type: string) =>
    !type || /^text\/|[/+](json|xml|yaml|x-yaml|markdown|x-tex)$/.test(type);

export function textFileProblem(file: { name: string; size: number; type: string }) {
    const named = TEXT_FILE_TYPES.some((ending) => file.name.toLowerCase().endsWith(ending));
    if (!named && !textType(file.type))
        return `“${file.name}” isn’t a text file. Open a .txt, .md, .csv, .json or similar file.`;
    if (file.size > MAX_TEXT_BYTES) return `“${file.name}” ${TOO_BIG}`;
    return undefined;
}

export function decodeText(bytes: Uint8Array) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder('windows-1252').decode(bytes);
    }
}

console.assert(
    decodeText(new Uint8Array([0xff, 0xfe, 0x61, 0])) === 'a' &&
        decodeText(new Uint8Array([0x63, 0xe9])) === 'cé',
    'spreadsheet exports in UTF-16 and Windows-1252 are read',
);

export async function readTextFile(file: File) {
    const problem = textFileProblem(file);
    if (problem) throw new Error(problem);
    const text = decodeText(new Uint8Array(await file.arrayBuffer()));
    if (text.includes('\u0000'))
        throw new Error(`“${file.name}” isn’t plain text. Open a text file instead.`);
    return text;
}

const webAddress = z
    .string()
    .trim()
    .pipe(z.url('Enter a full web address, like https://example.com/notes.txt'))
    .refine((text) => /^https?:/i.test(text), 'Enter a web address that starts with https://');

export const urlProblem = (address: string) =>
    webAddress.safeParse(address).error?.issues[0]?.message;

export async function fetchText(address: string, fetcher: typeof fetch = fetch) {
    const problem = urlProblem(address);
    if (problem) throw new Error(problem);
    let response: Response;
    try {
        response = await fetcher(address.trim(), {
            headers: { Accept: 'text/*, application/json;q=0.9, */*;q=0.5' },
        });
    } catch {
        throw new Error(
            'This site doesn’t allow other sites to read it, or it can’t be reached. Download the file and use From file instead.',
        );
    }
    if (!response.ok)
        throw new Error(
            `The site answered ${response.status}${response.statusText ? ` ${response.statusText}` : ''}. Check the address.`,
        );
    if (Number(response.headers.get('content-length')) > MAX_TEXT_BYTES)
        throw new Error(`This page ${TOO_BIG}`);
    const text = await response.text();
    if (new TextEncoder().encode(text).length > MAX_TEXT_BYTES)
        throw new Error(`This page ${TOO_BIG}`);
    if (text.includes('\u0000'))
        throw new Error('This address isn’t plain text. Download it and open it with From file.');
    return text;
}

console.assert(
    textFileProblem({ name: 'notes.md', size: 10, type: '' }) === undefined,
    'Markdown files are text',
);
console.assert(
    textFileProblem({ name: 'data', size: 10, type: 'application/json' }) === undefined,
    'JSON by type is text',
);
console.assert(
    textFileProblem({ name: 'photo.png', size: 10, type: 'image/png' })?.includes(
        'isn’t a text file',
    ),
    'images are refused',
);
console.assert(
    textFileProblem({ name: 'big.txt', size: MAX_TEXT_BYTES + 1, type: 'text/plain' })?.includes(
        '5 MB',
    ),
    'files over 5 MB are refused',
);
console.assert(urlProblem('https://example.com/a.txt') === undefined, 'https addresses are fine');
console.assert(urlProblem('ftp://example.com') !== undefined, 'only web addresses');
console.assert(urlProblem('notes') !== undefined, 'a bare word is not an address');

export const sourcePrompt = (what = 'text') => `Type or paste ${what}, or drop a file`;
