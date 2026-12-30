import { expect, test } from '@playwright/test';

import { openTool, stubBrowser, taskButton } from './support';

const TOOLS = [
    'lorem-ipsum',
    'password-generator',
    'uuid-generator',
    'chart-generator',
    'qr-code-generator',
    'loan-calculator',
    'mock-data-generator',
    'gradient-generator',
];

test.beforeEach(({ page }) => stubBrowser(page));

for (const width of [1440, 390])
    for (const id of TOOLS)
        test(`${id} at ${width}px: Download opens its menu and saves only from it`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 860 });
            let saved = 0;
            page.on('download', () => (saved += 1));
            await openTool(page, id);
            const button = taskButton(page, 'Download');
            await expect(button).toBeVisible();
            await expect(taskButton(page, 'Download options')).toHaveCount(0);
            test.skip(await button.isDisabled(), 'starts empty');
            await button.click();
            const items = page.getByRole('menuitem');
            await expect(items.first()).toBeVisible();
            expect(saved).toBe(0);
            const file = page.waitForEvent('download');
            await items.first().click();
            expect((await file).suggestedFilename()).toMatch(/\.\w+$/);
        });
