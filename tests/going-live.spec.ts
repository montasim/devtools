import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

const MAIL = join(tmpdir(), 'devtools-next-mail.json');

const ready = (page: Page) => page.waitForLoadState('networkidle');

async function makeKey(page: Page) {
    const email = `test-${Date.now()}@example.com`;
    await page.goto('/settings/keys');
    await ready(page);
    await page.getByLabel('Key name').fill('Test app');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Email me a key' }).click();
    await expect(page.getByText('Check your email')).toBeVisible();
    const mail = JSON.parse(await readFile(MAIL, 'utf8')) as { to: string; text: string };
    expect(mail.to).toBe(email);
    const token = /#confirm=([\w-]+)/.exec(mail.text)?.[1] ?? '';
    await page.goto('/');
    await page.goto(`/settings/keys#confirm=${token}`);
    await page.getByRole('button', { name: 'Show the key' }).click();
    const key = (await page.getByText(/^dtk_[\w-]{20,}/).innerText()).trim();
    expect(new URL(page.url()).hash).toBe('');
    return { key, token };
}

test('a key comes by email, works for the API and MCP, and stops when revoked', async ({
    page,
    request,
}) => {
    const { key, token } = await makeKey(page);
    const headers = { Authorization: `Bearer ${key}` };
    const call = () =>
        request.post('/api/v1/tools/json/minify', { headers, data: { input: '{ "a": 1 }' } });
    expect((await call()).status()).toBe(200);

    await page.goto('/mcp');
    await ready(page);
    await page.getByPlaceholder(/dtk_/).first().fill(key);
    await page
        .getByRole('button', { name: /Test the connection|Test/ })
        .first()
        .click();
    await expect(page.getByText(/Connected · \d+ tools ready/)).toBeVisible();
    await page
        .getByPlaceholder(/dtk_/)
        .first()
        .fill(`${key.slice(0, -2)}zz`);
    await page.getByRole('button', { name: /Test/ }).first().click();
    await expect(page.getByText('The server doesn’t know this key')).toBeVisible();

    await page.goto(`/settings/keys#confirm=${token}`);
    await expect(page.getByText(/already used or has expired/)).toBeVisible();
    await page.getByLabel('Key to revoke').fill(key);
    await page.getByRole('button', { name: 'Revoke key' }).click();
    await page.getByRole('button', { name: 'Revoke', exact: true }).click();
    await expect(page.getByText(/^Revoked\./)).toBeVisible();
    expect((await call()).status()).toBe(401);
});

test('a short link goes where it says, counts clicks and can be stopped', async ({
    page,
    request,
    context,
}) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/short');
    await ready(page);
    const box = page.getByPlaceholder('Paste a long link').first();
    await box.fill('javascript:alert(1)');
    await page.getByRole('button', { name: 'Shorten', exact: true }).click();
    await expect(page.getByText('Only http and https links can be shortened.')).toBeVisible();
    await page.getByPlaceholder('Paste a long link').first().fill('example.com/a?b=1');
    await page.getByRole('button', { name: 'Shorten', exact: true }).click();
    await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toMatch(/\/[a-z2-9]{8}$/);
    const short = await page.evaluate(() => navigator.clipboard.readText());
    const visit = () => request.get(short, { maxRedirects: 0 });
    const answer = await visit();
    expect(answer.status()).toBe(302);
    expect(answer.headers().location).toBe('https://example.com/a?b=1');
    await visit();
    await page.goto('/library?view=short');
    await expect(page.getByText(/2 clicks|^2$/).first()).toBeVisible();

    await page.goto('/short');
    await ready(page);
    await page
        .getByRole('button', { name: /^More for / })
        .first()
        .click();
    await page.getByRole('menuitem', { name: 'Stop the link' }).click();
    await expect(page.getByText('Ended · 1')).toBeVisible();
    const code = short.slice(-8);
    await page.goto(`/${code}`);
    await expect(page.getByText('This link was stopped')).toBeVisible();
});

test('unknown addresses are 404 and pages carry their own name and safe headers', async ({
    request,
}) => {
    for (const path of [
        '/nope',
        '/tools/nope',
        '/browse/nope',
        '/games/nope',
        '/reference/nope',
        '/abcdefgh',
    ])
        expect((await request.get(path)).status(), path).toBe(404);
    const answer = await request.get('/tools/merge-pdf');
    const html = await answer.text();
    expect(html).toContain('<title>Merge PDF · DevTools</title>');
    expect(html).toMatch(/<main[ >]/);
    expect(answer.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(answer.headers()['x-content-type-options']).toBe('nosniff');
    const map = await (await request.get('/sitemap.xml')).text();
    expect(map).toContain('/tools/merge-pdf</loc>');
    expect(await (await request.get('/robots.txt')).text()).toContain('sitemap.xml');
});

test('a page whose code can’t load shows the crash page, not a blank one', async ({ page }) => {
    await page.goto('/browse/pdf');
    await ready(page);
    await page.evaluate(() => sessionStorage.setItem('devtools.reloaded-at', String(Date.now())));
    await page.route(/\/assets\/|page-types\//, (route) => route.abort());
    await page
        .getByRole('button', { name: /^Merge PDF/ })
        .first()
        .click();
    await expect(page.getByText('Merge PDF stopped')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
});

test('a webhook inbox keeps what it catches', async ({ page, request }) => {
    await page.goto('/tools/webhook-inbox');
    await ready(page);
    const start = page.getByRole('button', { name: 'New address' });
    await start.click();
    const address = page.getByText(/\/api\/webhook\/[\w-]+/).first();
    await expect(address).toBeVisible();
    const path = /\/api\/webhook\/[\w-]+/.exec(await address.innerText())?.[0] ?? '';
    expect((await request.post(path, { data: { order: 'A17' } })).ok()).toBe(true);
    await expect(page.getByText(/A17|POST/).first()).toBeVisible();
});

test('a tool stays on screen when a wide window becomes a phone', async ({ page }) => {
    await page.goto('/tools/json-studio');
    await ready(page);
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(page.locator('[data-slot=workspace-main]')).toBeVisible();
});
