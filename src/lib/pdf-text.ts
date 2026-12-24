type Item = { str?: string; hasEOL?: boolean };

const spaced = (items: Item[]) => items.map((item) => item.str ?? '').join(' ');

const lined = (items: Item[]) =>
    items
        .map((item) => (item.str ?? '') + (item.hasEOL ? '\n' : ' '))
        .join('')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/ {2,}/g, ' ')
        .trim();

async function readPages(file: File, join: (items: Item[]) => string) {
    const [pdf, worker] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const doc = await task.promise;
    try {
        const texts: string[] = [];
        for (let index = 1; index <= doc.numPages; index += 1) {
            const content = await (await doc.getPage(index)).getTextContent();
            texts.push(join(content.items as Item[]));
        }
        return texts;
    } finally {
        void task.destroy();
    }
}

export const pdfPageTexts = (file: File) => readPages(file, spaced);

export const pdfPageLines = (file: File) => readPages(file, lined);

export const pdfTextDocument = (pages: string[]) =>
    pages.flatMap((page, index) => [
        ...(index ? ['', `— Page ${index + 1} —`, ''] : []),
        ...(page ? page.split('\n') : ['(No text on this page. It may be a scan.)']),
    ]);

console.assert(
    lined([{ str: 'Dear', hasEOL: false }, { str: 'Ana,', hasEOL: true }, { str: 'Hi' }]) ===
        'Dear Ana,\nHi',
    'pdf lines keep breaks',
);
console.assert(
    pdfTextDocument(['a', '']).join('|') ===
        'a||— Page 2 —||(No text on this page. It may be a scan.)',
    'pdf text pages',
);
