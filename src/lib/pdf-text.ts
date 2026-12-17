export async function pdfPageTexts(file: File) {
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
            texts.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
        }
        return texts;
    } finally {
        void task.destroy();
    }
}
