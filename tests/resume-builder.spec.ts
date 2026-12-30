import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { readZipDirectory } from '../src/lib/zip';
import { main, taskButton } from './support';

const ID = 'resume-builder';
const PHOTO =
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';

const field = (page: Page, name: string, at = 0) =>
    page.getByRole('textbox', { name, exact: true }).nth(at);
const sheet = (page: Page) => page.frameLocator('iframe[title="Resume preview"]').locator('body');
const button = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true }).first();

async function open(page: Page) {
    await page.goto(`/tools/${ID}`);
    await expect(main(page)).toBeVisible({ timeout: 45_000 });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

async function saveFile(page: Page, name: string) {
    await button(page, 'Download').click();
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name }).click(),
    ]);
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

async function pdfText(bytes: Uint8Array) {
    const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
    const page = await pdf.getPage(1);
    const { items } = await page.getTextContent();
    const links = await page.getAnnotations();
    return {
        pages: pdf.numPages,
        size: page.view.slice(2),
        links: links.map((link: { url?: string }) => link.url),
        text: items
            .map((item) => ('str' in item ? `${item.str}${item.hasEOL ? '\n' : ''}` : ''))
            .join(''),
    };
}

async function start(page: Page) {
    await open(page);
    await button(page, 'Start with a blank page').click();
}

async function fillIn(page: Page) {
    await field(page, 'Full name').fill('Zoë Şahin');
    await field(page, 'Email').fill('zoe@example.com');
    await button(page, /^Work Experience/).click();
    await field(page, 'Employer').fill('Acme Studio');
    await field(page, 'Job title').fill('Lead designer');
    await field(page, 'Start').fill('2022-03');
    await page.getByRole('checkbox', { name: 'I still do this' }).check();
    await field(page, 'Points').fill('Led the redesign\n- Cut support mail\nHired four people');
}

test.describe.configure({ timeout: 90_000 });

test('a resume starts empty, follows the form and becomes a PDF, Word and text file', async ({
    page,
}) => {
    await open(page);
    await expect(main(page).getByText('All 26')).toBeVisible();
    await expect(field(page, 'Full name')).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Preview' })).toHaveCount(0);
    await expect(taskButton(page, 'Download')).toBeDisabled();
    await main(page)
        .getByRole('button', { name: /^Professional/ })
        .click();
    await expect(field(page, 'Full name')).toBeVisible();
    await expect(main(page).getByText('Your resume will appear here')).toBeVisible();

    await fillIn(page);
    await expect(sheet(page).getByText('Mar 2022 – Present')).toBeVisible();
    await expect(sheet(page).getByText('Cut support mail')).toBeVisible();

    await button(page, 'Add another role here').click();
    await field(page, 'Job title', 1).fill('Designer');
    await field(page, 'Start', 1).fill('spring');
    await field(page, 'Start', 1).blur();
    await expect(page.getByText(/^Type a year and month/)).toBeVisible();
    await field(page, 'Start', 1).fill('2019');

    const pdf = await saveFile(page, 'PDF document');
    expect(pdf.name).toBe('Zoë Şahin.pdf');
    const read = await pdfText(pdf.bytes);
    expect(read.pages).toBe(1);
    expect(read.links).toContain('mailto:zoe@example.com');
    for (const words of ['Zoë Şahin', 'WORK EXPERIENCE', 'Lead designer', 'Hired four people'])
        expect(read.text).toContain(words);

    const word = await saveFile(page, 'Word document');
    expect(word.name).toBe('Zoë Şahin.docx');
    expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
    const plain = await saveFile(page, 'Plain text');
    expect(plain.bytes.toString()).toContain('  – Cut support mail\n• Hired four people');
});

test('Arabic and Bangla keep the spaces between words when copied from the PDF', async ({
    page,
}) => {
    await start(page);
    await fillIn(page);
    await field(page, 'Headline').fill('مرحبا بالعالم الجميل');
    await field(page, 'Employer').fill('আমার সোনার বাংলা');
    const { text } = await pdfText((await saveFile(page, 'PDF document')).bytes);
    expect(text).toContain('مرحبا بالعالم الجميل');
    expect(text).toContain('আমার সোনার বাংলা');
});

test('every template opens with the same text, and paper and color reach the PDF', async ({
    page,
}) => {
    await start(page);
    await fillIn(page);
    await page.getByRole('radio', { name: 'Templates' }).click();
    const names = await main(page).locator('button[aria-pressed] b').allInnerTexts();
    expect(names).toHaveLength(26);
    for (const name of names) {
        await page.getByRole('radio', { name: 'Templates' }).click();
        await main(page).locator('button[aria-pressed]').filter({ hasText: name }).first().click();
        await expect(sheet(page).getByText('Hired four people')).toBeVisible();
        await expect(sheet(page).getByText('Zoë Şahin').first()).toBeVisible();
    }
    await page.getByRole('radio', { name: 'US Letter' }).click();
    await expect(main(page).page().getByText('1 page · US Letter')).toBeVisible();
    const pdf = await saveFile(page, 'PDF document');
    expect((await pdfText(pdf.bytes)).size).toEqual([612, 792]);
});

test('the checklist opens the section, and a nameless resume can’t be downloaded', async ({
    page,
}) => {
    await start(page);
    await field(page, 'Email').fill('zoe@example.com');
    await page.getByRole('radio', { name: /^Checklist/ }).click();
    await main(page)
        .getByRole('button', { name: /“Education” is empty/ })
        .click();
    await expect(button(page, /^Education/)).toHaveAttribute('aria-expanded', 'true');
    let saved = 0;
    page.on('download', () => (saved += 1));
    await taskButton(page, 'Download').click();
    await page.getByRole('menuitem').first().click();
    await expect(page.getByText('Add your name').first()).toBeVisible();
    await page.waitForTimeout(1500);
    expect(saved).toBe(0);
});

test('sections can be renamed, moved, removed and brought back with their text', async ({
    page,
}) => {
    await start(page);
    await fillIn(page);
    await field(page, 'Heading').fill('Jobs');
    await expect(sheet(page).getByText('Jobs', { exact: true })).toBeVisible();
    await button(page, 'Remove Jobs').click();
    await expect(sheet(page).getByText('Acme Studio')).toHaveCount(0);
    await button(page, 'Work Experience').click();
    await expect(sheet(page).getByText('Acme Studio')).toBeVisible();
    await button(page, 'Move Jobs down').click();
    await button(page, /^Skills/).click();
    await field(page, 'Skills').fill('Figma, CSS');
    await button(page, 'Move Skills up').click();
    await expect(sheet(page).getByText(/Figma/)).toBeVisible();
    await expect(sheet(page)).toHaveText(/skills.*jobs/is);
});

test('a new resume keeps the old one, which reopens with its photo; a link never has it', async ({
    page,
}) => {
    const sent: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST') sent.push(request.postData() ?? '');
    });
    await start(page);
    await fillIn(page);
    await page.getByRole('radio', { name: 'Templates' }).click();
    await main(page)
        .getByRole('button', { name: /^Modern photo/ })
        .click();
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        button(page, 'Add a photo').click(),
    ]);
    await chooser.setFiles({
        name: 'me.png',
        mimeType: 'image/png',
        buffer: Buffer.from(PHOTO, 'base64'),
    });
    await expect(sheet(page).locator('img')).toHaveCount(1);
    const parts = async () => {
        const { bytes } = await saveFile(page, 'Word document');
        const { records } = await readZipDirectory(new Blob([new Uint8Array(bytes)]));
        return records.filter(({ path }) => /^word\/media\/.+\.png$/.test(path)).length;
    };
    expect(await parts()).toBe(1);
    await page.getByRole('checkbox', { name: 'Show the photo' }).uncheck();
    await expect(sheet(page).locator('img')).toHaveCount(0);
    expect(await parts()).toBe(0);
    await page.getByRole('checkbox', { name: 'Show the photo' }).check();

    await taskButton(page, 'Share').click();
    await button(page, 'Create link').click();
    await expect.poll(() => sent.some((body) => body.includes('Acme Studio'))).toBe(true);
    expect(sent.join()).not.toMatch(/data:image|\/9j\//);
    await page.keyboard.press('Escape');

    await button(page, 'My resumes').click();
    await page.getByRole('menuitem', { name: 'New resume' }).click();
    await expect(main(page).getByText('All 26')).toBeVisible();
    await expect(field(page, 'Full name')).toHaveCount(0);
    await button(page, 'My resumes').click();
    await page.getByRole('menuitem', { name: 'Zoë Şahin' }).click();
    await expect(field(page, 'Full name')).toHaveValue('Zoë Şahin');
    await expect(sheet(page).locator('img')).toHaveCount(1);
    await page.reload();
    await expect(sheet(page).getByText('Acme Studio')).toBeVisible({ timeout: 45_000 });
});
