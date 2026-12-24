import { readZipDirectory, readZipEntry } from '@/lib/zip';

type Facts = [string, string][];

const u16 = (bytes: Uint8Array, at: number, little: boolean) =>
    little
        ? (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8)
        : ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0);

const u32 = (bytes: Uint8Array, at: number, little: boolean) =>
    (little
        ? (bytes[at] ?? 0) |
          ((bytes[at + 1] ?? 0) << 8) |
          ((bytes[at + 2] ?? 0) << 16) |
          ((bytes[at + 3] ?? 0) << 24)
        : ((bytes[at] ?? 0) << 24) |
          ((bytes[at + 1] ?? 0) << 16) |
          ((bytes[at + 2] ?? 0) << 8) |
          (bytes[at + 3] ?? 0)) >>> 0;

const ascii = (bytes: Uint8Array, at: number, length: number) =>
    String.fromCharCode(...bytes.subarray(at, at + length));

export function imageSize(head: Uint8Array): { width: number; height: number } | undefined {
    if (head[0] === 0x89 && ascii(head, 12, 4) === 'IHDR')
        return { width: u32(head, 16, false), height: u32(head, 20, false) };
    if (ascii(head, 0, 3) === 'GIF')
        return { width: u16(head, 6, true), height: u16(head, 8, true) };
    if (ascii(head, 0, 2) === 'BM')
        return { width: u32(head, 18, true), height: Math.abs(u32(head, 22, true) | 0) };
    if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') {
        const chunk = ascii(head, 12, 4);
        if (chunk === 'VP8 ')
            return { width: u16(head, 26, true) & 0x3fff, height: u16(head, 28, true) & 0x3fff };
        if (chunk === 'VP8L') {
            const bits = u32(head, 21, true);
            return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
        }
        if (chunk === 'VP8X')
            return {
                width: 1 + ((head[24] ?? 0) | ((head[25] ?? 0) << 8) | ((head[26] ?? 0) << 16)),
                height: 1 + ((head[27] ?? 0) | ((head[28] ?? 0) << 8) | ((head[29] ?? 0) << 16)),
            };
    }
    if (head[0] === 0xff && head[1] === 0xd8) {
        let at = 2;
        while (at + 9 < head.length) {
            if (head[at] !== 0xff) return undefined;
            const marker = head[at + 1] ?? 0;
            const length = u16(head, at + 2, false);
            if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
                return { height: u16(head, at + 5, false), width: u16(head, at + 7, false) };
            at += 2 + length;
        }
    }
    return undefined;
}

console.assert(
    JSON.stringify(
        imageSize(
            Uint8Array.of(
                0x89,
                0x50,
                0x4e,
                0x47,
                0x0d,
                0x0a,
                0x1a,
                0x0a,
                0,
                0,
                0,
                13,
                0x49,
                0x48,
                0x44,
                0x52,
                0,
                0,
                1,
                0,
                0,
                0,
                0,
                200,
            ),
        ),
    ) === '{"width":256,"height":200}',
    'PNG size comes from its IHDR chunk',
);

const MACHINES: Record<number, string> = {
    0x14c: 'x86 (32-bit)',
    0x8664: 'x64',
    0xaa64: 'ARM64',
    0x1c0: 'ARM',
    0x1c4: 'ARM Thumb-2',
};

const ELF_MACHINES: Record<number, string> = {
    3: 'x86',
    8: 'MIPS',
    20: 'PowerPC',
    40: 'ARM',
    62: 'x86-64',
    183: 'AArch64 (ARM64)',
    243: 'RISC-V',
};

export function programFacts(head: Uint8Array): Facts {
    if (ascii(head, 0, 2) === 'MZ') {
        const pe = u32(head, 0x3c, true);
        if (ascii(head, pe, 4) !== 'PE\0\0') return [['Format', 'MS-DOS program']];
        const machine = u16(head, pe + 4, true);
        const stamp = u32(head, pe + 8, true);
        const characteristics = u16(head, pe + 22, true);
        const magic = u16(head, pe + 24, true);
        const subsystem = u16(head, pe + 24 + 68, true);
        return [
            [
                'Format',
                `PE${magic === 0x20b ? '32+' : '32'} ${characteristics & 0x2000 ? 'library (DLL)' : 'program'}`,
            ],
            ['Built for', MACHINES[machine] ?? `machine 0x${machine.toString(16)}`],
            [
                'Window',
                subsystem === 2
                    ? 'Desktop app'
                    : subsystem === 3
                      ? 'Console'
                      : subsystem === 10
                        ? 'EFI'
                        : `subsystem ${subsystem}`,
            ],
            [
                'Built',
                stamp && stamp * 1000 <= Date.now() + 86_400_000
                    ? new Date(stamp * 1000).toISOString().slice(0, 10)
                    : 'Not recorded',
            ],
        ];
    }
    if (head[0] === 0x7f && ascii(head, 1, 3) === 'ELF') {
        const little = head[5] === 1;
        const type = u16(head, 16, little);
        return [
            [
                'Format',
                `ELF ${head[4] === 2 ? '64' : '32'}-bit ${little ? 'little' : 'big'}-endian`,
            ],
            [
                'Kind',
                type === 2
                    ? 'Program'
                    : type === 3
                      ? 'Shared library or position-independent program'
                      : type === 1
                        ? 'Object file'
                        : type === 4
                          ? 'Core dump'
                          : `type ${type}`,
            ],
            [
                'Built for',
                ELF_MACHINES[u16(head, 18, little)] ?? `machine ${u16(head, 18, little)}`,
            ],
        ];
    }
    return [];
}

export async function pdfFacts(file: Blob): Promise<Facts> {
    const head = new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer());
    const whole =
        file.size <= 64 * 1024 * 1024
            ? new TextDecoder('latin1').decode(await file.arrayBuffer())
            : '';
    const tail =
        whole ||
        new TextDecoder('latin1').decode(
            await file.slice(Math.max(0, file.size - 65536)).arrayBuffer(),
        );
    const pages = whole ? (whole.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length : 0;
    const script = whole ? /\/(JavaScript|JS)\b/.test(whole) : false;
    const forms = whole ? /\/AcroForm\b/.test(whole) : false;
    const files = whole ? /\/EmbeddedFiles?\b/.test(whole) : false;
    return [
        ['PDF version', /%PDF-(\d\.\d)/.exec(head)?.[1] ?? '—'],
        ...(whole
            ? [
                  ['Pages', pages ? String(pages) : 'Couldn’t count (compressed page list)'] as [
                      string,
                      string,
                  ],
              ]
            : []),
        ['Encrypted', /\/Encrypt\b/.test(tail) ? 'Yes' : 'No'],
        ...(whole
            ? ([
                  ['JavaScript', script ? 'Yes: it can run code when opened' : 'None'],
                  ['Form fields', forms ? 'Yes' : 'None'],
                  ['Attached files', files ? 'Yes' : 'None'],
              ] as Facts)
            : []),
    ];
}

const xmlValue = (xml: string, tag: string) =>
    new RegExp(`<(?:\\w+:)?${tag}[^>]*>([^<]*)</`).exec(xml)?.[1]?.trim();

export type ContainerFacts = { facts: Facts; parts: string[]; warnings: string[] };

export async function zipFacts(file: Blob): Promise<ContainerFacts | undefined> {
    let directory;
    try {
        directory = await readZipDirectory(file, 100_000);
    } catch {
        return undefined;
    }
    const { records } = directory;
    const files = records.filter((record) => !record.directory);
    const unpacked = files.reduce((sum, record) => sum + record.size, 0);
    const warnings: string[] = [];
    const facts: Facts = [
        ['Parts', files.length.toLocaleString('en-US')],
        ['Unpacked', unpacked.toLocaleString('en-US') + ' bytes'],
    ];
    const core = records.find(
        (record) => record.path === 'docProps/core.xml' || record.path === 'meta.xml',
    );
    if (core && core.size < 1_000_000 && !core.encrypted) {
        const xml = new TextDecoder().decode(
            await readZipEntry(file, core).catch(() => new Uint8Array()),
        );
        const pairs: [string, string | undefined][] = [
            ['Title', xmlValue(xml, 'title')],
            ['Author', xmlValue(xml, 'creator') ?? xmlValue(xml, 'initial-creator')],
            ['Last edited by', xmlValue(xml, 'lastModifiedBy')],
            ['Created', xmlValue(xml, 'created') ?? xmlValue(xml, 'creation-date')],
            ['Modified', xmlValue(xml, 'modified') ?? xmlValue(xml, 'date')],
        ];
        for (const [label, value] of pairs) if (value) facts.push([label, value]);
        if (pairs.some(([, value]) => value))
            warnings.push('Holds names and dates in its document properties');
    }
    const macros = records.some((record) =>
        /vbaProject\.bin$|^Basic\/|\/macros?\//i.test(record.path),
    );
    const embedded = records.filter((record) =>
        /\/(embeddings|activeX)\//i.test(record.path),
    ).length;
    const programs = records.filter((record) =>
        /\.(exe|dll|bat|cmd|ps1|vbs|js|jar|scr|msi|com)$/i.test(record.path),
    ).length;
    if (
        records.some(
            (record) => /^(word|xl|ppt)\//.test(record.path) || record.path === 'content.xml',
        )
    ) {
        facts.push(['Macros', macros ? 'Yes' : 'None']);
        facts.push(['Embedded objects', embedded ? String(embedded) : 'None']);
    }
    if (macros) warnings.push('Contains macros: code that can run when the file is opened');
    if (embedded)
        warnings.push(
            `${embedded} embedded object${embedded === 1 ? '' : 's'} (other files inside)`,
        );
    if (programs)
        warnings.push(`${programs} program or script file${programs === 1 ? '' : 's'} inside`);
    if (files.some((record) => record.encrypted))
        warnings.push('Some parts are password-protected');
    const ratio = file.size ? unpacked / file.size : 0;
    if (ratio > 100 && unpacked > 1024 ** 3)
        warnings.push(`Unpacks to ${Math.round(ratio)}× its size (a possible ZIP bomb)`);
    return {
        facts,
        parts: [...files]
            .sort((a, b) => b.size - a.size)
            .slice(0, 12)
            .map((record) => `${record.path}  ${record.size.toLocaleString('en-US')} bytes`),
        warnings,
    };
}

export function lineFacts(text: string): Facts {
    const crlf = (text.match(/\r\n/g) ?? []).length;
    const lf = (text.match(/(?<!\r)\n/g) ?? []).length;
    const cr = (text.match(/\r(?!\n)/g) ?? []).length;
    const endings = [crlf && 'Windows (CRLF)', lf && 'Unix (LF)', cr && 'Old Mac (CR)'].filter(
        Boolean,
    );
    return [
        [
            'Lines',
            (crlf + lf + cr + (text.length && !/[\r\n]$/.test(text) ? 1 : 0)).toLocaleString(
                'en-US',
            ),
        ],
        [
            'Line endings',
            endings.length
                ? `${endings.join(' and ')}${endings.length > 1 ? ' (mixed)' : ''}`
                : 'None',
        ],
        ['Characters', [...text].length.toLocaleString('en-US')],
    ];
}

console.assert(
    lineFacts('a\r\nb\nc')[1]?.[1] === 'Windows (CRLF) and Unix (LF) (mixed)',
    'mixed line endings are named',
);
