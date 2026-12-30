import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

type Catalog = {
    groups: {
        id: string;
        related?: string[];
        sections: { pageType: string; tools: { id: string; name: string }[] }[];
    }[];
};

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as Catalog;
const business = catalog.groups.find((group) => group.id === 'business');
const documents = (business?.sections ?? [])
    .filter((section) => section.pageType === 'biz-doc')
    .flatMap((section) => section.tools.map((tool) => tool.id));
const tools = [
    ...(business?.sections ?? []).flatMap((section) => section.tools.map((tool) => tool.id)),
    ...(business?.related ?? []),
];

const names = new Map(
    catalog.groups.flatMap((group) =>
        group.sections.flatMap((section) =>
            section.tools.map((tool) => [tool.id, tool.name] as const),
        ),
    ),
);

const panel = (page: Page) => page.locator('[data-slot=inspector]');

const LOAD = { timeout: 45_000 };
const GROUPS = 4;

async function open(page: Page, id: string) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/tools/${id}`);
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible(LOAD);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, LOAD);
}

async function move(page: Page, id: string) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate((path) => history.pushState({}, '', path), `/tools/${id}`);
    await expect(page.locator('[data-slot=task-title]')).toHaveText(names.get(id) ?? id, LOAD);
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible(LOAD);
}

const sideways = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function checkDocument(page: Page, id: string) {
    if (id === 'resume-builder') {
        const blank = page.getByRole('button', { name: 'Start with a blank page' });
        await expect(blank).toBeVisible(LOAD);
        await expect(panel(page), 'templates come first').toHaveCount(0);
        await blank.click();
    }
    for (const width of [1440, 1200]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(panel(page), `${id} at ${width}`).toBeVisible();
        const edges = await panel(page).evaluate((aside) => {
            const fields = [...aside.querySelectorAll('[data-slot=input], textarea')].map((field) =>
                field.getBoundingClientRect(),
            );
            return {
                fields: fields.length > 0,
                right: Math.round(
                    aside.getBoundingClientRect().right -
                        Math.max(...fields.map((one) => one.right)),
                ),
                sideways: aside.scrollWidth - aside.clientWidth,
            };
        });
        expect.soft(edges, `${id} at ${width}`).toEqual({ fields: true, right: 20, sideways: 0 });
        expect.soft(await sideways(page), `${id} at ${width}`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(panel(page), `${id} on a phone`).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /^Edit/ }), `${id} on a phone`).toBeVisible();
    expect.soft(await sideways(page), `${id} on a phone`).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

for (let group = 0; group < GROUPS; group += 1)
    test(`business tools keep settings in the right panel, part ${group + 1}`, async ({ page }) => {
        test.setTimeout(180_000);
        const [first = '', ...rest] = tools.filter((_, index) => index % GROUPS === group);
        await open(page, first);
        for (const id of [first, ...rest]) {
            if (id !== first) await move(page, id);
            const strips = await page.locator('[data-slot=options-strip]').count();
            const panels = await panel(page).count();
            expect.soft(strips && panels, `${id} has a toolbar beside its panel`).toBe(0);
            if (documents.includes(id)) await checkDocument(page, id);
        }
    });

test('the invoice panel drives the preview, and Download opens it again', async ({ page }) => {
    await open(page, 'invoice-generator');
    const sheet = page.locator('[data-slot=workspace-main]');
    await panel(page).getByLabel('From', { exact: true }).fill('Harbour Studio');
    await expect(sheet).toContainText('Harbour Studio');
    await panel(page).getByLabel('Currency', { exact: true }).click();
    await page.getByRole('option', { name: 'EUR' }).click();
    await expect(sheet).toContainText('EUR');
    await panel(page).getByRole('button', { name: 'Tax', exact: true }).click();
    await panel(page).getByLabel('Tax', { exact: true }).fill('15%');
    await expect(panel(page).getByLabel('Tax type')).toBeVisible();
    await page.getByRole('button', { name: 'Hide the side panel' }).click();
    await expect(panel(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await page.getByRole('menuitem').first().click();
    await expect(panel(page).getByLabel('Invoice number')).toBeFocused();
});
