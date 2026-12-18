const WIDTH = 595.28;
const HEIGHT = 841.89;
const MARGIN = 56;
const SIZE = 10.5;
const LEADING = SIZE * 1.45;
const COLUMNS = Math.floor((WIDTH - 2 * MARGIN) / (SIZE * 0.6));
const ROWS = Math.floor((HEIGHT - 2 * MARGIN) / LEADING);

export const supportsPlainPdf = (text: string) => !/[^\x20-\x7e\xa0-\xff\t\r\n]/u.test(text);

const wrap = (line: string) => {
    const out: string[] = [];
    let rest = line;
    while (rest.length > COLUMNS) {
        const space = rest.lastIndexOf(' ', COLUMNS);
        const cut = space > COLUMNS / 3 ? space : COLUMNS;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut).replace(/^ /, '');
    }
    out.push(rest);
    return out;
};

const escapePdf = (line: string) =>
    Array.from(line, (char) => {
        const code = char.charCodeAt(0);
        if (char === '\\' || char === '(' || char === ')') return `\\${char}`;
        return code > 126 ? `\\${code.toString(8).padStart(3, '0')}` : char;
    }).join('');

export function plainTextPdf(text: string): Uint8Array<ArrayBuffer> {
    const lines = text
        .replace(/\t/g, '    ')
        .split(/\r\n?|\n/)
        .flatMap(wrap);
    const pages: string[][] = [];
    for (let start = 0; start < lines.length; start += ROWS)
        pages.push(lines.slice(start, start + ROWS));
    if (!pages.length) pages.push([]);
    const objects: string[] = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        `<< /Type /Pages /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
    ];
    for (const [index, page] of pages.entries()) {
        const stream = [
            'BT',
            `/F1 ${SIZE} Tf`,
            `${LEADING} TL`,
            `${MARGIN} ${(HEIGHT - MARGIN - SIZE).toFixed(2)} Td`,
            ...page.map((line) => `(${escapePdf(line)}) Tj T*`),
            'ET',
        ].join('\n');
        objects.push(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`,
            `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
        );
    }
    let body = '%PDF-1.4\n';
    const offsets = objects.map((object, index) => {
        const at = body.length;
        body += `${index + 1} 0 obj\n${object}\nendobj\n`;
        return at;
    });
    const xref = body.length;
    body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
        .map((at) => `${String(at).padStart(10, '0')} 00000 n \n`)
        .join(
            '',
        )}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(body, (char) => char.charCodeAt(0));
}

export const plainPdfPages = (text: string) =>
    Math.max(
        1,
        Math.ceil(
            text
                .replace(/\t/g, '    ')
                .split(/\r\n?|\n/)
                .flatMap(wrap).length / ROWS,
        ),
    );

const sample = new TextDecoder('latin1').decode(plainTextPdf('Café (1)\n' + 'word '.repeat(40)));
console.assert(
    sample.startsWith('%PDF-1.4') &&
        sample.includes('(Caf\\351 \\(1\\)) Tj') &&
        sample.endsWith('%%EOF\n'),
    'plain pdf escapes and ends',
);
console.assert(plainPdfPages('a\n'.repeat(ROWS * 2)) === 3, 'plain pdf paginates');
console.assert(!supportsPlainPdf('日本') && supportsPlainPdf('Café'), 'plain pdf covers Latin-1');
