import { expect, test } from '@playwright/test';

import { stubBrowser } from './support';

test('the language button changes the app to Bangla and back', async ({ page }) => {
    await stubBrowser(page);
    const errors: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error' && /hydrat/i.test(message.text()))
            errors.push(message.text());
    });
    await page.goto('/tools/json-studio');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.getByRole('button', { name: 'Language' }).click();
    await page.getByRole('menuitemradio', { name: 'বাংলা' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'bn', { timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'সেটিংস' }).first()).toBeVisible();
    await page.goto('/tools/age-calculator');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.locator('nav').getByRole('button', { name: 'ভাষা' }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en', { timeout: 30_000 });
    expect(errors).toEqual([]);
});

test('text the user typed is not translated', async ({ page, context, baseURL }) => {
    await stubBrowser(page);
    await context.addCookies([{ name: 'devtools-language', value: 'bn', url: baseURL }]);
    await page.goto('/tools/csv-studio');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.locator('textarea, [contenteditable=true]').first().fill('Name,City\nCopy,Dhaka');
    await expect(page.getByRole('columnheader', { name: 'City' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Copy' })).toBeVisible();
});

test('results, dates and reports are in Bangla too', async ({ page, context, baseURL }) => {
    await stubBrowser(page);
    await context.addCookies([{ name: 'devtools-language', value: 'bn', url: baseURL }]);
    await page.goto('/tools/life-countdown');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    const form = page.locator('[data-slot=inspector-frame]');
    await form.getByRole('textbox', { name: 'জন্ম তারিখ' }).fill('1990-01-01');
    await form.getByRole('textbox', { name: 'যে তারিখ অনুযায়ী' }).fill('2026-01-01');
    await expect(page.getByText('রবিবার, ২৪ জুন ২০৬৮', { exact: true })).toBeVisible();
    await expect(page.getByText(/days left|years/)).toHaveCount(0);
    await page.goto('/tools/text-analyzer');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.locator('textarea, [contenteditable=true]').first().fill('Cats like milk.');
    await expect(page.getByText('শব্দ: ৩').first()).toBeVisible();
    await expect(page.getByText('Cats like milk.').first()).toBeVisible();
});

test('Arabic reads from right to left and code stays left to right', async ({
    page,
    context,
    baseURL,
}) => {
    await stubBrowser(page);
    await context.addCookies([{ name: 'devtools-language', value: 'ar', url: baseURL }]);
    await page.goto('/tools/json-studio');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('textarea, [contenteditable=true]').first().fill('{"a":1}');
    await expect(page.locator('[dir=ltr]').filter({ hasText: '"a": 1' }).first()).toBeVisible();
    const sidebar = await page.locator('nav').first().boundingBox();
    expect(sidebar?.x ?? 0).toBeGreaterThan(600);
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
});

for (const [language, birth, asOf, date] of [
    ['es', 'Fecha de nacimiento', 'A fecha de', 'domingo, 24 de junio de 2068'],
    ['fr', 'Date de naissance', null, 'dimanche 24 juin 2068'],
    ['hi', null, null, 'रविवार, 24 जून 2068'],
] as const)
    test(`a result and its date are in ${language}`, async ({ page, context, baseURL }) => {
        await stubBrowser(page);
        await context.addCookies([{ name: 'devtools-language', value: language, url: baseURL }]);
        await page.goto('/tools/life-countdown');
        await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
        const form = page.locator('[data-slot=inspector-frame]');
        const field = (name: string | null, at: number) =>
            name ? form.getByRole('textbox', { name }) : form.getByRole('textbox').nth(at);
        await field(birth, 0).fill('1990-01-01');
        await field(asOf, 1).fill('2026-01-01');
        await expect(page.getByText(date, { exact: true })).toBeVisible();
        await expect(page.getByText(/days left|years/)).toHaveCount(0);
    });

for (const [language, request, tool] of [
    ['es', 'comprimir imagen', 'Compresor de imágenes'],
    ['fr', 'generateur de factures', 'Générateur de factures'],
    ['hi', 'जीवन काउंटडाउन', 'जीवन काउंटडाउन'],
    ['ar', 'ضغط الصور', 'ضغط الصور'],
    ['bn', 'জীবন', 'জীবন'],
] as const)
    test(`the tool search understands ${language}`, async ({ page, context, baseURL }) => {
        await stubBrowser(page);
        await context.addCookies([{ name: 'devtools-language', value: language, url: baseURL }]);
        await page.goto('/tools/sort-lines');
        await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
        await page.keyboard.press('ControlOrMeta+k');
        await page.locator('[data-slot=search-box][data-placement=sidebar]').fill(request);
        await expect(page.getByRole('option', { name: tool }).first()).toBeVisible();
    });
