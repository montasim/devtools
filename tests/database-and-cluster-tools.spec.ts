import { readFileSync } from 'node:fs';

import { PGlite } from '@electric-sql/pglite';
import { expect, test, type Page } from '@playwright/test';
import initSqlJs from 'sql.js';

import { calcResult } from '@/lib/calc-results';
import { importScript, postgresEngine, resultText, sqliteEngine } from '@/tools/data/database';
import { idleContext } from '@/tools/define';
import { kubernetesChecker } from '@/tools/dev/kubernetes-checker';

import {
    chooseMenuItem,
    copiedResult,
    inputFields,
    main,
    openTool,
    seedValues,
    stubBrowser,
    taskButton,
} from './support';

const DEPLOYMENT = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx-deployment
  labels:
    app: nginx
spec:
  replicas: 3
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
        - name: nginx
          image: nginx:1.14.2
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 250m
              memory: 64Mi
`;
const SERVICE = `---
apiVersion: v1
kind: Service
metadata:
  name: my-service
spec:
  selector:
    app: nginx
  ports:
    - port: 80
      targetPort: 80
`;
const SECRET = `---
apiVersion: v1
kind: Secret
metadata:
  name: login
stringData:
  password: LEAK-77
`;

const check = (input: string, earlier = '') =>
    kubernetesChecker.run(input, { earlier, tips: false }, idleContext());

async function write(page: Page, text: string) {
    await inputFields(page).first().click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
}

const show = (page: Page, name: string) =>
    page.getByRole('radio', { name, exact: true }).first().click();

const cell = (page: Page, name: string) =>
    main(page).getByRole('cell', { name, exact: true }).first();

const kept = (page: Page) =>
    page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));

async function openFiles(page: Page, ...files: { name: string; text: string | Uint8Array }[]) {
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Open or import' }).click(),
    ]);
    await chooser.setFiles(
        files.map(({ name, text }) => ({
            name,
            mimeType: 'application/octet-stream',
            buffer: Buffer.from(text),
        })),
    );
}

async function booksFile() {
    const sql = await initSqlJs();
    const made = new sql.Database();
    made.run(
        "CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT); INSERT INTO books VALUES (1, 'Dune'), (2, 'Emma')",
    );
    return made.export();
}

test.beforeEach(async ({ page }) => stubBrowser(page));

test('a SQLite script makes the same database again', async () => {
    const sql = await initSqlJs();
    const first = sqliteEngine(sql);
    const made = await first.run(`
CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT NOT NULL, height REAL, photo BLOB, big INTEGER);
CREATE TABLE pets (id INTEGER PRIMARY KEY, owner INTEGER REFERENCES people (id));
CREATE UNIQUE INDEX people_name ON people (name);
CREATE VIEW tall AS SELECT * FROM people WHERE height > 1.8;
CREATE TRIGGER clean AFTER DELETE ON people BEGIN DELETE FROM pets WHERE owner = old.id; END;
INSERT INTO people VALUES (1, 'O''Neil; -- not a comment', 2.0, x'00ff', 9223372036854775807), (2, 'Zoë', NULL, NULL, -1);
INSERT INTO pets VALUES (7, 1);`);
    expect(made.problem).toBeUndefined();
    const { text } = await first.script();
    const second = sqliteEngine(sql);
    expect((await second.run(text)).problem).toBeUndefined();
    const read = await second.run(
        'SELECT name, typeof(height), hex(photo), big FROM people ORDER BY id; DELETE FROM people WHERE id = 1; SELECT count(*) FROM pets;',
    );
    expect(read.statements[0]?.rows).toEqual([
        ["O'Neil; -- not a comment", 'real', '00FF', '9223372036854775807'],
        ['Zoë', 'null', '', '-1'],
    ]);
    expect(read.statements[2]?.rows).toEqual([['0']]);
});

test('a PostgreSQL script makes the same database again', async () => {
    test.setTimeout(60_000);
    const first = postgresEngine(await PGlite.create());
    const made = await first.run(`
CREATE TYPE mood AS ENUM ('ok', 'it''s fine');
CREATE TABLE people (id serial PRIMARY KEY, name text NOT NULL UNIQUE, mood mood DEFAULT 'ok', tags text[], more jsonb, size int GENERATED ALWAYS AS (length(name)) STORED);
CREATE TABLE "Order" (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, person int REFERENCES people (id) ON DELETE CASCADE, amount numeric(8, 2) CHECK (amount > 0));
CREATE INDEX by_person ON "Order" (person);
CREATE VIEW totals AS SELECT person, sum(amount) AS total FROM "Order" GROUP BY person;
INSERT INTO people (name, tags, more) VALUES ('O''Neil', '{a,"b c"}', '{"x": [1]}'), ('Zoë', NULL, NULL);
INSERT INTO "Order" (person, amount) VALUES (1, 2.5), (1, 3);`);
    expect(made.problem).toBeUndefined();
    const second = postgresEngine(await PGlite.create());
    expect((await second.run((await first.script()).text)).problem).toBeUndefined();
    const read = await second.run(
        `SELECT * FROM people ORDER BY id; SELECT * FROM totals; INSERT INTO "Order" (person, amount) VALUES (2, 1) RETURNING id;`,
    );
    expect(read.statements[0]?.rows).toEqual([
        ['1', "O'Neil", 'ok', '{a,"b c"}', '{"x": [1]}', '6'],
        ['2', 'Zoë', 'ok', null, null, '3'],
    ]);
    expect(read.statements[1]?.rows).toEqual([['1', '5.50']]);
    expect(read.statements[2]?.rows).toEqual([['3']]);
});

test('a PostgreSQL script keeps what depends on other things, and names what it can’t hold', async () => {
    test.setTimeout(60_000);
    const first = postgresEngine(await PGlite.create());
    const made = await first.run(`
CREATE TYPE place AS (street text, number int);
CREATE TABLE people (id int PRIMARY KEY, home place);
CREATE FUNCTION everyone() RETURNS SETOF people LANGUAGE sql AS 'SELECT * FROM public.people';
CREATE TABLE codes (code int);
CREATE UNIQUE INDEX codes_code ON codes (code);
CREATE TABLE uses (code int REFERENCES codes (code));
CREATE VIEW b AS SELECT 1 AS one;
CREATE VIEW a AS SELECT 2 AS one;
CREATE OR REPLACE VIEW a AS SELECT one FROM b;
CREATE TABLE steps (id int GENERATED ALWAYS AS IDENTITY (START 100 INCREMENT 10), note text);
CREATE TABLE days (day int) PARTITION BY RANGE (day);
CREATE VIEW all_days AS SELECT * FROM days;
INSERT INTO people VALUES (1, ROW('Main', 5));
INSERT INTO codes VALUES (7);
INSERT INTO uses VALUES (7);
INSERT INTO steps (note) VALUES ('x');`);
    expect(made.problem).toBeUndefined();
    const { text, missing } = await first.script();
    expect(missing.sort()).toEqual(['table days', 'view all_days']);
    const second = postgresEngine(await PGlite.create());
    expect((await second.run(text)).problem).toBeUndefined();
    const read = await second.run(
        "INSERT INTO steps (note) VALUES ('y') RETURNING id; SELECT count(*) FROM everyone(); SELECT one FROM a;",
    );
    expect(read.statements.map(({ rows }) => rows[0]?.[0])).toEqual(['110', '1', '1']);
    expect(
        (await second.run('WITH x AS (DELETE FROM uses RETURNING *) SELECT * FROM x')).wrote,
    ).toBe(true);
    expect((await second.run('SELECT * FROM uses')).wrote).toBe(false);
});

test('a SQLite script keeps search rows, counters and look-alike tables', async () => {
    const sql = await initSqlJs();
    const first = sqliteEngine(sql);
    await first.run(`CREATE VIRTUAL TABLE docs USING fts4(body);
INSERT INTO docs (rowid, body) VALUES (10, 'a'), (20, 'b');
CREATE TABLE docs_extra (note); INSERT INTO docs_extra VALUES (5);
CREATE TABLE jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, n);
INSERT INTO jobs (n) VALUES (1), (2), (3); DELETE FROM jobs WHERE id = 3;
CREATE INDEX jobs_n ON jobs (n) -- the last line
;`);
    const second = sqliteEngine(sql);
    expect((await second.run((await first.script()).text)).problem).toBeUndefined();
    const read = await second.run(
        'INSERT INTO jobs (n) VALUES (9); SELECT max(id) FROM jobs; SELECT note FROM docs_extra; SELECT rowid FROM docs',
    );
    expect(read.statements.slice(1).map(({ rows }) => rows)).toEqual([
        [['4']],
        [['5']],
        [['10'], ['20']],
    ]);
    const long = importScript(
        'SQLite',
        [{ name: 'sqlite_ids.csv', columns: ['id'], rows: [['1234567890123456789']] }],
        [],
    );
    expect((await second.run(long.script)).problem).toBeUndefined();
    const kept = await second.run(`SELECT id FROM ${long.names[0]}`);
    expect(kept.statements[0]?.rows).toEqual([['1234567890123456789']]);
});

test('an imported table keeps codes, empty cells and names that repeat', async () => {
    const { names, script } = importScript(
        'SQLite',
        [
            {
                name: 'Sales 2024.csv',
                columns: ['id', 'ID', 'zip', 'total'],
                rows: [
                    ['1', "it's", '01234', '1.5'],
                    ['2', '', '90210', '2'],
                ],
            },
        ],
        ['sales_2024'],
    );
    expect(names).toEqual(['sales_2024_2']);
    const engine = sqliteEngine(await initSqlJs());
    const made = await engine.run(`${script} SELECT * FROM sales_2024_2;`);
    const [rows] = made.statements.slice(-1);
    expect(rows?.columns).toEqual(['id', 'ID_2', 'zip', 'total']);
    expect(rows?.rows).toEqual([
        ['1', "it's", '01234', '1.5'],
        ['2', null, '90210', '2.0'],
    ]);
    expect(rows && resultText(rows, 'CSV').split('\r\n')[2]).toBe('2,,90210,2.0');
});

test('SQL runs, a mistake opens its line, and tables outlive a visit elsewhere', async ({
    page,
}) => {
    await openTool(page, 'database-studio');
    await write(
        page,
        "CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT);\nINSERT INTO users (name) VALUES ('Ada'), ('Bo');\nSELECT * FROM users;",
    );
    await page.keyboard.press('Control+Enter');
    await expect(cell(page, 'Ada')).toBeVisible({ timeout: 20_000 });
    await write(page, 'SELECT 1;\n\nSELECT *\nFROM nope;');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(main(page).getByText('no such table: nope')).toBeVisible();
    await main(page)
        .getByRole('button', { name: /Line 3/ })
        .click();
    expect(
        await inputFields(page)
            .first()
            .evaluate(
                (box: HTMLTextAreaElement) =>
                    box.value.slice(0, box.selectionStart).split('\n').length,
            ),
    ).toBe(3);
    await page
        .getByRole('link', { name: 'CSV studio' })
        .or(page.getByRole('button', { name: 'CSV studio' }))
        .first()
        .click();
    await expect(page).toHaveURL(/csv-studio/);
    await page.goBack();
    await page.getByRole('button', { name: /^users · 2/ }).click();
    await expect(cell(page, 'Bo')).toBeVisible();
    await page.waitForTimeout(1200);
    expect(await kept(page)).toContain('FROM nope');
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.reload();
    await expect(page.getByText('Tables you make, open or import are listed here.')).toBeVisible();
    await expect(inputFields(page).first()).toHaveValue(/FROM nope/);
    await page.goto('/library');
    await expect(page.getByText(/Database studio · SQL: /).first()).toBeVisible();
});

test('a database file opens after a question, and its content is never stored', async ({
    page,
}) => {
    await openTool(page, 'database-studio');
    await openFiles(page, { name: 'cities.csv', text: 'id,city\n1,LEAK-Oslo\n2,"Rome, IT"\n' });
    await expect(cell(page, 'Rome, IT')).toBeVisible({ timeout: 20_000 });
    await openFiles(page, { name: 'books.db', text: await booksFile() });
    const dialog = page.getByRole('dialog', { name: 'Replace this database?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: /^cities · 2/ })).toBeVisible();
    await openFiles(page, { name: 'books.db', text: await booksFile() });
    await dialog.getByRole('button', { name: 'Replace' }).click();
    await expect(cell(page, 'Dune')).toBeVisible();
    await expect(page.getByRole('button', { name: /^cities/ })).toHaveCount(0);
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        chooseDownload(page, /Database.*\.db/),
    ]);
    const sql = await initSqlJs();
    const saved = new sql.Database(readFileSync(await file.path()));
    expect(saved.exec('SELECT title FROM books')[0]?.values).toEqual([['Dune'], ['Emma']]);
    await page.waitForTimeout(1200);
    expect(await kept(page)).not.toMatch(/LEAK-|Dune/);
});

test('a file dropped on Home opens in the new tools, once', async ({ page }) => {
    await stubBrowser(page);
    const fromHome = async (name: string, buffer: Buffer, tool: RegExp) => {
        await page.goto('/');
        const opener = page.getByRole('button', { name: /choose|browse|open/i }).first();
        await expect
            .poll(() =>
                opener.evaluate((node) =>
                    Object.keys(node).some((key) => key.startsWith('__react')),
                ),
            )
            .toBe(true);
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), opener.click()]);
        await chooser.setFiles({ name, mimeType: '', buffer });
        await page.getByRole('option', { name: tool }).first().click();
    };
    await fromHome('books.db', Buffer.from(await booksFile()), /Database studio/);
    await expect(cell(page, 'Dune')).toBeVisible({ timeout: 20_000 });
    await page.goBack();
    await expect(page).not.toHaveURL(/database-studio/);
    await page.goForward();
    await expect(page.getByRole('button', { name: /^books · 2/ })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await fromHome('web.yaml', Buffer.from(DEPLOYMENT), /Kubernetes checker/);
    await expect(inputFields(page).first()).toHaveValue(/nginx-deployment/);
});

test('table names and examples to type are never translated', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'devtools-language', value: 'ar', url: baseURL }]);
    await openTool(page, 'database-studio');
    await write(page, 'CREATE TABLE people (id INTEGER PRIMARY KEY, settings TEXT);');
    await page.keyboard.press('Control+Enter');
    await page.getByRole('button', { name: /^people · 0/ }).click();
    await expect(page.getByRole('heading', { name: 'people' })).toBeVisible();
    await openTool(page, 'cap-table-calculator');
    await expect(page.getByPlaceholder(/6% interest, 18 months$/)).toBeVisible();
});

test('a dropped file with a private key opens, and is never stored', async ({ page }) => {
    const key = '-----BEGIN PRIVATE KEY-----\n    LEAKkey\n    -----END PRIVATE KEY-----';
    await page.goto('/');
    const opener = page.getByRole('button', { name: /choose|browse|open/i }).first();
    await expect
        .poll(() =>
            opener.evaluate((node) => Object.keys(node).some((name) => name.startsWith('__react'))),
        )
        .toBe(true);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), opener.click()]);
    await chooser.setFiles({
        name: 'tls.yaml',
        mimeType: '',
        buffer: Buffer.from(
            `apiVersion: v1\nkind: Secret\nmetadata:\n  name: tls\nstringData:\n  tls.key: |\n    ${key}\n`,
        ),
    });
    await page.getByRole('option', { name: /Kubernetes checker/ }).click();
    await expect(inputFields(page).first()).toHaveValue(/LEAKkey/);
    await page.waitForTimeout(1200);
    expect(await kept(page)).not.toContain('LEAKkey');
});

test('one file that can’t be opened doesn’t stop the others', async ({ page }) => {
    await openTool(page, 'database-studio');
    const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: 'Open or import' }).click(),
    ]);
    await chooser.setFiles([
        { name: 'bad.csv', mimeType: '', buffer: Buffer.from('') },
        { name: 'good.csv', mimeType: '', buffer: Buffer.from('id,city\n1,Oslo\n') },
    ]);
    await expect(page.getByRole('button', { name: /^good · 1/ })).toBeVisible({ timeout: 20_000 });
    await expect(
        main(page)
            .getByText(/bad\.csv/)
            .first(),
    ).toBeVisible();
});

test('the Save shortcut keeps nothing before a private file is checked', async ({ page }) => {
    await openTool(page, 'kubernetes-checker');
    await main(page).getByRole('tab', { name: 'Earlier version' }).click();
    await write(page, SECRET);
    await page.keyboard.press('Control+S');
    await expect(page.getByText('Nothing to save').first()).toBeVisible();
    const library = await page.evaluate(() => localStorage.getItem('devtools.library') ?? '');
    expect(library).not.toMatch(/LEAK-|kubernetes-checker/);
});

async function chooseDownload(page: Page, name: RegExp) {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await page.getByRole('menuitem', { name }).click();
}

test('PostgreSQL runs beside SQLite, and Stop keeps its tables', async ({ page }) => {
    test.setTimeout(90_000);
    await openTool(page, 'database-studio');
    await show(page, 'PostgreSQL');
    await write(
        page,
        "CREATE TABLE notes (id serial PRIMARY KEY, words text[]);\nINSERT INTO notes (words) VALUES ('{a,b}');\nSELECT * FROM notes;",
    );
    await page.keyboard.press('Control+Enter');
    await expect(cell(page, '{a,b}')).toBeVisible({ timeout: 60_000 });
    await write(page, 'SELECT count(*) FROM generate_series(1, 100000000000);');
    await page.keyboard.press('Control+Enter');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(main(page).getByText(/^Stopped\./)).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: /^notes · 1/ }).click();
    await expect(cell(page, '{a,b}')).toBeVisible();
    await show(page, 'SQLite');
    await expect(page.getByRole('button', { name: /^notes/ })).toHaveCount(0);
});

test('Kubernetes files from the documentation are clean, and mistakes have their line', async () => {
    expect(
        (await check(DEPLOYMENT + SERVICE)).findings.filter(({ level }) => level === 'Error'),
    ).toEqual([]);
    const wrong = await check(
        DEPLOYMENT.replace('replicas: 3', 'replicas: "3"').replace(
            'containerPort',
            'containerport',
        ) + SERVICE.replace('app: nginx', 'app: ngnix'),
    );
    const lines = wrong.findings.map(({ line }) => line);
    expect(lines).toContain(8);
    expect(lines).toContain(21);
    expect(wrong.findings.map(({ text }) => text).join('\n')).toContain('app: ngnix');
    const old = await check(
        'apiVersion: policy/v1beta1\nkind: PodDisruptionBudget\nmetadata:\n  name: a\n',
    );
    expect(old.findings[0]?.text).toContain('1.25');
});

test('Kubernetes changes name the setting, and never the value of a Secret', async () => {
    const { changes, report } = await check(
        DEPLOYMENT.replace('1.14.2', '1.16.1') + SECRET,
        DEPLOYMENT + SECRET.replace('LEAK-77', 'LEAK-78'),
    );
    const text = changes.join('\n');
    expect(text).toContain('nginx:1.14.2');
    expect(text).toContain('nginx:1.16.1');
    expect(`${text}\n${report}`).not.toContain('LEAK-');
});

test('Kubernetes files never show a secret, and the cluster’s own fields aren’t changes', async () => {
    const pod = (word: string) => `apiVersion: v1
kind: Pod
metadata:
  name: p
spec:
  containers:
    - name: a
      image: x:1
      args: [--password=${word}, --token, ${word}]
      env:
        - name: DB_PASSWORD
          value: 11223344
        - name: API_TOKEN
          value: $(FROM_SECRET)
`;
    const { findings, changes } = await check(pod('LEAK-2'), pod('LEAK-1'));
    expect(changes).toHaveLength(2);
    expect(JSON.stringify([findings, changes])).not.toMatch(/LEAK-|11223344|API_TOKEN/);
    const set = (more: string) => `apiVersion: apps/v1
kind: StatefulSet
metadata: { name: s }
spec:
  selector: { matchLabels: { app: s } }
  template:
    metadata: { labels: { app: s } }
    spec: { containers: [{ name: a, image: 'x:1' }] }
  volumeClaimTemplates:
    - metadata: { name: d }
      spec: { accessModes: [ReadWriteOnce]${more} }
`;
    const errors = async (now: string, was: string) =>
        (await check(now, was)).findings.filter(({ level }) => level === 'Error').length;
    expect(await errors(set(''), set(', volumeMode: Filesystem'))).toBe(0);
    expect(await errors(set(', storageClassName: b'), set(', storageClassName: a'))).toBe(1);
});

test('Kubernetes changes hide sign-in values wherever they are', async () => {
    const files = (word: string) => `apiVersion: databases.example.com/v1
kind: Redis
metadata:
  name: r
  annotations:
    vault/token: ${word}a
spec:
  password: ${word}b
  auth: { token: ${word}c }
  secretName: shown-${word.length}
  items:
    - { key: shown-key-${word.length}, path: x }
---
apiVersion: v1
kind: Pod
metadata: { name: p }
spec:
  containers:
    - name: a
      image: x:1
      args: ['-H', 'Authorization: Bearer ${word}d']
      livenessProbe:
        httpGet:
          port: 80
          httpHeaders:
            - { name: Authorization, value: Bearer ${word}e }
`;
    const { changes } = await check(files('LEAK-22'), files('LEAK-1'));
    const text = changes.join('\n');
    expect(text).not.toContain('LEAK-');
    expect(text.match(/•••/g)?.length).toBeGreaterThanOrEqual(5);
    expect(text).toContain('shown-6');
    expect(text).toContain('shown-key-7');
});

test('a large Kubernetes file is checked at once, and a sidecar counts beside the first steps', async () => {
    const from = performance.now();
    await check(
        `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: c\ndata:\n${Array.from({ length: 20_000 }, (_, at) => `  k${at}: v`).join('\n')}`,
    );
    expect(performance.now() - from).toBeLessThan(10_000);
    const { resources } = await check(`apiVersion: v1
kind: Pod
metadata: { name: p }
spec:
  initContainers:
    - { name: s, image: 'x:1', restartPolicy: Always, resources: { requests: { cpu: 100m } } }
    - { name: i, image: 'x:1', resources: { requests: { cpu: 1 } } }
  containers:
    - { name: a, image: 'x:1', resources: { requests: { cpu: 200m } } }
`);
    expect(resources[0]?.cpuRequest).toBe('1.1');
});

test('the Kubernetes page lists, draws and compares', async ({ page }) => {
    await openTool(page, 'kubernetes-checker');
    await write(page, DEPLOYMENT.replace('replicas: 3', 'replicas: "3"') + SERVICE + SECRET);
    await main(page)
        .getByRole('button', { name: /Line 8/ })
        .click();
    await show(page, 'Map');
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    await expect(picture).toBeVisible({ timeout: 20_000 });
    expect(decodeURIComponent((await picture.getAttribute('src')) ?? '')).toContain('my-service');
    await show(page, 'Resources');
    await expect(cell(page, '250m')).toBeVisible();
    await main(page).getByRole('tab', { name: 'Earlier version' }).click();
    await write(page, DEPLOYMENT + SERVICE + SECRET);
    await show(page, 'Changes');
    await expect.poll(() => copiedResult(page)).toContain('replicas');
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.waitForTimeout(1000);
    const saved = await page.evaluate(() =>
        Object.entries({ ...localStorage })
            .filter(([key]) => /library/i.test(key))
            .map(([, value]) => value)
            .join('\n'),
    );
    expect(saved).not.toContain('LEAK-77');
});

test('a diagram is drawn whole with Reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openTool(page, 'kubernetes-checker');
    await write(page, DEPLOYMENT + SERVICE);
    await show(page, 'Map');
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    await expect(picture).toBeVisible({ timeout: 20_000 });
    const drawn = decodeURIComponent((await picture.getAttribute('src')) ?? '');
    const [left = -99, top = -99] = (/viewBox="([^"]*)"/.exec(drawn)?.[1] ?? '')
        .split(' ')
        .map(Number);
    expect(left).toBeGreaterThan(-20);
    expect(top).toBeGreaterThan(-20);
});

const YC = {
    owners: 'Founders: 9,250,000\nOptions: 650,000',
    unused: 100000,
    convertibles: 'Investor A: 200K, cap 4M\nInvestor B: 800K, cap 8M',
};

test('a cap table matches Y Combinator’s own example of a priced round', () => {
    const result = calcResult('cap-table-calculator', {
        ...YC,
        pre: 15_000_000,
        raise: 5_000_000,
        pool: 10,
    });
    const owned = new Map(
        result?.table?.rows.map(([name = '', , , shares, part]) => [name, [shares, part]]),
    );
    expect(owned.get('Investor A')?.[0]).toBe('588,235');
    expect(owned.get('Investor B')?.[0]).toBe('1,176,470');
    expect(owned.get('Founders')?.[1]).toBe('51.54%');
    expect(owned.get('Unused option pool')?.[1]).toBe('10%');
    expect(result?.rows?.find(([label]) => label === 'Post-money valuation')?.[1]).toBe(
        '20,000,000',
    );
});

test('a sale pays money back or a share, whichever is more', () => {
    const paid = (sale: number) =>
        calcResult('cap-table-calculator', {
            ...YC,
            owners: 'Founders: 9,250,000\nOptions: 300,000',
            unused: 450000,
            sale,
        })?.table?.rows.map((row) => [row[0], row[5]]);
    expect(paid(10_000_000)).toContainEqual(['Investor A', '500,000']);
    expect(paid(10_000_000)).toContainEqual(['Investor B', '1,000,000']);
    expect(paid(3_000_000)).toContainEqual(['Investor A', '200,000']);
    expect(paid(3_000_000)).toContainEqual(['Investor B', '800,000']);
});

test('the cap table page shows the sale once it is entered', async ({ page }) => {
    await seedValues(page, 'cap-table-calculator', { ...YC, sale: 10_000_000 });
    await openTool(page, 'cap-table-calculator');
    await expect(cell(page, '500,000')).toBeVisible();
    await expect(main(page).getByText('From the sale').first()).toBeVisible();
    await page.getByLabel('Owners', { exact: true }).first().fill('Founders');
    await expect(main(page).getByText('Line 1: write it like Founders: 8M')).toBeVisible();
});
