import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const field = (page: Page, name: string) =>
    page.locator('[data-slot=inspector-frame]').getByRole('textbox', { name });

async function open(page: Page) {
    await stubBrowser(page);
    await page.goto('/tools/life-countdown');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

test('the days left follow the country, the sex and the own estimate', async ({ page }) => {
    await open(page);
    await expect(page.getByText('The result will appear here')).toBeVisible();
    await field(page, 'Birth date').fill('1990-01-01');
    await field(page, 'As of').fill('2026-01-01');
    await expect(page.getByText('15,515 days left', { exact: true })).toBeVisible();
    await expect(page.getByText('Sun, 24 Jun 2068', { exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Country' }).click();
    await page.keyboard.type('bangla');
    await page.getByRole('option', { name: 'Bangladesh' }).click();
    await page.getByRole('radio', { name: 'Male', exact: true }).click();
    await expect(page.getByText('14,851 days left', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'My own' }).click();
    await expect(page.getByRole('combobox', { name: 'Country' })).toHaveCount(0);
    await field(page, 'Years you expect to live').fill('30');
    await field(page, 'Years you expect to live').blur();
    await expect(page.getByText('2,192 days of bonus time', { exact: true })).toBeVisible();
    const saved = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await page.getByRole('menuitem').first().click();
    const text = await readFile(await (await saved).path(), 'utf8');
    expect(text).toContain('2,192 days of bonus time');
    expect(text).toContain('Wed, 1 Jan 2020');
});

test('the clock runs live and a wrong date is explained', async ({ page }) => {
    await open(page);
    const clock = page.getByText(/^[\d,]+ days \d\d:\d\d:\d\d left$/);
    await field(page, 'Birth date').fill('1990-01-01');
    await expect(clock).toBeVisible();
    const before = await clock.textContent();
    await expect(clock).not.toHaveText(before ?? '');
    await field(page, 'Birth date').fill('2199-01-01');
    await expect(page.getByText('The birth date is in the future')).toBeVisible();
    await field(page, 'Birth date').fill('1890-01-01');
    await expect(page.getByText('Enter a birth date within the last 125 years')).toBeVisible();
});

for (const width of [1440, 1200, 375])
    test(`nothing is cut off at ${width} pixels`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await open(page);
        await page.getByRole('textbox', { name: 'Birth date' }).fill('1990-01-01');
        await expect(page.getByText(/^[\d,]+ days \d\d:\d\d:\d\d left$/)).toBeVisible();
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
        ).toBe(0);
        await page.screenshot({ path: test.info().outputPath(`life-${width}.png`) });
    });
