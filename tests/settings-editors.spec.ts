import { expect, test, type Page } from '@playwright/test';

import { main, openTool, stubBrowser } from './support';

const TOOL = 'find-and-replace';

async function open(page: Page, changes: Record<string, string | boolean>, text = '') {
    await stubBrowser(page);
    await page.addInitScript(
        ({ settings, typed, tool }) => {
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({ state: { changes: settings }, version: 0 }),
            );
            localStorage.setItem(
                'devtools.tool-values',
                JSON.stringify({ state: { tools: { [tool]: { text: typed } } }, version: 0 }),
            );
        },
        { settings: changes, typed: text, tool: TOOL },
    );
    await openTool(page, TOOL);
    const field = main(page).getByRole('textbox', { name: 'Input' }).first();
    await expect(field).toBeVisible();
    return field;
}

async function typed(
    page: Page,
    changes: Record<string, string | boolean>,
    keys: string[],
    text = '',
) {
    const field = await open(page, changes, text);
    await field.click();
    await field.evaluate((area: HTMLTextAreaElement) => area.setSelectionRange(0, 0));
    for (const key of keys) await page.keyboard.press(key);
    return field;
}

const style = (page: Page, property: string) =>
    main(page)
        .getByRole('textbox', { name: 'Input' })
        .first()
        .evaluate((area, name) => getComputedStyle(area).getPropertyValue(name), property);

test.describe('Editors settings change the code editors', () => {
    test('font, size, line height, ligatures, tab size and wrap', async ({ page }) => {
        await open(page, {
            'Editors: Font': 'Fira Code',
            'Editors: Font size': '16 px',
            'Editors: Line height': 'Roomy',
            'Editors: Ligatures': true,
            'Editors: Tab size': '8',
            'Editors: Word wrap': false,
        });
        await expect.poll(() => style(page, 'font-family')).toContain('Fira Code');
        expect(await style(page, 'font-size')).toBe('16px');
        expect(parseFloat(await style(page, 'line-height'))).toBeCloseTo(16 * 2.05, 0);
        expect(await style(page, 'font-variant-ligatures')).toBe('normal');
        expect(await style(page, 'tab-size')).toBe('8');
        expect(await style(page, 'white-space')).toBe('pre');
    });

    test('defaults and other fonts', async ({ page }) => {
        await open(page, { 'Editors: Font': 'System mono', 'Editors: Line height': 'Tight' });
        await expect.poll(() => style(page, 'font-family')).not.toContain('JetBrains');
        expect(await style(page, 'font-family')).toContain('ui-monospace');
        expect(await style(page, 'font-size')).toBe('14px');
        expect(parseFloat(await style(page, 'line-height'))).toBeCloseTo(14 * 1.45, 0);
        expect(await style(page, 'font-variant-ligatures')).toBe('none');
        expect(await style(page, 'white-space')).toBe('pre-wrap');
    });

    test('a font picked on the Settings page reaches inputs and results', async ({ page }) => {
        await stubBrowser(page);
        await page.goto('/settings?section=editors');
        await page.waitForLoadState('networkidle');
        await page.getByLabel('Font', { exact: true }).click();
        await page.getByRole('option', { name: 'Fira Code' }).click();
        await page.getByLabel('Font size', { exact: true }).click();
        await page.getByRole('option', { name: '16 px' }).click();
        await page.getByRole('switch', { name: 'Line numbers' }).click();
        await openTool(page, 'sort-lines');
        await main(page).getByRole('textbox', { name: 'Input' }).first().fill('b\na');
        const result = main(page).locator('[data-copy-source]').first();
        await expect(result).toContainText('a');
        await expect.poll(() => style(page, 'font-family')).toContain('Fira Code Variable');
        await expect(result).toHaveCSS('font-family', /Fira Code Variable/);
        await expect(result).toHaveCSS('font-size', '14px');
        await expect(result.locator('[data-line-number]').first()).toBeHidden();
        await expect
            .poll(() =>
                page.evaluate(() =>
                    [...document.fonts].some(
                        (font) => font.family.includes('Fira Code') && font.status === 'loaded',
                    ),
                ),
            )
            .toBe(true);
    });

    test('the preview on the Settings page shows each change at once', async ({ page }) => {
        await stubBrowser(page);
        await page.goto('/settings?section=editors');
        await page.waitForLoadState('networkidle');
        const input = page.getByRole('textbox', { name: 'Try your editor settings' });
        const result = page.locator('[data-copy-source]').first();
        for (const [name, family] of [
            ['Fira Code', /^"Fira Code Variable"/],
            ['System mono', /^ui-monospace/],
            ['JetBrains Mono', /^"JetBrains Mono Variable"/],
        ] as const) {
            await page.getByLabel('Font', { exact: true }).click();
            await page.getByRole('option', { name }).click();
            await expect(input).toHaveCSS('font-family', family);
            await expect(result).toHaveCSS('font-family', family);
        }
        await page.getByLabel('Font size', { exact: true }).click();
        await page.getByRole('option', { name: '16 px' }).click();
        await expect(input).toHaveCSS('font-size', '16px');
        await expect(result).toHaveCSS('font-size', '14px');
        await page.getByRole('switch', { name: 'Line numbers' }).click();
        await expect(result.locator('[data-line-number]').first()).toBeHidden();
        await input.fill('hello');
        await expect(result).toContainText('hello');
    });

    test('line numbers, current line and whitespace', async ({ page }) => {
        const field = await open(page, { 'Editors: Show whitespace': 'Trailing' }, 'a  \nb\tc\nd');
        const backdrop = main(page).locator('[data-slot=code-editor-backdrop]').first();
        await expect(backdrop.locator('[data-line]')).toHaveCount(3);
        await expect(backdrop.locator('[data-line="3"]')).toContainText('3');
        await expect(backdrop.locator('[data-ws]')).toHaveCount(2);
        await field.click();
        await field.evaluate((area: HTMLTextAreaElement) => {
            area.focus();
            area.setSelectionRange(5, 5);
        });
        await page.keyboard.press('ArrowRight');
        await expect(backdrop.locator('[data-current]')).toHaveAttribute('data-line', '2');
        await page.close();
    });

    test('whitespace all, and everything off', async ({ browser }) => {
        const all = await browser.newPage();
        await open(all, { 'Editors: Show whitespace': 'All' }, 'a b\tc');
        await expect(main(all).locator('[data-ws=space]')).toHaveCount(1);
        await expect(main(all).locator('[data-ws=tab]')).toHaveCount(1);
        await all.close();
        const off = await browser.newPage();
        await open(
            off,
            {
                'Editors: Line numbers': false,
                'Editors: Highlight the current line': false,
                'Editors: Show whitespace': 'None',
            },
            'a  ',
        );
        await expect(main(off).locator('[data-slot=code-editor-backdrop]')).toHaveCount(0);
        await off.close();
    });

    test('Tab and Shift+Tab use the tab size and indent', async ({ browser }) => {
        const spaces = await browser.newPage();
        const a = await typed(spaces, { 'Editors: Tab size': '4' }, ['Tab'], 'x');
        await expect(a).toHaveValue('    x');
        await spaces.keyboard.press('Shift+Tab');
        await expect(a).toHaveValue('x');
        await spaces.close();
        const tabs = await browser.newPage();
        const b = await typed(tabs, { 'Editors: Indent with': 'Tabs' }, ['Tab'], 'x');
        await expect(b).toHaveValue('\tx');
        await tabs.close();
    });

    test('brackets and quotes close, skip and delete in pairs', async ({ browser }) => {
        const on = await browser.newPage();
        const field = await typed(on, {}, []);
        await on.keyboard.type('f(');
        await expect(field).toHaveValue('f()');
        await on.keyboard.type('"');
        await expect(field).toHaveValue('f("")');
        await on.keyboard.press('Backspace');
        await expect(field).toHaveValue('f()');
        await on.keyboard.type(')');
        await expect(field).toHaveValue('f()');
        await on.close();
        const off = await browser.newPage();
        const plain = await typed(off, { 'Editors: Close brackets and quotes': false }, []);
        await off.keyboard.type('f(');
        await expect(plain).toHaveValue('f(');
        await off.close();
    });

    test('JSON is pretty-printed on paste', async ({ browser }) => {
        const paste = (page: Page) =>
            main(page)
                .getByRole('textbox', { name: 'Input' })
                .first()
                .evaluate((area) => {
                    const data = new DataTransfer();
                    data.setData('text/plain', '{"a":[1,2]}');
                    area.dispatchEvent(
                        new ClipboardEvent('paste', {
                            clipboardData: data,
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                });
        const on = await browser.newPage();
        const field = await typed(
            on,
            {
                'Editors: Format JSON on paste': true,
                'Editors: Tab size': '4',
            },
            [],
        );
        await paste(on);
        await expect(field).toHaveValue('{\n    "a": [\n        1,\n        2\n    ]\n}');
        await on.close();
        const off = await browser.newPage();
        const plain = await typed(off, {}, []);
        await paste(off);
        await expect(plain).toHaveValue('');
        await off.close();
    });

    test('Vim keys', async ({ page }) => {
        const field = await typed(page, { 'Editors: Key bindings': 'Vim' }, [], 'one two\nthree');
        const mode = main(page).locator('[data-slot=vim-mode]').first();
        await expect(mode).toHaveText('Normal');
        const caret = () => field.evaluate((area: HTMLTextAreaElement) => area.selectionStart);
        await page.keyboard.press('w');
        expect(await caret()).toBe(4);
        await page.keyboard.press('j');
        expect(await caret()).toBe(12);
        await page.keyboard.press('g');
        await page.keyboard.press('g');
        expect(await caret()).toBe(0);
        await page.keyboard.press('$');
        expect(await caret()).toBe(6);
        await page.keyboard.press('0');
        await page.keyboard.press('x');
        await expect(field).toHaveValue('ne two\nthree');
        await page.keyboard.press('u');
        await expect(field).toHaveValue('one two\nthree');
        await page.keyboard.press('y');
        await page.keyboard.press('y');
        await page.keyboard.press('p');
        await expect(field).toHaveValue('one two\none two\nthree');
        await page.keyboard.press('d');
        await page.keyboard.press('d');
        await expect(field).toHaveValue('one two\nthree');
        await page.keyboard.press('G');
        await page.keyboard.press('A');
        await expect(mode).toHaveText('Insert');
        await page.keyboard.type('!');
        await page.keyboard.press('Escape');
        await expect(mode).toHaveText('Normal');
        await page.keyboard.press('O');
        await page.keyboard.type('new');
        await page.keyboard.press('Escape');
        await expect(field).toHaveValue('one two\nnew\nthree!');
        await page.keyboard.press('z');
        await expect(field).toHaveValue('one two\nnew\nthree!');
    });

    test('Emacs keys', async ({ page }) => {
        const field = await typed(page, { 'Editors: Key bindings': 'Emacs' }, [], 'abc\ndef');
        const caret = () => field.evaluate((area: HTMLTextAreaElement) => area.selectionStart);
        await page.keyboard.press('Control+e');
        expect(await caret()).toBe(3);
        await page.keyboard.press('Control+a');
        expect(await caret()).toBe(0);
        await page.keyboard.press('Control+f');
        await page.keyboard.press('Control+n');
        expect(await caret()).toBe(5);
        await page.keyboard.press('Control+p');
        await page.keyboard.press('Control+b');
        expect(await caret()).toBe(0);
        await page.keyboard.press('Control+d');
        await expect(field).toHaveValue('bc\ndef');
        await page.keyboard.press('Control+k');
        await expect(field).toHaveValue('\ndef');
        await page.keyboard.press('Control+y');
        await expect(field).toHaveValue('bc\ndef');
    });
});
