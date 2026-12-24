import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const section = (page: Page, name: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/browse/social');
    await expect(
        page.getByRole('heading', { level: 1, name: 'Social', exact: true }),
    ).toBeVisible();
});

test('Social highlights open tools and keep the recommended order', async ({ page }) => {
    const featured = section(page, 'Featured').getByRole('button');
    const popular = section(page, 'Popular').getByRole('button');
    await expect(featured).toHaveCount(3);
    await expect(popular).toHaveCount(2);
    await expect(featured).toContainText([
        'Social image maker',
        'Social character counter',
        'Caption formatter',
    ]);
    await expect(popular).toContainText(['QR code generator', 'URL cleaner']);
    await expect(page.getByText('Sort', { exact: true })).toHaveCount(0);
    await featured.filter({ hasText: 'Caption formatter' }).click();
    await expect(page).toHaveURL(/\/tools\/caption-formatter$/);
    await expect(page.locator('nav').getByRole('region', { name: 'Social tools' })).toBeVisible();
    await page.goBack();
    const all = section(page, 'All tools');
    const titles = all.locator('button b');
    await expect(titles.first()).toHaveText('Social image maker');
    await popular.filter({ hasText: 'QR code generator' }).click();
    await expect(page).toHaveURL(/\/tools\/qr-code-generator$/);
});

test('Social filters cover all 33 tools including tools from other groups', async ({ page }) => {
    const titles = page
        .locator('section')
        .filter({ has: page.getByText('Choose a tool to open it.') })
        .locator('button b');
    const search = page.getByRole('textbox', { name: /Filter social tools/i });
    await expect(titles).toHaveCount(33);
    expect(new Set(await titles.allTextContents()).size).toBe(33);
    await page.getByRole('button', { name: /Works with image.*14/ }).click();
    await expect(titles).toHaveCount(14);
    await page.getByRole('button', { name: /Works with text.*7/ }).click();
    await expect(titles).toHaveCount(7);
    await page.getByRole('button', { name: 'All · 33' }).click();
    await search.fill('extract');
    await expect(titles).toHaveText(['Extract hashtags', 'Extract mentions']);
    await search.fill('QR code');
    await expect(titles).toHaveText(['QR code generator']);
    await search.fill('');
    await expect(titles).toHaveCount(33);
});

test('Social sections fit narrow screens and link to the other categories', async ({ page }) => {
    const links = section(page, 'Other categories').getByRole('button');
    const fits = () =>
        page
            .locator('section')
            .evaluateAll((sections) =>
                sections.every(
                    (item) =>
                        item.scrollWidth <= item.clientWidth &&
                        item.getBoundingClientRect().right <= window.innerWidth,
                ),
            );
    await expect(links).toHaveCount(11);
    await expect(links.first()).toHaveCSS('border-top-width', '1px');
    for (const width of [1440, 1200, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(page.getByRole('textbox', { name: /Filter social tools/i })).toBeVisible();
        await expect.poll(fits).toBe(true);
    }
    await links.filter({ hasText: 'Images' }).click({ position: { x: 4, y: 20 } });
    await expect(page).toHaveURL(/\/browse\/images$/);
    await expect(page.getByRole('heading', { name: 'Images', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Featured', exact: true })).toBeVisible();
    await expect(
        page.getByRole('heading', { name: 'Other categories', exact: true }),
    ).toBeVisible();
});
