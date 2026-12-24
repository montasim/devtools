import { readFile } from 'node:fs/promises';

import { expect, test, type Locator, type Page } from '@playwright/test';

import { chooseMenuItem, main, stubBrowser, taskButton } from './support';

const palette = (page: Page) => page.getByRole('group', { name: 'Add a field' });
const chip = (page: Page, name: string) => palette(page).getByRole('button', { name, exact: true });
const setting = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const cards = (page: Page) => main(page).getByRole('button', { name: /^Edit / });

const expectOrder = (page: Page, names: string[]) =>
    expect
        .poll(() =>
            cards(page).evaluateAll((all) =>
                all.map((card) => card.getAttribute('aria-label')?.slice(5)),
            ),
        )
        .toEqual(names);

async function ready(page: Page) {
    await expect(main(page)).toBeVisible({ timeout: 45_000 });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

async function open(page: Page) {
    await page.goto('/tools/form-builder');
    await ready(page);
}

async function dragTo(page: Page, from: Locator, to: Locator, part: number) {
    const start = await from.boundingBox();
    const end = await to.boundingBox();
    if (!start || !end) throw new Error('Nothing to drag');
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height * part, { steps: 12 });
    await page.waitForTimeout(100);
    await page.mouse.up();
}

async function downloaded(page: Page, format: string) {
    await taskButton(page, 'Download options').click();
    const waiting = page.waitForEvent('download');
    await chooseMenuItem(page, format);
    const file = await waiting;
    return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
}

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('fields are pressed or dragged in, moved by mouse and keyboard, and undone', async ({
    page,
}) => {
    await open(page);
    await expect(main(page).getByText('Your form will appear here')).toBeVisible();
    await dragTo(
        page,
        chip(page, 'Email'),
        main(page).getByText('Your form will appear here'),
        0.5,
    );
    await expectOrder(page, ['Email']);
    await chip(page, 'Date').click();
    await dragTo(page, chip(page, 'Dropdown'), cards(page).first(), 0.1);
    await expectOrder(page, ['Dropdown', 'Email', 'Date']);

    const handles = main(page).getByRole('button', { name: /^Move (Dropdown|Email|Date)$/ });
    await dragTo(page, handles.last(), cards(page).first(), 0.1);
    await expectOrder(page, ['Date', 'Dropdown', 'Email']);

    await handles.first().focus();
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.press('Space');
    await expectOrder(page, ['Dropdown', 'Date', 'Email']);

    await taskButton(page, 'Undo').click();
    await expectOrder(page, ['Date', 'Dropdown', 'Email']);
    await page.reload();
    await ready(page);
    await expectOrder(page, ['Date', 'Dropdown', 'Email']);
});

test('the preview checks answers, every format downloads, and a saved form reopens', async ({
    page,
}) => {
    await open(page);
    await chip(page, 'Email').click();
    await page.getByRole('switch', { name: 'Required' }).click();
    await setting(page, 'Label').fill('Work <email>');
    await chip(page, 'Multiple choice').click();
    await page.getByRole('switch', { name: 'Required' }).click();
    await setting(page, 'Choices').fill('Tea\nCoffee');
    await setting(page, 'Title').fill('Order');
    await expect(main(page).getByText('2 fields · 2 required')).toBeVisible();

    await main(page).getByRole('radio', { name: 'Preview' }).click();
    const preview = page.frameLocator('iframe[title="Page preview"]');
    await preview.getByRole('textbox', { name: 'Work <email>' }).fill('ada@example.com');
    await preview.getByRole('button', { name: 'Submit' }).click();
    await expect(preview.getByRole('status')).toHaveCount(0);
    await preview.getByRole('checkbox', { name: 'Coffee' }).check();
    await preview.getByRole('button', { name: 'Submit' }).click();
    await expect(preview.getByRole('status')).toContainText('"ada@example.com"');
    await expect(preview.getByRole('status')).toContainText('Coffee');

    const html = await downloaded(page, 'HTML');
    expect(html.name).toBe('order-form.html');
    expect(html.text).toContain('Work &lt;email&gt;');
    const react = await downloaded(page, 'React + Zod');
    expect(react.name).toBe('order-form.tsx');
    expect(react.text).toContain("z.array(z.enum(['Tea', 'Coffee'])).min(1");
    const schema = await downloaded(page, 'JSON Schema');
    expect(JSON.parse(schema.text)).toMatchObject({ title: 'Order', type: 'object' });

    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await setting(page, 'Title').fill('Something else');
    await page.goto('/library');
    await page.waitForLoadState('networkidle');
    await page
        .getByRole('button', { name: /^Form builder · / })
        .first()
        .click();
    await page.getByRole('button', { name: 'Open in Form builder' }).click();
    await expect(page).toHaveURL(/\/tools\/form-builder/);
    await ready(page);
    await expect(setting(page, 'Title')).toHaveValue('Order');
    await expectOrder(page, ['Work <email>', 'Multiple choice']);
});
