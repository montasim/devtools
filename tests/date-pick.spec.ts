import { expect, test, type Page } from '@playwright/test';

import settings from '../src/data/tool-settings.json' with { type: 'json' };
import { stubBrowser } from './support';

const frame = (page: Page) => page.locator('[data-slot=inspector-frame]');

async function open(page: Page, id: string) {
    await stubBrowser(page);
    await page.addInitScript(() => {
        HTMLInputElement.prototype.showPicker = function (this: HTMLInputElement) {
            document.title = `picker ${this.type} ${this.value}`;
        };
    });
    await page.goto(`/tools/${id}`);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 45_000 });
}

test('every setting checked as a date has the calendar', () => {
    const without = Object.entries(settings as Record<string, { f: Record<string, unknown>[] }>)
        .flatMap(([id, tool]) => tool.f.map((field) => ({ id, ...field })))
        .filter((field) => /^(?:day|date)$/.test(String((field as { fmt?: string }).fmt)))
        .filter((field) => !('pick' in field));
    expect(without).toEqual([]);
});

test('a date can be typed or picked', async ({ page }) => {
    await open(page, 'age-calculator');
    const birth = frame(page).getByRole('textbox', { name: 'Birth date' });
    await birth.fill('1990-01-01');
    await frame(page).getByRole('button', { name: 'Pick birth date' }).click();
    await expect(page).toHaveTitle('picker date 1990-01-01');
    await frame(page).locator('input[type=date]').first().fill('2000-02-29');
    await expect(birth).toHaveValue('2000-02-29');
    await frame(page).locator('input[type=date]').last().fill('2026-01-01');
    await expect(page.getByText('25 years, 10 months, 3 days')).toBeVisible();
});

test('a date with a time keeps its time in the calendar', async ({ page }) => {
    await open(page, 'countdown');
    const target = frame(page).getByRole('textbox', { name: 'Target' });
    await target.fill('2027-01-01 09:30');
    await frame(page).getByRole('button', { name: 'Pick target' }).click();
    await expect(page).toHaveTitle('picker datetime-local 2027-01-01T09:30');
    await frame(page).locator('input[type=datetime-local]').fill('2040-05-06T07:08');
    await expect(target).toHaveValue('2040-05-06T07:08');
    await expect(page.getByText('Time remaining')).toBeVisible();
});
