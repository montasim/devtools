import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';
import * as XLSX from 'xlsx';

import { chartGenerator, type ChartConfig, type ChartPoint } from '@/tools/data/chart-generator';
import { idleContext } from '@/tools/define';

import { chooseMenuItem, openTool, seedValues, stubBrowser, taskButton } from './support';

const ID = 'chart-generator';
const SALES = 'Month,Sales,Cost\nJan,120,80\nFeb,95,70\nMar,140,90';

const make = (input: string, options: Record<string, unknown> = {}) =>
    chartGenerator.run(input, chartGenerator.options.parse(options), idleContext()) as ChartConfig;
const notes = (input: string, options: Record<string, unknown> = {}) =>
    chartGenerator.summary(make(input, options), chartGenerator.options.parse(options), input);
const drawn = ({ data }: ChartConfig) => data.datasets.map((set) => [set.label, set.data] as const);

test.describe('What is drawn', () => {
    test('repeated labels are added, averaged, counted or kept', () => {
        const rows = 'Day,Runs\nMon,0.1\nTue,4\nMon,0.2\nTue,\nMon,x';
        const with_ = (combine: string) => make(rows, { combine, values: 'Runs' });
        expect(drawn(with_('sum'))).toEqual([['Runs', [0.3, 4]]]);
        expect(drawn(with_('average'))).toEqual([['Runs', [0.15, 4]]]);
        expect(drawn(with_('count'))).toEqual([['Runs', [3, 1]]]);
        expect(drawn(with_('keep'))).toEqual([['Runs', [0.1, 4, 0.2, null, null]]]);
        expect(drawn(make('City\nRome\nOslo\nRome', { combine: 'count' }))).toEqual([
            ['Rows', [2, 1]],
        ]);
    });

    test('columns are found by themselves, or by name', () => {
        expect(make('Year,Sales\n2024,5\n2025,7').data).toMatchObject({
            labels: ['2024', '2025'],
            datasets: [{ label: 'Sales', data: [5, 7] }],
        });
        expect(make('Sales,Month\n5,Jan\n7,Feb').data.labels).toEqual(['Jan', 'Feb']);
        expect(make('Sales\n5\n7').data.labels).toEqual(['1', '2']);
        expect(drawn(make(SALES, { values: 'cost' }))).toEqual([['Cost', [80, 70, 90]]]);
        expect(drawn(make('Item;Price\nA;1.234,50\nB;(2,5)'))).toEqual([['Price', [1234.5, -2.5]]]);
        expect(() => make(SALES, { values: 'Profit' })).toThrow('There is no column “Profit”');
        expect(() => make(SALES, { values: 'Month', labels: 'Cost' })).toThrow('has no numbers');
        expect(() => make('Name\nAda')).toThrow('no numbers to draw');
        expect(() => make('Name,Age')).toThrow('no rows to draw');
    });

    test('a column can be a line over the bars, and bars stack', () => {
        const mixed = make(SALES, { lines: 'Cost', stacked: true });
        expect(mixed.data.datasets.map(({ type, stack }) => [type, stack])).toEqual([
            [undefined, 'bars'],
            ['line', 'line Cost'],
        ]);
        expect(make(SALES, { horizontal: true }).options.indexAxis).toBe('y');
    });

    test('a pie joins its smallest parts and refuses negative ones', () => {
        const rows = [30, 1, 20, 2, 15, 3, 12, 10, 8, 6].map((value, at) => `P${at},${value}`);
        const pie = make(`Part,Share\n${rows.join('\n')}`, { type: 'pie' });
        expect(pie.data.labels).toEqual(['P0', 'P2', 'P4', 'P6', 'P7', 'P8', 'P9', 'Other']);
        expect(pie.data.datasets[0]?.data).toEqual([30, 20, 15, 12, 10, 8, 6, 6]);
        expect(notes(`Part,Share\n${rows.join('\n')}`, { type: 'pie' })).toContain(
            '3 small parts joined as Other',
        );
        expect(() => make('A,B\nx,-1\ny,2', { type: 'doughnut' })).toThrow('“x” is below zero');
    });

    test('bubbles have an area that follows the size', () => {
        const [set] = make('w,h,n\n1,2,100\n3,4,25\n5,,9', { type: 'bubble' }).data.datasets;
        const points = set?.data as ChartPoint[];
        expect(points).toEqual([
            { x: 1, y: 2, r: 26, size: 100 },
            { x: 3, y: 4, r: 13, size: 25 },
        ]);
        expect(() => make('w,h\n1,2', { type: 'bubble' })).toThrow('needs 3 number columns');
    });

    test('a long line keeps its highest and lowest points', () => {
        const values = Array.from({ length: 30_000 }, (_, at) => Math.sin(at / 50) * 10);
        values[12_345] = 99;
        values[23_456] = -99;
        const input = `t,v\n${values.map((value, at) => `${at},${value}`).join('\n')}`;
        const [set] = make(input, { type: 'line' }).data.datasets;
        const kept = set?.data as number[];
        expect(kept.length).toBeLessThanOrEqual(1000);
        expect([Math.max(...kept), Math.min(...kept)]).toEqual([99, -99]);
        expect(() => make(input)).toThrow('30,000 labels are too many');
    });

    test('text stays readable on any background, and only colors are colors', () => {
        const ink = (background: string) =>
            make(SALES, { background, title: 'T' }).options.plugins.title?.color;
        expect([ink('#ffffff'), ink('#101820'), ink('#f2a600')]).toEqual([
            '#191919',
            '#efefef',
            '#191919',
        ]);
        expect(
            make(SALES, { colors: '#abc' }).data.datasets.map((set) => set.backgroundColor),
        ).toEqual(['#aabbcc', '#257de0']);
        expect(() => make(SALES, { colors: 'red;}' })).toThrow('is not a color');
    });
});

const cell = (page: Page, row: number, column: number) =>
    page.locator(`[data-cell="${row}-${column}"]`);
const chart = (page: Page) => page.locator('canvas[role=img]');

const colorsIn = (page: Page) =>
    chart(page).evaluate((canvas: HTMLCanvasElement) => {
        const data =
            canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
        const seen = new Map<string, number>();
        for (let at = 0; at < data.length; at += 4) {
            const color = [data[at], data[at + 1], data[at + 2]].join();
            seen.set(color, (seen.get(color) ?? 0) + 1);
        }
        return Object.fromEntries([...seen].filter(([, count]) => count > 400));
    });

const BLUE = '37,125,224';
const ORANGE = '244,114,48';

async function save(page: Page, format: string) {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name: format }).click(),
    ]);
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

test('type a table, see it drawn, undo it and download it', async ({ page, context }) => {
    await stubBrowser(page);
    await openTool(page, ID);
    await expect(page.getByText('The chart will appear here')).toBeVisible();
    await cell(page, 0, 0).click();
    for (const text of ['Month', 'Jan', 'Feb']) {
        await page.keyboard.type(text);
        await page.keyboard.press('Enter');
    }
    await cell(page, 0, 1).fill('Sales <b>');
    await cell(page, 1, 1).fill('120');
    await cell(page, 2, 1).fill('95');
    await expect.poll(async () => (await colorsIn(page))[BLUE] ?? 0).toBeGreaterThan(5000);
    await page.getByRole('button', { name: 'Add column' }).click();
    await page.keyboard.type('Cost');
    await cell(page, 1, 2).fill('80');
    await expect.poll(async () => (await colorsIn(page))[ORANGE] ?? 0).toBeGreaterThan(2000);
    await page.getByRole('button', { name: 'Remove column 3' }).click();
    await expect.poll(async () => (await colorsIn(page))[ORANGE] ?? 0).toBe(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(cell(page, 1, 2)).toHaveValue('80');

    await page.getByRole('tab', { name: 'Text' }).click();
    await expect(page.getByRole('textbox', { name: 'Input' })).toHaveValue(
        'Month,Sales <b>,Cost\nJan,120,80\nFeb,95,',
    );

    const png = await save(page, 'PNG');
    expect(png.name).toBe('chart-generator.png');
    expect([png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)]).toEqual([1920, 1080]);
    const json = await save(page, 'JSON');
    expect(JSON.parse(json.bytes.toString()).data.labels).toEqual(['Jan', 'Feb']);

    const html = await save(page, 'HTML');
    const alone = await context.newPage();
    const asked: string[] = [];
    const errors: string[] = [];
    alone.on('request', (request) => asked.push(request.url()));
    alone.on('pageerror', (error) => errors.push(error.message));
    await alone.route('http://chart.test/', (route) =>
        route.fulfill({ contentType: 'text/html', body: html.bytes.toString() }),
    );
    await alone.goto('http://chart.test/');
    await expect.poll(async () => (await colorsIn(alone))[BLUE] ?? 0).toBeGreaterThan(5000);
    expect(await alone.locator('b').count(), 'names are text, not HTML').toBe(0);
    expect(asked.filter((url) => !url.includes('favicon'))).toEqual(['http://chart.test/']);
    expect(errors).toEqual([]);
});

test('cells pasted from a spreadsheet fill the table, and the work comes back', async ({
    page,
}) => {
    await stubBrowser(page);
    await openTool(page, ID);
    await cell(page, 0, 0).evaluate((input) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', 'Team\tWins\nA\t7\nB\t4\nC\t9\nD\t2');
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }));
    });
    await expect(cell(page, 4, 1)).toHaveValue('2');
    const picker = page.getByRole('combobox', { name: 'Chart type' }).first();
    await picker.click();
    await page.getByRole('option', { name: 'Doughnut' }).click();
    await expect(page.getByText('4 parts')).toBeVisible();
    await page.reload();
    await expect(cell(page, 4, 0)).toHaveValue('D', { timeout: 30_000 });
    await expect(chart(page)).toBeVisible();
    await expect(page.getByRole('table', { name: 'Chart' }).getByText('Team')).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Chart' })).toContainText('Wins');
});

test('an Excel file opens in the table, is saved and opens again', async ({ page }) => {
    await stubBrowser(page);
    await openTool(page, ID);
    const made = XLSX.utils.book_new();
    const rows = [
        ['City', 'Visits'],
        ['Rome', 1200],
        ['Oslo', 300.5],
    ];
    XLSX.utils.book_append_sheet(made, XLSX.utils.aoa_to_sheet(rows), 'Sheet1');
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Open file' }).click(),
    ]);
    await chooser.setFiles({
        name: 'visits.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: XLSX.write(made, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
    });
    await expect(cell(page, 2, 1)).toHaveValue('300.5');
    await expect(chart(page)).toBeVisible();
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await cell(page, 1, 0).fill('Bern');
    await page.goto('/library');
    await page.waitForLoadState('networkidle');
    await page
        .getByRole('button', { name: /^Chart generator · / })
        .first()
        .click();
    await page.getByRole('button', { name: 'Open in Chart generator' }).click();
    await expect(cell(page, 1, 0)).toHaveValue('Rome');
    await expect.poll(async () => (await colorsIn(page))[BLUE] ?? 0).toBeGreaterThan(2000);
});

test('pointing at a bar shows its value there, at a larger interface size too', async ({
    page,
}) => {
    await stubBrowser(page);
    await seedValues(page, ID, { text: 'Month,Sales\nJan,120\nFeb,95' });
    await openTool(page, ID);
    for (const zoom of ['1', '1.25']) {
        await page.evaluate((size) => {
            document.documentElement.style.setProperty('--ui-zoom', size);
        }, zoom);
        await expect.poll(async () => (await colorsIn(page))[BLUE] ?? 0).toBeGreaterThan(2000);
        await page.mouse.move(2, 2);
        await page.waitForTimeout(500);
        const box = await chart(page).boundingBox();
        if (!box) throw new Error('the chart has no box');
        await page.mouse.move(box.x + box.width * 0.33, box.y + box.height * 0.7);
        await page.waitForTimeout(600);
        const dark = await chart(page).evaluate((canvas: HTMLCanvasElement) => {
            const { width, height } = canvas;
            const data = canvas.getContext('2d')?.getImageData(0, 0, width, height).data ?? [];
            const at: number[] = [];
            for (let index = 0; index < data.length; index += 4)
                if ((data[index] ?? 255) < 70 && (data[index + 2] ?? 255) < 70)
                    at.push(((index / 4) % width) / width);
            return at.length > 500 ? at.reduce((sum, x) => sum + x, 0) / at.length : -1;
        });
        expect(dark, `the tooltip is beside the bar at ${zoom}`).toBeGreaterThan(0.2);
        expect(dark).toBeLessThan(0.7);
    }
});

test('a shared link shows the chart, and downloads it as a picture', async ({ page, browser }) => {
    await stubBrowser(page);
    await seedValues(page, ID, { title: 'Visits', text: 'Month,Sales\nJan,120\nFeb,95' });
    await openTool(page, ID);
    await expect(chart(page)).toBeVisible();
    await taskButton(page, 'Share').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Create link' }).click();
    const url = dialog.getByText(/\/s\/[a-z2-9]{8}/).first();
    await expect(url).toBeVisible({ timeout: 20_000 });
    const path = /\/s\/[a-z2-9]{8}/.exec(await url.innerText())?.[0] ?? '';
    const reader = await (await browser.newContext()).newPage();
    await reader.goto(path);
    await expect.poll(async () => (await colorsIn(reader))[BLUE] ?? 0).toBeGreaterThan(5000);
    await expect(reader.getByRole('radio', { name: 'Result' })).toBeChecked();
    const [file] = await Promise.all([
        reader.waitForEvent('download'),
        reader.getByRole('button', { name: 'Download' }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(/\.png$/);
    const bytes = await readFile(await file.path());
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1920, 1080]);
    await reader.getByRole('radio', { name: 'Side by side' }).click();
    await expect(chart(reader)).toBeVisible();
    await expect(reader.getByText('Jan,120')).toBeVisible();
    await dialog.getByRole('button', { name: 'Stop link' }).click();
    await expect(dialog.getByRole('button', { name: 'Create link' })).toBeVisible();
});

for (const type of ['line', 'area', 'pie', 'radar', 'polar-area', 'scatter', 'bubble'])
    test(`${type} is drawn, on a phone too`, async ({ page }) => {
        await stubBrowser(page);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.addInitScript(
            ({ kind, id }) =>
                localStorage.setItem(
                    'devtools.tool-values',
                    JSON.stringify({
                        state: {
                            tools: {
                                [id]: {
                                    type: kind,
                                    text: 'a,b,c\n1,5,3\n2,8,9\n3,6,4\n4,9,7\n5,7,5',
                                },
                            },
                        },
                        version: 0,
                    }),
                ),
            { kind: type, id: ID },
        );
        await page.setViewportSize({ width: 375, height: 812 });
        await openTool(page, ID);
        await page.getByRole('radio', { name: 'Result' }).click();
        await expect(chart(page)).toBeVisible();
        await expect.poll(async () => Object.keys(await colorsIn(page)).length).toBeGreaterThan(1);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(0);
        expect(errors).toEqual([]);
    });
