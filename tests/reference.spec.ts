import { expect, test, type Page } from '@playwright/test';

import DATA from '../src/data/reference.json' with { type: 'json' };
import { hydrationWarnings, stubBrowser } from './support';

test.beforeEach(({ page }) => stubBrowser(page));

const open = async (page: Page, path: string) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
};

const sideways = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('every entry has its cells, a secure link and a real date', () => {
    for (const topic of DATA.topics)
        for (const entry of topic.entries) {
            expect(entry.cells, entry.name).toHaveLength(topic.columns.length);
            expect(entry.href, entry.name).toMatch(/^https:\/\//);
            expect(new Date(entry.checked).toISOString(), entry.name).toContain(entry.checked);
        }
});

test('the sidebar opens Reference, and a card opens its topic', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('button', { name: 'Reference', exact: true }).click();
    await expect(page).toHaveURL(/\/reference$/);
    await page.getByRole('button', { name: /^Free hosting/ }).click();
    await expect(page).toHaveURL(/\/reference\/free-hosting$/);
    const row = page.getByRole('row', { name: /Render/ });
    await expect(row).toContainText('750 hours a month');
    await expect(row).toContainText('Dec 29, 2026');
    await expect(row.getByRole('link', { name: 'Render' })).toHaveAttribute(
        'href',
        'https://render.com/docs/free',
    );
    await expect(page.getByRole('row', { name: /Heroku/ })).toContainText('No free plan');
    await page.getByRole('button', { name: 'Back to Reference' }).click();
    await expect(page).toHaveURL(/\/reference$/);
    expect(hydrationWarnings(page)).toEqual([]);
});

test('the search looks in every topic and clears', async ({ page }) => {
    await open(page, '/reference');
    const box = page.getByRole('searchbox', { name: 'Search the reference' });
    await box.fill('github');
    await expect(page.getByRole('table')).toHaveCount(2);
    await box.fill('zzz');
    await expect(page.getByText('Nothing in the reference matches “zzz”')).toBeVisible();
    await page.getByRole('button', { name: 'Clear the search' }).click();
    await expect(page.getByRole('button', { name: /^Useful skills/ })).toBeVisible();
});

test('a skill’s install command is copied whole', async ({ page }) => {
    await open(page, '/reference/useful-skills');
    await page.getByRole('button', { name: 'Copy npx skills find' }).click();
    expect(await page.evaluate(() => window.__test.copied)).toEqual(['npx skills find']);
});

test('search finds a topic by its words and an entry by its name', async ({ page }) => {
    await open(page, '/library');
    const box = page.getByRole('combobox', { name: 'Search everything' });
    const options = page.locator('[data-slot=search-box-results]').getByRole('option');
    await box.fill('free hosting');
    await expect(options.first()).toContainText('Free hosting');
    await expect(options.filter({ hasText: 'Netlify' })).toHaveCount(1);
    await box.fill('vercel');
    await options.filter({ hasText: 'Vercel' }).first().click();
    await expect(page).toHaveURL(/\/reference\/free-hosting$/);
    await box.fill('domain');
    await expect(options.first()).not.toContainText('Free domains');
    await expect(options.filter({ hasText: 'Free domains' }).first()).toBeAttached();
});

test('on a phone the entries are blocks that fit the screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    for (const topic of DATA.topics) {
        await open(page, `/reference/${topic.id}`);
        await expect(page.getByRole('table')).toHaveCount(0);
        await expect(page.getByRole('list', { name: topic.label })).toBeVisible();
        expect(await sideways(page), topic.id).toBeLessThanOrEqual(0);
    }
});

test('a long Spanish date stays inside its column', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'devtools-language', value: 'es', url: baseURL }]);
    await page.setViewportSize({ width: 1200, height: 800 });
    await open(page, '/reference/free-hosting');
    const cells = page.getByRole('cell');
    await expect(cells.filter({ hasText: '29 de diciembre de 2026' }).first()).toBeVisible();
    const cut = await cells.evaluateAll(
        (all) => all.filter((cell) => cell.scrollWidth > cell.clientWidth).length,
    );
    expect(cut).toBe(0);
});
