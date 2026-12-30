import { brotliCompressSync, gzipSync, zstdCompressSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';
import type { SchemaElement } from 'hyparquet';
import { parquetWriteBuffer, type ParquetWriteOptions } from 'hyparquet-writer';

import { exportParquet, openParquet } from '@/lib/parquet-read';
import { csvToParquet, parquetSource, parquetViewer } from '@/tools/data/parquet';
import { idleContext } from '@/tools/define';

import { stubBrowser } from './support';

const root = (children: SchemaElement[]): SchemaElement[] => [
    { name: 'root', num_children: children.length },
    ...children,
];
const optional = { repetition_type: 'OPTIONAL' as const };

const build = (options: Omit<ParquetWriteOptions, 'writer'>) =>
    new Blob([parquetWriteBuffer(options)]);

const readAll = async (file: Blob) => {
    const opened = await openParquet(parquetSource(file));
    return { ...opened, all: await opened.rows(0, opened.info.rows) };
};

const convert = async (input: string, options: Record<string, unknown> = {}) => {
    const parsed = csvToParquet.options.parse({ ...options, result: 'base64' });
    const text = (await csvToParquet.run(input, parsed, idleContext())) as string;
    return readAll(new Blob([Buffer.from(text, 'base64')]));
};

const report = async (input: string, options: Record<string, unknown> = {}) =>
    (await csvToParquet.run(input, csvToParquet.options.parse(options), idleContext())) as string;

const problem = (work: Promise<unknown>) =>
    work.then(
        () => 'no problem',
        (error: Error) => error.message,
    );

test('each column gets the type all its values fit', async () => {
    const { info, all } = await convert(
        [
            'id,code,price,ok,day,at,utc,mixed,empty',
            '1,007,1.50,true,2024-02-29,2024-01-02 03:04,2024-01-02T03:04:05.006Z,1,',
            '9223372036854775807,42,,FALSE,2025-01-01,2024-01-02T03:04:05,2024-01-02T03:04:05+02:00,x,',
        ].join('\n'),
    );
    expect(info.columns.map(({ type }) => type)).toEqual([
        'int64',
        'string',
        'double',
        'boolean',
        'date',
        'timestamp',
        'timestamp (UTC)',
        'string',
        'string',
    ]);
    expect(all).toEqual([
        [
            1,
            '007',
            1.5,
            true,
            '2024-02-29',
            '2024-01-02T03:04:00',
            '2024-01-02T03:04:05.006Z',
            '1',
            null,
        ],
        [
            '9223372036854775807',
            '42',
            null,
            false,
            '2025-01-01',
            '2024-01-02T03:04:05',
            '2024-01-02T01:04:05Z',
            'x',
            null,
        ],
    ]);
});

test('values that only look typed stay text', async () => {
    const { info, all } = await convert(
        'day,big,zone,sign\n2023-02-29,9223372036854775808,2024-01-01T00:00Z,-0\n2024-01-01,1,2024-01-01T00:00,1',
    );
    expect(info.columns.map(({ type }) => type)).toEqual(['string', 'string', 'string', 'double']);
    expect(all[0]?.slice(0, 3)).toEqual(['2023-02-29', '9223372036854775808', '2024-01-01T00:00Z']);
    const text = await convert('id,ok\n1,true', { types: 'as-text' });
    expect(text.all).toEqual([['1', 'true']]);
});

test('a JSON list keeps long numbers and nested fields', async () => {
    const { info, all } = await convert(
        '[{"id":9007199254740993,"tags":["a","b"],"zip":"123"},{"id":2,"extra":null,"tags":"c"}]',
    );
    expect(info.columns.map(({ name, type }) => [name, type])).toEqual([
        ['id', 'int64'],
        ['tags', 'json'],
        ['zip', 'string'],
        ['extra', 'string'],
    ]);
    expect(all).toEqual([
        ['9007199254740993', '["a","b"]', '123', null],
        [2, '"c"', null, null],
    ]);
});

test('odd input to the converter says what is wrong', async () => {
    expect(await report('a,b')).toBe('column,type,filled,missing\na,string,0,0\nb,string,0,0');
    for (const input of ['', '[]', '[1,2]', '[{}]', '[{"a":1},]'])
        expect.soft(await problem(report(input)), input).not.toBe('no problem');
});

test('every compression a file may use is read', async () => {
    const data = Array.from({ length: 3000 }, (_, at) => `name ${at % 7}`);
    const packed = {
        GZIP: gzipSync,
        ZSTD: zstdCompressSync,
        BROTLI: brotliCompressSync,
    };
    for (const codec of ['GZIP', 'ZSTD', 'BROTLI', 'SNAPPY', 'UNCOMPRESSED'] as const) {
        const file = build({
            codec,
            compressors: Object.fromEntries(
                Object.entries(packed).map(([name, run]) => [
                    name,
                    (bytes: Uint8Array) => new Uint8Array(run(bytes)),
                ]),
            ),
            columnData: [{ name: 'name', data, type: 'STRING' }],
            rowGroupSize: 1000,
        });
        const { info, all } = await readAll(file);
        expect(info.rowGroups, codec).toBe(3);
        expect(info.columns[0]?.codec).toBe(codec.toLowerCase());
        expect(all.map(([value]) => value)).toEqual(data);
    }
});

test('decimals, times, short floats and bytes are shown exactly', async () => {
    const schema = root([
        {
            name: 'money',
            type: 'INT64',
            ...optional,
            converted_type: 'DECIMAL',
            scale: 2,
            precision: 18,
        },
        {
            name: 'micros',
            type: 'INT64',
            ...optional,
            logical_type: { type: 'TIMESTAMP', isAdjustedToUTC: true, unit: 'MICROS' },
        },
        { name: 'float', type: 'FLOAT', ...optional },
        { name: 'bytes', type: 'BYTE_ARRAY', ...optional },
    ]);
    const file = build({
        schema,
        columnData: [
            { name: 'money', data: [-5n, 123456789012345678n, null] },
            { name: 'micros', data: [1n, -1n, null] },
            { name: 'float', data: [0.1, 1.5, null] },
            {
                name: 'bytes',
                data: [new Uint8Array([255, 0]), new Uint8Array([104, 105]), null],
            },
        ],
    });
    const { info, all } = await readAll(file);
    expect(info.columns.map(({ type }) => type)).toEqual([
        'decimal(18,2)',
        'timestamp (UTC)',
        'float',
        'binary',
    ]);
    expect(all).toEqual([
        [-0.05, '1970-01-01T00:00:00.000001Z', 0.1, '/wA='],
        ['1234567890123456.78', '1969-12-31T23:59:59.999999Z', 1.5, 'hi'],
        [null, null, null, null],
    ]);
});

test('the export holds every row, quoted, across parts', async () => {
    const { info, rows } = await convert('a,b\n1,"x, ""y"""\n2,\n3,z');
    const seen: number[] = [];
    const save = (format: 'CSV' | 'JSON') =>
        exportParquet({ info, rows }, format, (done) => seen.push(done), 2).then((blob) =>
            blob.text(),
        );
    expect(await save('CSV')).toBe('a,b\n1,"x, ""y"""\n2,\n3,z\n');
    expect(JSON.parse(await save('JSON'))).toEqual([
        { a: 1, b: 'x, "y"' },
        { a: 2, b: null },
        { a: 3, b: 'z' },
    ]);
    expect(seen).toEqual([2, 3, 2, 3]);
});

test('files that are not Parquet, damaged or encrypted say so', async () => {
    const open = (bytes: string) => problem(openParquet(parquetSource(new Blob([bytes]))));
    expect(await open('a,b\n1,2')).toContain('isn’t a Parquet file');
    expect(await open('')).toContain('isn’t a Parquet file');
    expect(await open('PAR1 cut short')).toContain('damaged');
    expect(await open('PARE')).toContain('encrypted');
});

test('a row past the end shows the last row', async () => {
    const { all } = await convert('a\n1\n2');
    expect(all).toHaveLength(2);
    const file = build({ columnData: [{ name: 'a', data: [1, 2], type: 'INT32' }] });
    const page = await parquetViewer.run(
        [{ file: new File([file], 'a.parquet'), path: 'a.parquet' }],
        { row: 99 },
        idleContext(),
    );
    expect(page.start).toBe(1);
    expect(page.rows).toEqual([['2']]);
    expect(parquetViewer.emailText(page), 'no row is shared').toBe(
        'a.parquet · 2 rows\n\na: int32',
    );
});

const openTool = async (page: Page, id: string) => {
    await stubBrowser(page);
    await page.goto(`/tools/${id}`);
    await expect(page.locator('[data-restoring]')).toHaveCount(0, { timeout: 60_000 });
};

const LIST = `id,name\n${Array.from({ length: 1200 }, (_, at) => `${at + 1},row ${at + 1}`).join('\n')}`;

test('the pages convert a table, open the file and save it back as CSV', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openTool(page, 'csv-to-parquet');
    await page.getByRole('textbox', { name: 'Input' }).first().fill(LIST);
    await expect(page.getByRole('cell', { name: 'int64' })).toBeVisible({ timeout: 60_000 });
    const [made] = await Promise.all([
        page.waitForEvent('download'),
        page
            .getByRole('button', { name: 'Download', exact: true })
            .click()
            .then(() => page.getByRole('menuitem').first().click()),
    ]);
    expect(made.suggestedFilename()).toMatch(/\.parquet$/);
    const bytes = await readFile(await made.path());
    expect((await readAll(new Blob([bytes]))).info.rows).toBe(1200);

    await openTool(page, 'parquet-viewer');
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Choose file' }).first().click(),
    ]);
    await chooser.setFiles({ name: 'rows.parquet', mimeType: '', buffer: bytes });
    await expect(page.getByText('1–500 of 1,200')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('501–1,000 of 1,200')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'row 501', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('1,001–1,200 of 1,200')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
    const [saved] = await Promise.all([
        page.waitForEvent('download'),
        page
            .getByRole('button', { name: 'Download', exact: true })
            .click()
            .then(() => page.getByRole('menuitem').first().click()),
    ]);
    expect(saved.suggestedFilename()).toBe('rows.csv');
    expect(await readFile(await saved.path(), 'utf8')).toBe(`${LIST}\n`);
    expect(errors).toEqual([]);
});
