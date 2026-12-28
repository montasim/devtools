import { expect, test, type Page } from '@playwright/test';

import { stubBrowser } from './support';

const NAME = 'Find photos of a person';
const ADDRESS = /\/tools\/find-photos-of-a-person$/;
const photo = (name: string) => ({
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
    ),
});

async function openPage(page: Page, path: string) {
    await stubBrowser(page);
    await page.goto(path);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
    await page.waitForLoadState('networkidle');
}

async function ask(page: Page, text: string, names: string[] = []) {
    if (names.length) {
        const chooser = page.waitForEvent('filechooser');
        await page.getByRole('button', { name: 'Add files' }).click();
        await (await chooser).setFiles(names.map(photo));
        await expect(page.getByText(names[0] ?? '').first()).toBeVisible();
    }
    await page.getByRole('textbox', { name: 'Message' }).fill(text);
    await page.keyboard.press('Enter');
}

test('in the AI workspace, one attached photo is the person', async ({ page }) => {
    await openPage(page, '/ai');
    await ask(page, 'find photos of this person', ['anna.png']);
    await expect(page.getByText('Still needed in the tool: Photos')).toBeVisible();
    await expect(page.getByText('The person’s photo is ready.')).toBeVisible();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose photos' }).first().click();
    await (await chooser).setFiles([photo('one.png'), photo('two.png')]);
    await expect(page.getByRole('alertdialog')).toContainText('Download the face matcher?');
});

test('in the AI workspace, several attached photos are searched', async ({ page }) => {
    await openPage(page, '/ai');
    await ask(page, 'which photos am I in, strictness 50', ['one.png', 'two.png']);
    await expect(page.getByText('Still needed in the tool: A photo of the person')).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Strictness' })).toHaveValue('50');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose the person’s photo' }).first().click();
    await (await chooser).setFiles(photo('me.png'));
    await expect(page.getByRole('alertdialog')).toContainText('Download the face matcher?');
});

test('in the AI workspace, a request without photos offers the tool', async ({ page }) => {
    await openPage(page, '/ai');
    await ask(page, 'find all the photos of me in a folder');
    await page.locator('main, section').getByRole('button', { name: NAME }).first().click();
    await expect(page.getByText('1. Add the photos to search')).toBeVisible();
});

test('search finds it by name, by plain words and with typos', async ({ page }) => {
    await openPage(page, '/tools/sort-lines');
    const first = page.getByRole('option').first();
    for (const said of [NAME, 'face recognition', 'photos of me', 'fnd photos of a persn']) {
        await page.keyboard.press('ControlOrMeta+k');
        await page.locator('[data-slot=search-box][data-placement=sidebar]').fill(said);
        await expect(first, said).toContainText(NAME);
    }
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(ADDRESS);
});

for (const [language, said, name] of [
    ['es', 'fotos de una persona', 'Buscar fotos de una persona'],
    ['fr', 'photos d’une personne', 'Trouver les photos d’une personne'],
    ['hi', 'व्यक्ति की फ़ोटो', 'किसी व्यक्ति की फ़ोटो खोजें'],
    ['ar', 'صور شخص', 'البحث عن صور شخص'],
    ['bn', 'ব্যক্তির ছবি', 'একজন ব্যক্তির ছবি খুঁজুন'],
] as const)
    test(`search finds it in ${language}`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: 'devtools-language', value: language, url: baseURL }]);
        await openPage(page, '/tools/sort-lines');
        await page.keyboard.press('ControlOrMeta+k');
        await page.locator('[data-slot=search-box][data-placement=sidebar]').fill(said);
        await expect(page.getByRole('option').first()).toContainText(name);
    });
