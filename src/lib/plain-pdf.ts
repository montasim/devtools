import { PAGE_LAYOUT, type PageLayout } from '@/lib/page-layout';

const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;

const FONTS = {
    sans: ['Helvetica', 'Helvetica-Bold'],
    serif: ['Times-Roman', 'Times-Bold'],
    mono: ['Courier', 'Courier-Bold'],
} as const;

const NARROW = /[ijl.,:;'|!]/;
const THIN = /[ftrI()[\]{}"\-/]/;
const WIDE = /[mwMW@%]/;

function charWidth(char: string, font: PageLayout['font']) {
    if (font === 'mono') return 0.6;
    const serif = font === 'serif';
    if (char === ' ') return serif ? 0.25 : 0.278;
    if (NARROW.test(char)) return serif ? 0.278 : 0.25;
    if (THIN.test(char)) return 0.333;
    if (WIDE.test(char)) return 0.889;
    if (/[A-Z]/.test(char)) return 0.722;
    return serif ? 0.5 : 0.556;
}

const widthOf = (text: string, font: PageLayout['font'], size: number) =>
    Array.from(text).reduce((sum, char) => sum + charWidth(char, font), 0) * size;

export const supportsPlainPdf = (text: string) => !/[^\x20-\x7e\xa0-\xff\t\r\n]/u.test(text);

function wrap(line: string, room: number, layout: PageLayout) {
    const fits = (text: string) => widthOf(text, layout.font, layout.fontSize) <= room;
    const out: string[] = [];
    let current = '';
    for (const word of line.split(/(?<= )/)) {
        if (fits(current + word.trimEnd())) {
            current += word;
            continue;
        }
        if (current) out.push(current.trimEnd());
        const chars = Array.from(word);
        let from = 0;
        let width = 0;
        for (let at = 0; at < chars.length; at++) {
            width += charWidth(chars[at] ?? '', layout.font) * layout.fontSize;
            if (width > room && at > from && chars[at] !== ' ') {
                out.push(chars.slice(from, at).join(''));
                from = at;
                width = charWidth(chars[at] ?? '', layout.font) * layout.fontSize;
            }
        }
        current = chars.slice(from).join('');
    }
    out.push(current.trimEnd());
    return out;
}

const escapePdf = (line: string) =>
    Array.from(line, (char) => {
        const code = char.charCodeAt(0);
        if (char === '\\' || char === '(' || char === ')') return `\\${char}`;
        return code > 126 ? `\\${code.toString(8).padStart(3, '0')}` : char;
    }).join('');

function paginate(text: string, layout: PageLayout) {
    const [width, height] = PAPER[layout.paper];
    const margin = (layout.margin * 72) / 25.4;
    const leading = layout.fontSize * 1.45;
    const titleSize = layout.fontSize * 1.6;
    const titleRoom = layout.title ? titleSize * 1.45 + leading : 0;
    const lines = text
        .replace(/\t/g, '    ')
        .split(/\r\n?|\n/)
        .flatMap((line) => wrap(line, width - 2 * margin, layout));
    const rows = (room: number) => Math.max(1, Math.floor((height - 2 * margin - room) / leading));
    const pages: string[][] = [];
    let at = 0;
    do {
        const take = rows(pages.length ? 0 : titleRoom);
        pages.push(lines.slice(at, at + take));
        at += take;
    } while (at < lines.length);
    return { pages, width, height, margin, leading, titleSize };
}

export const plainPdfPages = (text: string, layout: PageLayout = PAGE_LAYOUT) =>
    paginate(text, layout).pages.length;

export function plainTextPdf(
    text: string,
    layout: PageLayout = PAGE_LAYOUT,
): Uint8Array<ArrayBuffer> {
    const { pages, width, height, margin, leading, titleSize } = paginate(text, layout);
    const [regular, bold] = FONTS[layout.font];
    const objects: string[] = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        `<< /Type /Pages /Kids [${pages.map((_, index) => `${6 + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
        `<< /Type /Font /Subtype /Type1 /BaseFont /${regular} /Encoding /WinAnsiEncoding >>`,
        `<< /Type /Font /Subtype /Type1 /BaseFont /${bold} /Encoding /WinAnsiEncoding >>`,
        `<< /Title (${escapePdf(layout.title)}) /Producer (DevTools) >>`,
    ];
    for (const [index, page] of pages.entries()) {
        const heading =
            index === 0 && layout.title
                ? [
                      `/F2 ${titleSize.toFixed(2)} Tf`,
                      `${margin.toFixed(2)} ${(height - margin - titleSize).toFixed(2)} Td`,
                      `(${escapePdf(layout.title)}) Tj`,
                      `0 ${(-(titleSize * 1.45 + leading)).toFixed(2)} Td`,
                  ]
                : [`${margin.toFixed(2)} ${(height - margin - layout.fontSize).toFixed(2)} Td`];
        const label = `${index + 1} / ${pages.length}`;
        const footer = layout.pageNumbers
            ? [
                  'BT',
                  '/F1 9 Tf',
                  `${((width - widthOf(label, layout.font, 9)) / 2).toFixed(2)} ${(margin / 2).toFixed(2)} Td`,
                  `(${label}) Tj`,
                  'ET',
              ]
            : [];
        const stream = [
            'BT',
            ...heading,
            `/F1 ${layout.fontSize} Tf`,
            `${leading.toFixed(2)} TL`,
            ...page.map((line) => `(${escapePdf(line)}) Tj T*`),
            'ET',
            ...footer,
        ].join('\n');
        objects.push(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + index * 2} 0 R >>`,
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
        )}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(body, (char) => char.charCodeAt(0));
}

const sample = new TextDecoder('latin1').decode(plainTextPdf('Café (1)\n' + 'word '.repeat(40)));
console.assert(
    sample.startsWith('%PDF-1.4') &&
        sample.includes('(Caf\\351 \\(1\\)) Tj') &&
        sample.includes('/BaseFont /Helvetica ') &&
        sample.endsWith('%%EOF\n'),
    'plain pdf escapes, uses the chosen font and ends',
);
const lettered = new TextDecoder('latin1').decode(
    plainTextPdf('a\n'.repeat(200), {
        ...PAGE_LAYOUT,
        paper: 'letter',
        font: 'mono',
        title: 'Notes',
        pageNumbers: true,
    }),
);
console.assert(
    lettered.includes('/MediaBox [0 0 612 792]') &&
        lettered.includes('/BaseFont /Courier-Bold') &&
        lettered.includes('(Notes) Tj') &&
        lettered.includes('(1 / 5) Tj'),
    'plain pdf takes the paper, font, title and page numbers',
);
console.assert(plainPdfPages('a\n'.repeat(50)) === 2, 'plain pdf paginates');
console.assert(
    wrap('word '.repeat(30), 200, PAGE_LAYOUT).every(
        (line) => widthOf(line, 'sans', PAGE_LAYOUT.fontSize) <= 200,
    ),
    'wrapped lines fit the width',
);
console.assert(!supportsPlainPdf('日本') && supportsPlainPdf('Café'), 'plain pdf covers Latin-1');
