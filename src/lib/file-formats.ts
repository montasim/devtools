const encoder = new TextEncoder();

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

export function crc32(bytes: Uint8Array) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

console.assert(
    crc32(encoder.encode('123456789')) === 0xcbf43926,
    'crc32 matches the standard check value',
);

export type ZipEntry = { name: string; data: Uint8Array };

function header(size: number, fill: (view: DataView) => void) {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
}

export function zip(entries: ZipEntry[]) {
    const parts: Uint8Array[] = [];
    const central: Uint8Array[] = [];
    let offset = 0;
    for (const entry of entries) {
        const name = encoder.encode(entry.name);
        const crc = crc32(entry.data);
        const size = entry.data.length;
        const local = header(30, (view) => {
            view.setUint32(0, 0x04034b50, true);
            view.setUint16(4, 20, true);
            view.setUint16(6, 0x0800, true);
            view.setUint32(14, crc, true);
            view.setUint32(18, size, true);
            view.setUint32(22, size, true);
            view.setUint16(26, name.length, true);
        });
        central.push(
            header(46, (view) => {
                view.setUint32(0, 0x02014b50, true);
                view.setUint16(4, 20, true);
                view.setUint16(6, 20, true);
                view.setUint16(8, 0x0800, true);
                view.setUint32(16, crc, true);
                view.setUint32(20, size, true);
                view.setUint32(24, size, true);
                view.setUint16(28, name.length, true);
                view.setUint32(42, offset, true);
            }),
            name,
        );
        parts.push(local, name, entry.data);
        offset += local.length + name.length + size;
    }
    const directory = central.reduce((sum, part) => sum + part.length, 0);
    const end = header(22, (view) => {
        view.setUint32(0, 0x06054b50, true);
        view.setUint16(8, entries.length, true);
        view.setUint16(10, entries.length, true);
        view.setUint32(12, directory, true);
        view.setUint32(16, offset, true);
    });
    return new Blob(
        [...parts, ...central, end].map((part) => part.slice().buffer),
        {
            type: 'application/zip',
        },
    );
}

export function uniqueNames(names: string[]) {
    const seen = new Map<string, number>();
    return names.map((name) => {
        const count = seen.get(name) ?? 0;
        seen.set(name, count + 1);
        if (count === 0) return name;
        const dot = name.lastIndexOf('.');
        return dot > 0
            ? `${name.slice(0, dot)} (${count + 1})${name.slice(dot)}`
            : `${name} (${count + 1})`;
    });
}

console.assert(
    uniqueNames(['a.png', 'a.png', 'b']).join() === 'a.png,a (2).png,b',
    'repeated names get a number',
);

const escapeXml = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function docx(paragraphs: string[]) {
    const body = paragraphs
        .map((line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`)
        .join('');
    const files: [string, string][] = [
        [
            '[Content_Types].xml',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        ],
        [
            '_rels/.rels',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        ],
        [
            'word/document.xml',
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`,
        ],
    ];
    const blob = zip(files.map(([name, text]) => ({ name, data: encoder.encode(text) })));
    return new Blob([blob], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
}

export type PdfPage = { jpeg: Uint8Array; width: number; height: number };

export function pdf(pages: PdfPage[]) {
    const objects: (string | Uint8Array)[][] = [];
    const add = (...parts: (string | Uint8Array)[]) => objects.push(parts);
    const pageIds = pages.map((_, index) => 3 + index * 3);
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(
        `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    );
    pages.forEach((page, index) => {
        const id = pageIds[index] ?? 3;
        const w = Math.round(page.width * 0.75);
        const h = Math.round(page.height * 0.75);
        const draw = `q ${w} 0 0 ${h} 0 0 cm /Im${index} Do Q`;
        add(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im${index} ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
        );
        add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
        add(
            `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`,
            page.jpeg,
            '\nendstream',
        );
    });
    const chunks: Uint8Array[] = [encoder.encode('%PDF-1.4\n')];
    let length = chunks[0]?.length ?? 0;
    const offsets: number[] = [];
    objects.forEach((parts, index) => {
        offsets.push(length);
        const pieces = [`${index + 1} 0 obj\n`, ...parts, '\nendobj\n'].map((part) =>
            typeof part === 'string' ? encoder.encode(part) : part,
        );
        for (const piece of pieces) {
            chunks.push(piece);
            length += piece.length;
        }
    });
    const xref = [
        `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`,
        ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`),
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`,
    ].join('');
    chunks.push(encoder.encode(xref));
    return new Blob(
        chunks.map((chunk) => chunk.slice().buffer),
        { type: 'application/pdf' },
    );
}

export function wav(samples: Float32Array, sampleRate: number) {
    return new Blob(
        [
            header(44 + samples.length * 2, (view) => {
                const text = (at: number, value: string) =>
                    [...value].forEach((char, index) =>
                        view.setUint8(at + index, char.charCodeAt(0)),
                    );
                text(0, 'RIFF');
                view.setUint32(4, 36 + samples.length * 2, true);
                text(8, 'WAVE');
                text(12, 'fmt ');
                view.setUint32(16, 16, true);
                view.setUint16(20, 1, true);
                view.setUint16(22, 1, true);
                view.setUint32(24, sampleRate, true);
                view.setUint32(28, sampleRate * 2, true);
                view.setUint16(32, 2, true);
                view.setUint16(34, 16, true);
                text(36, 'data');
                view.setUint32(40, samples.length * 2, true);
                samples.forEach((sample, index) => {
                    const clamped = Math.max(-1, Math.min(1, sample));
                    view.setInt16(
                        44 + index * 2,
                        clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
                        true,
                    );
                });
            }).buffer,
        ],
        { type: 'audio/wav' },
    );
}

console.assert(
    wav(new Float32Array([0, 1, -1]), 8000).size === 50,
    'wav holds a 44-byte header and 16-bit samples',
);

export function csvFromRows(rows: string[][]) {
    return rows
        .map((row) =>
            row
                .map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
                .join(','),
        )
        .join('\n');
}

console.assert(
    csvFromRows([
        ['a', 'b,c'],
        ['"x"', ''],
    ]) === 'a,"b,c"\n"""x""",',
    'csv quotes cells',
);

export function ico(png: Uint8Array) {
    const head = header(22, (view) => {
        view.setUint16(2, 1, true);
        view.setUint16(4, 1, true);
        view.setUint16(10, 1, true);
        view.setUint16(12, 32, true);
        view.setUint32(14, png.length, true);
        view.setUint32(18, 22, true);
    });
    return new Blob([head.buffer, png.slice().buffer], { type: 'image/x-icon' });
}
