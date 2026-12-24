import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { main, openTool, stubBrowser } from './support';

const section = async (page: Page, name: string) => {
    await page.goto(`/settings?section=${name}`);
    await page.waitForLoadState('networkidle');
};

const press = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).first().click();

test.beforeEach(({ page }) => stubBrowser(page));

test('API and MCP: every button does its job', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await section(page, 'api');
    const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'openapi.json')]);
    const document = JSON.parse(await readFile(await file.path(), 'utf8')) as {
        openapi: string;
        paths: Record<string, unknown>;
    };
    expect(document.openapi).toMatch(/^3\./);
    expect(Object.keys(document.paths).length).toBeGreaterThan(100);
    await page.getByRole('button', { name: /^Copy/ }).first().click();
    await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toMatch(/^https:\/\/.+\/api\/mcp$/);
    await press(page, 'Docs');
    await expect(page).toHaveURL(/\/tools\/json-studio\?api=1/);
    await expect(page.getByText(/\/api\/v1\/tools\//).first()).toBeVisible();
    await section(page, 'api');
    await press(page, 'Set it up');
    await expect(page).toHaveURL(/\/mcp$/);
    await section(page, 'api');
    await press(page, 'See the tools');
    await expect(page).toHaveURL(/\/mcp\?view=tools/);
    await section(page, 'api');
    await press(page, 'New key');
    await expect(page).toHaveURL(/\/settings\/keys/);
    await expect(page.getByRole('button', { name: 'Email me a key' })).toBeVisible();
});

test('About, Storage and Data and privacy: links open real pages', async ({ page, request }) => {
    await section(page, 'about');
    const links = await page
        .locator('a[href]')
        .evaluateAll((all) => all.map((link) => link.getAttribute('href') ?? ''));
    for (const address of [
        'https://www.supportkori.com/montasim',
        'https://montasim.dev/projects/devtools/contact',
        'https://github.com/montasim/devtools',
        '/legal',
        '/legal?document=terms',
        '/settings/licences',
    ])
        expect(links).toContain(address);
    for (const path of ['/legal', '/legal?document=terms', '/settings/licences'])
        expect((await request.get(path)).status(), path).toBe(200);
    await section(page, 'storage');
    await press(page, 'Manage');
    await expect(page).toHaveURL(/section=models/);
    await section(page, 'data');
    await press(page, 'Open');
    await expect(page).toHaveURL(/\/library/);
});

test('Reset all settings puts back every setting and its effect', async ({ page }) => {
    await section(page, 'appear');
    await page.getByRole('radio', { name: '125%' }).click();
    await page.getByRole('radio', { name: 'Dark' }).click();
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-size', '125');
    await section(page, 'editors');
    await page.getByLabel('Font', { exact: true }).click();
    await page.getByRole('option', { name: 'Fira Code' }).click();
    await expect(root).toHaveAttribute('data-code-font', 'fira');
    await section(page, 'data');
    await press(page, 'Reset…');
    await press(page, 'Reset settings');
    await expect(root).not.toHaveAttribute('data-size', /./);
    await expect(root).not.toHaveAttribute('data-code-font', /./);
    await expect(root).toHaveAttribute('data-theme', 'light');
});

test('Restore default and History put settings back, with their times', async ({ page }) => {
    const root = page.locator('html');
    const history = page.getByRole('button', { name: 'History', exact: true });
    await section(page, 'appear');
    await expect(page.getByRole('button', { name: 'Restore defaults' })).toBeDisabled();
    await history.click();
    await expect(page.getByRole('menu')).toContainText('Nothing yet');
    await page.keyboard.press('Escape');
    await page.getByRole('radio', { name: 'Serif' }).click();
    await page.getByRole('radio', { name: '125%' }).click();
    await press(page, 'Restore default for Interface size');
    await expect(root).not.toHaveAttribute('data-size', /./);
    await expect(root).toHaveAttribute('data-app-font', 'serif');
    await section(page, 'keys');
    await press(page, 'Change Open the guide');
    await page.keyboard.press('g');
    await press(page, 'Save');
    await page.reload();
    await page.waitForLoadState('networkidle');
    await history.click();
    const items = page.getByRole('menuitem');
    await expect(items).toHaveCount(4);
    await expect(items.nth(0)).toContainText('Open the guide');
    await expect(items.nth(0)).toContainText('Default → G');
    await expect(items.nth(1)).toContainText('125% → 100%');
    await expect(items.nth(3)).toContainText('Inter → Serif');
    await expect(items.nth(3)).toContainText(/\d\d:\d\d/);
    await items.nth(3).click();
    await expect(root).not.toHaveAttribute('data-app-font', /./);
    await history.click();
    await expect(items.nth(0)).toContainText('Serif → Inter');
    await items.nth(1).click();
    await expect(page.getByRole('button', { name: 'Restore defaults' })).toBeDisabled();
});

test('Restore defaults keeps what was typed in the tools', async ({ page }) => {
    await openTool(page, 'sort-lines');
    const input = main(page).getByRole('textbox', { name: 'Input' }).first();
    await input.fill('pear\napple');
    await section(page, 'appear');
    await page.getByRole('radio', { name: 'Dark' }).click();
    await page.getByRole('radio', { name: 'Compact' }).click();
    await press(page, 'Restore defaults');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Restore defaults' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).not.toHaveAttribute('data-density', /./);
    await openTool(page, 'sort-lines');
    await expect(input).toHaveValue('pear\napple');
});

test('A changed shortcut works in tools, refuses a used key, and resets', async ({ page }) => {
    await section(page, 'keys');
    await press(page, 'Change Open the guide');
    await page.keyboard.press('d');
    await expect(page.getByText(/already used by Download/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await page.keyboard.press('g');
    await press(page, 'Save');
    await openTool(page, 'sort-lines');
    await expect(main(page)).toBeVisible();
    await page.locator('body').press('h');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('body').press('g');
    await expect(page.getByRole('dialog')).toContainText('Guide');
    await section(page, 'keys');
    await press(page, 'Reset all');
    await press(page, 'Reset');
    await openTool(page, 'sort-lines');
    await page.locator('body').press('h');
    await expect(page.getByRole('dialog')).toContainText('Guide');
});

test('Settings search finds a setting in any section', async ({ page }) => {
    await section(page, 'general');
    await page.getByRole('searchbox', { name: 'Search settings' }).fill('contrast');
    await page.getByRole('radio', { name: 'More' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more');
});
