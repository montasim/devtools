import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { buildZip, readZipDirectory, readZipEntry } from '../src/lib/zip';
import { main, openTool, stubBrowser } from './support';

const LINES = [
    'Plain words stay text.',
    'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।',
    'नमस्ते दुनिया',
    'مرحبا بالعالم',
    '你好世界',
    'Smile 😀 ok',
];

const page = (body: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>${body}</body></html>`;

async function book() {
    const parts = {
        mimetype: 'application/epub+zip',
        'META-INF/container.xml':
            '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
        'OPS/book.opf':
            '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">t1</dc:identifier><dc:title>The Blue Ledger</dc:title><dc:language>en</dc:language></metadata><manifest><item id="a" href="one.xhtml" media-type="application/xhtml+xml"/><item id="b" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
        'OPS/one.xhtml': page(`<h1>Arrival</h1>${LINES.map((line) => `<p>${line}</p>`).join('')}`),
        'OPS/two.xhtml': page('<h1>বাংলা অধ্যায়</h1><p>The end.</p>'),
    };
    const { blob } = await buildZip(
        Object.entries(parts).map(([path, text]) => ({ path, data: new Blob([text]) })),
        false,
    );
    return Buffer.from(await blob.arrayBuffer());
}

async function convert(page: Page, tool: string, name: string, buffer: Buffer) {
    await openTool(page, tool);
    const choosing = page.waitForEvent('filechooser');
    await main(page)
        .getByRole('button', { name: /^Choose/ })
        .first()
        .click();
    await (await choosing).setFiles({ name, mimeType: 'application/octet-stream', buffer });
    const button = page.getByRole('button', { name: 'Download', exact: true });
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const saving = page.waitForEvent('download');
    await button.click();
    await page.getByRole('menuitem').first().click();
    return readFileSync(await (await saving).path());
}

test('a book in any script keeps real words, to PDF and back', async ({ page: tab }) => {
    await stubBrowser(tab);
    const pdf = await convert(tab, 'epub-to-pdf', 'book.epub', await book());
    const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
    expect((await doc.getOutline()).map((one) => one.title)).toEqual(['Arrival', 'বাংলা অধ্যায়']);
    const { items } = await (await doc.getPage(1)).getTextContent();
    const words = items.map((item) => ('str' in item ? item.str : '')).join(' ');
    for (const word of LINES.flatMap((line) => line.split(' '))) expect(words).toContain(word);

    const epub = await convert(tab, 'pdf-to-epub', 'book.pdf', pdf);
    const file = new Blob([new Uint8Array(epub)]);
    const { records } = await readZipDirectory(file);
    expect(records.filter((one) => one.path.includes('images/'))).toEqual([]);
    const first = records.find((one) => one.path.endsWith('chapter-1.xhtml'));
    const text = first ? new TextDecoder().decode(await readZipEntry(file, first)) : '';
    for (const word of LINES.flatMap((line) => line.split(' '))) expect(text).toContain(word);
});
