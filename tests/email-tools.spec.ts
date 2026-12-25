import { expect, test, type Page } from '@playwright/test';

import { chooseMenuItem, main, recorded, stubBrowser, taskButton } from './support';

const SIGNATURE = 'email-signature-generator';
const TEMPLATES = 'email-templates';

const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

async function ready(page: Page) {
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

async function open(page: Page, id: string) {
    await page.goto(`/tools/${id}`);
    await expect(main(page)).toBeVisible({ timeout: 45_000 });
    await ready(page);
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
    for (const name of ['Copy signature', 'HTML', 'Text', 'Download'])
        await expect(page.getByRole('button', { name, exact: true }).first()).toBeDisabled();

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

test('a changed font or template shows before any detail is typed', async ({ page }) => {
    await open(page, SIGNATURE);
    for (const [setting, choice] of [
        ['Font', 'Georgia'],
        ['Template', 'Banner'],
    ] as const) {
        await page.getByRole('combobox', { name: setting }).click();
        await page.getByRole('option', { name: choice, exact: true }).click();
        const name = main(page).getByText('Your Name').first();
        await expect(name).toBeVisible();
        await expect(name).toHaveCSS('font-family', /Georgia/);
    }
    await expect(page.getByRole('button', { name: 'Copy signature' })).toBeDisabled();
    await field(page, 'First name').fill('Zoë');
    await expect(main(page).getByText('Your Name')).toHaveCount(0);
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
    await ready(page);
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
    await ready(page);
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

const DRAWINGS = 'article svg[viewBox]';

for (const id of [SIGNATURE, TEMPLATES])
    test(`${id} has its own drawings, and the steps play in turn`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await open(page, id);
        await page.getByRole('heading', { name: /^How to use/ }).scrollIntoViewIfNeeded();
        const drawings = await page.locator(DRAWINGS).evaluateAll((all) =>
            (all as SVGSVGElement[])
                .filter((svg) => svg.viewBox.baseVal.width >= 300)
                .map((svg) => {
                    const box = svg.getBBox();
                    const view = svg.viewBox.baseVal;
                    return {
                        shape: svg.innerHTML.replace(/_?[rR]_?\w+_?/g, ''),
                        inside:
                            box.x >= view.x - 1 &&
                            box.y >= view.y - 1 &&
                            box.x + box.width <= view.x + view.width + 1 &&
                            box.y + box.height <= view.y + view.height + 1,
                    };
                }),
        );
        expect(drawings).toHaveLength(9);
        expect(new Set(drawings.map((one) => one.shape)).size).toBe(9);
        expect(drawings.every((one) => one.inside)).toBe(true);

        const current = page.locator('article[aria-current=step]');
        await expect(current).toHaveCount(1);
        const moving = await current
            .locator('[data-move]')
            .evaluateAll(
                (parts) =>
                    parts.filter((part) =>
                        [part, ...part.children].some(
                            (one) => getComputedStyle(one).animationName !== 'none',
                        ),
                    ).length,
            );
        expect(moving).toBeGreaterThan(0);
        const first = await current.getAttribute('aria-label');
        await expect(current).not.toHaveAttribute('aria-label', first ?? '', { timeout: 10_000 });
    });

test('reduced motion shows the drawings and the preview still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, TEMPLATES);
    await page.getByRole('heading', { name: /^How to use/ }).scrollIntoViewIfNeeded();
    await expect(page.locator('article svg[viewBox="0 0 320 196"]')).toHaveCount(4);
    await expect(page.locator('article[aria-current=step]')).toHaveCount(0);
    const sheet = main(page).getByText('Hi ', { exact: false }).first().locator('xpath=../..');
    expect(await sheet.evaluate((box) => getComputedStyle(box).animationName)).toBe('none');
});

for (const [ask, id, name] of [
    ['gmail signature', SIGNATURE, 'Email signature generator'],
    ['signature maker', SIGNATURE, 'Email signature generator'],
    ['thank you email', TEMPLATES, 'Email templates'],
    ['decline an offer', TEMPLATES, 'Email templates'],
] as const)
    test(`searching "${ask}" opens ${name}`, async ({ page }) => {
        await page.goto('/browse/business');
        await ready(page);
        const dialog = page.getByRole('dialog');
        await expect(async () => {
            if (!(await dialog.isVisible())) await page.keyboard.press('Control+Shift+P');
            await dialog.getByRole('combobox').fill(ask, { timeout: 2000 });
            await expect(dialog.getByRole('option').first()).toContainText(name, {
                timeout: 3000,
            });
        }).toPass();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(`/tools/${id}$`));
        await expect(main(page)).toBeVisible({ timeout: 45_000 });
    });

test.describe('from the AI workspace', () => {
    async function openChat(page: Page, changes: Record<string, unknown> = {}) {
        await page.addInitScript((settings) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({ state: { changes: settings }, version: 0 }),
            );
        }, changes);
        await page.goto('/ai');
        await ready(page);
    }

    async function send(page: Page, text: string) {
        const box = page.getByRole('textbox', { name: 'Message' });
        await expect(async () => {
            await box.fill(text);
            await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeEnabled({
                timeout: 1000,
            });
        }).toPass();
        await page.getByRole('button', { name: 'Send', exact: true }).click();
    }

    const saved = (page: Page, id: string) =>
        page.evaluate(
            (tool) =>
                JSON.parse(localStorage.getItem('devtools.tool-values') ?? '{}').state?.tools?.[
                    tool
                ] ?? {},
            id,
        );

    test('a signature request opens the finished signature beside the chat', async ({ page }) => {
        await openChat(page);
        await send(
            page,
            'make an email signature for Ada Moreno, product designer at Northwind, ada@northwind.example, +1 555 0100 in purple',
        );
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
        await expect(page.getByText(/^Filled in: First name, Last name, Job title/)).toBeVisible();
        await expect(page.getByRole('link', { name: 'ada@northwind.example' })).toBeVisible();
        await expect(page.getByText('Ada Moreno', { exact: true })).toBeVisible();
        expect(await saved(page, SIGNATURE)).toMatchObject({
            title: 'Product designer',
            company: 'Northwind',
            mobile: '+1 555 0100',
            color: '#8833cc',
        });

        await send(page, 'email signature for Ben Okoro, chef at Contoso');
        await expect(page.getByText('Ben Okoro', { exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: 'ada@northwind.example' })).toHaveCount(0);
        expect(await saved(page, SIGNATURE)).toMatchObject({ email: '', color: '#8833cc' });
    });

    test('an email request picks the email and fills its blanks', async ({ page }) => {
        await openChat(page);
        await send(
            page,
            'write a thank you email to Sam after an interview for the designer role at Northwind',
        );
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
        await expect(page.getByText('Hi Sam,')).toBeVisible();
        await expect(page.getByText(/speak with me about the Designer position/)).toBeVisible();
        await expect(page.getByText('Topic you discussed').first()).toBeVisible();
    });

    test('a tool picked with @ is filled from the message, and nothing else is stored', async ({
        page,
    }) => {
        await openChat(page);
        const box = page.getByRole('textbox', { name: 'Message' });
        await expect(async () => {
            await box.fill('');
            await box.pressSequentially('@email sig');
            await page
                .getByRole('option', { name: /Email signature generator/ })
                .click({ timeout: 3000 });
        }).toPass();
        await box.pressSequentially('for Lena Fischer, lena@fabrikam.example');
        await page.keyboard.press('Enter');
        await expect(page.getByText('Lena Fischer', { exact: true })).toBeVisible();
        expect(await saved(page, SIGNATURE)).toEqual({
            first: 'Lena',
            last: 'Fischer',
            email: 'lena@fabrikam.example',
        });
    });

    test('with tools on a full page, Open fills the tool in', async ({ page }) => {
        await openChat(page, { 'AI workspace: Open a tool from the chat': 'Full page' });
        await send(page, 'draft an email to Kim requesting a meeting about the budget');
        await page.getByRole('button', { name: 'Open in Email templates' }).click();
        await expect(page).toHaveURL(new RegExp(`/tools/${TEMPLATES}$`));
        await expect(main(page).getByText('20-minute call about the budget?')).toBeVisible({
            timeout: 45_000,
        });
        await expect(field(page, 'Recipient')).toHaveValue('Kim');
    });
});
