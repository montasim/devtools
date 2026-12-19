import { expect, test, type Page } from '@playwright/test';

import { inputFields, main, openTool, stubBrowser } from './support';

const ORIGINAL = 'alpha\nbeta gamma\ncommon\nold line\nend';
const CHANGED = 'alpha\nbeta delta\ncommon\nnew line\nextra\nend';

const TOOLS = [
    { id: 'text-diff', inputs: true },
    { id: 'markdown-diff', inputs: true },
    { id: 'json-diff', inputs: false },
    { id: 'file-compare', inputs: false },
];

const view = (page: Page) => main(page).locator('[data-slot=diff-view]');

async function open(page: Page, id: string, inputs: boolean) {
    await stubBrowser(page);
    await openTool(page, id);
    if (!inputs) return;
    for (const [at, text] of [ORIGINAL, CHANGED].entries()) {
        const field = inputFields(page).nth(at);
        await field.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Delete');
        await page.keyboard.insertText(text);
    }
    await expect(view(page)).toBeVisible();
}

async function sideBySide(page: Page) {
    await view(page).getByRole('radio', { name: 'Side by side' }).click();
    await expect(view(page).locator('[data-layout=side]')).toBeVisible();
}

for (const tool of TOOLS)
    test.describe(tool.id, () => {
        test('side by side keeps removed lines left, added lines right, rows aligned', async ({
            page,
        }) => {
            await open(page, tool.id, tool.inputs);
            await sideBySide(page);
            const side = view(page).locator('[data-layout=side]');
            await expect(side.locator('[data-side=left][data-kind=added]')).toHaveCount(0);
            await expect(side.locator('[data-side=right][data-kind=removed]')).toHaveCount(0);
            expect(
                await side
                    .locator('[data-side=left]:is([data-kind=removed],[data-kind=changed])')
                    .count(),
            ).toBeGreaterThan(0);
            expect(
                await side
                    .locator('[data-side=right]:is([data-kind=added],[data-kind=changed])')
                    .count(),
            ).toBeGreaterThan(0);
            const pair = side.locator('[data-row]:has([data-kind=changed])').first();
            const left = await pair.locator('[data-side=left]').boundingBox();
            const right = await pair.locator('[data-side=right]').boundingBox();
            expect(left && right && Math.abs(left.y - right.y)).toBe(0);
            expect(left && right && right.x > left.x).toBe(true);
            if (tool.inputs) {
                const extra = side.locator('[data-row]', { hasText: 'extra' });
                await expect(extra.locator('[data-side=left]')).toHaveAttribute(
                    'data-kind',
                    'empty',
                );
                await expect(extra.locator('[data-side=right]')).toHaveAttribute(
                    'data-kind',
                    'added',
                );
            }
        });

        test('next and previous change move through the changes', async ({ page }) => {
            await open(page, tool.id, tool.inputs);
            const next = view(page).getByRole('button', { name: 'Next change' });
            await next.click();
            await expect(view(page)).toContainText(/Change 1 of \d+/);
            await page.keyboard.press('n');
            await expect(view(page)).toContainText(/Change 2 of \d+/);
            await page.keyboard.press('Shift+N');
            await expect(view(page)).toContainText(/Change 1 of \d+/);
            await expect(view(page).locator('[data-change="0"]')).toHaveClass(/outline-primary/);
        });

        test('full screen fills the window and Esc closes it', async ({ page }) => {
            await open(page, tool.id, tool.inputs);
            const button = view(page).getByRole('button', { name: 'Full screen' });
            await button.click();
            const overlay = page.locator('[data-slot=diff-full-screen]');
            await expect(overlay).toBeVisible();
            const box = await overlay.boundingBox();
            const size = page.viewportSize();
            expect(box && size && [box.x, box.y, box.width, box.height]).toEqual([
                0,
                0,
                size?.width,
                size?.height,
            ]);
            expect(await overlay.evaluate((node) => node.contains(document.activeElement))).toBe(
                true,
            );
            await overlay.getByRole('radio', { name: 'Side by side' }).click();
            await expect(overlay.locator('[data-layout=side]')).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(overlay).toBeHidden();
            await expect(button).toBeFocused();
        });

        test('the layout survives a reload', async ({ page }) => {
            await open(page, tool.id, tool.inputs);
            await sideBySide(page);
            if (tool.inputs)
                await view(page).getByRole('button', { name: 'Hide the inputs' }).click();
            await page.reload();
            await expect(view(page).locator('[data-layout=side]')).toBeVisible();
            await expect(view(page).getByRole('radio', { name: 'Side by side' })).toHaveAttribute(
                'data-state',
                'on',
            );
            if (tool.inputs) await expect(inputFields(page)).toHaveCount(0);
        });

        if (tool.inputs)
            test('hiding the inputs gives the changes the full height', async ({ page }) => {
                await open(page, tool.id, tool.inputs);
                const before = (await view(page).boundingBox())?.height ?? 0;
                await view(page).getByRole('button', { name: 'Hide the inputs' }).click();
                await expect(inputFields(page)).toHaveCount(0);
                const hidden = (await view(page).boundingBox())?.height ?? 0;
                expect(hidden).toBeGreaterThan(before * 1.5);
                await view(page).getByRole('button', { name: 'Show the inputs' }).click();
                await expect(inputFields(page)).toHaveCount(2);
                expect(
                    Math.abs(((await view(page).boundingBox())?.height ?? 0) - before),
                ).toBeLessThan(2);
            });
    });

test('phones stack the inputs and the changes', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await stubBrowser(page);
    await openTool(page, 'text-diff');
    for (const [at, text] of [ORIGINAL, CHANGED].entries()) {
        await main(page)
            .getByRole('radio', { name: at ? 'Changed' : 'Original' })
            .click();
        await inputFields(page).first().click();
        await page.keyboard.insertText(text);
    }
    await main(page).getByRole('radio', { name: 'Changes' }).click();
    await sideBySide(page);
    const width = await main(page).evaluate((node) => node.scrollWidth - node.clientWidth);
    expect(width).toBeLessThanOrEqual(0);
});
