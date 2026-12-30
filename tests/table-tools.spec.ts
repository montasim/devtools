import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';
import * as XLSX from 'xlsx';

import { combineTables } from '@/tools/data/combine';
import { compareTablesTool } from '@/tools/data/compare-tables';
import { pivotTable } from '@/tools/data/pivot';
import { idleContext } from '@/tools/define';

import { awake, chooseMenuItem, hydrationWarnings, main, stubBrowser, taskButton } from './support';

const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const book = (sheets: Record<string, unknown[][]>, hidden: string[] = []) => {
    const made = XLSX.utils.book_new();
    for (const [name, rows] of Object.entries(sheets))
        XLSX.utils.book_append_sheet(made, XLSX.utils.aoa_to_sheet(rows), name);
    made.Workbook = {
        Sheets: Object.keys(sheets).map((name) => ({
            name,
            Hidden: hidden.includes(name) ? 1 : 0,
        })),
    };
    return XLSX.write(made, { type: 'buffer', bookType: 'xlsx' }) as Buffer<ArrayBuffer>;
};

const excel = (name: string, buffer: Buffer<ArrayBuffer>) => ({ name, mimeType: TYPE, buffer });
const csv = (name: string, text: string) => ({
    name,
    mimeType: 'text/csv',
    buffer: Buffer.from(text),
});

const SALES = book(
    {
        Orders: [
            ['id', 'city', 'total'],
            ...Array.from({ length: 1200 }, (_, at) => [at + 1, `City, ${at + 1}`, (at + 1) / 4]),
        ],
        Notes: [['note'], ['=1+1 stays text'], ['007']],
        Old: [['x'], [1]],
    },
    ['Old'],
);

async function open(page: Page, id: string) {
    await stubBrowser(page);
    page.on('pageerror', (error) => {
        if (/hydrat|React error #\d+/i.test(error.message))
            hydrationWarnings(page).push(error.message);
    });
    await page.goto(`/tools/${id}`);
    await expect
        .poll(() =>
            page
                .getByRole('button', { name: 'Add to Favorites' })
                .evaluate((button) =>
                    Object.keys(button).some((key) => key.startsWith('__reactProps')),
                ),
        )
        .toBe(true);
}

async function choose(page: Page, file: ReturnType<typeof csv>) {
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Choose file' }).first().click(),
    ]);
    await chooser.setFiles(file);
}

const carried = (page: Page, files: ReturnType<typeof csv>[]) =>
    page.evaluateHandle(
        (given) => {
            const transfer = new DataTransfer();
            for (const { name, mimeType, base64 } of given)
                transfer.items.add(
                    new File([Uint8Array.from(atob(base64), (one) => one.charCodeAt(0))], name, {
                        type: mimeType,
                    }),
                );
            return transfer;
        },
        files.map(({ name, mimeType, buffer }) => ({
            name,
            mimeType,
            base64: buffer.toString('base64'),
        })),
    );

async function drop(page: Page, files: ReturnType<typeof csv>[]) {
    const dataTransfer = await carried(page, files);
    await main(page).getByRole('textbox').first().dispatchEvent('drop', { dataTransfer });
}

async function dropAnywhere(page: Page, files: ReturnType<typeof csv>[]) {
    const data = await carried(page, files);
    await expect
        .poll(() =>
            data.evaluate(
                (dataTransfer) =>
                    !window.dispatchEvent(
                        new DragEvent('drop', { dataTransfer, cancelable: true }),
                    ),
            ),
        )
        .toBe(true);
}

async function save(page: Page, format: string) {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name: format }).click(),
    ]);
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

const sheetsOf = (bytes: Buffer) => {
    const read = XLSX.read(bytes);
    return read.SheetNames.map((name) => {
        const sheet = read.Sheets[name];
        return sheet ? XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 }) : [];
    });
};

const joined = async (input: Record<string, string>, options: Record<string, unknown>) =>
    (
        (await combineTables.run(input, combineTables.options.parse(options), idleContext())) as {
            output: string;
        }
    ).output;

test('tables join by a key whose name differs, and a repeated key gives a row each', async () => {
    const people = 'email,name\nada@x.org,Ada\nbo@x.org,Bo\ncy@x.org,Cy';
    const calls = 'mail,length\nADA@x.org ,5\nbo@x.org,1\nbo@x.org,2';
    const key = { mode: 'join', keyColumns: 'email=mail' };
    expect(await joined({ a: people, b: calls }, key)).toBe(
        'email,name,length\nada@x.org,Ada,5\nbo@x.org,Bo,1\nbo@x.org,Bo,2\ncy@x.org,Cy,',
    );
    expect(await joined({ a: people, b: calls }, { ...key, repeats: 'first-match' })).toBe(
        'email,name,length\nada@x.org,Ada,5\nbo@x.org,Bo,1\ncy@x.org,Cy,',
    );
    expect(await joined({ a: people, b: calls }, { ...key, keep: 'no-match' })).toBe(
        'email,name\ncy@x.org,Cy',
    );
});

test('an empty value never replaces one that is there', async () => {
    expect(
        await joined(
            { a: 'id,city\n1,Rome\n2,', b: 'id,city\n1,\n2,Oslo\n3,Bonn' },
            { mode: 'update', addNew: false },
        ),
    ).toBe('id,city\n1,Rome\n2,Oslo');
});

test('the key is the unique column, in any capitals, even when most rows are missing', async () => {
    const full = 'id,country,pay\n1,NO,1\n2,NO,2\n3,IT,3\n4,IT,4\n5,NO,5';
    expect(
        await joined({ a: full, b: 'id,country,pay\n1,NO,100\n3,IT,300' }, { mode: 'update' }),
    ).toBe('id,country,pay\n1,NO,100\n2,NO,2\n3,IT,300\n4,IT,4\n5,NO,5');
    const mails = await joined(
        { a: 'mail,city\nA@x.org,Oslo\nB@x.org,Oslo', b: 'mail,city\na@x.org,Rome\nb@x.org,Rome' },
        { mode: 'join' },
    );
    expect(mails).toBe('mail,city,city_2\nA@x.org,Oslo,Rome\nB@x.org,Oslo,Rome');
});

const compared = async (a: string, b: string, options: Record<string, unknown> = {}) =>
    compareTablesTool.run({ a, b }, compareTablesTool.options.parse(options), idleContext());

test('a comparison reads decimal commas, currencies and capitals in column names', async () => {
    expect(await compared('id;p\n1;1.500\n2;2,5', 'id;p\n1;1,5\n2;2,5')).toMatchObject({
        changed: 1,
    });
    expect(await compared('id;p\n1;1.500\n2;2,5', 'id,p\n1,1500\n2,2.5')).toMatchObject({
        identical: true,
    });
    expect(await compared('id,p\n1,$5', 'id,p\n1,€5')).toMatchObject({ changed: 1 });
    expect(await compared('id,x,X\n1,a,b', 'id,x,X\n1,a,c')).toMatchObject({
        lines: ['~ id 1 · X: b → c'],
    });
    expect(await compared('t,p\na,5\na,5', 't,p\na,5.00\na,5.00')).toMatchObject({
        identical: true,
    });
});

test('a comparison finds changes in any row order', async () => {
    const found = await compareTablesTool.run(
        { a: 'id,price\n1,5\n2,7\n3,9', b: 'price,id\n9.00,3\n5,1\n8,2\n1,4' },
        compareTablesTool.options.parse({}),
        idleContext(),
    );
    expect(found).toMatchObject({ changed: 1, added: 1, removed: 0, same: 2 });
});

test('a pivot adds up amounts by month', async () => {
    const made = await pivotTable.run(
        'day,shop,total\n2026-01-31,A,"$1,000.50"\n2026-02-01,A,2\n2026-01-02,B,3\n2026-01-03,A,1',
        pivotTable.options.parse({
            mode: 'pivot',
            rows: 'shop',
            across: 'day',
            values: 'total',
            dates: 'month',
        }),
        idleContext(),
    );
    expect(made).toBe('shop,2026-01,2026-02\nA,1001.5,2\nB,3,');
});

test('the Excel viewer reads sheets, pages through rows and saves them', async ({ page }) => {
    await open(page, 'excel-viewer');
    await choose(page, excel('sales.xlsx', SALES));
    await expect(main(page).getByText('City, 1', { exact: true })).toBeVisible();
    await expect(main(page).getByRole('tab')).toHaveText(['Orders', 'Notes', 'Old (hidden)']);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(main(page).getByText('City, 501', { exact: true })).toBeVisible();
    const table = await save(page, 'CSV');
    const lines = table.bytes.toString().trim().split('\n');
    expect(table.name).toMatch(/^sales.*orders\.csv$/i);
    expect([lines.length, lines[1], lines[1200]]).toEqual([
        1201,
        '1,"City, 1",0.25',
        '1200,"City, 1200",300',
    ]);
    await main(page).getByRole('tab', { name: 'Notes' }).click();
    await expect(main(page).getByText('=1+1 stays text')).toBeVisible();
    const sheet = await save(page, 'Excel .xlsx');
    expect(sheetsOf(sheet.bytes)).toEqual([[['note'], ['=1+1 stays text'], ['007']]]);
    expect(hydrationWarnings(page)).toEqual([]);
});

test('a file that is not a workbook says so and offers another', async ({ page }) => {
    await open(page, 'excel-viewer');
    await choose(page, excel('broken.xlsx', Buffer.from('PK\u0003\u0004nothing here')));
    await expect(page.getByText('This file can’t be read').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose another' })).toBeVisible();
});

test('several dropped files become one table', async ({ page }) => {
    await open(page, 'combine-tables');
    const phones = [
        ['id', 'phone'],
        [2, '007'],
        [1, '555'],
    ];
    await drop(page, [
        csv('people.csv', 'id,name\n1,Ada\n2,Bo'),
        excel('phones.xlsx', book({ Sheet1: phones })),
    ]);
    await expect(main(page).getByRole('tab')).toHaveText(['people.csv', 'phones.xlsx']);
    await page.getByRole('combobox', { name: 'Mode' }).click();
    await page.getByRole('option', { name: 'Join', exact: true }).click();
    await expect(main(page).getByText('Matched by “id”')).toBeVisible();
    const made = await save(page, 'Excel .xlsx');
    expect(sheetsOf(made.bytes)).toEqual([
        [
            ['id', 'name', 'phone'],
            [1, 'Ada', '555'],
            [2, 'Bo', '007'],
        ],
    ]);
    await page.reload();
    await expect(main(page).getByRole('tab', { name: 'phones.xlsx' })).toBeVisible();
    expect(hydrationWarnings(page)).toEqual([]);
});

test('a file dropped on Home opens every sheet as its own table', async ({ page }) => {
    await open(page, 'combine-tables');
    await main(page).getByRole('textbox').first().fill('old\n1');
    await page.goto('/');
    await dropAnywhere(page, [
        excel(
            'months.xlsx',
            book({ Jan: [['id'], [1]], Feb: [['id'], [2]], Old: [['id'], [9]] }, ['Old']),
        ),
    ]);
    await page.getByRole('option', { name: /^Combine tables/ }).click();
    await expect(main(page).getByRole('tab')).toHaveText([
        'months.xlsx · Jan',
        'months.xlsx · Feb',
    ]);
    await expect(main(page).getByText('2 rows')).toBeVisible();
});

test('a workbook with more than twelve sheets is refused, never cut short', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/');
    const days = Array.from({ length: 13 }, (_, at) => [`Day ${at + 1}`, [['id'], [at]]]);
    await dropAnywhere(page, [excel('days.xlsx', book(Object.fromEntries(days)))]);
    await page.getByRole('option', { name: /^Combine tables/ }).click();
    await expect(main(page).getByText(/^That makes 13 tables, and 12 is the most/)).toBeVisible();
});

test('a tab-separated file dropped on Home is offered TSV to CSV', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/');
    await dropAnywhere(page, [csv('data.tsv', 'id\tname\n1\tAda')]);
    await expect(page.getByRole('option', { name: /^TSV to CSV/ })).toBeVisible();
    await expect(page.getByRole('option', { name: /^Pivot table/ })).toBeVisible();
});

test('a damaged file dropped on Home says why it did not open', async ({ page }) => {
    await stubBrowser(page);
    await page.goto('/');
    await dropAnywhere(page, [excel('broken.xlsx', Buffer.from('PK\u0003\u0004nothing here'))]);
    await page.getByRole('option', { name: /^Compare tables/ }).click();
    await expect(main(page).getByText('This file can’t be read').first()).toBeVisible();
});

test('a private key handed to a table tool stays out of storage', async ({ page }) => {
    const key = '-----BEGIN PRIVATE KEY-----\nMIIabc\n-----END PRIVATE KEY-----';
    await stubBrowser(page);
    await page.goto('/');
    await dropAnywhere(page, [csv('key.csv', key)]);
    await page.getByRole('option', { name: /^Compare tables/ }).click();
    const box = main(page).getByRole('textbox', { name: 'Original' });
    await expect(box).toHaveValue(key);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('MIIabc');
});

test('Undo brings back the table a private key replaced', async ({ page }) => {
    await open(page, 'compare-tables');
    const box = main(page).getByRole('textbox', { name: 'Original' });
    await box.fill('id\n1');
    await main(page).getByRole('textbox', { name: 'Changed' }).fill('id\n2');
    await box.fill('-----BEGIN PRIVATE KEY-----\nMIIabc\n-----END PRIVATE KEY-----');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(box).toHaveValue('id\n1');
});

test('a download that fails says so', async ({ page }) => {
    await open(page, 'csv-viewer');
    await main(page)
        .getByRole('textbox')
        .first()
        .fill(`id,text\n1,${'x'.repeat(40_000)}`);
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Excel .xlsx' }).click();
    await expect(page.getByText('Couldn’t download')).toBeVisible();
    await expect(page.getByText(/^Row 2 has a value too long for Excel/)).toBeVisible();
});

test('a saved combination opens again without tables added later', async ({ page }) => {
    await open(page, 'combine-tables');
    await drop(page, [csv('jan.csv', 'id\n1'), csv('feb.csv', 'id\n2')]);
    await expect(main(page).getByRole('tab')).toHaveText(['jan.csv', 'feb.csv']);
    await expect(main(page).getByText('2 rows')).toBeVisible();
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await drop(page, [csv('mar.csv', 'id\n3')]);
    await expect(main(page).getByRole('tab')).toHaveCount(3);
    await page.goto('/library');
    await page.waitForLoadState('networkidle');
    await page
        .getByRole('button', { name: /^Combine tables · / })
        .first()
        .click();
    await page.getByRole('button', { name: 'Open in Combine tables' }).click();
    await expect(main(page).getByRole('tab')).toHaveText(['jan.csv', 'feb.csv']);
});

test('tables attached in the AI chat reach the tool', async ({ page }) => {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
    await page.goto('/ai');
    await awake(page);
    const changed = [
        ['id', 'price'],
        [1, 8],
    ];
    await dropAnywhere(page, [
        csv('old.csv', 'id,price\n1,5'),
        excel('new.xlsx', book({ Sheet1: changed })),
    ]);
    await page.getByRole('textbox', { name: 'Message' }).fill('compare these tables');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByRole('button', { name: 'Compare tables', exact: true }).click();
    await page.getByRole('radio', { name: 'Changes', exact: true }).click();
    await expect(page.getByText('id 1 · price: 5')).toBeVisible();
});

test('in another language the page is translated and the file’s own words are not', async ({
    page,
    baseURL,
}) => {
    await page.context().addCookies([{ name: 'devtools-language', value: 'es', url: baseURL }]);
    await stubBrowser(page);
    await page.goto('/tools/excel-viewer');
    await page.waitForLoadState('networkidle');
    const rows = [
        ['date', 'state'],
        ['Table', 'Opened'],
    ];
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        main(page).getByRole('button', { name: 'Elegir archivo' }).first().click(),
    ]);
    await chooser.setFiles(excel('words.xlsx', book({ Sheet1: rows })));
    const settings = page.getByRole('complementary', { name: 'Ajustes' });
    await expect(page.getByText('Abierto: words.xlsx')).toBeVisible();
    await expect(settings.getByText('date', { exact: true })).toBeVisible();
    await expect(settings.getByText('Opened', { exact: true })).toBeVisible();
    await expect(page.getByText(/^Como números completos y como fechas/)).toBeVisible();
    await page.goto('/tools/combine-tables');
    await expect(main(page).getByRole('tab')).toHaveText(['Tabla 1', 'Tabla 2']);
    await page.goto('/tools/pivot-table');
    await expect(page.getByText('Modo ≠ Columnas a filas').first()).toBeAttached();
});

test('two pasted tables are compared by their key', async ({ page }) => {
    await open(page, 'compare-tables');
    const box = (name: string) => main(page).getByRole('textbox', { name });
    await box('Original').fill('id,price\n1,5\n2,7');
    await box('Changed').fill('id,price\n2,8\n3,1');
    await expect(main(page).getByText('id 2 · price: 7')).toBeVisible();
    await expect(main(page).getByText('1 changed')).toBeVisible();
});

test('a table tool opens a sheet of an Excel file and can change to another', async ({ page }) => {
    await open(page, 'pivot-table');
    await drop(page, [excel('sales.xlsx', SALES)]);
    const input = main(page).getByRole('textbox').first();
    await expect(input).toHaveValue(/^id,city,total\n1,"City, 1",0\.25\n/);
    await main(page).getByRole('tab', { name: 'Notes' }).click();
    await expect(input).toHaveValue('note\n=1+1 stays text\n007');
    await page.getByRole('textbox', { name: 'Rows' }).fill('note');
    await expect(main(page).getByRole('cell', { name: '007' })).toBeVisible();
});
