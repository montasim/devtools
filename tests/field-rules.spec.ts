import { readFileSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { inputFields, stubBrowser } from './support';

const frame = (page: Page) => page.locator('[data-slot=inspector-frame]');
const problem = (page: Page) => page.locator('[data-slot=field-problem]');

async function open(page: Page, id: string) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/tools/${id}`);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('the panel counts what is needed and only a valid value is done', async ({ page }) => {
    await open(page, 'curl-generator');
    await expect(frame(page).getByText('0 of 1 done')).toBeVisible();
    await expect(frame(page).getByText('Optional', { exact: true })).toBeVisible();
    const url = frame(page).getByRole('textbox', { name: 'URL' });
    await url.fill('not an address');
    await expect(problem(page)).toHaveCount(0);
    await url.blur();
    await expect(problem(page)).toBeVisible();
    await expect(url).toHaveAttribute('aria-invalid', 'true');
    await expect(frame(page).getByText('0 of 1 done')).toBeVisible();
    await url.fill('https://example.com');
    await expect(problem(page)).toHaveCount(0);
    await expect(frame(page).getByText('1 of 1 done')).toBeVisible();
});

test('a number outside its limits is explained and never used', async ({ page }) => {
    await open(page, 'cron-expression-helper');
    await frame(page).getByRole('textbox', { name: 'Cron expression' }).fill('0 9 * * 1-5');
    await expect(frame(page).getByText('1 of 1 done')).toBeVisible();
    const runs = frame(page).getByRole('textbox', { name: 'Next runs' });
    await runs.fill('99');
    await runs.blur();
    await expect(problem(page)).toContainText('20');
    const zone = frame(page).getByRole('textbox', { name: 'Time zone' });
    await zone.fill('Nowhere/City');
    await zone.blur();
    await expect(problem(page)).toHaveCount(2);
});

test('a panel that needs nothing says so', async ({ page }) => {
    await open(page, 'password-generator');
    await expect(frame(page).getByText('change only what you need')).toBeVisible();
});

test('the share dialog explains a wrong email address', async ({ page }) => {
    await open(page, 'case-converter');
    await inputFields(page).first().fill('hello world');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'Email' }).click();
    const to = dialog.getByRole('textbox', { name: 'Email address' });
    await to.fill('someone@');
    await to.blur();
    await expect(dialog.locator('[data-slot=field-problem]')).toBeVisible();
    await to.fill('someone@example.com');
    await expect(dialog.locator('[data-slot=field-problem]')).toHaveCount(0);
});

test('every setting has an example to show while it is empty', () => {
    const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as unknown;
    const labels = read('src/data/placeholders.json') as Record<string, string>;
    const without: string[] = [];
    const visit = (node: unknown, biz: boolean) => {
        if (Array.isArray(node)) return node.forEach((one) => visit(one, biz));
        if (!node || typeof node !== 'object') return;
        const field = node as Record<string, unknown>;
        const paper =
            biz &&
            ['from', 'to', 'date', 'deadline', 'item-date', 'items'].includes(String(field.key));
        if (
            ['text', 'multiline', 'list', 'password', 'number'].includes(String(field.k)) &&
            !paper &&
            !field.own &&
            !(field.ph || field.fmt || field.i || field.i === 0 || labels[String(field.l)])
        )
            without.push(String(field.l));
        Object.values(field).forEach((one) => visit(one, biz));
    };
    for (const tool of Object.values(
        read('src/data/tool-settings.json') as Record<string, unknown>,
    ))
        visit(tool, JSON.stringify(tool).includes('"items"'));
    expect(without).toEqual([]);
});

test('empty fields on the invoice show what to type', async ({ page }) => {
    await page.goto('/tools/invoice-generator');
    await page.locator('[data-restoring]').waitFor({ state: 'detached' });
    await expect(page.getByLabel('Invoice number')).toHaveAttribute('placeholder', 'INV-001');
    await expect(page.getByLabel('Unit price, item 1')).toHaveAttribute('placeholder', '25.00');
});
