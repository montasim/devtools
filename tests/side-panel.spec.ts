import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const PANEL_TOOLS = [
    'invoice-generator',
    'font-pairing',
    'contrast-checker',
    'gradient-generator',
    'barcode-generator',
    'csv-studio',
    'csv-viewer',
    'csv-to-parquet',
    'markdown-editor',
    'text-redactor',
    'tone-generator',
    'password-generator',
    'http-client',
    'mortgage-calculator',
];
const TOOLBAR_TOOLS = ['hash-generator', 'word-counter', 'markdown-to-html'];
const PARTS = 3;

const toolbar = (page: Page) => page.locator('[data-slot=options-strip]');
const frame = (page: Page) => page.locator('[data-slot=inspector-frame]');

async function open(page: Page, id: string, width: number) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/tools/${id}`);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

for (let part = 0; part < PARTS; part += 1)
    test(`the side panel holds the toolbar and lines up with the divider, part ${part + 1}`, async ({
        page,
    }) => {
        test.setTimeout(120_000);
        for (const id of PANEL_TOOLS.filter((_, index) => index % PARTS === part)) {
            await open(page, id, 1440);
            await expect.soft(toolbar(page), id).toHaveCount(0);
            await expect(frame(page), id).toBeVisible();
            await expect(page.locator('[data-slot=tool-page-scroll]'), id).toBeAttached();
            const gap = await page.evaluate(() => {
                const left = (selector: string) =>
                    document.querySelector(selector)?.getBoundingClientRect().left ?? NaN;
                return Math.abs(
                    left('[data-slot=inspector-frame]') -
                        left('[data-slot=task-bar] [data-slot=bar-divider]'),
                );
            });
            expect.soft(gap, `${id} panel edge to divider`).toBeLessThan(0.5);
        }
    });

test('the page and a long panel show their scrollbars without moving the content', async ({
    page,
}) => {
    await open(page, 'invoice-generator', 1912);
    await expect(page.getByText('Or your own form')).toBeVisible();
    const look = await page.evaluate(() => {
        const of = (selector: string) => {
            const node = document.querySelector<HTMLElement>(selector);
            if (!node) throw new Error(`no ${selector}`);
            const style = getComputedStyle(node);
            return {
                bar: node.offsetWidth - node.clientWidth,
                color: style.scrollbarColor,
                mask: style.maskImage,
                right: node.getBoundingClientRect().right,
            };
        };
        return {
            page: of('[data-slot=tool-page-scroll]'),
            panel: of('[data-slot=inspector]'),
            field: of('[data-slot=inspector] [data-slot=select-trigger]'),
            download: of('[data-slot=bar-actions]'),
        };
    });
    for (const one of [look.page, look.panel]) {
        expect(one.bar).toBeGreaterThan(0);
        expect(one.color).not.toMatch(/^(transparent|rgba\(0, 0, 0, 0\)) /);
    }
    expect(look.panel.mask, 'nothing at the bottom of the panel looks faded').toBe('none');
    expect(Math.abs(look.field.right - look.download.right)).toBeLessThanOrEqual(1);
});

test('tools with only a toolbar keep it', async ({ page }) => {
    test.setTimeout(90_000);
    for (const id of TOOLBAR_TOOLS) {
        await open(page, id, 1440);
        await expect.soft(toolbar(page), id).toBeVisible();
        await expect.soft(frame(page), id).toHaveCount(0);
    }
});

test('on a tablet the panel sits beside the work, and a phone keeps the sheet', async ({
    page,
}) => {
    await open(page, 'contrast-checker', 820);
    await expect(frame(page).getByText('Swap colors')).toBeVisible();
    const workRight = await page
        .locator('[data-slot=workspace-main]')
        .evaluate((node) => node.getBoundingClientRect().right);
    const panelLeft = await frame(page).evaluate((node) => node.getBoundingClientRect().left);
    expect(workRight, 'the panel covers no work').toBeLessThanOrEqual(panelLeft + 1);
    await page.getByRole('button', { name: 'Hide the side panel' }).first().click();
    await expect(frame(page).getByText('Swap colors')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show the side panel' })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(page.getByRole('button', { name: 'Swap colors' })).toBeVisible();
});
