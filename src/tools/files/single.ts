import { z } from 'zod';

import { decryptBytes, encryptBytes, WRONG_FILE } from '@/lib/aes';
import {
    compareFiles,
    entropyOf,
    findInFile,
    readPart,
    valuesAt,
    type ByteValue,
} from '@/lib/file-bytes';
import { imageSize, lineFacts, pdfFacts, programFacts, zipFacts } from '@/lib/file-details';
import type { PathFile } from '@/lib/file-paths';
import {
    detectKind,
    extensionFits,
    extensionOf,
    textEncoding,
    type FileKind,
} from '@/lib/file-signature';
import { hashBlob, type HashName } from '@/lib/hashes';
import { hexNeedle } from '@/lib/hex-find';
import { parseOffset } from '@/lib/hex-dump';
import { defineTool, ToolError } from '@/tools/define';
import {
    countText,
    dateText,
    GB,
    needFile,
    needFiles,
    notEmpty,
    reportText,
    sizeOf,
    type Fact,
    type FilesReport,
} from '@/tools/files/report';

const ANY_LIMIT = 10 * GB;

const hexBytes = (bytes: Uint8Array) =>
    [...bytes].map((byte) => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ');

const hex = (value: number, digits = 8) =>
    `0x${value.toString(16).toUpperCase().padStart(digits, '0')}`;

const kindFacts = (kind: FileKind, name: string): Fact[] => [
    ['Type', kind.name],
    ['MIME', kind.mime],
    [
        'Usual extension',
        kind.extensions
            .filter(Boolean)
            .map((ext) => `.${ext}`)
            .join(', ') || 'None',
    ],
    [
        'Detected from',
        kind.by === 'signature'
            ? 'Its first bytes'
            : kind.by === 'contents'
              ? 'The files inside it'
              : kind.by === 'text'
                ? 'Its text'
                : 'Nothing recognizable',
    ],
    ['Extension', extensionOf(name) ? `.${extensionOf(name)}` : 'None'],
];

const verdictOf = (kind: FileKind, name: string): [string, FilesReport['tone']] => {
    if (kind.by === 'none')
        return [
            kind.name === 'Empty file'
                ? 'The file is empty'
                : 'No known file type matches its bytes',
            'warning',
        ];
    if (extensionFits(kind, name))
        return [`The extension fits the contents: ${kind.name}`, 'success'];
    const ext = extensionOf(name);
    return [
        ext
            ? `Named .${ext}, but the contents are ${kind.name}${kind.extensions[0] ? ` (.${kind.extensions[0]})` : ''}`
            : `No extension. The contents are ${kind.name}${kind.extensions[0] ? ` (.${kind.extensions[0]})` : ''}`,
        'warning',
    ];
};

const noOptions = z.object({});

export const fileTypeDetector = defineTool<typeof noOptions, PathFile[], FilesReport>({
    id: 'file-type-detector',
    description:
        'Tell what a file really is from its bytes, not its name, and whether its extension matches.',
    input: 'files',
    output: 'files',
    options: noOptions,
    run: async (input) => {
        const { file } = needFile(input, ANY_LIMIT);
        const kind = await detectKind(file);
        const [verdict, tone] = verdictOf(kind, file.name);
        const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        return {
            name: file.name,
            detail: sizeOf(file.size),
            columns: [],
            rows: [],
            paneTitle: 'Detected type',
            lines: [
                ...kindFacts(kind, file.name).map(
                    ([label, value]) => `${label.padEnd(16)}${value}`,
                ),
                ...(kind.detail ? [`${'Detail'.padEnd(16)}${kind.detail}`] : []),
                `${'First bytes'.padEnd(16)}${hexBytes(head) || '—'}`,
            ],
            status: [verdict, kind.category],
            tone,
            sections: [
                {
                    title: 'File',
                    facts: [
                        ['Size', `${file.size.toLocaleString('en-US')} bytes`],
                        ['Modified', dateText(file.lastModified)],
                    ],
                },
            ],
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['Report (.txt)', 'Report (.json)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

export const fileInspector = defineTool<typeof noOptions, PathFile[], FilesReport>({
    id: 'file-inspector',
    description:
        'Look inside a file without opening it: its real type, signature, size, text encoding, image size, document properties, macros and other things worth knowing.',
    input: 'files',
    output: 'files',
    options: noOptions,
    run: async (input) => {
        const { file } = notEmpty(needFile(input, ANY_LIMIT), 'inspect');
        const kind = await detectKind(file);
        const [verdict, tone] = verdictOf(kind, file.name);
        const head = await readPart(file, 0, 1024 * 1024);
        const entropy = entropyOf(head);
        const lines: string[] = [];
        const details: Fact[] = [];
        const warnings: string[] = [];
        const size = imageSize(head);
        if (size) details.push(['Dimensions', `${size.width} × ${size.height} px`]);
        details.push(...programFacts(head));
        if (kind.mime === 'application/pdf') details.push(...(await pdfFacts(file)));
        if (details.some(([label, value]) => label === 'JavaScript' && value.startsWith('Yes')))
            warnings.push('Contains JavaScript that can run when the PDF is opened');
        if (kind.by === 'contents' || kind.mime === 'application/zip') {
            const inside = await zipFacts(file);
            if (inside) {
                details.push(...inside.facts);
                warnings.push(...inside.warnings);
                if (inside.parts.length)
                    lines.push('Largest parts', ...inside.parts.map((part) => `  ${part}`), '');
            }
        }
        if (kind.by === 'text') {
            const read =
                file.size <= 50 * 1024 * 1024 ? new Uint8Array(await file.arrayBuffer()) : head;
            const encoding =
                textEncoding(read.subarray(0, 65536), read.length === file.size) ??
                kind.detail ??
                'Text';
            const text = new TextDecoder(
                encoding.startsWith('UTF-16 BE')
                    ? 'utf-16be'
                    : encoding.startsWith('UTF-16')
                      ? 'utf-16le'
                      : encoding.startsWith('Windows')
                        ? 'windows-1252'
                        : 'utf-8',
            ).decode(read);
            details.push(['Encoding', encoding], ...lineFacts(text));
            if (read.length < file.size)
                details.push(['Counted in', `The first ${sizeOf(read.length)}`]);
            if (text.includes(String.fromCharCode(0)))
                warnings.push('Has NUL characters, so some apps may treat it as binary');
        }
        if (!extensionFits(kind, file.name) && kind.by !== 'none') warnings.push(verdict);
        if (
            kind.by !== 'text' &&
            entropy > 7.9 &&
            !['Image', 'Audio', 'Video', 'Archive'].includes(kind.category) &&
            kind.by === 'none'
        )
            warnings.push('Its bytes look random: it may be encrypted or compressed');
        lines.unshift(
            ...kindFacts(kind, file.name).map(([label, value]) => `${label.padEnd(18)}${value}`),
            `${'Signature'.padEnd(18)}${hexBytes(head.subarray(0, 8))}`,
            `${'Randomness'.padEnd(18)}${entropy.toFixed(2)} of 8 bits per byte${head.length < file.size ? ' (first 1 MB)' : ''}`,
            '',
            ...details.map(([label, value]) => `${label.padEnd(18)}${value}`),
            ...(details.length ? [''] : []),
            ...(warnings.length
                ? ['Worth knowing', ...warnings.map((warning) => `  • ${warning}`)]
                : []),
        );
        return {
            name: file.name,
            detail: `${sizeOf(file.size)} · ${kind.name}`,
            columns: [],
            rows: [],
            paneTitle: 'Inside the file',
            lines: lines.join('\n').trim().split('\n'),
            status: [
                warnings.length
                    ? countText(warnings.length, 'thing', 'things') + ' worth knowing'
                    : 'Nothing unusual found',
                'Read on this device',
            ],
            tone: warnings.length ? 'warning' : tone === 'success' ? 'success' : undefined,
            sections: [
                {
                    title: 'File',
                    facts: [
                        ['Type', kind.name],
                        ['Size', `${file.size.toLocaleString('en-US')} bytes`],
                        ['Modified', dateText(file.lastModified)],
                        ['Signature', hexBytes(head.subarray(0, 4))],
                    ],
                },
            ],
        };
    },
    summary: (result) => [result.detail],
    downloads: ['Report (.txt)', 'Report (.json)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'page',
    examples: [],
});

const DIGEST_LENGTHS: Record<number, HashName[]> = {
    32: ['MD5'],
    40: ['SHA-1'],
    64: ['SHA-256'],
    96: ['SHA-384'],
    128: ['SHA-512'],
};

export function expectedDigest(text: string) {
    const words = text.trim().split(/\s+/);
    const found = words.find((word) => /^[0-9a-f]{32,128}$/i.test(word.replace(/^[*\\]/, '')));
    if (found) return found.toLowerCase();
    const base64 = words.find((word) => /^[A-Za-z0-9+/]{20,}={0,2}$/.test(word));
    if (!base64) return words[0]?.toLowerCase() ?? '';
    try {
        return [...atob(base64)]
            .map((char) => char.charCodeAt(0).toString(16).padStart(2, '0'))
            .join('');
    } catch {
        return base64.toLowerCase();
    }
}

console.assert(
    expectedDigest('  ABCDEF0123456789abcdef0123456789 *setup.exe') ===
        'abcdef0123456789abcdef0123456789' &&
        expectedDigest('n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=').length === 64,
    'expected digests come from sha*sum lines and from base64 integrity values',
);

export type ChecksumReport = FilesReport & {
    algorithm: HashName;
    digest: string;
    match: 'match' | 'differs' | 'none';
};

const checksumOptions = z.object({
    algorithm: z.enum(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1', 'MD5']).default('SHA-256'),
    expected: z.string().max(400).default(''),
});

export const fileChecksum = defineTool<typeof checksumOptions, PathFile[], ChecksumReport>({
    id: 'file-checksum',
    description:
        'Work out a file’s SHA-256, SHA-384, SHA-512, SHA-1 or MD5 digest on this device, and check it against the one you were given.',
    input: 'files',
    output: 'files',
    options: checksumOptions,
    run: async (input, options, context) => {
        const { file } = needFile(input, ANY_LIMIT);
        const expected = expectedDigest(options.expected.replace(/^sha\d+-/i, ''));
        if (expected && !/^[0-9a-f]+$/.test(expected))
            throw new ToolError(
                'The expected digest isn’t hex',
                'Paste the digest as hex digits (0–9, a–f), or the whole line from a .sha256 file.',
            );
        const other = expected ? DIGEST_LENGTHS[expected.length]?.[0] : undefined;
        let done = 0;
        context.progress(0, file.size);
        const [result] = await hashBlob(file, [options.algorithm], context.signal, (bytes) => {
            done += bytes;
            context.progress(done, file.size);
        });
        const digest = result?.hex ?? '';
        const match = !expected ? 'none' : expected === digest ? 'match' : 'differs';
        const hint =
            match === 'differs' && other && other !== options.algorithm
                ? ` It has ${expected.length} digits, which fits ${other}: pick ${other} as the algorithm.`
                : match === 'differs' && !other
                  ? ` It has ${expected.length} digits; a ${options.algorithm} digest has ${digest.length}.`
                  : '';
        return {
            name: file.name,
            detail: sizeOf(file.size),
            columns: [],
            rows: [],
            paneTitle: options.algorithm,
            lines: [`${digest}  ${file.name}`],
            status: [
                match === 'match'
                    ? 'Matches the expected digest: the file is intact'
                    : match === 'differs'
                      ? `Doesn’t match the expected digest.${hint}`
                      : `${options.algorithm} of ${file.size.toLocaleString('en-US')} bytes`,
                'Read on this device',
            ],
            tone: match === 'match' ? 'success' : match === 'differs' ? 'danger' : undefined,
            sections: [
                {
                    title: 'File',
                    facts: [
                        ['Size', `${file.size.toLocaleString('en-US')} bytes`],
                        ['Algorithm', options.algorithm],
                        ['Digest', digest],
                        ...(expected ? ([['Expected', expected]] as Fact[]) : []),
                    ],
                },
            ],
            algorithm: options.algorithm,
            digest,
            match,
        };
    },
    summary: (result) => [result.algorithm, result.digest.slice(0, 16) + '…'],
    downloads: ['Checksum file (.sha256)', 'Report (.txt)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});

const MAX_RANGES = 500;

export const fileCompare = defineTool<typeof noOptions, PathFile[], FilesReport>({
    id: 'file-compare',
    description: 'Compare two files byte by byte and list every range where they differ.',
    input: 'files',
    output: 'files',
    options: noOptions,
    run: async (input, _options, context) => {
        const files = needFiles(input, 'two files');
        const [first, second] = files;
        if (!first || !second)
            throw new ToolError(
                'Choose a second file',
                `${first?.file.name ?? 'One file'} is open. Drop or choose the file to compare it with.`,
            );
        for (const item of [first, second])
            if (item.file.size > ANY_LIMIT)
                throw new ToolError(
                    'This file is too large',
                    `${item.file.name} is ${sizeOf(item.file.size)}. Compare files up to ${sizeOf(ANY_LIMIT)}.`,
                );
        const diff = await compareFiles(first.file, second.file, MAX_RANGES, context);
        const lines: string[] = [];
        for (const range of diff.ranges.slice(0, 200)) {
            const shown = Math.min(range.length, 16);
            const [a, b] = await Promise.all([
                readPart(first.file, range.start, range.start + shown),
                readPart(second.file, range.start, range.start + shown),
            ]);
            lines.push(
                `${hex(range.start)}  ${countText(range.length, 'byte')}`,
                `  − ${hexBytes(a) || '(file ends)'}${range.length > shown ? ' …' : ''}`,
                `  + ${hexBytes(b) || '(file ends)'}${range.length > shown ? ' …' : ''}`,
            );
        }
        const sameName = first.file.name === second.file.name;
        const label = (item: PathFile) => (sameName ? item.path : item.file.name);
        return {
            name: `${first.file.name} ↔ ${second.file.name}`,
            detail: `${sizeOf(first.file.size)} and ${sizeOf(second.file.size)}`,
            columns: [],
            rows: [],
            paneTitle: diff.identical
                ? 'Identical'
                : `${countText(diff.ranges.length, 'range')}${diff.rangesCapped ? '+' : ''} ${diff.ranges.length === 1 ? 'differs' : 'differ'}`,
            lines: diff.identical
                ? [
                      `The two files are the same, byte for byte (${first.file.size.toLocaleString('en-US')} bytes).`,
                  ]
                : [
                      ...lines,
                      ...(diff.ranges.length > 200
                          ? [`… and ${countText(diff.ranges.length - 200, 'more range')}`]
                          : []),
                  ],
            status: diff.identical
                ? ['Identical', `${first.file.size.toLocaleString('en-US')} bytes each`]
                : [
                      `${countText(diff.differentBytes, 'byte')} ${diff.differentBytes === 1 ? 'differs' : 'differ'}, first at ${hex(diff.firstDifference ?? 0)}`,
                      first.file.size === second.file.size
                          ? 'Same size'
                          : `Sizes differ by ${countText(Math.abs(first.file.size - second.file.size), 'byte')}`,
                  ],
            tone: diff.identical ? 'success' : 'warning',
            sections: [
                {
                    title: 'Files',
                    facts: [
                        [
                            'First (−)',
                            `${label(first)} · ${first.file.size.toLocaleString('en-US')} bytes`,
                        ],
                        [
                            'Second (+)',
                            `${label(second)} · ${second.file.size.toLocaleString('en-US')} bytes`,
                        ],
                        ['Different bytes', diff.differentBytes.toLocaleString('en-US')],
                        [
                            'Ranges',
                            `${diff.ranges.length.toLocaleString('en-US')}${diff.rangesCapped ? ` (first ${MAX_RANGES} listed)` : ''}`,
                        ],
                    ],
                },
            ],
        };
    },
    summary: (result) => [result.status[0]],
    downloads: ['Report (.txt)', 'Report (.json)'],
    emailText: reportText,
    effects: 'none',
    runsIn: 'worker',
    examples: [],
});

const CRYPT_LIMIT = GB;

const FORMATS = { 'AES-256-GCM': 'gcm', 'OpenSSL (AES-256-CBC)': 'openssl' } as const;

const encryptOptions = z.object({
    password: z.string().default(''),
    format: z.enum(['AES-256-GCM', 'OpenSSL (AES-256-CBC)']).default('AES-256-GCM'),
});

export type CryptResult = FilesReport & { blob: Blob; fileName: string };

function cryptInput(input: PathFile[], password: string, what: string) {
    const { file } = notEmpty(needFile(input, CRYPT_LIMIT), what);
    if (!password)
        throw new ToolError(
            'Enter a password',
            `The password ${what === 'encrypt' ? 'locks' : 'unlocks'} ${file.name}. It never leaves this device.`,
        );
    return file;
}

export const encryptFile = defineTool<typeof encryptOptions, PathFile[], CryptResult>({
    id: 'encrypt-file',
    description:
        'Lock a file with a password using AES-256 on this device. Only someone with the password can open it.',
    input: 'files',
    output: 'files',
    options: encryptOptions,
    run: async (input, options, context) => {
        const file = cryptInput(input, options.password, 'encrypt');
        context.stage?.('Encrypting');
        const sealed = await encryptBytes(
            new Uint8Array(await file.arrayBuffer()),
            options.password,
            { format: FORMATS[options.format] },
        );
        const fileName = `${file.name}.enc`;
        return {
            name: file.name,
            detail: sizeOf(file.size),
            columns: [],
            rows: [],
            paneTitle: fileName,
            lines: [
                `${'Encrypted file'.padEnd(16)}${fileName}`,
                `${'Size'.padEnd(16)}${sealed.length.toLocaleString('en-US')} bytes`,
                `${'Format'.padEnd(16)}${options.format}`,
                `${'Password'.padEnd(16)}PBKDF2-SHA-256, ${options.format.startsWith('OpenSSL') ? '10,000' : '600,000'} rounds`,
                '',
                options.format.startsWith('OpenSSL')
                    ? `Open it here with Decrypt file, or: openssl enc -d -aes-256-cbc -pbkdf2 -in "${fileName}" -out "${file.name}"`
                    : 'Open it here with Decrypt file and the same password.',
            ],
            status: [
                'Encrypted on this device',
                'Keep the password: without it the file can’t be opened',
            ],
            tone: 'success',
            sections: [],
            blob: new Blob([sealed], { type: 'application/octet-stream' }),
            fileName,
        };
    },
    summary: (result) => [result.fileName],
    downloads: ['Encrypted file (.enc)'],
    emailText: (result) => result.lines?.join('\n') ?? '',
    shareText: (result) => result.lines?.join('\n') ?? '',
    effects: 'secret',
    runsIn: 'worker',
    examples: [],
});

const decryptOptions = z.object({ password: z.string().default('') });

const OPENED_FORMATS: Record<string, string> = {
    gcm: 'AES-256-GCM',
    cbc: 'AES-256-CBC',
    ctr: 'AES-256-CTR',
    openssl: 'OpenSSL (AES-256-CBC)',
};

export const decryptFile = defineTool<typeof decryptOptions, PathFile[], CryptResult>({
    id: 'decrypt-file',
    description:
        'Open a file locked with Encrypt file, Encrypt text or OpenSSL (enc -aes-256-cbc -pbkdf2) using its password.',
    input: 'files',
    output: 'files',
    options: decryptOptions,
    run: async (input, options, context) => {
        const file = cryptInput(input, options.password, 'decrypt');
        context.stage?.('Decrypting');
        let opened;
        try {
            opened = await decryptBytes(new Uint8Array(await file.arrayBuffer()), options.password);
        } catch (error) {
            const message = error instanceof Error ? error.message : WRONG_FILE;
            throw new ToolError(
                message === WRONG_FILE ? message : 'Not an encrypted file',
                message === WRONG_FILE
                    ? 'Check the password, including capitals and spaces. If it’s right, the file was changed after it was encrypted.'
                    : 'Choose a file made by Encrypt file, Encrypt text, or openssl enc -aes-256-cbc -pbkdf2.',
            );
        }
        const stripped = file.name.replace(/\.(enc|aes|encrypted|locked)$/i, '');
        const kind = await detectKind(new Blob([opened.bytes]));
        const ext = kind.extensions.find(Boolean);
        const fileName =
            stripped !== file.name
                ? extensionOf(stripped) || !ext
                    ? stripped
                    : `${stripped}.${ext}`
                : `decrypted-${file.name.replace(/\.[^.]+$/, '')}${ext ? `.${ext}` : '.bin'}`;
        return {
            name: file.name,
            detail: sizeOf(file.size),
            columns: [],
            rows: [],
            paneTitle: fileName,
            lines: [
                `${'Decrypted file'.padEnd(16)}${fileName}`,
                `${'Size'.padEnd(16)}${opened.bytes.length.toLocaleString('en-US')} bytes`,
                `${'Type'.padEnd(16)}${kind.name}`,
                `${'Format'.padEnd(16)}${OPENED_FORMATS[opened.format] ?? opened.format}${opened.usedKey ? ' with a raw key' : ''}`,
            ],
            status: ['Decrypted on this device', kind.name],
            tone: 'success',
            sections: [],
            blob: new Blob([opened.bytes as Uint8Array<ArrayBuffer>], {
                type: kind.mime === 'application/x-empty' ? 'application/octet-stream' : kind.mime,
            }),
            fileName,
        };
    },
    summary: (result) => [result.fileName],
    downloads: ['Decrypted file'],
    emailText: (result) => result.lines?.join('\n') ?? '',
    shareText: (result) => result.lines?.join('\n') ?? '',
    effects: 'secret',
    runsIn: 'worker',
    examples: [],
});

export const HEX_PAGE = 4096;

const hexOptions = z.object({
    address: z.string().max(40).default('0'),
    query: z.string().max(400).default(''),
    mode: z.enum(['Hex', 'UTF-8 text']).default('Hex'),
    order: z.enum(['Little-endian', 'Big-endian']).default('Little-endian'),
    backwards: z.boolean().default(false),
});

export type HexPage = {
    name: string;
    size: number;
    start: number;
    bytes: number[];
    at: number;
    hit?: { at: number; length: number };
    problem?: string;
    values: ByteValue[];
    type: string;
};

export const hexViewer = defineTool<typeof hexOptions, PathFile[], HexPage>({
    id: 'hex-viewer',
    description:
        'See any file’s bytes as hex and text, jump to an offset, find bytes or text, and read values at a position.',
    input: 'files',
    output: 'files',
    options: hexOptions,
    run: async (input, options, context) => {
        const { file } = needFile(input, ANY_LIMIT);
        const offset = parseOffset(options.address || '0');
        let problem: string | undefined;
        let at = offset ?? 0;
        if (offset === undefined) problem = 'Offset needs a number like 0x0400 or 1024';
        else if (file.size && offset >= file.size) {
            problem = `${hex(offset, 1)} is past the end of the file (${file.size.toLocaleString('en-US')} bytes)`;
            at = Math.max(0, file.size - 1);
        }
        let hit: HexPage['hit'];
        const query = options.query.trim();
        if (query) {
            const needle = hexNeedle(options.query, options.mode === 'Hex' ? 'hex' : 'text');
            if (!needle) problem = 'Hex search needs whole bytes, like 7F 45 4C 46';
            else if (needle.length) {
                const found = await findInFile(file, needle, at, options.backwards, context);
                if (found === undefined)
                    problem = `“${query}” isn’t ${options.backwards ? 'before' : 'at or after'} ${hex(at, 1)}`;
                else {
                    hit = { at: found, length: needle.length };
                    at = found;
                }
            }
        }
        const first = Math.max(
            0,
            Math.min(Math.floor(at / 16) * 16, Math.ceil(file.size / 16) * 16 - HEX_PAGE),
        );
        const bytes = await readPart(file, first, first + HEX_PAGE);
        const kind = await detectKind(file);
        return {
            name: file.name,
            size: file.size,
            start: first,
            bytes: [...bytes],
            at,
            hit,
            problem,
            values: valuesAt(await readPart(file, at, at + 8), options.order === 'Little-endian'),
            type: kind.name,
        };
    },
    summary: (result) => [result.name, hex(result.at, 1)],
    downloads: ['Hex dump of this page (.txt)', 'Bytes of this page (.bin)'],
    emailText: (result) => {
        const lines = [];
        for (let row = 0; row < result.bytes.length; row += 16) {
            const slice = result.bytes.slice(row, row + 16);
            lines.push(
                `${hex(result.start + row)}  ${hexBytes(Uint8Array.from(slice)).padEnd(47)}  ${slice.map((byte) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.')).join('')}`,
            );
        }
        return [
            `${result.name} · ${result.size.toLocaleString('en-US')} bytes · ${result.type}`,
            '',
            ...lines,
        ].join('\n');
    },
    effects: 'none',
    runsIn: 'page',
    examples: [],
});
