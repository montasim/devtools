import { expect, test, type Page } from '@playwright/test';

import {
    copiedResult,
    inputFields,
    main,
    openTool,
    seedValues,
    stubBrowser,
    tidy,
} from './support';

async function choose(page: Page, setting: string, option: string) {
    await page.getByRole('combobox', { name: setting, exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

async function write(page: Page, text: string) {
    await inputFields(page).first().click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
}

const result = (page: Page) => expect.poll(async () => tidy(await copiedResult(page)));

test.beforeEach(async ({ page }) => stubBrowser(page));

test('Rows filter between two numbers and sort by two columns', async ({ page }) => {
    await openTool(page, 'sort-and-filter-data');
    await write(page, 'city,sum\nDhaka,"1.200,50"\nSylhet,"99,5"\nDhaka,"150,0"\nBogura,"300,0"');
    await page.getByRole('textbox', { name: 'Filter by' }).fill('sum');
    await choose(page, 'Filter', 'Between');
    await page.getByRole('textbox', { name: 'Filter text' }).fill('100');
    await expect(page.getByText('write Filter text like “10 to 20”')).toBeVisible();
    await page.getByRole('textbox', { name: 'Filter text' }).fill('100 to 2000');
    await page.getByRole('textbox', { name: 'Sort by' }).fill('city');
    await page.getByRole('textbox', { name: 'Then by' }).fill('sum');
    await page.getByRole('checkbox', { name: 'Then descending' }).click();
    await result(page).toBe(tidy('city,sum\nBogura,"300,0"\nDhaka,"1.200,50"\nDhaka,"150,0"'));
});

test('Repeated rows are found by the columns that were named', async ({ page }) => {
    await openTool(page, 'duplicate-row-finder');
    await write(page, 'mail,n\nada@x.io,1\nbo@x.io,2\nAda@x.io ,3');
    await page.getByRole('textbox', { name: 'Compare columns' }).fill('mail');
    await page.getByRole('checkbox', { name: 'Ignore case and spaces' }).click();
    await result(page).toBe(tidy('mail,n\nada@x.io,1\nbo@x.io,2'));
    await page.getByRole('radio', { name: 'Last', exact: true }).click();
    await result(page).toBe(tidy('mail,n\nbo@x.io,2\nAda@x.io ,3'));
});

test('JSON repair fixes small mistakes and says which', async ({ page }) => {
    await openTool(page, 'json-studio');
    await write(page, "{name: 'Ada', // new\n 'on': True,}");
    await expect(main(page).getByText('Not valid JSON').first()).toBeVisible();
    await page.getByRole('checkbox', { name: 'Repair' }).click();
    await expect(page.getByText('1 trailing comma removed')).toBeVisible();
    await expect
        .poll(async () => JSON.parse(await copiedResult(page)))
        .toEqual({
            name: 'Ada',
            on: true,
        });
});

test('Day-first dates sort by date, and the column keeps its name', async ({ page }) => {
    await openTool(page, 'sort-and-filter-data');
    await write(page, 'city,when\nDhaka,05/03/2026\nSylhet,20/01/2025\nBogura,28/02/2024');
    await page.getByRole('textbox', { name: 'Sort by' }).fill('when');
    await result(page).toBe('city,when\nBogura,28/02/2024\nSylhet,20/01/2025\nDhaka,05/03/2026');
    await expect(page.getByText('Sorted by “when”, low to high').first()).toBeVisible();
});

test('An empty calculator names its settings in the chosen language', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'devtools-language', value: 'bn', url: baseURL }]);
    await openTool(page, 'unit-price-comparison');
    await expect(main(page).getByText(/লিখুন/).first()).toBeVisible();
    await expect(main(page).getByText(/price a/i)).toHaveCount(0);
});

test('Two pasted cURL commands become two requests, form files included', async ({ page }) => {
    await openTool(page, 'curl-converter');
    await write(
        page,
        "curl https://a.test/one -d 'x=1'\ncurl https://a.test/two -F 'photo=@cat.png' -F note=hi",
    );
    await expect
        .poll(() => copiedResult(page))
        .toMatch(/a\.test\/one[\s\S]+x=1[\s\S]+cat\.png[\s\S]+a\.test\/two/);
    await expect(page.getByText('2 form fields')).toBeVisible();
});

test('The cURL command is written for the chosen shell', async ({ page }) => {
    await seedValues(page, 'curl-generator', {
        url: 'https://a.test/x',
        method: 'POST',
        body: '{"a":"it\'s"}',
    });
    await openTool(page, 'curl-generator');
    await page.getByRole('radio', { name: 'cmd', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Follow redirects' }).click();
    await expect.poll(() => copiedResult(page)).toContain('-L');
    expect(await copiedResult(page)).toContain('\\^"a\\^"');
});

test('Calculators show the added figures', async ({ page }) => {
    await seedValues(page, 'roas-calculator', { spend: 100, revenue: 400, margin: 40 });
    await openTool(page, 'roas-calculator');
    await expect(main(page).getByText('Break-even ROAS')).toBeVisible();
    await expect(main(page).getByText('2.5×')).toBeVisible();
});

test('An amount is written in lakhs with the word only', async ({ page }) => {
    await seedValues(page, 'amount-in-words', {
        number: '150000',
        currency: 'BDT',
        only: true,
        letters: 'Title case',
    });
    await openTool(page, 'amount-in-words');
    await expect(main(page).getByText('One Lakh Fifty Thousand Taka Only').first()).toBeVisible();
});
