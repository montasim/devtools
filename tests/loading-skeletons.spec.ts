import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const tileNames = (page: Page) =>
    page
        .locator('button[data-copy=keep]')
        .evaluateAll((nodes) => nodes.slice(0, 40).map((node) => node.textContent));

test('the emoji list shows the shapes of its own first entries until the list arrives', async ({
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
    const first = skeleton.getByText('Grinning face', { exact: true }).first();
    await expect(first).toBeVisible();
    await expect(first).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    await expect(skeleton.locator('[data-early]')).toHaveAttribute('inert', '');
    const names = await tileNames(page);
    const box = async (selector: string) =>
        page
            .locator(selector)
            .first()
            .evaluate((node) => {
                const tile = node.closest('[class*=min-h-16]') ?? node;
                const rect = tile.getBoundingClientRect();
                return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
            });
    const before = await box('button[data-copy=keep]');
    await expect(skeleton).toHaveCount(0, { timeout: 30_000 });
    expect(await box('button[data-copy=keep]')).toEqual(before);
    expect((await tileNames(page)).slice(0, names.length)).toEqual(names);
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

const SAMPLE = [
    'sort-lines',
    'invoice-generator',
    'merge-pdf',
    'json-to-csv',
    'loan-calculator',
    'jwt-generator',
    'chmod-calculator',
    'unicode-lookup',
    'pomodoro-timer',
    'password-generator',
    'world-clock',
    'pattern-generator',
];

const noScripts = (page: Page) =>
    page.route('**/*', (route) =>
        route.request().resourceType() === 'script' ? route.abort() : route.fallback(),
    );

const namesIn = (page: Page) =>
    page.locator('body').evaluate((frame) =>
        [...frame.querySelectorAll('label, button, h2, h3')]
            .filter((node) => node.getBoundingClientRect().y < innerHeight)
            .filter((node) => node.checkVisibility({ visibilityProperty: true }))
            .map((node) => {
                const { x, y } = node.getBoundingClientRect();
                const name = node.textContent?.trim() || node.getAttribute('aria-label') || '';
                return `${name} @${Math.round(x / 4)},${Math.round(y / 4)}`;
            })
            .sort(),
    );

test('before the app starts, each tool shows its own labels, buttons and icons in place', async ({
    page,
    browser,
}) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ javaScriptEnabled: false });
    const still = await context.newPage();
    await stubBrowser(page);
    const seen = new Set<string>();
    for (const id of SAMPLE) {
        await still.goto(`/tools/${id}`);
        await expect(still.locator('[data-restoring]')).toBeAttached();
        await expect(still.locator('[data-slot=workspace-frame] svg').first()).toBeVisible();
        const early = await namesIn(still);
        seen.add(early.join('|'));
        await page.goto(`/tools/${id}`);
        await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 30_000 });
        await expect(page.locator('[data-early]')).toHaveCount(0, { timeout: 30_000 });
        await expect.poll(() => namesIn(page), { message: id }).toEqual(early);
    }
    expect(seen.size).toBe(SAMPLE.length);
    await context.close();
});

test('a phone gets the phone layout from the first paint', async ({ browser }) => {
    const context = await browser.newContext({
        viewport: { width: 375, height: 760 },
        userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537.36',
    });
    const page = await context.newPage();
    await noScripts(page);
    await page.goto('/tools/invoice-generator');
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await context.close();
});

test('a narrow window that was open before gets its layout from the first paint', async ({
    page,
}) => {
    await page.setViewportSize({ width: 820, height: 900 });
    await page.goto('/tools/sort-lines');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 30_000 });
    const done = await namesIn(page);
    await noScripts(page);
    await page.reload();
    await expect(page.locator('[data-restoring]')).toBeAttached();
    expect(await namesIn(page)).toEqual(done);
});

const notesIn = (page: Page) =>
    page
        .locator('[data-slot=status-bar] > *')
        .evaluateAll((nodes) =>
            nodes
                .filter(
                    (node) => node.textContent && node.getAttribute('data-slot') !== 'work-note',
                )
                .map(
                    (node) => `${node.textContent} @${Math.round(node.getBoundingClientRect().x)}`,
                ),
        );

test('no word is readable and every word is a bar while a tool loads', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const id of SAMPLE) {
        await page.goto(`/tools/${id}`);
        const readable = await page.locator('[data-restoring]').evaluate((frame) => {
            const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
            const left: string[] = [];
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const box = node.parentElement;
                if (!box || !node.textContent?.trim() || box.closest('svg, script, style'))
                    continue;
                if (!box.checkVisibility({ visibilityProperty: true })) continue;
                const { color, textDecorationLine } = getComputedStyle(box);
                if (color !== 'rgba(0, 0, 0, 0)' || textDecorationLine !== 'line-through')
                    left.push(node.textContent);
            }
            return left;
        });
        expect(readable, id).toEqual([]);
    }
    await context.close();
});

test('the notes in the status bar stay in place when loading ends', async ({ page, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const still = await context.newPage();
    await stubBrowser(page);
    for (const id of ['password-generator', 'emoji', 'jwt-generator', 'cron-expression-helper']) {
        await still.goto(`/tools/${id}`);
        const early = await notesIn(still);
        expect(early.length, id).toBeGreaterThan(0);
        await page.goto(`/tools/${id}`);
        await expect(page.locator('[data-slot=work-note]')).toHaveCount(0, { timeout: 30_000 });
        await expect(page.locator('[data-restoring]')).toHaveCount(0);
        expect((await notesIn(page)).at(-1), id).toBe(early.at(-1));
    }
    await context.close();
});

test('today’s date and the clock are real from the first paint, in this time zone', async ({
    browser,
}) => {
    const context = await browser.newContext({ timezoneId: 'Pacific/Kiritimati' });
    const page = await context.newPage();
    await noScripts(page);
    await page.goto('/tools/invoice-generator');
    await page.waitForTimeout(500);
    const today = await page.evaluate(() => new Date().toLocaleDateString('en-CA'));
    await expect(page.locator('input[type=date]').first()).toHaveValue(today);
    await page.goto('/tools/world-clock');
    await expect(page.getByText(/^Kiritimati · /)).toBeVisible();
    await context.close();
});

for (const width of [420, 820])
    test(`a first visit in a ${width}px window is drawn for that width before the app starts`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await noScripts(page);
        await page.goto('/tools/invoice-generator');
        await page.waitForTimeout(500);
        await expect(page.locator('[data-slot=workspace-main]')).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute(
            'data-device',
            width < 640 ? 'phone.phone' : 'tablet.tablet',
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });

test('with saved work the page never says it is empty before the app starts', async ({ page }) => {
    await page.addInitScript(() =>
        localStorage.setItem(
            'devtools.tool-values',
            JSON.stringify({ state: { tools: { 'sort-lines': { input: 'b\na' } } }, version: 0 }),
        ),
    );
    await noScripts(page);
    await page.goto('/tools/sort-lines');
    await expect(page.locator('html[data-saved] [data-restoring]')).toBeAttached();
    await expect(page.getByRole('button', { name: 'Save' }).first()).toBeVisible();
    await expect(page.getByText(/will appear here/).first()).toBeHidden();
});

test('a tool takes no clicks until it can keep what is typed', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.(m?js|tsx?)(\?|$)|\/@/, async (route) => {
        if (route.request().resourceType() !== 'stylesheet') await held;
        await route.continue();
    });
    await page.goto('/tools/case-converter', { waitUntil: 'commit' });
    const box = page.locator('[data-slot=workspace-main] textarea').first();
    await expect(box).toHaveCSS('pointer-events', 'none');
    release();
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await box.click();
    await page.keyboard.insertText('kept');
    await expect(box).toHaveValue('kept');
});
