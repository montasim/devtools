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
    await expect(skeleton).toHaveCount(0, { timeout: 15_000 });
    expect(await box('button[data-copy=keep]')).toEqual(before);
});
