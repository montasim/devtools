import { expect, test, type Page } from '@playwright/test';

import { inputFields, main, openTool, stubBrowser } from './support';

const ORIGINAL = 'alpha\nbeta gamma\ncommon\nold line\nend';
const CHANGED = 'alpha\nbeta delta\ncommon\nnew line\nextra\nend';

const JSON_PAIR = [
    '{"name":"Ana","age":30,"city":"Oslo","end":true}',
    '{"name":"Ben","age":30,"city":"Rome","end":true,"extra":1}',
];

type Tool = { id: string; texts: string[] };

const TOOLS: Tool[] = [
    { id: 'text-diff', texts: [ORIGINAL, CHANGED] },
    { id: 'markdown-diff', texts: [ORIGINAL, CHANGED] },
    { id: 'json-diff', texts: JSON_PAIR },
];

const view = (page: Page) => main(page).locator('[data-slot=diff-view]');

async function fill(page: Page, { texts }: Tool) {
    for (const [at, text] of texts.entries()) {
        const field = inputFields(page).nth(at);
        await field.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Delete');
        await page.keyboard.insertText(text);
    }
    await expect(view(page)).toBeVisible();
}

async function open(page: Page, tool: Tool) {
    await stubBrowser(page);
    await openTool(page, tool.id);
    await fill(page, tool);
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
            await open(page, tool);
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
            if (tool.id !== 'json-diff') {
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
            await open(page, tool);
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
            await open(page, tool);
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
            await open(page, tool);
            await sideBySide(page);
            await page.reload();
            await expect(view(page).locator('[data-layout=side]')).toBeVisible();
            await expect(view(page).getByRole('radio', { name: 'Side by side' })).toHaveAttribute(
                'data-state',
                'on',
            );
        });

        test('only Full screen enlarges the changes', async ({ page }) => {
            await open(page, tool);
            await expect(view(page).getByRole('button', { name: /inputs$/ })).toHaveCount(0);
            await expect(view(page).getByRole('button', { name: 'Full screen' })).toBeVisible();
        });
    });

test('unified JSON marks the old value red and the new value green', async ({ page }) => {
    await open(page, { id: 'json-diff', texts: ['{"a":1}', '{"a":2}'] });
    const line = view(page).locator('[data-layout=unified] [data-line]');
    await expect(line).toContainText('~ $.a: 1 → 2');
    const marks = line.locator('mark');
    await expect(marks).toHaveText(['1', '2']);
    await expect(marks.nth(0)).toHaveClass(/text-destructive/);
    await expect(marks.nth(1)).toHaveClass(/text-primary-text/);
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
