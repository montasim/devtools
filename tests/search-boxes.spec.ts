import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

test.beforeEach(({ page }) => stubBrowser(page));

const open = async (page: Page, path: string) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
};

const results = (page: Page) => page.locator('[data-slot=search-box-results]');

test('The sidebar search works in place', async ({ page }) => {
    await open(page, '/library');
    const box = page.getByRole('combobox', { name: 'Search everything' });
    await box.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await box.pressSequentially('merge pdf');
    await expect(results(page)).toContainText('Merge PDF');
    await expect(page.locator('[data-slot=dialog-content]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(box).toHaveValue('');
    await expect(results(page)).toHaveCount(0);
    await box.pressSequentially('merge pdf');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tools\/merge-pdf$/);
    await expect(results(page)).toHaveCount(0);
});

test('The results are one list with one scroll', async ({ page }) => {
    for (const [path, name] of [
        ['/library', 'Search everything'],
        ['/', 'Search tools'],
    ] as const) {
        await open(page, path);
        const box = page.getByRole('combobox', { name, exact: true });
        await box.fill('image analyzer');
        const list = page.getByRole('listbox', { name: 'Suggestions' });
        await expect(list.getByRole('option').last()).toHaveAccessibleName(/AI workspace/);
        await expect(list.locator('[cmdk-group-heading]')).toHaveText([/^Tools · \d+$/]);
        const inner = await list.evaluate(
            (node) =>
                [...node.querySelectorAll('*')].filter((part) =>
                    ['auto', 'scroll'].includes(getComputedStyle(part).overflowY),
                ).length,
        );
        expect(inner, path).toBe(0);
        await page.keyboard.press('ArrowUp');
        await expect(list.getByRole('option').last()).toBeInViewport();
    }
});

test('Clicking a result opens it, and clicking away closes the list', async ({ page }) => {
    await open(page, '/library');
    const box = page.getByRole('combobox', { name: 'Search everything' });
    await box.fill('sort lines');
    await expect(results(page)).toBeVisible();
    await page.getByRole('heading', { level: 1 }).or(page.locator('main')).first().click();
    await expect(results(page)).toHaveCount(0);
    await box.click();
    await results(page).getByText('Sort lines', { exact: true }).click();
    await expect(page).toHaveURL(/\/tools\/sort-lines$/);
});

test('The 404 search works in place and ⌘K goes to it', async ({ page }) => {
    await open(page, '/tools/jsno');
    const box = page.getByRole('combobox', { name: 'Search tools and pages' });
    await expect(async () => {
        await page.keyboard.press('Control+k');
        await expect(box).toBeFocused({ timeout: 1000 });
    }).toPass();
    await expect(page.locator('[data-slot=dialog-content]')).toHaveCount(0);
    await page.keyboard.type('settings');
    await results(page).getByText('Settings', { exact: true }).click();
    await expect(page).toHaveURL(/\/settings/);
});

test('⌘K opens the dialog only where no search box shows', async ({ page }) => {
    await open(page, '/library');
    await expect(async () => {
        await page.keyboard.press('Control+k');
        await expect(page.getByRole('combobox', { name: 'Search everything' })).toBeFocused({
            timeout: 1000,
        });
    }).toPass();
    await page.keyboard.press('Escape');
    await page.keyboard.press('[');
    await expect(page.getByRole('combobox', { name: 'Search everything' })).toHaveCount(0);
    await page.keyboard.press('Control+k');
    await expect(page.locator('[data-slot=dialog-content]')).toBeVisible();
});

test('Text typed before the page is ready is kept', async ({ page }) => {
    await page.goto('/tools/jsno', { waitUntil: 'commit' });
    const box = page.getByRole('combobox', { name: 'Search tools and pages' });
    await box.pressSequentially('merge pdf');
    await expect(results(page)).toContainText('Merge PDF');
    await expect(box).toHaveValue('merge pdf');
});

test('On a phone the top search works in place', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await open(page, '/library');
    const box = page.getByRole('combobox', { name: 'Search tools and pages' });
    await box.fill('qr code');
    await expect(results(page)).toBeVisible();
    const edges = await results(page).evaluate((box) => {
        const { left, right } = box.getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
    });
    expect(edges).toBe(true);
    await results(page).getByRole('option').first().click();
    await expect(page).toHaveURL(/\/tools\//);
});

test('Every search box has a microphone', async ({ page }) => {
    for (const path of [
        '/',
        '/library',
        '/games',
        '/reference',
        '/reference/free-hosting',
        '/mcp',
        '/browse/images',
        '/settings?section=general',
        '/settings?section=keys',
        '/settings/licences',
        '/settings1',
        '/tools/har-viewer',
        '/tools/bangla-font-gallery',
    ]) {
        await open(page, path);
        const missing = await page.evaluate(() =>
            [
                ...document.querySelectorAll<HTMLInputElement>(
                    'input[type=search],input[data-slot=search-box],input[data-slot=command-search]',
                ),
            ]
                .filter((input) => input.offsetWidth > 0)
                .filter((input) => {
                    const box = input.parentElement;
                    return !box?.querySelector('button[aria-label*="voice" i]');
                })
                .map((input) => input.getAttribute('aria-label') ?? input.placeholder),
        );
        expect(missing, path).toEqual([]);
    }
});
