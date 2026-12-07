export const supportsPlainPdf = (text: string) => !/[^\x20-\x7e\xa0-\xff\t\r\n]/u.test(text);

/** Standard PDF fonts cover Latin text. Other scripts use the browser's print fonts. */
export async function makePlainPdf(text: string) {
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const size = 11;
    const width = 595.28;
    const height = 841.89;
    const margin = 56;
    const lineHeight = size * 1.5;
    const maxWidth = width - 2 * margin;
    let page = document.addPage([width, height]);
    let y = height - margin - size;
    const draw = (line: string) => {
        if (y < margin) {
            page = document.addPage([width, height]);
            y = height - margin - size;
        }
        if (line) page.drawText(line, { x: margin, y, size, font });
        y -= lineHeight;
    };

    for (const line of text.replace(/\t/g, '    ').split(/\r\n?|\n/)) {
        let start = 0;
        let lastSpace = -1;
        let lineWidth = 0;
        for (let index = 0; index < line.length; index++) {
            const char = line[index];
            lineWidth += font.widthOfTextAtSize(char, size);
            if (char === ' ') lastSpace = index;
            if (lineWidth <= maxWidth) continue;
            const end = lastSpace > start ? lastSpace : index;
            draw(line.slice(start, end));
            start = lastSpace > start ? lastSpace + 1 : end;
            lineWidth = font.widthOfTextAtSize(line.slice(start, index + 1), size);
            lastSpace = -1;
        }
        draw(line.slice(start));
    }
    return new Blob([new Uint8Array(await document.save())], { type: 'application/pdf' });
}
