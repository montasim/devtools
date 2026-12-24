import { expect, test } from '@playwright/test';

import { stubBrowser } from './support';

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

const TOOLS = [
    'csv-cleaner',
    'invoice-generator',
    'http-client',
    'image-resizer',
    'http-status-codes',
    'uuid-generator',
];

test('tool pages follow the phone rules', async ({ page }) => {
    test.setTimeout(120_000);
    await stubBrowser(page);
    for (const id of TOOLS) {
        await page.goto(`/tools/${id}`);
        await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 30_000 });
        const found = await page.evaluate(() => ({
            sideways: document.documentElement.scrollWidth - innerWidth,
            smallText: [...document.querySelectorAll('input,textarea')]
                .filter((field) => field.checkVisibility())
                .filter(
                    (field) =>
                        !['checkbox', 'radio', 'range', 'color', 'file'].includes(
                            (field as HTMLInputElement).type,
                        ),
                )
                .filter((field) => parseFloat(getComputedStyle(field).fontSize) < 16)
                .map((field) => field.getAttribute('aria-label')),
            words: document
                .querySelector<HTMLElement>('[data-slot=workspace-frame]')
                ?.innerText.match(/\bDrop (a|an|one)\b|Ctrl\+V|⌘K/g),
        }));
        expect.soft(found, id).toEqual({ sideways: 0, smallText: [], words: null });
    }
});

test('picking a reference entry opens its details', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/tools/http-status-codes');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 30_000 });
    const sheet = page.getByRole('button', { name: 'Resize the settings sheet' });
    const top = async () => (await sheet.boundingBox())?.y ?? NaN;
    const before = await top();
    await page.getByRole('button', { name: /^404/ }).tap();
    await expect.poll(top).toBeLessThan(before - 50);
});
