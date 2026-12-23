import { expect, test, type Page } from '@playwright/test';

import { chooseMenuItem, main, recorded, stubBrowser, taskButton } from './support';

const SIGNATURE = 'email-signature-generator';
const TEMPLATES = 'email-templates';

const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

async function open(page: Page, id: string) {
    await page.goto(`/tools/${id}`);
    await expect(main(page)).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 30_000 });
}

const copy = (page: Page, name: string) =>
    main(page).getByRole('button', { name, exact: true }).click();

const lastCopied = async (page: Page) => (await recorded(page)).copied.at(-1) ?? '';

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test('a signature starts empty, follows the form and copies with public icons', async ({
    page,
}) => {
    await open(page, SIGNATURE);
    await expect(main(page).getByText('Your signature will appear here')).toBeVisible();
    await copy(page, 'HTML');
    expect((await recorded(page)).copied).toEqual([]);

    await field(page, 'First name').fill('Zoë <b>');
    await field(page, 'Email').fill('zoe@example.com');
    await field(page, 'LinkedIn').fill('https://www.linkedin.com/in/zoe/');
    await expect(main(page).getByRole('link', { name: 'zoe@example.com' })).toBeVisible();

    await copy(page, 'HTML');
    const html = await lastCopied(page);
    expect(html).toContain('Zoë &lt;b&gt;');
    expect(html).toContain('href="mailto:zoe@example.com"');
    expect(html).toContain('href="https://www.linkedin.com/in/zoe/"');
    const images = [...html.matchAll(/src="([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(images.length).toBeGreaterThan(0);
    for (const src of images) {
        const url = new URL(src);
        expect(url.origin).toBe('https://devtoolsn.vercel.app');
        const icon = await page.request.get(url.pathname);
        expect(icon.headers()['content-type']).toBe('image/png');
        expect((await icon.body()).subarray(1, 4).toString()).toBe('PNG');
    }

    await copy(page, 'Text');
    expect(await lastCopied(page)).toBe(
        'Zoë <b>\n\nzoe@example.com\nLinkedIn: linkedin.com/in/zoe',
    );
});

test('Copy signature writes formatted and plain text', async ({ page }) => {
    await open(page, SIGNATURE);
    await page.evaluate(() => {
        Object.assign(navigator.clipboard, {
            write: async ([item]: ClipboardItem[]) => {
                for (const type of item?.types ?? [])
                    window.__test.copied.push(
                        `${type}:${await (await item?.getType(type))?.text()}`,
                    );
            },
        });
    });
    await field(page, 'First name').fill('Ada');
    await copy(page, 'Copy signature');
    await expect.poll(async () => (await recorded(page)).copied.length).toBe(2);
    const [html, text] = (await recorded(page)).copied;
    expect(html).toMatch(/^text\/html:<table/);
    expect(text).toBe('text/plain:Ada');
});

test('templates show the typed details, and the choice survives a reload', async ({ page }) => {
    await open(page, SIGNATURE);
    await field(page, 'First name').fill('Ada');
    await main(page).getByRole('radio', { name: 'Templates' }).click();
    await expect(main(page).locator('[inert]').getByText('Ada', { exact: true })).toHaveCount(37);
    await main(page)
        .getByRole('button', { name: /^Monogram/ })
        .click();
    await expect(main(page).getByRole('radio', { name: 'Preview' })).toBeChecked();
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Template' })).toContainText('Monogram');
    await expect(field(page, 'First name')).toHaveValue('Ada');
});

test('a signature that Gmail would refuse says so', async ({ page }) => {
    await open(page, SIGNATURE);
    await field(page, 'Button text').fill('Book');
    await expect(main(page).getByText('The button needs a link')).toBeVisible();
    await field(page, 'Address').fill('x'.repeat(10_000));
    await expect(main(page).getByText(/^Too long for Gmail by [\d,]+ characters$/)).toBeVisible();
});

test('a signature is saved to the Library and opens again', async ({ page }) => {
    await open(page, SIGNATURE);
    await field(page, 'First name').fill('Ada');
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await field(page, 'First name').fill('Someone else');
    await page.goto('/library');
    await page.waitForLoadState('networkidle');
    await page
        .getByRole('button', { name: /^Email signature generator · / })
        .first()
        .click();
    await expect(page.getByText('First name: Ada').first()).toBeVisible();
    await page.getByRole('button', { name: 'Open in Email signature generator' }).click();
    await expect(page).toHaveURL(new RegExp(`/tools/${SIGNATURE}`));
    await expect(field(page, 'First name')).toHaveValue('Ada');
});

test('an email marks its blanks, fills them and opens in Gmail', async ({ page }) => {
    await open(page, TEMPLATES);
    await expect(page.getByText('0 of 8 filled')).toBeVisible();
    await field(page, 'Role').fill('Cook');
    await field(page, 'Company').fill('Ink & Co');
    await copy(page, 'Copy subject');
    expect(await lastCopied(page)).toBe('Application: Cook at Ink & Co');
    await copy(page, 'Copy body');
    expect(await lastCopied(page)).toContain("I'm applying for the Cook role at Ink & Co.");
    expect(await lastCopied(page)).toContain('Hi [Recipient],');

    await page.getByRole('combobox', { name: 'Email' }).click();
    await page.getByRole('option', { name: 'Declining an offer' }).click();
    await expect(page.getByText('2 of 4 filled')).toBeVisible();
    await field(page, 'Recipient').fill('Sam');
    await field(page, 'Your name').fill('Ada');
    await expect(main(page).getByText('Ready to send')).toBeVisible();

    await taskButton(page, 'Download options').click();
    await chooseMenuItem(page, 'Open in Gmail');
    const draft = new URL((await recorded(page)).opened.at(-1) ?? '');
    expect(draft.searchParams.get('su')).toBe('Re: Offer for Cook');
    expect(draft.searchParams.get('body')).toMatch(/^Hi Sam,[\s\S]+Best regards,\nAda$/);
});

for (const id of [SIGNATURE, TEMPLATES])
    test(`${id} fits every screen`, async ({ page }) => {
        await open(page, id);
        for (const width of [1440, 1200, 768, 375]) {
            await page.setViewportSize({ width, height: 850 });
            await expect
                .poll(
                    () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
                    { message: `${id} at ${width}` },
                )
                .toBeLessThanOrEqual(0);
        }
    });
