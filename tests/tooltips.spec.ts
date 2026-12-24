import { expect, test } from '@playwright/test';

import { openTool, stubBrowser } from './support';

test('icon buttons share the sidebar tooltip', async ({ page }) => {
    test.setTimeout(120_000);
    await stubBrowser(page);
    await openTool(page, 'emoji');
    const tip = page.locator('[data-slot=tooltip-content]');

    await expect(async () => {
        await page.mouse.move(0, 0);
        await page.getByRole('button', { name: 'Hide the side panel' }).hover();
        await expect(tip).toHaveText(/Hide the side panel/, { timeout: 2000 });
    }).toPass();
    expect(
        await page.getByRole('button', { name: 'Hide the side panel' }).getAttribute('title'),
    ).toBeNull();

    await page.mouse.move(700, 500);
    await page.getByRole('button', { name: 'Collapse the sidebar' }).click();
    await page.mouse.move(700, 500);
    await page.getByRole('button', { name: 'Expand the sidebar' }).hover();
    await expect(tip).toHaveText(/Expand the sidebar/);
    await page.getByRole('button', { name: 'Expand the sidebar' }).click();

    await page.mouse.move(700, 500);
    await page.getByRole('button', { name: 'Add to Favorites' }).hover();
    await expect(tip).toHaveText(/Favorites/);

    await page.getByRole('button', { name: 'History' }).click();
    await expect(
        page.locator('[role=menu], [role=dialog], [data-slot=popover-content]').first(),
    ).toBeVisible();
});
