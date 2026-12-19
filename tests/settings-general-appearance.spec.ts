import { expect, test, type Page } from '@playwright/test';

import { inputFields, main, openTool, stubBrowser, taskButton } from './support';

type Changes = Record<string, string | boolean>;

async function seed(page: Page, changes: Changes, shell?: Record<string, unknown>) {
    await page.addInitScript(
        ({ changes, shell }) => {
            if (sessionStorage.getItem('seeded-settings')) return;
            sessionStorage.setItem('seeded-settings', '1');
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({ state: { changes }, version: 0 }),
            );
            localStorage.setItem(
                'devtools.theme',
                JSON.stringify({ state: { theme: 'light' }, version: 0 }),
            );
            if (shell)
                localStorage.setItem(
                    'devtools.shell',
                    JSON.stringify({
                        state: {
                            collapsed: false,
                            favouritesOpen: false,
                            hiddenPanels: [],
                            ...shell,
                        },
                        version: 0,
                    }),
                );
        },
        { changes, shell },
    );
}

async function write(page: Page, changes: Changes) {
    await page.evaluate((changes) => {
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({ state: { changes }, version: 0 }),
        );
    }, changes);
    await page.reload();
}

const colourOf = (page: Page, value: string) =>
    page.evaluate((value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const colour = getComputedStyle(probe).color;
        probe.remove();
        return colour;
    }, value);

const html = (page: Page, name: string) =>
    page.evaluate((name) => document.documentElement.getAttribute(name), name);

const RECENT = [
    'camel-case',
    'pascal-case',
    'snake-case',
    'unicode-inspector',
    'json-studio',
    'merge-pdf',
    'image-compressor',
    'invoice-generator',
    'remove-background',
    'kebab-case',
];

test.beforeEach(async ({ page }) => {
    await stubBrowser(page);
});

test.describe('General', () => {
    test('Start page opens the AI workspace once per visit', async ({ page }) => {
        await seed(page, { 'General: Start page': 'AI workspace' });
        await page.goto('/');
        await expect(page).toHaveURL(/\/ai$/);
        await page.goto('/');
        await page.waitForTimeout(800);
        await expect(page).toHaveURL(/localhost:\d+\/$/);
    });

    test('Start page opens the last tool', async ({ page }) => {
        await seed(page, { 'General: Start page': 'Last tool' }, { recentTools: ['camel-case'] });
        await page.goto('/');
        await expect(page).toHaveURL(/\/tools\/camel-case$/);
    });

    test('Start page Home stays on Home', async ({ page }) => {
        await seed(page, {}, { recentTools: ['camel-case'] });
        await page.goto('/');
        await page.waitForTimeout(800);
        await expect(page).toHaveURL(/localhost:\d+\/$/);
    });

    test('Update results On Run waits for Run', async ({ page }) => {
        await seed(page, { 'General: Update results': 'On Run' });
        await openTool(page, 'unicode-inspector');
        await inputFields(page).first().click();
        await page.keyboard.insertText('A');
        const notice = main(page).getByText('Results wait for Run');
        await expect(notice).toBeVisible();
        await expect(main(page)).not.toContainText('U+0041');
        await main(page).getByRole('button', { name: 'Run', exact: true }).click();
        await expect(main(page)).toContainText('U+0041');
        await expect(notice).toBeHidden();
        await page.keyboard.insertText('B');
        await expect(notice).toBeVisible();
        await page.keyboard.press('Control+Enter');
        await expect(main(page)).toContainText('U+0042');
    });

    test('Update results After a pause waits for typing to stop', async ({ page }) => {
        await seed(page, { 'General: Update results': 'After a pause' });
        await openTool(page, 'unicode-inspector');
        await inputFields(page).first().click();
        await page.keyboard.insertText('A');
        await page.waitForTimeout(150);
        await expect(main(page)).not.toContainText('U+0041');
        await expect(main(page)).toContainText('U+0041');
        await expect(main(page).getByText('Results wait for Run')).toHaveCount(0);
    });

    test('Recent tools in the sidebar follows the count', async ({ page }) => {
        await seed(
            page,
            { 'General: Recent tools in the sidebar': '3 tools' },
            {
                recentTools: RECENT,
            },
        );
        await page.goto('/');
        await expect(page.getByRole('button', { name: /^Recent/ })).toBeVisible();
        await expect(page.locator('[data-tool-id]')).toHaveCount(3);
    });

    test('Recent tools default to 5', async ({ page }) => {
        await seed(page, {}, { recentTools: RECENT });
        await page.goto('/');
        await expect(page.locator('[data-tool-id]')).toHaveCount(5);
    });

    test('A file dropped on Home opens the AI workspace with it', async ({ page }) => {
        await seed(page, { 'General: A file dropped on Home': 'AI workspace' });
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await expect(async () => {
            await page.evaluate(() => {
                const data = new DataTransfer();
                data.items.add(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
                window.dispatchEvent(
                    new DragEvent('drop', { dataTransfer: data, cancelable: true }),
                );
            });
            await expect(page).toHaveURL(/\/ai$/, { timeout: 1000 });
        }).toPass();
        await expect(page.getByText('notes.txt')).toBeVisible();
    });

    test('Notices show top right', async ({ page }) => {
        await seed(page, { 'General: Notices': 'Top right' });
        await openTool(page, 'unicode-inspector');
        await inputFields(page).first().click();
        await page.keyboard.insertText('A');
        await taskButton(page, 'Save').click();
        await page.getByRole('menuitem', { name: 'Save to Library' }).click();
        const stack = page.getByRole('region', { name: 'Notifications' });
        await expect(stack).toBeVisible();
        const box = await stack.boundingBox();
        expect(box && box.y < 200 && box.x > 700).toBe(true);
    });

    test('Notices show bottom right by default', async ({ page }) => {
        await seed(page, {});
        await openTool(page, 'unicode-inspector');
        await inputFields(page).first().click();
        await page.keyboard.insertText('A');
        await taskButton(page, 'Save').click();
        await page.getByRole('menuitem', { name: 'Save to Library' }).click();
        const box = await page.getByRole('region', { name: 'Notifications' }).boundingBox();
        expect(box && box.y > 600).toBe(true);
    });

    for (const longer of [true, false]) {
        test(`Keep notices longer ${longer ? 'on' : 'off'}`, async ({ page }) => {
            await seed(page, { 'General: Keep notices longer': longer });
            await openTool(page, 'unicode-inspector');
            await inputFields(page).first().click({ button: 'right' });
            await page.getByRole('menuitem', { name: /^Copy/ }).first().click();
            const notice = page
                .getByRole('region', { name: 'Notifications' })
                .getByText('Nothing selected');
            await expect(notice).toBeVisible();
            await page.waitForTimeout(7000);
            if (longer) await expect(notice).toBeVisible();
            else await expect(notice).toBeHidden();
        });
    }

    test('Sound when long work finishes plays a beep in the background', async ({ page }) => {
        await seed(page, { 'General: Sound when long work finishes': true });
        await page.addInitScript(() => {
            const played = { count: 0 };
            (window as unknown as { __beeps: typeof played }).__beeps = played;
            const Real = window.AudioContext;
            window.AudioContext = class extends Real {
                createOscillator() {
                    const tone = super.createOscillator();
                    const start = tone.start.bind(tone);
                    tone.start = (when?: number) => {
                        played.count += 1;
                        start(when);
                    };
                    return tone;
                }
            };
        });
        await page.goto('/');
        const beeps = () =>
            page.evaluate(async () => {
                const { chimeWhenHidden } = await import('/src/lib/chime.ts' as string);
                (chimeWhenHidden as () => void)();
                return (window as unknown as { __beeps: { count: number } }).__beeps.count;
            });
        expect(await beeps()).toBe(0);
        await page.evaluate(() =>
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }),
        );
        expect(await beeps()).toBe(1);
    });

    test('Ask before leaving unsaved work', async ({ page }) => {
        await seed(page, { 'General: Ask before leaving unsaved work': true });
        await openTool(page, 'unicode-inspector');
        await inputFields(page).first().click();
        await page.keyboard.insertText('A');
        await expect(main(page)).toContainText('U+0041');
        await page.mouse.click(5, 5);
        const asked = page.waitForEvent('dialog');
        void page.close({ runBeforeUnload: true });
        const dialog = await asked;
        expect(dialog.type()).toBe('beforeunload');
        await dialog.accept();
    });

    test('Show what’s new: once, dismissible, and off', async ({ page }) => {
        await seed(page, {});
        await page.goto('/');
        const card = page.getByText(/What’s new in/);
        await expect(card).toBeVisible();
        await card.locator('..').locator('..').getByRole('button', { name: 'Dismiss' }).click();
        await expect(card).toBeHidden();
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(card).toBeHidden();
    });

    test('Show what’s new off hides the card', async ({ page }) => {
        await seed(page, { 'General: Show what’s new after an update': false });
        await page.goto('/');
        await page.waitForLoadState('networkidle');
        await expect(page.getByText(/What’s new in/)).toHaveCount(0);
    });
});

test.describe('Appearance', () => {
    test('Accent colour changes the primary colour', async ({ page }) => {
        await seed(page, {});
        await page.goto('/');
        expect(await colourOf(page, 'var(--primary)')).toBe('rgb(33, 128, 79)');
        await write(page, { 'Appearance: Accent colour': '#3e63dd' });
        expect(await colourOf(page, 'var(--primary)')).toBe('rgb(62, 99, 221)');
        expect(await colourOf(page, 'var(--ring)')).toBe('rgb(62, 99, 221)');
    });

    test('Group colours off makes icons neutral', async ({ page }) => {
        await seed(page, { 'Appearance: Group colours': false });
        await page.goto('/');
        const glyph = page.locator('[style*="--h:"]').first();
        await expect(glyph).toBeAttached();
        expect(
            await glyph.evaluate((element) => getComputedStyle(element).getPropertyValue('--h')),
        ).toContain('#64748b');
    });

    test('Interface size zooms the app', async ({ page }) => {
        await seed(page, { 'Appearance: Interface size': '125%' });
        await page.goto('/');
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).zoom)).toBe(
            '1.25',
        );
    });

    test('Density Compact tightens spacing', async ({ page }) => {
        await seed(page, {});
        await page.goto('/');
        const gap = () =>
            page.evaluate(() => {
                const probe = document.createElement('div');
                probe.className = 'p-4';
                document.body.append(probe);
                const padding = getComputedStyle(probe).paddingTop;
                probe.remove();
                return padding;
            });
        expect(await gap()).toBe('16px');
        await write(page, { 'Appearance: Density': 'Compact' });
        expect(await html(page, 'data-density')).toBe('compact');
        expect(await gap()).toBe('12.8px');
    });

    test('Sidebar Icons starts collapsed', async ({ page }) => {
        await seed(page, { 'Appearance: Sidebar': 'Icons' });
        await page.goto('/');
        await expect(page.getByRole('button', { name: 'Expand the sidebar' })).toBeVisible();
    });

    test('Motion Reduced stops animations when the device allows them', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await seed(page, { 'Appearance: Motion': 'Reduced' });
        await page.goto('/');
        expect(await html(page, 'data-motion')).toBe('off');
        const chip = page.locator('[class*="motion-safe:duration-200"]').first();
        expect(
            await chip.evaluate((element) => getComputedStyle(element).transitionDuration),
        ).toMatch(/^(0s|1e-05s)/);
    });

    test('Motion Full keeps animations when the device reduces them', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await seed(page, { 'Appearance: Motion': 'Full' });
        await page.goto('/');
        expect(await html(page, 'data-motion')).toBe('on');
        const chip = page.locator('[class*="motion-safe:duration-200"]').first();
        expect(
            await chip.evaluate((element) => getComputedStyle(element).transitionDuration),
        ).toContain('0.2s');
    });

    test('Motion Device follows the device', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await seed(page, {});
        await page.goto('/');
        expect(await html(page, 'data-motion')).toBe('off');
    });

    test('Contrast More strengthens muted text and borders', async ({ page }) => {
        await seed(page, { 'Appearance: Contrast': 'More' });
        await page.goto('/');
        expect(await colourOf(page, 'var(--muted-foreground)')).toBe('rgb(51, 65, 85)');
        expect(await colourOf(page, 'var(--border)')).toBe('rgb(203, 213, 225)');
    });
});
