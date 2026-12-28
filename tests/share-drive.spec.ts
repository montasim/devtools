import { deflateSync } from 'node:zlib';

import { expect, test, type Page, type Route } from '@playwright/test';

import { inputFields, openTool, stubBrowser } from './support';

test.skip(Boolean(process.env.PORT), 'the client ID is set only in the production test build');

const LINK = 'https://drive.google.com/file/d/file-1/view?usp=drivesdk';
const FOLLOW = 'https://www.googleapis.com/upload/drive/v3/files?upload_id=big';

type SignIn = 'ok' | 'popup_closed' | 'popup_failed_to_open' | 'access_denied' | 'other_scope';
type Setup = {
    signIn?: SignIn;
    script?: 'blocked';
    upload?: { status: number; body?: string };
    permission?: number;
    slow?: boolean;
};

const googleScript = (signIn: SignIn) => `
window.signIns = 0;
window.google = { accounts: { oauth2: { initTokenClient: (config) => ({ requestAccessToken: () => {
    window.signIns += 1;
    window.askedScope = config.scope;
    const kind = ${JSON.stringify(signIn)};
    setTimeout(() => {
        if (kind.startsWith('popup')) return config.error_callback({ type: kind });
        if (kind === 'access_denied') return config.callback({ error: kind });
        config.callback({ access_token: 'token-1', expires_in: 3600, scope: kind === 'ok' ? config.scope : 'openid' });
    }, 50);
} }) } } };`;

async function stubDrive(page: Page, setup: Setup = {}) {
    const calls: { method: string; url: string; auth?: string; body: string }[] = [];
    await page.context().route('https://accounts.google.com/gsi/client', (route) =>
        setup.script === 'blocked'
            ? route.abort()
            : route.fulfill({
                  contentType: 'text/javascript',
                  body: googleScript(setup.signIn ?? 'ok'),
              }),
    );
    const answer = (route: Route, status: number, body: unknown, headers = {}) =>
        route.fulfill({
            status,
            headers: {
                'access-control-allow-origin': '*',
                'access-control-allow-headers': '*, authorization',
                'access-control-allow-methods': '*',
                'access-control-expose-headers': 'location',
                ...headers,
            },
            contentType: 'application/json',
            body: typeof body === 'string' ? body : JSON.stringify(body),
        });
    await page.context().route('https://www.googleapis.com/**', async (route) => {
        const request = route.request();
        if (request.method() === 'OPTIONS') return answer(route, 200, '');
        const url = request.url();
        calls.push({
            method: request.method(),
            url,
            auth: request.headers().authorization,
            body: request.postDataBuffer()?.toString('latin1') ?? '',
        });
        if (request.method() === 'DELETE') return answer(route, 204, '');
        if (url.includes('/permissions'))
            return answer(route, setup.permission ?? 200, { id: 'anyoneWithLink' });
        if (setup.upload) return answer(route, setup.upload.status, setup.upload.body ?? '{}');
        if (url.includes('uploadType=resumable'))
            return answer(route, 200, '', { location: FOLLOW });
        if (setup.slow) await new Promise((wait) => setTimeout(wait, 4000));
        return answer(route, 200, { id: 'file-1', webViewLink: LINK }).catch(() => undefined);
    });
    return calls;
}

const shareButton = (page: Page) =>
    page.locator('[data-slot=task-bar]').getByRole('button', { name: 'Share', exact: true });

async function driveTab(page: Page) {
    await expect(shareButton(page)).toBeEnabled({ timeout: 20_000 });
    await shareButton(page).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'Google Drive' }).click();
    return dialog;
}

async function reversed(page: Page, setup?: Setup) {
    await stubBrowser(page);
    const calls = await stubDrive(page, setup);
    await openTool(page, 'reverse-lines');
    await inputFields(page).first().click();
    await page.keyboard.insertText('one\ntwo');
    return { calls, dialog: await driveTab(page) };
}

const go = 'Upload and create link';
const copied = (page: Page) =>
    page.evaluate(() => (window as unknown as { __test: { copied: string[] } }).__test.copied);

test('a result goes to Google Drive, becomes a public link, and can be stopped', async ({
    page,
}) => {
    const { calls, dialog } = await reversed(page);
    expect(calls, 'nothing is sent before the person asks').toEqual([]);
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText(LINK)).toBeVisible();
    await expect(dialog.getByText('kept in your Google Drive', { exact: false })).toBeVisible();
    expect(await copied(page)).toContain(LINK);
    const [upload, permission] = calls;
    expect(upload?.auth).toBe('Bearer token-1');
    expect(upload?.url).toContain('uploadType=multipart');
    expect(upload?.body).toMatch(/"name":"[^"]+\.\w+"/);
    expect(upload?.body).toContain('two\none');
    expect(permission?.url).toContain('/files/file-1/permissions');
    expect(JSON.parse(permission?.body ?? '{}')).toEqual({ role: 'reader', type: 'anyone' });
    expect(
        await page.evaluate(() => (window as unknown as { askedScope: string }).askedScope),
        'only files this site makes',
    ).toBe('https://www.googleapis.com/auth/drive.file');
    const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, document.cookie]));
    expect(kept, 'the sign-in is never saved').not.toContain('token-1');

    await dialog.getByRole('button', { name: 'Stop link' }).click();
    await expect(dialog.getByRole('button', { name: go })).toBeVisible();
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE' });
    expect(calls.at(-1)?.url).toContain('/files/file-1/permissions/anyoneWithLink');
    expect(
        await page.evaluate(() => (window as unknown as { signIns: number }).signIns),
        'one sign-in is enough',
    ).toBe(1);
});

for (const [name, setup, words] of [
    ['a closed window', { signIn: 'popup_closed' }, 'window was closed'],
    ['a blocked window', { signIn: 'popup_failed_to_open' }, 'Allow pop-ups'],
    ['denied access', { signIn: 'access_denied' }, 'access wasn’t allowed'],
    ['access left unticked', { signIn: 'other_scope' }, 'access wasn’t allowed'],
    [
        'a full Drive',
        { upload: { status: 403, body: '{"reason":"storageQuotaExceeded"}' } },
        'Google Drive is full',
    ],
    ['an expired sign-in', { upload: { status: 401 } }, 'sign in again'],
] as [string, Setup, string][])
    test(`${name} says so and can be tried again`, async ({ page }) => {
        const { calls, dialog } = await reversed(page, setup);
        await dialog.getByRole('button', { name: go }).click();
        await expect(dialog.getByText(words, { exact: false })).toBeVisible();
        await expect(dialog.getByRole('button', { name: go })).toBeEnabled();
        if (setup.signIn) expect(calls).toEqual([]);
    });

test('a blocked Google script says so and offers another try', async ({ page }) => {
    const { dialog } = await reversed(page, { script: 'blocked' });
    await expect(dialog.getByText('Google couldn’t be reached', { exact: false })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Try again' })).toBeEnabled();
});

test('an account without public links is told the file is private', async ({ page }) => {
    const { dialog } = await reversed(page, { permission: 403 });
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText('Google didn’t make it public', { exact: false })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Stop link' })).toHaveCount(0);
    expect(await copied(page), 'a private link is not copied as if it worked').not.toContain(LINK);
});

test('Cancel stops an upload', async ({ page }) => {
    const { calls, dialog } = await reversed(page, { slow: true });
    await dialog.getByRole('button', { name: go }).click();
    await expect.poll(() => calls.length).toBe(1);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog.getByRole('button', { name: go })).toBeEnabled();
    await page.waitForTimeout(5000);
    expect(calls, 'the file is never made public').toHaveLength(1);
    await expect(dialog.getByText(LINK)).toHaveCount(0);
});

test('a secret is uploaded as dots unless it is included', async ({ page }) => {
    await stubBrowser(page);
    const calls = await stubDrive(page);
    await openTool(page, 'password-generator');
    const value = page.getByLabel('Generated value').first();
    await expect(value).toBeVisible();
    const password = (await value.innerText()).trim();
    const dialog = await driveTab(page);
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText(LINK)).toBeVisible();
    expect(calls[0]?.body).not.toContain(password);
    await dialog.getByRole('button', { name: 'Stop link' }).click();
    await dialog.getByRole('switch', { name: 'Include secrets' }).click();
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText(LINK)).toBeVisible();
    const last = calls.filter(({ url }) => url.includes('uploadType')).at(-1);
    expect(last?.body).toContain(Buffer.from(password).toString('latin1'));
});

function noisePng(size: number) {
    const rows = Buffer.alloc((size * 3 + 1) * size);
    let seed = 7;
    for (let at = 0; at < rows.length; at++) {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
        rows[at] = at % (size * 3 + 1) ? seed >> 16 : 0;
    }
    const table = Array.from({ length: 256 }, (_, n) => {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        return c >>> 0;
    });
    const part = (name: string, data: Buffer) => {
        const body = Buffer.concat([Buffer.from(name), data]);
        let crc = 0xffffffff;
        for (const byte of body) crc = (table[(crc ^ byte) & 255] ?? 0) ^ (crc >>> 8);
        const out = Buffer.alloc(body.length + 8);
        out.writeUInt32BE(data.length, 0);
        body.copy(out, 4);
        out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
        return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(size, 0);
    head.writeUInt32BE(size, 4);
    head.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        part('IHDR', head),
        part('IDAT', deflateSync(rows)),
        part('IEND', Buffer.alloc(0)),
    ]);
}

test('a picture made on the device goes up too, a large one in its own upload', async ({
    page,
}) => {
    await stubBrowser(page);
    const calls = await stubDrive(page);
    await page.goto('/tools/image-rotator');
    await page.waitForLoadState('networkidle');
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Choose images' }).click(),
    ]);
    await chooser.setFiles({ name: 'noise.png', mimeType: 'image/png', buffer: noisePng(1700) });
    const dialog = await driveTab(page);
    await expect(dialog.getByRole('radio', { name: 'PNG (.png)' })).toBeVisible();
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText(LINK)).toBeVisible({ timeout: 40_000 });
    expect(
        calls.map(({ method, url }) => [method, /resumable|upload_id|permissions/.exec(url)?.[0]]),
    ).toEqual([
        ['POST', 'resumable'],
        ['PUT', 'upload_id'],
        ['POST', 'permissions'],
    ]);
    expect(calls[0]?.body).toContain('.png');
    expect(calls[1]?.auth, 'the upload address needs no token').toBeUndefined();
});

test('the AI chat has no file, so it has no Google Drive tab', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    const share = page.getByRole('button', { name: 'Share', exact: true }).last();
    await share.click();
    await expect(page.getByRole('dialog').getByRole('radio', { name: 'Link' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Google Drive' })).toHaveCount(0);
});

test('the window fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await stubBrowser(page);
    await stubDrive(page);
    await openTool(page, 'reverse-lines');
    await inputFields(page).first().click();
    await page.keyboard.insertText('one\ntwo');
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Share' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'Google Drive' }).click();
    const last = await dialog.getByRole('radio', { name: 'Work with AI' }).boundingBox();
    expect((last?.x ?? 0) + (last?.width ?? 999)).toBeLessThanOrEqual(375 - 12);
    await dialog.getByRole('button', { name: go }).click();
    await expect(dialog.getByText(LINK)).toBeVisible();
});
