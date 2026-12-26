import { expect, test, type Page } from '@playwright/test';

const reduced = (page: Page) =>
    page.addInitScript(() =>
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({ state: { changes: { 'Appearance: Motion': 'Reduced' } }, version: 0 }),
        ),
    );
const starting = (page: Page) =>
    page.evaluate(() => document.documentElement.dataset.starting ?? 'no');
const ready = async (page: Page) => {
    await page.waitForLoadState('networkidle');
    await expect.poll(() => starting(page)).toBe('no');
    await page.waitForTimeout(1500);
};
const stages = (page: Page, label: string, open: boolean) =>
    page.evaluate(
        async ([name, wanted]) => {
            [...document.querySelectorAll<HTMLElement>('nav button')]
                .find((button) => new RegExp(name).test(button.textContent.trim()))
                ?.click();
            const seen: number[] = [];
            const from = performance.now();
            while (performance.now() - from < 2500) {
                const box = document.querySelector('nav [data-slot=expand][data-moved]');
                seen.push(box ? Math.round(box.getBoundingClientRect().height) : 0);
                await new Promise(requestAnimationFrame);
            }
            const last = seen.at(-1) ?? 0;
            return { between: new Set(seen).size, last, right: wanted ? last > 100 : last === 0 };
        },
        [label, open] as const,
    );

test('The logo opens every page load, not every page change, and always leaves', async ({
    page,
}) => {
    await page.goto('/', { waitUntil: 'commit' });
    const screen = page.locator('[data-slot=start-screen]');
    await expect(screen).toBeVisible();
    expect(await screen.evaluate((box) => getComputedStyle(box).pointerEvents)).toBe('none');
    await expect(screen).toBeHidden({ timeout: 8000 });
    await ready(page);
    await page.reload({ waitUntil: 'commit' });
    await expect(screen).toBeVisible();
    await expect(screen).toBeHidden({ timeout: 8000 });
    await ready(page);
    await page.getByRole('button', { name: 'Library', exact: true }).first().click();
    await page.waitForURL('**/library');
    expect(await starting(page)).toBe('no');
});

test('Without scripts the page is readable and the logo screen never covers it', async ({
    browser,
}) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('[data-slot=start-screen]')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await context.close();
});

test('Lists open and close step by step, and leave nothing behind', async ({ page }) => {
    await page.goto('/browse/images');
    await ready(page);
    const opened = await stages(page, '^\\d+ more$', true);
    expect(opened.right).toBe(true);
    expect(opened.between).toBeGreaterThan(3);
    const closed = await stages(page, '^Show fewer$', false);
    expect(closed.right).toBe(true);
    expect(closed.between).toBeGreaterThan(3);
    await expect(page.locator('nav [data-slot=expand][data-moved]')).toHaveCount(0);
});

test('Dialogs and notices animate out, then are gone', async ({ page }) => {
    await page.goto('/tools/password-generator');
    await ready(page);
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const dialog = page.locator('[data-pop=center]');
    expect(await dialog.evaluate((box) => getComputedStyle(box).animationName)).toBe('dialog-in');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('main').click({ button: 'right', position: { x: 300, y: 600 } });
    await page.getByRole('menuitem', { name: /Copy the tool/ }).click();
    await page.locator('[data-pop=toast]').getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.locator('[data-pop=toast], [data-leaving]')).toHaveCount(0);
});

test('Every section of Home is fully shown once it is on screen', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const faint = await page.evaluate(async () => {
        const missed: string[] = [];
        for (const box of document.querySelectorAll('[data-slot=home-column] > *')) {
            box.scrollIntoView({ block: 'center', behavior: 'instant' });
            for (let tries = 0; tries < 30 && getComputedStyle(box).opacity !== '1'; tries++)
                await new Promise((done) => setTimeout(done, 100));
            if (getComputedStyle(box).opacity !== '1') missed.push(box.textContent.slice(0, 40));
        }
        return missed;
    });
    expect(faint).toEqual([]);
});

test('Reduced motion shows no logo screen and opens lists at once', async ({ page }) => {
    await reduced(page);
    await page.goto('/browse/images');
    expect(await starting(page)).toBe('no');
    await ready(page);
    const opened = await stages(page, '^\\d+ more$', true);
    expect(opened.right).toBe(true);
    expect(opened.between).toBeLessThanOrEqual(2);
});

test('Choosing another tool shows its skeleton, never the logo', async ({ page }) => {
    await page.goto('/tools/password-generator');
    await ready(page);
    for (const name of ['PIN generator', 'JWT decoder']) {
        const seen = await page.evaluate(async (wanted) => {
            const from = performance.now();
            const found = { logo: false, skeleton: false };
            [...document.querySelectorAll<HTMLElement>('nav button')]
                .find((button) => button.textContent.trim() === wanted)
                ?.click();
            while (performance.now() - from < 2500) {
                await new Promise(requestAnimationFrame);
                found.logo ||= document.documentElement.dataset.starting !== undefined;
                found.skeleton ||= Boolean(document.querySelector('[data-restoring]'));
            }
            return found;
        }, name);
        expect(seen).toEqual({ logo: false, skeleton: true });
        await expect(page.locator('[data-restoring]')).toHaveCount(0);
        await expect(page.locator('[data-slot=task-title]')).toHaveText(name);
    }
});

const streamMoves = (page: Page) =>
    page.locator('[data-slot=hero-stream]').evaluate(async (node) => {
        const canvas = node as HTMLCanvasElement;
        const before = canvas.toDataURL();
        await new Promise((done) => setTimeout(done, 700));
        return canvas.toDataURL() !== before;
    });
const inked = (page: Page) =>
    page.locator('[data-slot=hero-stream]').evaluate((node) => {
        const canvas = node as HTMLCanvasElement;
        const pixels = canvas
            .getContext('2d')
            ?.getImageData(0, 0, canvas.width, canvas.height).data;
        return pixels ? pixels.filter((value, at) => at % 4 === 3 && value > 120).length : 0;
    });

for (const width of [375, 1440])
    test(`Home’s stream moves at ${width}px, and rests while results show or it is off screen`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/');
        await ready(page);
        const canvas = page.locator('[data-slot=hero-stream]');
        await expect(canvas).toHaveCSS('opacity', '1');
        expect(await streamMoves(page)).toBe(true);
        const search = page.getByRole('combobox', { name: 'Search tools', exact: true });
        await search.fill('merge');
        await expect(canvas).toHaveCSS('opacity', '0');
        await page.waitForTimeout(400);
        expect(await streamMoves(page)).toBe(false);
        await search.fill('');
        await expect(canvas).toHaveCSS('opacity', '1');
        await expect.poll(() => streamMoves(page)).toBe(true);
        await page.locator('footer').scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        expect(await streamMoves(page)).toBe(false);
    });

test('Reduced motion shows Home’s stream as a still picture', async ({ page }) => {
    await reduced(page);
    await page.goto('/');
    await ready(page);
    await expect(page.locator('[data-slot=hero-stream]')).toHaveCSS('opacity', '1');
    expect(await inked(page)).toBeGreaterThan(500);
    expect(await streamMoves(page)).toBe(false);
});
