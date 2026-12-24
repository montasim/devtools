export type PdfPicture = {
    page: [number, number];
    box: [number, number, number, number];
    width: number;
    height: number;
    data: Uint8Array<ArrayBuffer>;
    filter: 'DCTDecode' | 'FlateDecode';
};

const text = new TextEncoder();
const short = (value: number) => String(Math.round(value * 100) / 100);

export function imagePdf(pictures: PdfPicture[]): Blob {
    const parts: Uint8Array<ArrayBuffer>[] = [];
    const offsets: number[] = [];
    let length = 0;
    const write = (part: string | Uint8Array<ArrayBuffer>) => {
        const bytes = typeof part === 'string' ? text.encode(part) : part;
        parts.push(bytes);
        length += bytes.length;
    };
    const object = (...body: (string | Uint8Array<ArrayBuffer>)[]) => {
        offsets.push(length);
        write(`${offsets.length} 0 obj\n`);
        body.forEach(write);
        write('\nendobj\n');
    };
    write('%PDF-1.4\n');
    object('<< /Type /Catalog /Pages 2 0 R >>');
    object(
        `<< /Type /Pages /Kids [${pictures.map((_, index) => `${3 + index * 3} 0 R`).join(' ')}] /Count ${pictures.length} >>`,
    );
    pictures.forEach(({ page, box, width, height, data, filter }, index) => {
        const first = 3 + index * 3;
        const [x, y, wide, tall] = box.map(short);
        const draw = `q ${wide} 0 0 ${tall} ${x} ${y} cm /Im Do Q`;
        object(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.map(short).join(' ')}] /Resources << /XObject << /Im ${first + 2} 0 R >> >> /Contents ${first + 1} 0 R >>`,
        );
        object(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
        object(
            `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /${filter} /Length ${data.length} >>\nstream\n`,
            data,
            '\nendstream',
        );
    });
    const start = length;
    write(
        `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets
            .map((at) => `${String(at).padStart(10, '0')} 00000 n \n`)
            .join(
                '',
            )}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
    );
    return new Blob(parts, { type: 'application/pdf' });
}

const PAPER: Record<string, [number, number]> = {
    A3: [841.89, 1190.55],
    A4: [595.28, 841.89],
    A5: [419.53, 595.28],
    Letter: [612, 792],
    Legal: [612, 1008],
};

const POINTS_PER_PIXEL = 0.75;

export function placeImage(
    width: number,
    height: number,
    paper: string,
    landscape: boolean,
    margin: number,
): Pick<PdfPicture, 'page' | 'box'> {
    const sheet = PAPER[paper];
    const page: [number, number] = !sheet
        ? [width * POINTS_PER_PIXEL + 2 * margin, height * POINTS_PER_PIXEL + 2 * margin]
        : landscape
          ? [sheet[1], sheet[0]]
          : [...sheet];
    const scale = Math.min((page[0] - 2 * margin) / width, (page[1] - 2 * margin) / height);
    const wide = width * scale;
    const tall = height * scale;
    return { page, box: [(page[0] - wide) / 2, (page[1] - tall) / 2, wide, tall] };
}

console.assert(
    placeImage(400, 200, 'Image size', false, 10).page.join() === '320,170' &&
        placeImage(100, 100, 'A4', true, 0).box.map(Math.round).join() === '123,0,595,595',
    'images keep their shape and sit in the middle of the page',
);
