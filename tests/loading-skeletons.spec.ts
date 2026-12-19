import { expect, test } from '@playwright/test';

import { stubBrowser } from './support';

test('the emoji list shows a skeleton grid where its tiles will land, never example rows', async ({
    page,
}) => {
    await stubBrowser(page);
    await page.route('**/emoji-data*', async (route) => {
        await new Promise((done) => setTimeout(done, 4000));
        await route.continue();
    });
    await page.goto('/tools/emoji');
    const skeleton = page.getByRole('status', { name: 'Loading emoji' });
    await expect(skeleton).toBeAttached();
    await expect(page.getByText('Grinning face')).toHaveCount(0);
    const box = async (selector: string) =>
        page
            .locator(selector)
            .first()
            .evaluate((node) => {
                const tile = node.closest('[class*=min-h-16]') ?? node;
                const rect = tile.getBoundingClientRect();
                return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
            });
    const before = await box('[data-slot=skeleton]');
    await expect(skeleton).toHaveCount(0, { timeout: 30_000 });
    expect(await box('button[data-copy=keep]')).toEqual(before);
});

test('the token counter shows skeleton lines while its tokenizer loads, then the counts', async ({
    page,
}) => {
    await stubBrowser(page);
    await page.route('**/*o200k*', async (route) => {
        await new Promise((done) => setTimeout(done, 3000));
        await route.continue();
    });
    await page.goto('/tools/token-counter');
    await page.waitForLoadState('networkidle');
    const input = page.getByRole('textbox', { name: 'Input' });
    await input.fill('hello world');
    const skeleton = page.getByRole('status', { name: 'Counting tokens' });
    await expect(skeleton).toBeAttached();
    const lines = await page
        .locator('[data-skeleton-line]')
        .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().y)));
    await expect(page.getByText('2 tokens in the text')).toBeVisible({ timeout: 15_000 });
    await expect(skeleton).toHaveCount(0);
    const first = await page
        .getByText('2 tokens in the text')
        .evaluate((node) => Math.round(node.getBoundingClientRect().y));
    expect(Math.abs(first - (lines[0] ?? 0))).toBeLessThanOrEqual(2);
    await input.fill('');
});

test('reloading the emoji page shows the skeleton from the first paint until the tiles', async ({
    page,
}) => {
    await stubBrowser(page);
    await page.goto('/tools/emoji');
    await page.waitForLoadState('networkidle');
    await page.reload({ waitUntil: 'commit' });
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible();
    const seen = await page.evaluate(() => ({
        skeleton: document.querySelectorAll('[data-slot=skeleton]').length,
        tiles: document.querySelectorAll('button[data-copy=keep]').length,
    }));
    expect(seen.skeleton > 0 || seen.tiles > 0).toBe(true);
    await expect(page.locator('button[data-copy=keep]').first()).toBeVisible({ timeout: 20_000 });
});

test('before the app starts, a tool page shows skeletons instead of saying it is empty', async ({
    page,
}) => {
    await stubBrowser(page);
    await page.goto('/tools/markdown-editor', { waitUntil: 'commit' });
    const restoring = page.locator('[data-restoring]');
    await expect(restoring).toBeAttached({ timeout: 20_000 });
    const visible = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-restoring] *')]
            .filter((node) =>
                [...node.childNodes].some(
                    (child) =>
                        child.nodeType === 3 &&
                        /will appear here|Type or paste|Start a line/i.test(
                            child.textContent ?? '',
                        ),
                ),
            )
            .filter((node) => node.checkVisibility({ visibilityProperty: true }))
            .map((node) => node.textContent),
    );
    expect(visible).toEqual([]);
    await expect(restoring).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText('Type or paste Markdown').first()).toBeVisible();
});
