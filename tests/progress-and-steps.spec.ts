import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

import { recordWebm, stubBrowser } from './support';

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function choose(page: Page, name: RegExp, files: Upload | Upload[]) {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name }).first().click();
    await (await chooser).setFiles(files);
}

async function open(page: Page, tool: string) {
    await page.goto(`/tools/${tool}`);
    await page.waitForLoadState('networkidle');
}

async function pick(page: Page, setting: string, option: string) {
    await page.getByRole('combobox', { name: setting, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

async function picture(page: Page, name: string, wide: number, tall: number): Promise<Upload> {
    const bytes = await page.evaluate(
        async ([w, h]) => {
            const canvas = new OffscreenCanvas(w, h);
            const paint = canvas.getContext('2d');
            for (let at = 0; paint && at < 3000; at++) {
                paint.fillStyle = `hsl(${(at * 37) % 360} 70% 50%)`;
                paint.fillRect((at * 997) % w, (at * 613) % h, w / 20, h / 20);
            }
            const made = await canvas.convertToBlob({ type: 'image/jpeg' });
            return Array.from(new Uint8Array(await made.arrayBuffer()));
        },
        [wide, tall] as const,
    );
    return { name, mimeType: 'image/jpeg', buffer: Buffer.from(bytes) };
}

async function pdf(name: string, pages: number): Promise<Upload> {
    const doc = await PDFDocument.create();
    for (let at = 1; at <= pages; at++) doc.addPage([300, 400]).drawText(`Page ${at}`);
    return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}

const watchCard = (page: Page) =>
    page.evaluate(() => {
        const seen: string[] = [];
        Object.assign(window, { __cards: seen });
        new MutationObserver(() => {
            const card = document.querySelector('[data-slot=work-screen]');
            if (card?.textContent) seen.push(card.textContent);
        }).observe(document.body, { childList: true, subtree: true });
    });
const cards = (page: Page) =>
    page.evaluate(() => (window as unknown as { __cards: string[] }).__cards);

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('a setting that takes a while shows the work over the old result', async ({ page }) => {
    await open(page, 'image-filters');
    await choose(page, /^Choose images?/, await picture(page, 'big.jpg', 3000, 4000));
    const main = page.locator('[data-slot=work-main]');
    await expect(main.locator('canvas, img').first()).toBeVisible();
    await expect(main).not.toHaveAttribute('aria-busy', 'true');
    await watchCard(page);
    await page.getByRole('combobox', { name: 'Look', exact: true }).click();
    await page.getByRole('option').last().click();
    await expect.poll(async () => (await cards(page)).length).toBeGreaterThan(0);
    await expect(main.locator('canvas, img').first()).toBeVisible();
    await expect(page.locator('[data-slot=work-screen]')).toHaveCount(0);
    await expect(main).not.toHaveAttribute('aria-busy', 'true');
});

test('opened images have arrows, a count and a way back', async ({ page }) => {
    await open(page, 'batch-resize');
    await choose(page, /^Choose images?/, [
        await picture(page, 'one.jpg', 400, 300),
        await picture(page, 'two.jpg', 300, 400),
        await picture(page, 'three.jpg', 350, 350),
    ]);
    const main = page.locator('[data-slot=work-main]');
    await main.getByRole('button', { name: /one/ }).first().click();
    await expect(page.getByText('1 of 3')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous image' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next image' }).click();
    await expect(page.getByText('2 of 3')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('3 of 3')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next image' })).toBeDisabled();
    await page.getByRole('button', { name: 'All images' }).first().click();
    await expect(page.getByRole('button', { name: 'Next image' })).toHaveCount(0);
});

test('files split from a PDF have arrows too', async ({ page }) => {
    await open(page, 'split-pdf');
    await choose(page, /^Choose (a )?PDFs?/, await pdf('book.pdf', 4));
    await pick(page, 'Split by', 'Every page');
    await page.getByRole('radio', { name: 'Result', exact: true }).click();
    const main = page.locator('[data-slot=work-main]');
    await expect(main).toContainText('4');
    await main.getByRole('button', { name: /\.pdf/ }).first().click();
    await expect(page.getByText('1 of 4')).toBeVisible();
    await page.getByRole('button', { name: 'Next file' }).click();
    await expect(page.getByText('2 of 4')).toBeVisible();
    await page.getByRole('button', { name: 'All files' }).first().click();
    await expect(page.getByRole('button', { name: 'Next file' })).toHaveCount(0);
});

test('frames taken from a video have arrows too', async ({ page }) => {
    await open(page, 'video-frame-extractor');
    await choose(page, /^Choose video/, {
        name: 'clip.webm',
        mimeType: 'video/webm',
        buffer: Buffer.from(await recordWebm(page), 'base64'),
    });
    await page.getByRole('radio', { name: 'Every interval', exact: true }).click();
    const interval = page.getByRole('textbox', { name: 'Interval value' });
    await interval.fill('0.5');
    await interval.press('Tab');
    await page.getByRole('radio', { name: 'Result', exact: true }).click();
    const main = page.locator('[data-slot=work-main]');
    await main
        .getByRole('button', { name: /\.(png|jpe?g|webp)/ })
        .first()
        .click();
    await expect(page.getByText(/^1 of \d+$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous frame' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next frame' }).click();
    await expect(page.getByText(/^2 of \d+$/)).toBeVisible();
    await page.getByRole('button', { name: 'All frames' }).first().click();
    await expect(page.getByRole('button', { name: 'Next frame' })).toHaveCount(0);
});

test('a short wait hides the work card for people who turn motion off too', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'batch-resize');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
    const shown = await page.evaluate(async () => {
        const card = document.createElement('div');
        card.dataset.slot = 'work-screen';
        document.body.append(card);
        const look = () => getComputedStyle(card).visibility;
        const early = look();
        await new Promise((done) => setTimeout(done, 600));
        return [early, look()];
    });
    expect(shown).toEqual(['hidden', 'visible']);
});

test('comparing PDFs says so until the changes are known', async ({ page }) => {
    await open(page, 'compare-pdfs');
    await watchCard(page);
    await choose(page, /^Choose/, [await pdf('old.pdf', 12), await pdf('new.pdf', 14)]);
    await expect(page.getByText(/pages changed/)).toBeVisible({ timeout: 30_000 });
    expect((await cards(page)).join()).toContain('Comparing pages');
    await expect(page.locator('[data-slot=work-screen]')).toHaveCount(0);
});
