import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';

import { main, openTool, seedValues, stubBrowser, taskButton } from './support';

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true }).first();
const undo = (page: Page) => taskButton(page, 'Undo');
const redo = (page: Page) => taskButton(page, 'Redo');

test.beforeEach(({ page }) => stubBrowser(page));

test('Undo and Redo step through what was typed', async ({ page }) => {
    await openTool(page, 'runway-calculator');
    await expect(undo(page)).toBeDisabled();
    await expect(redo(page)).toBeDisabled();
    await field(page, 'Cash in the bank').fill('500000');
    await field(page, 'Monthly expenses').fill('40000');
    await expect(main(page).getByText('12.5 months left')).toBeVisible();
    await page.waitForTimeout(1100);
    await field(page, 'Monthly expenses').fill('50000');
    await expect(main(page).getByText('10 months left')).toBeVisible();
    await undo(page).click();
    await expect(field(page, 'Monthly expenses')).toHaveValue('40000');
    await expect(main(page).getByText('12.5 months left')).toBeVisible();
    await redo(page).click();
    await expect(main(page).getByText('10 months left')).toBeVisible();
    await expect(redo(page)).toBeDisabled();
    await undo(page).click();
    await undo(page).click();
    await expect(field(page, 'Monthly expenses')).toHaveValue('');
    await undo(page).click();
    await expect(field(page, 'Cash in the bank')).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect(field(page, 'Cash in the bank')).toHaveValue('500000');
    await field(page, 'Monthly expenses').fill('25000');
    await expect(redo(page)).toBeDisabled();
});

test('Typing letter by letter is one step, and a cleared box comes back', async ({ page }) => {
    await seedValues(page, 'runway-calculator', { cash: 500000, expenses: 40000 });
    await openTool(page, 'runway-calculator');
    await expect(undo(page)).toBeDisabled();
    await field(page, 'Monthly expenses').fill('');
    await expect(main(page).getByText('The result will appear here')).toBeVisible();
    await undo(page).click();
    await expect(main(page).getByText('12.5 months left')).toBeVisible();
    await field(page, 'Monthly revenue').pressSequentially('15000', { delay: 40 });
    await expect(main(page).getByText('20 months left')).toBeVisible();
    await undo(page).click();
    await expect(field(page, 'Monthly revenue')).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
});

test('Choices, sliders and the keyboard shortcut undo too', async ({ page }) => {
    await openTool(page, 'revenue-calculator');
    await page.getByRole('combobox', { name: 'Revenue from', exact: true }).click();
    await page.getByRole('option', { name: 'Subscriptions by signups', exact: true }).click();
    await expect(field(page, 'Signups a month')).toBeVisible();
    await page.getByRole('slider', { name: 'Projection months' }).press('ArrowRight');
    await expect(field(page, 'Projection months value')).toHaveValue('2');
    await main(page).click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(field(page, 'Projection months value')).toHaveValue('');
    await page.keyboard.press('Control+z');
    await expect(field(page, 'Monthly units sold')).toBeVisible();
    await expect(undo(page)).toBeDisabled();
});

test('The scientific calculator undoes an answer without losing the sum', async ({ page }) => {
    await openTool(page, 'scientific-calculator');
    const expression = page.locator('[data-setting=expression] input');
    await page.locator('body').press('1');
    await page.keyboard.type('+2');
    await expect(expression).toHaveValue('1+2');
    await page.keyboard.press('Enter');
    await expect(expression).toHaveValue('3');
    await undo(page).click();
    await expect(expression).toHaveValue('1+2');
    await page.keyboard.press('4');
    await expect(expression).toHaveValue('1+24');
    await main(page).click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Escape');
    await page.keyboard.type('5-5');
    await page.keyboard.press('Enter');
    await expect(expression).toHaveValue('0');
    await undo(page).click();
    await expect(expression).toHaveValue('5-5');
});

test('Each chmod box is its own step', async ({ page }) => {
    await seedValues(page, 'chmod-calculator', { octal: '600' });
    await openTool(page, 'chmod-calculator');
    const octal = page.locator('[data-setting=octal] input');
    await main(page).getByRole('button', { name: '755', exact: true }).click();
    await main(page).getByRole('button', { name: '777', exact: true }).click();
    await expect(octal).toHaveValue('777');
    await undo(page).click();
    await expect(octal).toHaveValue('755');
    await undo(page).click();
    await expect(octal).toHaveValue('600');
});

test('On a phone Undo is in the bar and Redo in the menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await seedValues(page, 'runway-calculator', { cash: 500000, expenses: 40000 });
    await openTool(page, 'runway-calculator');
    await field(page, 'Monthly expenses').fill('50000');
    await undo(page).click();
    await expect(field(page, 'Monthly expenses')).toHaveValue('40000');
    await taskButton(page, 'More actions').click();
    await page.getByRole('menuitem', { name: 'Redo' }).click();
    await expect(field(page, 'Monthly expenses')).toHaveValue('50000');
});

const storage = (page: Page) =>
    page.evaluate(() => localStorage.getItem('devtools.tool-values') ?? '');

async function give(page: Page, name: string, mimeType: string, buffer: Buffer) {
    const chooser = page.waitForEvent('filechooser');
    await main(page)
        .getByRole('button', { name: /^Choose/ })
        .first()
        .click();
    await (await chooser).setFiles({ name, mimeType, buffer });
}

test('Text typed in a tool comes back, and clearing it is its own step', async ({ page }) => {
    await openTool(page, 'case-converter');
    const input = page.getByRole('textbox', { name: 'Input', exact: true });
    await input.pressSequentially('first line', { delay: 20 });
    await input.fill('');
    await undo(page).click();
    await expect(input).toHaveValue('first line');
    await undo(page).click();
    await expect(input).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect(input).toHaveValue('first line');
    await redo(page).click();
    await expect(input).toHaveValue('');
    await expect(redo(page)).toBeDisabled();
});

test('Marked areas and settings of a picture undo in the order they were made', async ({
    page,
}) => {
    await openTool(page, 'blur-and-redact');
    await give(page, 'code.png', 'image/png', await QRCode.toBuffer('undo', { width: 300 }));
    const panel = page.locator('[data-slot=inspector-frame]');
    const area = (at: number) => panel.getByText(`Area ${at}`, { exact: true });
    const add = panel.getByRole('button', { name: 'Add', exact: true }).first();
    await add.click();
    await expect(area(1)).toBeVisible();
    const solid = page.locator('[data-setting=mode]').getByRole('radio', { name: 'Solid black' });
    await expect(solid).toBeChecked();
    await page.locator('[data-setting=mode]').getByRole('radio', { name: 'Blur' }).click();
    await expect(solid).not.toBeChecked();
    await add.click();
    await expect(area(2)).toBeVisible();
    await undo(page).click();
    await expect(area(2)).toHaveCount(0);
    await undo(page).click();
    await expect(solid).toBeChecked();
    await expect(area(1)).toBeVisible();
    await undo(page).click();
    await expect(area(1)).toHaveCount(0);
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect(area(1)).toBeVisible();
});

test('Pages of a PDF go back to where they were', async ({ page }) => {
    const doc = await PDFDocument.create();
    for (let at = 0; at < 3; at++) doc.addPage([300, 400]);
    await openTool(page, 'reorder-pdf-pages');
    await give(page, 'three.pdf', 'application/pdf', Buffer.from(await doc.save()));
    const pages = main(page).getByRole('button', { name: /^Page \d+/ });
    await expect(pages).toHaveCount(3);
    await expect(undo(page)).toBeDisabled();
    await page.getByRole('button', { name: 'Choose all pages' }).click();
    await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
    await expect(pages).toHaveCount(6);
    await undo(page).click();
    await expect(pages).toHaveCount(3);
    await redo(page).click();
    await expect(pages).toHaveCount(6);
});

test('Undo brings back text but never stores a private key', async ({ page }) => {
    const key =
        '-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIGMh6CZY\n-----END PRIVATE KEY-----';
    await openTool(page, 'certificate-decoder');
    const input = main(page).locator('textarea').first();
    await input.fill('not a certificate');
    await page.waitForTimeout(1100);
    await input.fill(key);
    await undo(page).click();
    await expect(input).toHaveValue('not a certificate');
    await redo(page).click();
    await expect(input).toHaveValue(key);
    expect(await storage(page)).not.toContain('PRIVATE KEY');
    await undo(page).click();
    await undo(page).click();
    await expect(input).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    expect(await storage(page)).not.toContain('PRIVATE KEY');
});

test('HTTP secrets stay out of storage through Undo and Redo', async ({ page }) => {
    await openTool(page, 'http-client');
    const url = page.locator('input[aria-label="URL"], [data-setting=url] input').first();
    await url.fill(
        "curl https://api.example.com/a -H 'Authorization: Bearer s3cr3t-value' -H 'Accept: text/plain'",
    );
    await url.press('Tab');
    await expect(url).toHaveValue('https://api.example.com/a');
    await undo(page).click();
    await expect(url).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect(url).toHaveValue('https://api.example.com/a');
    await url.fill("curl https://other.example.com/b -H 'Authorization: Bearer n3w-s3cr3t'");
    await page.getByRole('radio', { name: 'Auth', exact: true }).click();
    await expect(page.getByLabel('Token', { exact: true })).toHaveValue('n3w-s3cr3t');
    await undo(page).click();
    await expect(url).toHaveValue('https://api.example.com/a');
    await expect(page.getByLabel('Token', { exact: true })).toHaveValue('s3cr3t-value');
    expect(await storage(page)).not.toContain('s3cr3t');
});

test('Opening a LaTeX project is one step, and Undo returns the text it replaced', async ({
    page,
}) => {
    await openTool(page, 'latex-editor');
    const input = main(page).locator('textarea').first();
    const project = page.getByRole('combobox', { name: 'Open a saved project' });
    await input.fill('My own text');
    await project.click();
    await page.getByRole('option', { name: 'Thesis', exact: true }).click();
    await expect(input).toHaveValue(/Introduction/);
    await undo(page).click();
    await expect(input).toHaveValue('My own text');
    await expect(project).toContainText('Current draft');
    await redo(page).click();
    await expect(input).toHaveValue(/Introduction/);
});

test('Two boxes of one form are two steps, however fast they are filled', async ({ page }) => {
    await openTool(page, 'invoice-generator');
    const number = field(page, 'Invoice number');
    const reference = page.locator('[data-slot=workspace-main] input, aside input').nth(2);
    await number.fill('INV-7');
    await reference.fill('Bobby');
    await taskButton(page, 'History').click();
    await expect(step(page, /INV-7/)).toBeVisible();
    await expect(step(page, /Bobby/)).toBeVisible();
    await page.keyboard.press('Escape');
    await undo(page).click();
    await expect(reference).not.toHaveValue('Bobby');
    await expect(number).toHaveValue('INV-7');
    await undo(page).click();
    await expect(number).not.toHaveValue('INV-7');
});

test('Each press on a slider is a step, and a drag is one', async ({ page }) => {
    await openTool(page, 'password-generator');
    const thumb = page.getByRole('slider').first();
    const track = page.locator('[data-slot=slider-track]').first();
    const box = await track.boundingBox();
    if (!box) throw new Error('the slider has no size');
    const y = box.y + box.height / 2;
    const start = await thumb.getAttribute('aria-valuenow');
    await page.mouse.click(box.x + box.width * 0.3, y);
    const first = await thumb.getAttribute('aria-valuenow');
    await page.mouse.move(box.x + box.width * 0.5, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, y, { steps: 5 });
    await page.mouse.move(box.x + box.width * 0.9, y, { steps: 5 });
    await page.mouse.up();
    await undo(page).click();
    await expect(thumb).toHaveAttribute('aria-valuenow', first ?? '');
    await undo(page).click();
    await expect(thumb).toHaveAttribute('aria-valuenow', start ?? '');
    await expect(undo(page)).toBeDisabled();
});

const step = (page: Page, name: string | RegExp) => page.getByRole('menuitem', { name });

test('History goes to any version, back and forward', async ({ page }) => {
    await openTool(page, 'runway-calculator');
    const cash = field(page, 'Cash in the bank');
    const expenses = field(page, 'Monthly expenses');
    const history = taskButton(page, 'History');
    await history.click();
    await expect(page.getByText('Nothing yet. Changes you make here')).toBeVisible();
    await page.keyboard.press('Escape');
    await cash.fill('500000');
    await expenses.fill('40000');
    await page.waitForTimeout(1100);
    await expenses.fill('50000');
    await expect(main(page).getByText('10 months left')).toBeVisible();
    await history.click();
    await expect(page.getByRole('menuitem')).toHaveCount(4);
    await expect(step(page, /Monthly expenses.*50000/)).toHaveAttribute('aria-current', 'step');
    await step(page, /Cash in the bank/).click();
    await expect(cash).toHaveValue('500000');
    await expect(expenses).toHaveValue('');
    await history.click();
    await step(page, /Monthly expenses.*50000/).click();
    await expect(main(page).getByText('10 months left')).toBeVisible();
    await expect(redo(page)).toBeDisabled();
    await history.click();
    await step(page, 'Before these changes').click();
    await expect(cash).toHaveValue('');
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect(cash).toHaveValue('500000');
    await expect(expenses).toHaveValue('');
    await history.click();
    await step(page, /Cash in the bank/).click();
    await expect(cash).toHaveValue('500000');
    await expenses.fill('25000');
    await history.click();
    await expect(page.getByRole('menuitem')).toHaveCount(3);
});

test('History brings back marks and settings of a picture together', async ({ page }) => {
    await openTool(page, 'blur-and-redact');
    await give(page, 'code.png', 'image/png', await QRCode.toBuffer('undo', { width: 300 }));
    const panel = page.locator('[data-slot=inspector-frame]');
    const area = (at: number) => panel.getByText(`Area ${at}`, { exact: true });
    const add = panel.getByRole('button', { name: 'Add', exact: true }).first();
    const mode = page.locator('[data-setting=mode]');
    await add.click();
    await mode.getByRole('radio', { name: 'Blur' }).click();
    await add.click();
    await expect(area(2)).toBeVisible();
    await taskButton(page, 'History').click();
    await step(page, 'Before these changes').click();
    await expect(area(1)).toHaveCount(0);
    await expect(mode.getByRole('radio', { name: 'Solid black' })).toBeChecked();
    await taskButton(page, 'History').click();
    await step(page, /^Marks/)
        .last()
        .click();
    await expect(area(2)).toBeVisible();
    await expect(mode.getByRole('radio', { name: 'Blur' })).toBeChecked();
});

test('History names a secret without showing it', async ({ page }) => {
    const key =
        '-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIGMh6CZY\n-----END PRIVATE KEY-----';
    await openTool(page, 'certificate-decoder');
    const input = main(page).locator('textarea').first();
    await input.fill('not a certificate');
    await page.waitForTimeout(1100);
    await input.fill(key);
    await taskButton(page, 'History').click();
    await expect(step(page, /Private key/)).toBeVisible();
    await expect(page.getByRole('menu')).not.toContainText('MC4CAQ');
    await step(page, /17 characters/).click();
    await expect(input).toHaveValue('not a certificate');

    await openTool(page, 'http-client');
    const url = page.locator('input[aria-label="URL"], [data-setting=url] input').first();
    await url.fill("curl https://api.example.com/a -H 'Authorization: Bearer s3cr3t-value'");
    await url.press('Tab');
    await page.getByRole('radio', { name: 'Auth', exact: true }).click();
    await page.getByLabel('Token', { exact: true }).fill('n3w-s3cr3t');
    await taskButton(page, 'History').click();
    await expect(step(page, /Secret value/)).toBeVisible();
    await expect(page.getByRole('menu')).not.toContainText(/s3cr3t/);
    await step(page, /api\.example\.com/).click();
    await expect(page.getByLabel('Token', { exact: true })).toHaveValue('s3cr3t-value');
});

test('On a phone History is in the menu and goes back too', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openTool(page, 'runway-calculator');
    await field(page, 'Monthly expenses').fill('50000');
    await taskButton(page, 'More actions').click();
    await step(page, 'Before these changes').click();
    await expect(field(page, 'Monthly expenses')).toHaveValue('');
});

test('History lists sizes of texts and the names of choices', async ({ page }) => {
    const row = (name: string) => step(page, new RegExp(name));
    await openTool(page, 'curl-generator');
    const headers = page.locator('[data-setting=headers] textarea').first();
    await headers.fill('Authorization: Bearer sk-live-123');
    await taskButton(page, 'History').click();
    await expect(row('Headers.*33 characters')).toBeVisible();
    await expect(page.getByRole('menu')).not.toContainText('sk-live');
    await page.keyboard.press('Escape');

    await openTool(page, 'passphrase-generator');
    await page.locator('[data-setting=separator]').getByRole('radio', { name: 'Space' }).click();
    await taskButton(page, 'History').click();
    await expect(row('Separator.*Space')).toBeVisible();
    await page.keyboard.press('Escape');

    await openTool(page, 'html-css-js-playground');
    await main(page).locator('textarea').first().fill('<p>Hi</p>');
    await taskButton(page, 'History').click();
    await expect(row('HTML.*9 characters')).toBeVisible();
});

test('History names the tax type as the form does, and goes back to it', async ({ page }) => {
    await openTool(page, 'invoice-generator');
    await page.getByRole('button', { name: 'Tax', exact: true }).first().click();
    const type = page.getByRole('combobox', { name: 'Tax type' }).first();
    await type.click();
    await page.getByRole('option', { name: 'Included in the prices' }).click();
    await type.click();
    await page.getByRole('option', { name: 'Added on top' }).click();
    await taskButton(page, 'History').click();
    await expect(step(page, /Added on top/)).toBeVisible();
    await expect(page.getByRole('menu')).not.toContainText(/inclusive|exclusive/);
    await step(page, /Included in the prices/).click();
    await expect(type).toHaveText('Included in the prices');
});
