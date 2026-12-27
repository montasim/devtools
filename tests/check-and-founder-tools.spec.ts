import { expect, test, type Page } from '@playwright/test';

import {
    chooseMenuItem,
    copiedResult,
    inputFields,
    main,
    openTool,
    seedValues,
    stubBrowser,
    taskButton,
    tidy,
} from './support';

const BODY = 'Hello, World!';
const SECRET = "It's a Secret to Everybody";
const SIGNATURE = '757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17';
const STORED = '$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW';

async function choose(page: Page, setting: string, option: string) {
    await page.getByRole('combobox', { name: setting, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

async function write(page: Page, text: string) {
    await inputFields(page).first().click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
}

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true }).first();

const kept = (page: Page) =>
    page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));

test.beforeEach(async ({ page }) => stubBrowser(page));

test('SQL mistakes are listed with their place, and tips can be hidden', async ({ page }) => {
    await openTool(page, 'sql-checker');
    await write(page, 'SELECT * FROM orders WHERE paid_at = NULL;\nDELETE FROM carts;');
    await expect.poll(async () => tidy(await copiedResult(page))).toContain('Line 1, column 8');
    const listed = await copiedResult(page);
    expect(listed).toContain('write IS NULL');
    expect(listed).toMatch(/Line 2, column 1\s+DELETE without WHERE/);
    await page.getByRole('checkbox', { name: 'Show tips' }).click();
    await expect.poll(() => copiedResult(page)).not.toContain('SELECT *');
    await write(page, 'SELECT id FROM orders WHERE paid_at IS NULL');
    await expect.poll(() => copiedResult(page)).toContain('No problems found in 1 statement');
});

test('A webhook signature is checked, and a changed body is explained', async ({ page }) => {
    await openTool(page, 'webhook-signature-checker');
    await write(page, BODY);
    await field(page, 'Signing secret').fill(SECRET);
    await field(page, 'Request headers').fill(`X-Hub-Signature-256: sha256=${SIGNATURE}`);
    await expect(main(page).getByText('The signature matches')).toBeVisible();
    await write(page, `${BODY}\n`);
    await expect(main(page).getByText('It matches without the line break')).toBeVisible();
    expect(await kept(page)).not.toContain(SECRET);
});

test('A test request is signed as a cURL command on separate lines', async ({ page }) => {
    await openTool(page, 'webhook-signature-checker');
    await write(page, BODY);
    await page.getByRole('radio', { name: 'Sign', exact: true }).click();
    await choose(page, 'Provider', 'GitHub');
    await field(page, 'Signing secret').fill(SECRET);
    await expect.poll(() => copiedResult(page)).toContain(`sha256=${SIGNATURE}`);
    expect(await copiedResult(page)).toContain('curl -X POST https://example.com/webhook \\\n');
});

test('A password is hashed with a new salt each time and never kept', async ({ page }) => {
    await openTool(page, 'password-hash-generator');
    await expect(main(page).getByText('Type a password in Password')).toBeVisible();
    await field(page, 'Cost').fill('4');
    await field(page, 'Password').fill('correct horse');
    const hash = main(page).getByText(/^\$2b\$04\$[./A-Za-z0-9]{53}$/);
    await expect(hash).toBeVisible();
    const first = (await hash.textContent()) ?? '';
    await main(page).getByRole('button', { name: 'New', exact: true }).click();
    await expect(hash).not.toHaveText(first);
    const stored = await kept(page);
    expect(stored).not.toContain('correct horse');
    expect(stored).not.toContain('$2b$04$');
});

test('A password is checked against a stored hash', async ({ page }) => {
    await openTool(page, 'password-hash-generator');
    await choose(page, 'Task', 'Check a hash');
    await field(page, 'Password').fill('U*U');
    await expect(main(page).getByText('Paste the stored hash in Hash to check')).toBeVisible();
    await field(page, 'Hash to check').fill(STORED);
    await expect(main(page).getByText('Match: this password made this hash')).toBeVisible();
    await field(page, 'Password').fill('u*u');
    await expect(main(page).getByText('No match: this password')).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'New', exact: true })).toHaveCount(0);
    expect(await kept(page)).not.toContain(STORED);
});

test('A vesting schedule shows what has vested and what leaving costs', async ({ page }) => {
    const grant = { shares: 48000, start: '2024-01-31', asOf: '2025-03-01' };
    await seedValues(page, 'vesting-schedule', grant);
    await openTool(page, 'vesting-schedule');
    await expect(main(page).getByText('13,000 vested')).toBeVisible();
    await expect(main(page).getByText('Mon, 31 Jan 2028').first()).toBeVisible();
    await field(page, 'Leaving date').fill('2025-02-28');
    await expect(main(page).getByText('35,000 shares')).toBeVisible();
});

test('Funding rounds shrink a stake round by round', async ({ page }) => {
    await seedValues(page, 'funding-round-calculator', {
        stake: 50,
        rounds: 'Seed: 1M, 4M, 10%\nSeries A: 5M, 20M',
    });
    await openTool(page, 'funding-round-calculator');
    await expect(main(page).getByText('28% left')).toBeVisible();
    await expect(main(page).getByText('7,000,000').first()).toBeVisible();
    await page.getByRole('radio', { name: 'Post-money', exact: true }).click();
    await expect(main(page).getByText('24.38% left')).toBeVisible();
});

test('Login headers pasted with a signature are never saved or shared', async ({ page }) => {
    const sent: string[] = [];
    await page.route('**/*', (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        sent.push(route.request().postData() ?? '');
        return route.abort();
    });
    await openTool(page, 'webhook-signature-checker');
    await write(page, BODY);
    await field(page, 'Signing secret').fill(SECRET);
    const typed = `Authorization: Bearer LEAK-1\nCookie: sid=LEAK-2\nX-Hub-Signature-256: sha256=${SIGNATURE}`;
    await field(page, 'Request headers').fill(typed);
    await expect(main(page).getByText('The signature matches')).toBeVisible();
    await expect(field(page, 'Request headers')).toHaveValue(typed);
    await page.waitForTimeout(1500);
    const stored = await kept(page);
    expect(stored).toContain(SIGNATURE);
    expect(stored).not.toMatch(/LEAK-|Everybody/);
    await page
        .locator('[data-slot=task-bar]')
        .getByRole('button', { name: 'Share', exact: true })
        .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('switch', { name: 'Include secrets' })).not.toBeChecked();
    sent.length = 0;
    await dialog.getByRole('button', { name: 'Create link' }).click();
    await expect.poll(() => sent.join('\n')).toContain(SIGNATURE);
    expect(sent.join('\n')).not.toMatch(/LEAK-|Everybody/);
});

test('An old hash is gone as soon as the password changes', async ({ page }) => {
    await openTool(page, 'password-hash-generator');
    await field(page, 'Cost').fill('13');
    await field(page, 'Password').fill('first one');
    const hash = main(page).getByText(/^\$2b\$13\$/);
    await expect(hash).toBeVisible({ timeout: 20_000 });
    const first = (await hash.textContent()) ?? '';
    await field(page, 'Password').fill('second one');
    await expect(main(page).getByText(first)).toHaveCount(0, { timeout: 150 });
    await expect(hash).toBeVisible({ timeout: 20_000 });
    await expect(hash).not.toHaveText(first);
});

async function saveAndReopen(page: Page, id: string, name: string) {
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.goto('/library');
    await page
        .getByRole('button', { name: new RegExp(`^${name} · `) })
        .first()
        .click();
    await page.getByRole('button', { name: `Open in ${name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/tools/${id}`));
}

test('Saved work opens again from My library, without its secrets', async ({ page }) => {
    await openTool(page, 'sql-checker');
    await write(page, 'DELETE FROM carts;');
    await expect.poll(() => copiedResult(page)).toContain('DELETE without WHERE');
    await saveAndReopen(page, 'sql-checker', 'SQL checker');
    await expect.poll(() => copiedResult(page)).toContain('DELETE without WHERE');

    await openTool(page, 'webhook-signature-checker');
    await write(page, BODY);
    await field(page, 'Signing secret').fill(SECRET);
    await field(page, 'Request headers').fill(
        `Cookie: LEAK-3\nX-Hub-Signature-256: sha256=${SIGNATURE}`,
    );
    await expect(main(page).getByText('The signature matches')).toBeVisible();
    await saveAndReopen(page, 'webhook-signature-checker', 'Webhook signature checker');
    await expect(field(page, 'Request headers')).toHaveValue(
        `X-Hub-Signature-256: sha256=${SIGNATURE}`,
    );
    await expect(field(page, 'Signing secret')).toHaveValue('');
    expect(await kept(page)).not.toMatch(/LEAK-|Everybody/);
});

test('A saved founder calculation opens again with its numbers', async ({ page }) => {
    await openTool(page, 'funding-round-calculator');
    await field(page, 'Rounds').fill('Seed: 1M, 4M, 10%');
    await page
        .getByRole('textbox', { name: 'Your stake' })
        .or(field(page, 'Your stake'))
        .last()
        .fill('50');
    await expect(main(page).getByText('35% left')).toBeVisible();
    await saveAndReopen(page, 'funding-round-calculator', 'Funding round calculator');
    await expect(main(page).getByText('35% left')).toBeVisible();

    await openTool(page, 'vesting-schedule');
    await field(page, 'Shares').fill('48000');
    await field(page, 'Start date').fill('2024-01-31');
    await field(page, 'As of').fill('2025-03-01');
    await expect(main(page).getByText('13,000 vested')).toBeVisible();
    await saveAndReopen(page, 'vesting-schedule', 'Vesting schedule');
    await expect(main(page).getByText('13,000 vested')).toBeVisible();
});

test('A saved password hash keeps no password and no hash', async ({ page }) => {
    await openTool(page, 'password-hash-generator');
    await field(page, 'Cost').fill('5');
    await field(page, 'Password').fill('LEAK-4');
    await expect(main(page).getByText(/^\$2b\$05\$/)).toBeVisible();
    await saveAndReopen(page, 'password-hash-generator', 'Password hash generator');
    await expect(main(page).getByText('Type a password in Password')).toBeVisible();
    expect(await kept(page)).not.toMatch(/LEAK-|\$2b\$05/);
});

test('Headers being typed stay when another tab saves', async ({ page, context }) => {
    await openTool(page, 'webhook-signature-checker');
    await write(page, BODY);
    await field(page, 'Request headers').fill('Cookie: a=b\nStripe-Sig');
    const other = await context.newPage();
    await openTool(other, 'case-converter');
    await write(other, 'saved in another tab');
    await expect.poll(() => kept(page)).toContain('case-converter');
    await page.waitForTimeout(1500);
    await expect(field(page, 'Request headers')).toHaveValue('Cookie: a=b\nStripe-Sig');
});

test('The hash card keeps its place and New keeps the focus', async ({ page }) => {
    await openTool(page, 'password-hash-generator');
    await field(page, 'Cost').fill('12');
    await field(page, 'Password').fill('first one');
    const hash = main(page).getByText(/^\$2b\$12\$/);
    await expect(hash).toBeVisible({ timeout: 20_000 });
    const first = (await hash.textContent()) ?? '';
    const fresh = main(page).getByRole('button', { name: 'New', exact: true });
    await fresh.evaluate((button) => {
        const seen = new Set<number>();
        Object.assign(window, { seen });
        const look = () => {
            const now = document.contains(button) ? button.getBoundingClientRect().top : -1;
            seen.add(Math.round(now));
            requestAnimationFrame(look);
        };
        look();
    });
    await fresh.click();
    await expect(main(page).getByText(first)).toHaveCount(0);
    await expect(hash).toBeVisible({ timeout: 20_000 });
    await expect(fresh).toBeFocused();
    const places = await page.evaluate(() => [
        ...(window as unknown as { seen: Set<number> }).seen,
    ]);
    expect(places).toHaveLength(1);
});

test('Findings are told in the reader’s language, and SQL words stay SQL', async ({
    page,
    context,
    baseURL,
}) => {
    await context.addCookies([{ name: 'devtools-language', value: 'fr', url: baseURL }]);
    await openTool(page, 'sql-checker');
    await write(page, 'SELECT id FORM orders;');
    await expect(main(page).getByText(/faute de frappe pour « FROM »/)).toBeVisible();
    await write(page, 'SELECT 1;');
    await expect(main(page).getByText('✓ Aucun problème trouvé dans 1 instruction')).toBeVisible();
    await openTool(page, 'funding-round-calculator');
    await field(page, 'Votre participation').fill('50');
    await page.locator('textarea').first().fill('Seed: 1M, 4M\n5M, 20M');
    await expect(main(page).getByRole('cell', { name: 'Seed', exact: true })).toBeVisible();
    await expect(main(page).getByRole('cell', { name: 'Tour 2', exact: true })).toBeVisible();
});
