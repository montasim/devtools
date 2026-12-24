import { Document, Packer, Paragraph, TextRun } from 'docx';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { plainTextPdf } from '../src/lib/plain-pdf';
import { main, openTool, stubBrowser } from './support';

type Upload = { name: string; mimeType: string; buffer: Buffer };

const ROWS_PER_PAGE = 47;

function pdfFile(name: string, words: string[]): Upload {
    const text = words
        .map((word, index) =>
            [`Page ${index + 1}: ${word}`, ...Array(ROWS_PER_PAGE - 1).fill('')].join('\n'),
        )
        .join('\n')
        .replace(/\n+$/, '');
    return { name, mimeType: 'application/pdf', buffer: Buffer.from(plainTextPdf(text)) };
}

const PDF = pdfFile('three.pdf', ['alpha', 'bravo', 'charlie']);
const CHANGED = pdfFile('three-v2.pdf', ['alpha', 'BRAVO CHANGED '.repeat(3), 'charlie']);

async function wordFile(): Promise<Upload> {
    const doc = new Document({
        sections: [
            {
                children: ['Proposal for Ana', 'Second page words', 'Third page words'].map(
                    (text, index) =>
                        new Paragraph({
                            pageBreakBefore: index > 0,
                            children: [new TextRun(text)],
                        }),
                ),
            },
        ],
    });
    return {
        name: 'proposal.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: await Packer.toBuffer(doc),
    };
}

async function choose(page: Page, button: string, files: Upload[]) {
    const chooser = page.waitForEvent('filechooser');
    await main(page).getByRole('button', { name: button }).click();
    await (await chooser).setFiles(files);
}

const pageInput = (page: Page) => page.getByRole('textbox', { name: 'Page', exact: true });

async function inkedPixels(canvas: Locator) {
    return canvas.evaluate((node: HTMLCanvasElement) => {
        const data = node.getContext('2d')?.getImageData(0, 0, node.width, node.height).data ?? [];
        let dark = 0;
        for (let at = 0; at < data.length; at += 4) if (data[at] < 128) dark += 1;
        return dark;
    });
}

const rendered = (page: Page) =>
    main(page).locator('[data-slot=document-preview] [data-rendered] canvas');

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('the PDF viewer shows the real pages and moves between them', async ({ page }) => {
    await openTool(page, 'pdf-viewer');
    await choose(page, 'Choose PDF', [PDF]);
    await expect(rendered(page).first()).toBeVisible();
    expect(await inkedPixels(rendered(page).first())).toBeGreaterThan(50);
    await expect(pageInput(page)).toHaveValue('1 of 3');
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(pageInput(page)).toHaveValue('2 of 3');
    await pageInput(page).fill('3');
    await pageInput(page).press('Enter');
    await expect(pageInput(page)).toHaveValue('3 of 3');
    await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await expect(page.locator('[data-slot=status-bar], footer').first()).toContainText(
        'Page 3 of 3',
    );
    const sheet = main(page).locator('[data-slot=document-preview] [data-page="1"]');
    const before = (await sheet.boundingBox())?.width ?? 0;
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect
        .poll(async () => (await sheet.boundingBox())?.width ?? 0)
        .toBeGreaterThan(before + 20);
    await expect(page.getByRole('button', { name: /^Page \d$/ })).toHaveCount(3);
});

test('a broken PDF says so in words', async ({ page }) => {
    await openTool(page, 'pdf-viewer');
    await choose(page, 'Choose PDF', [
        { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') },
    ]);
    await expect(main(page).getByRole('alert')).toContainText(/can’t be (opened|read)/);
});

test('PDF to text shows the real page beside the text', async ({ page }) => {
    await openTool(page, 'pdf-to-text');
    await choose(page, 'Choose PDF', [PDF]);
    await expect(rendered(page).first()).toBeVisible();
    await expect(main(page)).toContainText('Page 2: bravo');
    await expect(pageInput(page)).toHaveValue('1 of 3');
});

test('the page grid shows one real thumbnail per page', async ({ page }) => {
    await openTool(page, 'extract-pages');
    await choose(page, 'Choose PDF', [PDF]);
    const thumbs = main(page).getByRole('button', { name: /^Page \d+$/ });
    await expect(thumbs).toHaveCount(3);
    await expect(thumbs.first().locator('[data-rendered] canvas')).toBeVisible();
});

test('Compare PDFs shows both files', async ({ page }) => {
    await openTool(page, 'compare-pdfs');
    await choose(page, 'Choose PDFs', [PDF, CHANGED]);
    await expect(main(page)).toContainText('three.pdf');
    await expect(main(page)).toContainText('three-v2.pdf');
    await expect(main(page).locator('[data-slot=document-preview]')).toHaveCount(2);
    for (const pane of await main(page).locator('[data-slot=document-preview]').all())
        await expect(pane.locator('[data-rendered] canvas').first()).toBeVisible();
    await expect(page.getByText(/Page 1 of 3 · No change on this page/)).toBeVisible();
    await expect(page.getByText(/1 of 3 pages changed/)).toBeVisible();
});

test('Word files show their real pages', async ({ page }) => {
    const word = await wordFile();
    await openTool(page, 'word-to-pdf');
    await choose(page, 'Choose document', [word]);
    await expect(rendered(page).first()).toBeVisible({ timeout: 30_000 });
    expect(await inkedPixels(rendered(page).first())).toBeGreaterThan(50);
    await expect(pageInput(page)).toHaveValue(/^1 of \d+$/);
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(pageInput(page)).toHaveValue('2 of 3');
    await openTool(page, 'word-to-markdown');
    await choose(page, 'Choose file', [word]);
    await expect(main(page).getByText('Third page words').first()).toBeAttached();
    await expect(main(page)).toContainText('Second page words');
});
