import { expect, test, type Page } from '@playwright/test';

import { awake, stubBrowser } from './support';

const UPPER = 'make this text to uppercase "uppercase"';

async function seed(page: Page, changes: Record<string, unknown>) {
    await page.addInitScript((settings) => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({ state: { changes: settings }, version: 0 }),
        );
    }, changes);
}

async function openChat(page: Page, changes: Record<string, unknown> = {}) {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
    await seed(page, changes);
    await page.goto('/ai');
    await page.waitForLoadState('networkidle');
    await awake(page);
    return page.getByRole('textbox', { name: 'Message' });
}

async function send(page: Page, text: string) {
    const box = page.getByRole('textbox', { name: 'Message' });
    await expect(async () => {
        await box.fill(text);
        await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled({ timeout: 1000 });
    }).toPass();
    await page.getByRole('button', { name: 'Send' }).click();
}

const decision = (page: Page) => page.getByRole('region', { name: 'How it decided' }).last();

test.describe('AI workspace answers', () => {
    test('utility requests open the matching utility workspace', async ({ page }) => {
        await openChat(page);
        await send(page, 'what is 15 percent of 200');
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
        await expect(page.getByText('15% of 200').first()).toBeVisible();
        await expect(page.getByText('30', { exact: true }).first()).toBeVisible();
    });

    test('accepts dropped files in the composer', async ({ page }) => {
        await openChat(page);
        await page.waitForFunction(() => {
            const data = new DataTransfer();
            data.items.add(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
            return !window.dispatchEvent(
                new DragEvent('drop', { dataTransfer: data, cancelable: true }),
            );
        });
        await expect(page.getByText('notes.txt', { exact: true })).toBeVisible();
    });

    test('the decision line sits above the answer and opens into the real steps', async ({
        page,
    }) => {
        await openChat(page);
        await send(page, UPPER);
        const line = decision(page).getByRole('button', { expanded: false });
        await expect(line).toHaveText(
            /Decided in \d+ (ms|s)· \d+ steps · on this device · \d+ tokens?/,
        );
        await line.click();
        const steps = decision(page);
        await expect(steps.getByText('Read your request')).toBeVisible();
        await expect(steps.getByText('Matched it by words')).toBeVisible();
        await expect(steps.getByText(/^\d+ pt$/).first()).toBeVisible();
        await expect(steps.getByText('Decided: UPPERCASE')).toBeVisible();
        await expect(steps.getByText(/Search by words/)).toBeVisible();
    });

    test('Show how it decided: Opened starts open, Hidden leaves only the answer', async ({
        page,
    }) => {
        await openChat(page, { 'AI workspace: Show how it decided': 'Opened' });
        await send(page, UPPER);
        await expect(decision(page).getByRole('button', { expanded: true })).toBeVisible();
        await page.evaluate(() =>
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({
                    state: { changes: { 'AI workspace: Show how it decided': 'Hidden' } },
                    version: 0,
                }),
            ),
        );
        await page.reload();
        await page.waitForLoadState('networkidle');
        await awake(page);
        await send(page, UPPER);
        await expect(
            page.getByText(/UPPERCASE · ran on your text|Done: UPPERCASE/).last(),
        ).toBeVisible();
        await expect(page.getByRole('region', { name: 'How it decided' })).toHaveCount(0);
    });

    test('the result card says Done with the time, and offers Open in, Copy and Download', async ({
        page,
    }) => {
        await openChat(page, { 'AI workspace: Open a tool from the chat': 'Full page' });
        await send(page, UPPER);
        await expect(page.getByText('Done: UPPERCASE on your text')).toBeVisible();
        await expect(page.getByText(/^\d+ (ms|s)$/).last()).toBeVisible();
        await expect(page.getByText('UPPERCASE', { exact: true }).last()).toBeVisible();
        await page.getByRole('button', { name: 'Copy', exact: true }).click();
        expect(await page.evaluate(() => window.__test.copied)).toContain('UPPERCASE');
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Download', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Text .txt' }).click();
        expect((await download).suggestedFilename()).toBe('uppercase.txt');
        await page.getByRole('button', { name: 'Open in UPPERCASE' }).click();
        await expect(page).toHaveURL(/\/tools\/uppercase/);
    });

    test('on desktop the tool opens beside the chat and the answer folds to its compact form', async ({
        page,
    }) => {
        await openChat(page);
        await send(page, UPPER);
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
        await expect(page).toHaveURL(/\/ai/);
        await expect(page.getByText('UPPERCASE · ran on your text')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Open in UPPERCASE' })).toHaveCount(0);
    });
});

test.describe('AI workspace @-mentions', () => {
    test('typing @json lists JSON tools; Enter picks a chip and send runs that tool', async ({
        page,
    }) => {
        const box = await openChat(page);
        await box.click();
        await box.pressSequentially('@json');
        const list = page.getByRole('listbox', { name: 'Tools' });
        await expect(list).toBeVisible();
        await expect(list.getByRole('option').first()).toContainText('JSON');
        await expect(box).toHaveAttribute('aria-activedescendant', /.+/);
        const name = (
            await list.getByRole('option').first().locator('span span').first().innerText()
        ).trim();
        await page.keyboard.press('Enter');
        await expect(list).toHaveCount(0);
        await expect(page.getByText(`@${name}`, { exact: true })).toBeVisible();
        await expect(box).toHaveValue('');
        await box.pressSequentially('{"a":1}');
        await page.keyboard.press('Enter');
        await expect(decision(page).getByRole('button')).toHaveText(/Decided in/);
        await decision(page).getByRole('button').first().click();
        await expect(decision(page).getByText(`You chose ${name}`)).toBeVisible();
        await expect(decision(page).getByText('Matched it by words')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
    });

    test('a picked text tool runs on the rest of the message and the choice is learnt', async ({
        page,
    }) => {
        const box = await openChat(page, {
            'AI workspace: Open a tool from the chat': 'Full page',
        });
        await box.click();
        await box.pressSequentially('@upperc');
        await page
            .getByRole('option', { name: /UPPERCASE/ })
            .first()
            .click();
        await box.pressSequentially('shout this: hello there');
        await page.keyboard.press('Enter');
        await expect(page.getByText('Done: UPPERCASE on your text')).toBeVisible();
        await expect(page.getByText('HELLO THERE', { exact: true })).toBeVisible();
        const learnt = await page.evaluate(() =>
            JSON.parse(localStorage.getItem('devtools.learnt-choices') ?? 'null'),
        );
        expect(learnt.state.choices).toEqual([{ words: ['shout'], tool: 'uppercase' }]);
    });

    test('arrows move, Esc closes, Backspace removes the chip, and email text opens nothing', async ({
        page,
    }) => {
        const box = await openChat(page);
        await box.click();
        await box.pressSequentially('write to me@site.com');
        await expect(page.getByRole('listbox')).toHaveCount(0);
        await box.fill('');
        await box.pressSequentially('@json');
        const options = page.getByRole('listbox', { name: 'Tools' }).getByRole('option');
        await expect(options.first()).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('ArrowDown');
        await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('listbox')).toHaveCount(0);
        await box.fill('');
        await box.pressSequentially('@json');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: /^Remove @/ })).toBeVisible();
        await page.keyboard.press('Backspace');
        await expect(page.getByRole('button', { name: /^Remove @/ })).toHaveCount(0);
    });

    test('no match says what to try and offers search by meaning', async ({ page }) => {
        const box = await openChat(page);
        await box.click();
        await box.pressSequentially('@zzqx');
        await expect(page.getByRole('status').getByText(/No tool matches “zzqx”/)).toBeVisible();
        await box.pressSequentially(' blorp');
        const offer = page.getByRole('button', { name: /^Search by meaning/ });
        await expect(offer).toBeVisible();
        await offer.click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
    });
});
