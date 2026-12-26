import { expect, test, type Browser, type Page } from '@playwright/test';

import { safeOldLink } from '../src/lib/share-secrets';
import { TOOLS } from '../src/tools/index';
import { stubBrowser } from './support';

const MASK = '••••••••';

async function openTool(page: Page, id: string) {
    await stubBrowser(page);
    await page.goto(`/tools/${id}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-restoring]')).toHaveCount(0);
}

const shareButton = (page: Page) =>
    page.locator('[data-slot=task-bar]').getByRole('button', { name: 'Share', exact: true });

async function makeLink(page: Page, include: boolean) {
    const sent: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST') sent.push(request.postData() ?? '');
    });
    await shareButton(page).click();
    const dialog = page.getByRole('dialog');
    const choice = dialog.getByRole('switch', { name: 'Include secrets' });
    await expect(choice).not.toBeChecked();
    if (include) await choice.click();
    await dialog.getByRole('button', { name: 'Create link' }).click();
    const url = dialog.getByText(/\/s\/[a-z2-9]{8}/).first();
    await expect(url).toBeVisible({ timeout: 20_000 });
    const code = /\/s\/([a-z2-9]{8})/.exec(await url.innerText())?.[1] ?? '';
    return { code, sent: sent.join('\n') };
}

async function openLink(browser: Browser, code: string) {
    const page = await (await browser.newContext()).newPage();
    const source = await (await page.request.get(`/s/${code}`)).text();
    await page.goto(`/s/${code}`);
    await expect(page.getByText('Read-only')).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState('networkidle');
    return { page, source, text: await page.locator('body').innerText() };
}

const HMAC = '88aab3ede8d3adf94d26ab90d3bafd4a2083070c3bcce9c014ee04a443847c0b';

async function hashWithSecret(page: Page) {
    await openTool(page, 'hash-generator');
    await page.getByRole('textbox', { name: 'Input' }).fill('hello');
    await page.getByLabel('HMAC secret').first().fill('secret');
    await expect(page.getByText(HMAC).first()).toBeVisible();
}

test('a hidden HMAC secret never leaves the device, and the reader still sees the right hashes', async ({
    page,
    browser,
}) => {
    await openTool(page, 'hash-generator');
    await page.getByRole('textbox', { name: 'Input' }).fill('hello');
    await page.getByLabel('HMAC secret').first().fill('KEY-4711-xyz');
    await expect(page.getByText('5 HMACs').first()).toBeVisible();
    const { code, sent } = await makeLink(page, false);
    expect(sent).not.toContain('KEY-4711-xyz');
    const seen = await openLink(browser, code);
    expect(seen.source).not.toContain('KEY-4711-xyz');
    expect(seen.text).toContain('HMAC secret');
    expect(seen.text).toContain(MASK);
    expect(seen.text).not.toContain(
        '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    );
});

test('an included HMAC secret is shown and fills the tool without being kept', async ({
    page,
    browser,
}) => {
    await hashWithSecret(page);
    const { code } = await makeLink(page, true);
    const seen = await openLink(browser, code);
    expect(seen.text).toContain('The sender included secrets');
    expect(seen.text).toContain(HMAC);
    await seen.page
        .getByRole('button', { name: /^Open in/ })
        .first()
        .click();
    await expect(seen.page.getByText(HMAC).first()).toBeVisible({ timeout: 20_000 });
    await expect(seen.page.getByLabel('HMAC secret').first()).toHaveValue('secret');
    const kept = await seen.page.evaluate(() => localStorage.getItem('devtools.tool-values') ?? '');
    expect(JSON.parse(kept || '{}')).not.toHaveProperty('state.tools.hash-generator.secret');
});

test('stopping a link with secrets ends it', async ({ page, browser }) => {
    await hashWithSecret(page);
    const { code } = await makeLink(page, true);
    await page.getByRole('dialog').getByRole('button', { name: 'Stop link' }).click();
    await expect(page.getByRole('button', { name: 'Create link' })).toBeVisible();
    const other = await (await browser.newContext()).newPage();
    await other.goto(`/s/${code}`);
    await expect(other.getByText('This link was stopped')).toBeVisible({ timeout: 20_000 });
});

test('a generated password is masked, or the very one that was shared', async ({
    page,
    browser,
}) => {
    await openTool(page, 'password-generator');
    const made = async () => {
        const value = page.getByLabel('Generated value').first();
        await expect(value).toBeVisible();
        return (await value.innerText()).trim();
    };
    const password = await made();
    expect(password.length).toBeGreaterThan(7);
    const hidden = await makeLink(page, false);
    expect(hidden.sent).not.toContain(password);
    expect((await openLink(browser, hidden.code)).text).toContain(MASK);
    await page.getByRole('dialog').getByRole('button', { name: 'Stop link' }).click();
    await page.getByRole('switch', { name: 'Include secrets' }).click();
    await page.getByRole('button', { name: 'Create link' }).click();
    const url = page
        .getByRole('dialog')
        .getByText(/\/s\/[a-z2-9]{8}/)
        .first();
    await expect(url).toBeVisible({ timeout: 20_000 });
    const code = /\/s\/([a-z2-9]{8})/.exec(await url.innerText())?.[1] ?? '';
    expect((await openLink(browser, code)).text).toContain(await made());
});

test('a key pair shares the public key and hides the private one', async ({ page, browser }) => {
    await openTool(page, 'key-pair-generator');
    await expect(shareButton(page)).toBeEnabled({ timeout: 20_000 });
    const { code, sent } = await makeLink(page, false);
    expect(sent).not.toContain('BEGIN PRIVATE KEY');
    const { text } = await openLink(browser, code);
    expect(text).toContain('BEGIN PUBLIC KEY');
    expect(text).toContain(`Private key: ${MASK}`);
});

test('Share text hides marked passwords unless they are included', async ({ page, browser }) => {
    await stubBrowser(page);
    await page.goto('/share');
    await page.waitForFunction(() =>
        Object.keys(document.querySelector('textarea') ?? {}).some((key) =>
            key.startsWith('__reactProps'),
        ),
    );
    await page
        .getByRole('textbox', { name: 'Text to share' })
        .fill('HOST=db.local\nDB_PASSWORD=hunter2-xyz');
    await expect(page.getByRole('switch', { name: 'Include secrets' })).not.toBeChecked();
    await page.getByRole('button', { name: 'Create link' }).click();
    const link = page.getByText(/\/s\/[a-z2-9]{8}/).first();
    await expect(link).toBeVisible({ timeout: 20_000 });
    const code = /\/s\/([a-z2-9]{8})/.exec(await link.innerText())?.[1] ?? '';
    const { text, source } = await openLink(browser, code);
    expect(source).not.toContain('hunter2-xyz');
    expect(text).toContain('HOST=db.local');
    expect(text).toContain(`DB_PASSWORD=${MASK}`);
});

test('a tool without secrets has no such choice', async ({ page }) => {
    await openTool(page, 'case-converter');
    await page.getByRole('textbox', { name: 'Input' }).fill('hello world');
    await shareButton(page).click();
    await expect(page.getByRole('button', { name: 'Create link' })).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Include secrets' })).toHaveCount(0);
});

test('every tool with a secret hides it in the copy, and the server hides it again', async ({
    page,
}) => {
    await page.goto('/library');
    const report = await page.evaluate(async () => {
        const load = (path: string) => import(path) as Promise<never>;
        const { TOOLS } = (await load('/src/tools/index.ts')) as {
            TOOLS: Record<string, { id: string; effects: string; input: string; options: never }>;
        };
        const { shareCopy, guardShare, secretOptions } = (await load(
            '/src/lib/share-secrets.ts',
        )) as Record<string, (...given: unknown[]) => Record<string, unknown>>;
        const checked: string[] = [];
        const leaks: string[] = [];
        for (const tool of Object.values(TOOLS)) {
            const shape = (tool.options as { shape: Record<string, unknown> }).shape;
            const filled = Object.fromEntries(
                Object.keys(shape).map((key) => [key, `MARK-${key}-1`]),
            );
            const found = secretOptions?.(tool.id, filled) as unknown as { value: string }[];
            if (!found.length && tool.effects !== 'secret') continue;
            checked.push(tool.id);
            const options = Object.fromEntries(
                Object.entries(filled).filter(([, value]) =>
                    found.some((item) => item.value === value),
                ),
            );
            const echo = found.map((item) => item.value).join(' ');
            const fake = { ...tool, emailText: () => echo, shareText: undefined };
            const copy = shareCopy?.(fake, { content: 'x', options, result: null }, false);
            const guarded = guardShare?.(tool, { content: 'x', options });
            if (/MARK-/.test(JSON.stringify([copy, guarded]))) leaks.push(tool.id);
            if (tool.effects === 'secret' && !copy?.has) leaks.push(`${tool.id}: no choice`);
        }
        return { checked, leaks };
    });
    expect(report.leaks).toEqual([]);
    expect(report.checked).toEqual(
        expect.arrayContaining([
            'hash-generator',
            'jwt-decoder',
            'jwt-generator',
            'totp-generator',
            'encrypt-text',
            'http-client',
            'stun-turn-tester',
            'password-generator',
            'ssh-key-generator',
        ]),
    );
    test.info().annotations.push({ type: 'checked', description: report.checked.join(' ') });
});

test('the HTTP client hides its token, or lists it, and a reader never repeats the request', async ({
    page,
    browser,
}) => {
    const answer = (target: Page) =>
        target.route('https://api.example.test/**', (route) =>
            route.fulfill({
                status: 200,
                headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
                body: '{"ok":true}',
            }),
        );
    await answer(page);
    await openTool(page, 'http-client');
    await page
        .getByRole('textbox', { name: 'URL' })
        .first()
        .fill('https://api.example.test/me?token=QWERTOKEN77');
    await page.getByRole('combobox', { name: 'Send via' }).first().click();
    await page
        .getByRole('option', { name: /browser/i })
        .first()
        .click();
    await page.getByRole('button', { name: 'Send', exact: true }).first().click();
    await expect(shareButton(page)).toBeEnabled({ timeout: 20_000 });
    const { code, sent } = await makeLink(page, false);
    expect(sent).not.toContain('QWERTOKEN77');
    expect((await openLink(browser, code)).source).not.toContain('QWERTOKEN77');
    await page.getByRole('dialog').getByRole('button', { name: 'Stop link' }).click();
    await page.getByRole('switch', { name: 'Include secrets' }).click();
    await page.getByRole('button', { name: 'Create link' }).click();
    const url = page
        .getByRole('dialog')
        .getByText(/\/s\/[a-z2-9]{8}/)
        .first();
    await expect(url).toBeVisible({ timeout: 20_000 });
    const other = /\/s\/([a-z2-9]{8})/.exec(await url.innerText())?.[1] ?? '';
    expect((await openLink(browser, other)).text).toContain('QWERTOKEN77');
});

test('a link made before secrets could be hidden no longer gives them away', () => {
    const tool = TOOLS['hash-generator'];
    if (!tool) throw new Error('missing');
    const old = safeOldLink(tool, { content: 'hello', options: { secret: 'OLD-KEY-1' } });
    expect(JSON.stringify(old)).not.toContain('OLD-KEY-1');
    expect(old.secrets?.result).toContain('Ask the sender for a new one');
    const plain = { content: 'hello', options: { format: 'Hex' } };
    expect(safeOldLink(tool, plain)).toEqual(plain);
});
