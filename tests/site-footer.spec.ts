import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const footer = (page: Page) => page.locator('[data-slot=site-footer]');

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

for (const width of [375, 900, 1100, 1280, 1700])
    test(`Home ends with the footer, nothing cut off, at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        await expect(async () => {
            await footer(page).evaluate((node) => node.scrollIntoView({ block: 'end' }));
            await expect(footer(page).getByRole('link', { name: 'Games' })).toBeInViewport({
                timeout: 1000,
            });
        }).toPass();
        const shape = await footer(page).evaluate((node) => ({
            overflow: node.scrollWidth - node.clientWidth,
            links: node.querySelectorAll('a').length,
            cut: [...node.querySelectorAll<HTMLElement>('nav a span:last-child')]
                .filter((label) => label.scrollWidth > label.clientWidth)
                .map((label) => label.textContent),
        }));
        expect(shape).toEqual({ overflow: 0, links: 23, cut: [] });
    });

test('a footer link opens its page', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await footer(page).getByRole('link', { name: 'Terms' }).click();
    await expect(page).toHaveURL(/\/legal\?document=terms/);
});

test('no other page has a footer', async ({ page }) => {
    test.setTimeout(120_000);
    for (const path of ['/browse/pdf', '/ai', '/library', '/settings', '/tools/json-studio']) {
        await page.goto(path);
        await expect(page.getByRole('link', { name: 'DevTools home' }).first()).toBeVisible();
        await expect(footer(page), path).toHaveCount(0);
    }
});
