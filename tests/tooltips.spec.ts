import { expect, test } from '@playwright/test';

import { openTool, stubBrowser } from './support';

test('icon buttons share the sidebar tooltip', async ({ page }) => {
    test.setTimeout(120_000);
    await stubBrowser(page);
    await openTool(page, 'emoji');
    const tip = page.locator('[data-slot=tooltip-content]');

    await page.getByRole('button', { name: 'Hide the side panel' }).hover();
    await expect(tip).toHaveText(/Hide the side panel/);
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
    await page.getByRole('button', { name: 'Add to Favourites' }).hover();
    await expect(tip).toHaveText(/Favourites/);

    await page.getByRole('button', { name: 'History' }).click();
    await expect(
        page.locator('[role=menu], [role=dialog], [data-slot=popover-content]').first(),
    ).toBeVisible();
});
