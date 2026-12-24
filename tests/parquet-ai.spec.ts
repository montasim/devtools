import { readFile } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';
import { parquetWriteBuffer } from 'hyparquet-writer';

import { decidedTool, decideMessage } from '@/components/app-pages/chat-thread';
import { keepChatFiles } from '@/lib/chat-files';
import { openParquet } from '@/lib/parquet-read';
import { requestValues } from '@/lib/settings-from-words';
import { csvToParquet, parquetSource } from '@/tools/data/parquet';

import { awake, stubBrowser } from './support';

const FILE = Buffer.from(
    parquetWriteBuffer({
        columnData: [
            { name: 'id', data: [1, 2], type: 'INT32' },
            { name: 'name', data: ['Ann', 'Bo'], type: 'STRING' },
        ],
    }),
);

async function openChat(page: Page, opens: string) {
    await stubBrowser(page);
    await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
    await page.addInitScript((value) => {
        localStorage.setItem(
            'devtools.settings',
            JSON.stringify({
                state: { changes: { 'AI workspace: Open a tool from the chat': value } },
                version: 0,
            }),
        );
    }, opens);
    await page.goto('/ai');
    await awake(page);
}

async function send(page: Page, text: string) {
    const box = page.getByRole('textbox', { name: 'Message' });
    await expect(async () => {
        await box.fill(text);
        await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeEnabled({
            timeout: 1000,
        });
    }).toPass();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
}

async function attach(page: Page, name: string, buffer: Buffer) {
    await page.waitForFunction(
        ([file, bytes]) => {
            const data = new DataTransfer();
            const body = Uint8Array.from(atob(bytes as string), (char) => char.charCodeAt(0));
            data.items.add(new File([body], file as string));
            return !window.dispatchEvent(
                new DragEvent('drop', { dataTransfer: data, cancelable: true }),
            );
        },
        [name, buffer.toString('base64')],
    );
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

async function save(page: Page, label: string) {
    await page
        .getByRole('button', { name: /^Download/ })
        .last()
        .click();
    const [made] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name: new RegExp(`^${label}`) }).click(),
    ]);
    return { name: made.suggestedFilename(), bytes: await readFile(await made.path()) };
}

test('everyday words in a request don’t change how the converter works', () => {
    const read = (ask: string) => requestValues(csvToParquet as never, ask);
    expect(read('convert this csv text to a parquet file')).toEqual({});
    expect(read('make a parquet file with every column as text')).toEqual({ types: 'as-text' });
});

test('the chat turns typed CSV into a real Parquet file', async ({ page }) => {
    await openChat(page, 'Full page');
    await send(page, 'convert this csv to a parquet file:\nid,zip\n1,007\n2,123');
    await expect(page.getByText('Done: CSV to Parquet on your text')).toBeVisible({
        timeout: 30_000,
    });
    await expect(page.getByText(/zip,string,2,0/)).toBeVisible();
    const made = await save(page, 'Parquet');
    expect(made.name).toMatch(/\.parquet$/);
    const { rows } = await openParquet(parquetSource(new Blob([made.bytes])));
    expect(await rows(0, 9)).toEqual([
        [1, '007'],
        [2, '123'],
    ]);
});

test('the chat opens an attached Parquet file and saves its rows', async ({ page }) => {
    await openChat(page, 'Full page');
    await attach(page, 'people.parquet', FILE);
    await send(page, 'open this parquet file');
    await expect(page.getByText('Done: Parquet viewer on people.parquet')).toBeVisible({
        timeout: 30_000,
    });
    await expect(page.getByText(/id: int32/)).toBeVisible();
    const csv = await save(page, 'CSV');
    expect(csv.name).toBe('people.csv');
    expect(csv.bytes.toString()).toBe('id,name\n1,Ann\n2,Bo\n');
    const json = await save(page, 'JSON');
    expect(JSON.parse(json.bytes.toString())).toEqual([
        { id: 1, name: 'Ann' },
        { id: 2, name: 'Bo' },
    ]);
    await page.getByRole('button', { name: 'Open in Parquet viewer' }).last().click();
    await expect(page).toHaveURL(/parquet-viewer/);
    await expect(page.getByRole('cell', { name: 'Ann', exact: true })).toBeVisible({
        timeout: 30_000,
    });
});

test('beside the chat, both tools open with what was sent', async ({ page }) => {
    await openChat(page, 'Beside the chat');
    await send(page, 'convert this csv to parquet:\nid,zip\n1,007\n2,123');
    await expect(page.getByRole('button', { name: 'Close the tool' })).toBeVisible();
    await page.getByRole('radio', { name: 'Result' }).click();
    await expect(page.getByRole('cell', { name: 'int64' })).toBeVisible({ timeout: 30_000 });
    await attach(page, 'people.parquet', FILE);
    await send(page, 'open this parquet file');
    await expect(page.getByRole('cell', { name: 'Ann', exact: true })).toBeVisible({
        timeout: 30_000,
    });
});

test('a CSV file attached to the chat becomes Parquet, and later messages can use it', async ({
    page,
}) => {
    await openChat(page, 'Full page');
    await attach(page, 'people.csv', Buffer.from('id,name\n1,Ann\n2,Bo'));
    await send(page, 'convert this to parquet');
    await expect(page.getByText('Done: CSV to Parquet on people.csv')).toBeVisible({
        timeout: 30_000,
    });
    const made = await save(page, 'Parquet');
    const { rows } = await openParquet(parquetSource(new Blob([made.bytes])));
    expect(await rows(0, 9)).toEqual([
        [1, 'Ann'],
        [2, 'Bo'],
    ]);
    await send(page, 'now convert it to json');
    await expect(page.getByText('Done: CSV to JSON on people.csv')).toBeVisible({
        timeout: 30_000,
    });
    await send(page, 'make this text uppercase: hello');
    await expect(page.getByText('Done: UPPERCASE on your text')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('HELLO', { exact: true }).last()).toBeVisible();
});

test('attached text goes to the tool the request names', async () => {
    const pick = async (name: string, body: string, ask: string, chosen?: string) => {
        const message = await decideMessage(ask, keepChatFiles([new File([body], name)]), chosen);
        const { id, runs, request } = decidedTool(message);
        return [id ?? message.hits[0], runs, request.text];
    };
    const csv = 'id,name\n1,Ann';
    expect.soft(await pick('a.csv', csv, 'convert to json')).toEqual(['csv-to-json', true, csv]);
    expect
        .soft(await pick('a.json', '[{"a":1}]', 'turn this into csv'))
        .toEqual(['json-to-csv', true, '[{"a":1}]']);
    expect
        .soft(await pick('a.txt', 'one two', 'how many words is this?'))
        .toEqual(['word-counter', true, 'one two']);
    expect
        .soft(await pick('a.csv', csv, 'to parquet', 'csv-to-parquet'))
        .toEqual(['csv-to-parquet', true, csv]);
    expect.soft((await pick('a.csv', csv, 'inspect this file'))[0]).toBe('file-inspector');
    expect.soft((await pick('a.csv', csv, 'checksum of this file'))[0]).toBe('file-checksum');
    for (const [name, ask, id] of [
        ['a.csv', 'sha256 of this file', 'file-checksum'],
        ['a.csv', 'encrypt this file', 'encrypt-file'],
        ['a.csv', 'what is this file', 'file-type-detector'],
        ['a.csv', 'rename this file', 'batch-rename'],
        ['a.csv', 'view this in hex', 'hex-viewer'],
        ['a.csv', 'convert to pdf', 'file-to-pdf'],
        ['a.csv', 'convert to excel', 'file-inspector'],
        ['a.csv', 'sort this by name', 'sort-and-filter-data'],
        ['a.csv', 'remove duplicate rows', 'duplicate-row-finder'],
        ['a.html', 'convert to markdown', 'html-to-markdown'],
        ['a.md', 'convert to html', 'markdown-to-html'],
        ['a.json', 'convert to yaml', 'yaml-to-json'],
        ['a.json', 'format this', 'json-studio'],
    ] as const)
        expect.soft((await pick(name, csv, ask))[0], `${name}: ${ask}`).toBe(id);
    expect.soft((await pick('a.csv', csv, ''))[0]).toBe('file-inspector');
});
