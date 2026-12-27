import { expect, test, type Locator, type Page } from '@playwright/test';
import jsQR from 'jsqr';

import { stubBrowser } from './support';

test.beforeEach(async ({ page }) => stubBrowser(page));

async function scanned(page: Page, code: Locator) {
    const shot = `data:image/png;base64,${(await code.screenshot()).toString('base64')}`;
    const { pixels, width, height } = await page.evaluate(async (source) => {
        const picture = new Image();
        picture.src = source;
        await picture.decode();
        const canvas = document.createElement('canvas');
        const width = (canvas.width = picture.width * 4);
        const height = (canvas.height = picture.height * 4);
        const pen = canvas.getContext('2d');
        if (!pen) throw new Error('no canvas');
        pen.drawImage(picture, 0, 0, width, height);
        return { pixels: [...pen.getImageData(0, 0, width, height).data], width, height };
    }, shot);
    return jsQR(Uint8ClampedArray.from(pixels), width, height)?.data;
}

for (const [name, address, width] of [
    ['a short link', '/design/pages/short?state=made', 1440],
    ['a short link on a phone', '/design/pages/short?state=made', 375],
    ['a shared result', '/design/pages/save?state=ready', 1440],
] as const)
    test(`the QR code of ${name} opens that link`, async ({ page }) => {
        await page.setViewportSize({ width, height: 820 });
        await page.goto(address);
        await page.waitForLoadState('networkidle');
        const code = page.getByRole('img', { name: /^QR code for / }).first();
        await expect(code).toBeVisible();
        const link = ((await code.getAttribute('aria-label')) ?? '').replace('QR code for ', '');
        expect(link).toMatch(/^https:\/\//);
        expect(await scanned(page, code)).toBe(link);
    });

test('placeholders are lighter than text and hints', async ({ page }) => {
    await page.goto('/share');
    await page.waitForLoadState('networkidle');
    const colorOf = (locator: Locator, part?: string) =>
        locator.evaluate((node, pseudo) => getComputedStyle(node, pseudo).color, part);
    const faint = await colorOf(page.getByText('Or drop a text file up to 1 MB here.'));
    expect(faint).toBe('rgb(148, 163, 184)');
    const search = page.getByRole('combobox', { name: 'Search everything' });
    expect(await colorOf(search, '::placeholder')).toBe(faint);
    expect(await colorOf(search)).not.toBe(faint);
});
