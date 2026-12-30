import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

import { main, openTool, stubBrowser } from './support';

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function choose(page: Page, name: RegExp, file: Upload) {
    const chooser = page.waitForEvent('filechooser');
    await main(page).getByRole('button', { name }).first().click();
    await (await chooser).setFiles(file);
}

async function pdf(): Promise<Upload> {
    const doc = await PDFDocument.create();
    doc.addPage([300, 400]).drawText('Hello from a page');
    return { name: 'book.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}

function sound(): Upload {
    const data = Buffer.alloc(44 + 16_000);
    data.write('RIFF', 0);
    data.writeUInt32LE(36 + 16_000, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(1, 22);
    data.writeUInt32LE(8000, 24);
    data.writeUInt32LE(16_000, 28);
    data.writeUInt16LE(2, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(16_000, 40);
    return { name: 'tone.wav', mimeType: 'audio/wav', buffer: data };
}

test.beforeEach(({ page }) => stubBrowser(page));

const WAYS: [string, RegExp, () => Upload | Promise<Upload>, string, string][] = [
    ['image-cropper', /^Choose/, pdf, 'PDF to images', 'pdf-to-images'],
    ['video-frame-extractor', /^Choose/, sound, 'Audio inspector', 'audio-inspector'],
    ['word-counter', /^Open file/, pdf, 'PDF to text', 'pdf-to-text'],
];

for (const [from, button, file, name, to] of WAYS)
    test(`${from} leads to ${to} with the file`, async ({ page }) => {
        const upload = await file();
        await openTool(page, from);
        await choose(page, button, upload);
        await main(page)
            .getByRole('button', { name: `Open in ${name}` })
            .click();
        await expect(page).toHaveURL(new RegExp(`/tools/${to}$`));
        await expect(page.locator('[data-slot=task-bar]')).toContainText(upload.name);
        await expect(page.getByRole('alert')).toHaveCount(0);
    });

test('a PDF tool given a picture leads to Images to PDF', async ({ page }) => {
    await openTool(page, 'compress-pdf');
    await choose(page, /^Choose/, {
        name: 'dot.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64',
        ),
    });
    await main(page)
        .getByRole('button', { name: /^Open in Images to PDF/ })
        .click();
    await expect(page).toHaveURL(/\/tools\/images-to-pdf$/);
    await expect(page.locator('[data-slot=task-bar]')).toContainText('dot.png');
});

test('a video trimmer given sound leads to the audio trimmer', async ({ page }) => {
    await openTool(page, 'trim-video');
    await choose(page, /^Choose/, sound());
    await page.getByRole('button', { name: 'Download', exact: true }).first().click();
    await page.getByRole('menuitem').first().click();
    await main(page).getByRole('button', { name: 'Open in Audio trimmer' }).click();
    await expect(page).toHaveURL(/\/tools\/audio-trimmer$/);
    await expect(page.locator('[data-slot=task-bar]')).toContainText('tone.wav');
});

test('a setting that can’t work is changed by the button in its message', async ({ page }) => {
    await openTool(page, 'stereo-to-mono');
    await choose(page, /^Choose/, sound());
    await page.getByRole('combobox', { name: 'Channel operation' }).click();
    await page.getByRole('option', { name: 'Swap left/right' }).click();
    await main(page).getByRole('button', { name: 'Duplicate to stereo' }).click();
    await expect(page.getByRole('combobox', { name: 'Channel operation' })).toContainText(
        'Duplicate to stereo',
    );
    await expect(main(page).getByRole('button', { name: 'Duplicate to stereo' })).toHaveCount(0);
});
