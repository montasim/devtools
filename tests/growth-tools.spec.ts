import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { main, openTool, seedValues, stubBrowser } from './support';

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true }).first();
const row = (page: Page, label: string) =>
    main(page)
        .locator('dt')
        .filter({ hasText: new RegExp(`^${label.replace(/[()?]/g, '\\$&')}$`) })
        .locator('xpath=following-sibling::dd[1]');
const chart = (page: Page, name: string) => main(page).getByRole('img', { name, exact: true });

test.beforeEach(({ page }) => stubBrowser(page));

test('Runway starts empty, then shows when the cash runs out', async ({ page }) => {
    await openTool(page, 'runway-calculator');
    await expect(main(page).getByText('The result will appear here')).toBeVisible();
    await expect(main(page).getByRole('img', { name: 'Cash month by month' })).toHaveCount(0);
    await field(page, 'Cash in the bank').fill('500000');
    await field(page, 'Monthly expenses').fill('40000');
    await expect(main(page).getByText('12.5 months left')).toBeVisible();
    await expect(main(page).getByText('The cash runs out in month 13')).toBeVisible();
    await expect(chart(page, 'Cash month by month')).toBeVisible();
    await expect(main(page).getByRole('row')).toHaveCount(14);
    await expect(field(page, 'Safety buffer value')).toHaveCount(0);
    await field(page, 'Months of runway wanted value').fill('18');
    await expect(row(page, 'To raise for 18 months')).toHaveText('220,000');
    await field(page, 'Safety buffer value').fill('25');
    await expect(row(page, 'To raise for 18 months')).toHaveText('275,000');
    await field(page, 'Share to sell value').fill('20');
    await expect(row(page, 'Post-money valuation needed')).toHaveText('1,375,000');
});

test('Growth can keep the cash from running out', async ({ page }) => {
    await seedValues(page, 'runway-calculator', {
        cash: 500000,
        expenses: 60000,
        revenue: 40000,
        growth: 8,
    });
    await openTool(page, 'runway-calculator');
    await expect(main(page).getByText('The cash doesn’t run out')).toBeVisible();
    await expect(row(page, 'Revenue covers expenses')).toHaveText('From month 7');
});

test('Unit economics counts churn in the payback', async ({ page }) => {
    await seedValues(page, 'unit-economics-calculator', {
        arpa: 100,
        margin: 80,
        churn: 5,
        cac: 600,
    });
    await openTool(page, 'unit-economics-calculator');
    await expect(main(page).getByText('2.67× back')).toBeVisible();
    await expect(row(page, 'Pays back, counting people who leave')).toHaveText('After 9.2 months');
    await expect(row(page, 'Pays back, if nobody leaves')).toHaveText('After 7.5 months');
    await page.getByRole('radio', { name: 'Total spend', exact: true }).click();
    await expect(field(page, 'Cost to win a customer')).toHaveCount(0);
    await field(page, 'Sales and marketing spend').fill('120000');
    await field(page, 'New customers').fill('100');
    await expect(main(page).getByText('1.33× back')).toBeVisible();
});

test('Revenue forecasts subscriptions and keeps sales as they were', async ({ page }) => {
    await openTool(page, 'revenue-calculator');
    await field(page, 'Monthly units sold').fill('100');
    await field(page, 'Selling price').fill('100');
    await field(page, 'Monthly growth').fill('5');
    await field(page, 'Projection months value').fill('6');
    await expect(main(page).getByText('68,019.13').first()).toBeVisible();
    await expect(chart(page, 'Revenue month by month')).toBeVisible();
    await page.getByRole('combobox', { name: 'Revenue from', exact: true }).click();
    await page.getByRole('option', { name: 'Subscriptions by fixed amount', exact: true }).click();
    await expect(field(page, 'Monthly units sold')).toHaveCount(0);
    await field(page, 'Recurring revenue now').fill('10000');
    await field(page, 'New recurring revenue a month').fill('2000');
    await field(page, 'Monthly revenue churn value').fill('5');
    await field(page, 'Projection months value').fill('12');
    await field(page, 'Revenue goal').fill('40000');
    await expect(main(page).getByText('23,789', { exact: true }).first()).toBeVisible();
    await expect(row(page, 'Levels off at')).toHaveText('40,000');
    await expect(row(page, 'Reaches 40,000')).toHaveText('Never at this pace');
    await page.reload();
    await expect(main(page).getByText('23,789', { exact: true }).first()).toBeVisible();
});

test('Optional sliders start empty and can be cleared again', async ({ page }) => {
    await seedValues(page, 'runway-calculator', { cash: 500000, expenses: 40000 });
    await openTool(page, 'runway-calculator');
    const wanted = field(page, 'Months of runway wanted value');
    await expect(wanted).toHaveValue('');
    await wanted.fill('18');
    await expect(row(page, 'To raise for 18 months')).toHaveText('220,000');
    await wanted.fill('');
    await wanted.press('Tab');
    await expect(wanted).toHaveValue('');
    await expect(row(page, 'To raise for 18 months')).toHaveCount(0);
});

test('No churn can be typed, and a wrong churn clears the result', async ({ page }) => {
    await seedValues(page, 'unit-economics-calculator', { arpa: 100, margin: 80, cac: 600 });
    await openTool(page, 'unit-economics-calculator');
    await field(page, 'Monthly customer churn value').fill('0');
    await expect(main(page).getByText('8× back')).toBeVisible();
    await field(page, 'Monthly customer churn value').fill('101');
    await expect(main(page).getByText('8× back')).toHaveCount(0);
});

for (const size of [
    { width: 1366, height: 768 },
    { width: 375, height: 812 },
])
    test(`The whole table can be reached at ${size.width} wide`, async ({ page }) => {
        await page.setViewportSize(size);
        await seedValues(page, 'runway-calculator', { cash: 500000, expenses: 40000 });
        await openTool(page, 'runway-calculator');
        const last = main(page).getByRole('row').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 0.9 });
        await expect(chart(page, 'Cash month by month')).toBeAttached();
        const copy = main(page).getByRole('button', { name: 'Copy result' });
        await copy.click({ trial: true });
    });

test('Arabic keeps the minus before the number', async ({ page }) => {
    await page.context().addCookies([
        {
            name: 'devtools-language',
            value: 'ar',
            url: page.url().startsWith('http') ? page.url() : 'http://localhost',
        },
    ]);
    await seedValues(page, 'unit-economics-calculator', {
        arpa: 100,
        margin: 80,
        churn: 5,
        cac: 600,
    });
    await page.goto('/tools/unit-economics-calculator');
    await expect(main(page).locator('td bdi[dir=ltr]').first()).toHaveText('-520');
    await expect(main(page).getByText('الربح طوال بقاء العميل (LTV)')).toBeVisible();
});

test('The chart downloads as a sharp PNG and the table as CSV', async ({ page }) => {
    await seedValues(page, 'runway-calculator', { cash: 500000, expenses: 40000 });
    await openTool(page, 'runway-calculator');
    await expect(chart(page, 'Cash month by month')).toBeVisible();
    const save = async (label: string) => {
        await page.getByRole('button', { name: 'Download', exact: true }).click();
        const [file] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('menuitem', { name: label }).click(),
        ]);
        return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
    };
    const png = await save('Chart as PNG');
    expect(png.name).toBe('runway-calculator.png');
    expect([png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)]).toEqual([1440, 800]);
    const csv = await save('Table as CSV');
    const lines = csv.bytes.toString('utf8').replace(/^/, '').trim().split(/\r?\n/);
    expect(lines[0]).toBe('Month,Revenue,Expenses,Net,Cash left');
    expect(lines).toHaveLength(14);
});
