import { expect, test, type Page } from '@playwright/test';

import { main, openTool, stubBrowser } from './support';

test.beforeEach(({ page }) => stubBrowser(page));

const open = async (page: Page, path: string) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
};

const heading = (page: Page) => page.getByRole('heading', { level: 1 });

test('Not found and a crash show their animated scene, still under reduced motion', async ({
    page,
}) => {
    const art = page.locator('[data-art-play]');
    const running = () =>
        page.evaluate(
            () =>
                document
                    .getAnimations()
                    .filter((one) => /^art-/.test((one as CSSAnimation).animationName)).length,
        );
    await page.goto('/settings1');
    await expect(art).toContainText('/settings1');
    await expect.poll(running).toBeGreaterThan(0);
    await page.goto('/design/pages/error?state=err');
    await expect(art).toContainText('Saved');
    await expect.poll(running).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/settings1');
    await expect(art).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await running()).toBe(0);
});

test('Not found offers the page the address was meant to be', async ({ page }) => {
    for (const [path, name, target] of [
        ['/settings2', 'Settings', /\/settings(\?|$)/],
        ['/libary', 'Library', /\/library$/],
        ['/tool/merge-pdf', 'Merge PDF', /\/tools\/merge-pdf$/],
    ] as const) {
        await open(page, path);
        await expect(heading(page)).toHaveText(`Were you looking for ${name}?`);
        await page.getByRole('button', { name: `Open ${name}` }).click();
        await expect(page).toHaveURL(target);
    }
    await open(page, '/settings2');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/settings(\?|$)/);
});

test('Not found offers matching tools, search and a way back', async ({ page }) => {
    await open(page, '/library');
    await open(page, '/tools/jsno');
    await expect(page.getByText('Tools that match the address')).toBeVisible();
    const cards = page.locator('main section').getByRole('button', { name: /JSON/ });
    await expect(cards).toHaveCount(3);
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await open(page, '/tools/jsno');
    await cards.first().click();
    await expect(page).toHaveURL(/\/tools\/json/);
});

test('A crashed tool can be started fresh, copied and reported', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openTool(page, 'sort-lines');
    await main(page).getByRole('textbox', { name: 'Input' }).first().fill('pear\napple');
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('devtools.tool-values') ?? ''))
        .toContain('pear');
    await open(page, '/design/pages/error?state=err');
    await expect(heading(page)).toHaveText('JSON studio stopped working');
    await page.locator('summary').click();
    await page.getByRole('button', { name: 'Copy details' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('RangeError');
    await page.evaluate(() => {
        window.open = (url) => {
            document.title = String(url);
            return null;
        };
    });
    await page.getByRole('button', { name: 'Report it on GitHub' }).click();
    await expect(page).toHaveTitle(/issues\/new\?title=JSON%20studio.*RangeError/);
    await page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('devtools.tool-values') ?? '{}');
        saved.state.tools['json-studio'] = { input: 'broken' };
        localStorage.setItem('devtools.tool-values', JSON.stringify(saved));
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Start this tool fresh' }).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('devtools.tool-values') ?? ''))
        .not.toContain('broken');
    expect(await page.evaluate(() => localStorage.getItem('devtools.tool-values'))).toContain(
        'pear',
    );
});
