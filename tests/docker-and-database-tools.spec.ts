import { expect, test, type Page } from '@playwright/test';

import { idleContext, ToolError } from '@/tools/define';
import { linkedTestData, type LinkedData } from '@/tools/dev/linked-data';
import { schemaCompare, type SchemaComparison } from '@/tools/dev/schema-compare';

import {
    chooseMenuItem,
    copiedResult,
    inputFields,
    main,
    openTool,
    stubBrowser,
    taskButton,
} from './support';

const COMPOSE = `services:
  web:
    image: nginx
    ports:
      - "8080:80"
    depends_on:
      - api
  api:
    build: .
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: \${DATABASE_URL}
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:17
`;
const DOCKERFILE = 'FROM node\nWORKDIR /app\nCOPY . .\nRUN npm install\nCMD ["node", "a.js"]\n';
const SECRET = 'postgres://app:LEAK-77@db/shop';

const PLAN = `Sort  (cost=1200.00..1210.00 rows=4000 width=40) (actual time=90.100..95.200 rows=4000 loops=1)
  Sort Key: created_at
  Sort Method: external merge  Disk: 5120kB
  ->  Seq Scan on orders  (cost=0.00..900.00 rows=4000 width=40) (actual time=0.020..70.000 rows=4000 loops=1)
        Filter: (status = 'open'::text)
        Rows Removed by Filter: 96000
Planning Time: 0.200 ms
Execution Time: 96.000 ms`;

const TABLES = `CREATE TABLE customers (id INT PRIMARY KEY, email VARCHAR(80) NOT NULL UNIQUE);
CREATE TABLE orders (
  id INT PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES customers(id),
  status VARCHAR(10) NOT NULL CHECK (status IN ('open', 'paid'))
);`;

const OLD = 'CREATE TABLE users (id INT PRIMARY KEY, name TEXT, fax TEXT);';
const NEW = 'CREATE TABLE users (id INT PRIMARY KEY, name TEXT NOT NULL, age INT);';

async function write(page: Page, text: string, at = 0) {
    await inputFields(page).nth(at).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(text);
}

const kept = (page: Page) =>
    page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));

const tab = (page: Page, name: string | RegExp) => main(page).getByRole('tab', { name });

const show = (page: Page, name: string) =>
    page.getByRole('radio', { name, exact: true }).first().click();

test.beforeEach(async ({ page }) => stubBrowser(page));

test('Docker files are checked together, and a line opens its place', async ({ page }) => {
    await openTool(page, 'docker-checker');
    await write(page, COMPOSE);
    const list = main(page).getByRole('listitem');
    await expect(list.filter({ hasText: '8080' }).first()).toBeVisible();
    await expect(list.filter({ hasText: 'DATABASE_URL' }).first()).toBeVisible();
    await tab(page, 'Dockerfile').click();
    await write(page, DOCKERFILE);
    const root = list.filter({ hasText: 'Dockerfile line' }).first();
    await expect(root).toBeVisible();
    await tab(page, 'Compose').click();
    await root.getByRole('button').click();
    await expect(tab(page, 'Dockerfile')).toHaveAttribute('aria-selected', 'true');
    expect(await inputFields(page).first().inputValue()).toBe(DOCKERFILE);
});

test('The .env text answers a missing variable and is never kept', async ({ page }) => {
    await openTool(page, 'docker-checker');
    await write(page, COMPOSE);
    const missing = main(page).getByRole('listitem').filter({ hasText: 'DATABASE_URL' });
    await expect(missing.first()).toBeVisible();
    await tab(page, '.env').click();
    await write(page, `DATABASE_URL=${SECRET}`);
    await expect(missing).toHaveCount(0);
    expect(await copiedResult(page)).not.toContain('LEAK-77');
    await page.waitForTimeout(1500);
    expect(await kept(page)).not.toContain('LEAK-77');
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.waitForTimeout(500);
    expect(await kept(page)).not.toContain('LEAK-77');
});

test('A password in the Compose file stays out of a link', async ({ page }) => {
    const sent: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST') sent.push(request.postData() ?? '');
    });
    await openTool(page, 'docker-checker');
    await write(
        page,
        'services:\n  db:\n    image: postgres:17\n    environment:\n      POSTGRES_PASSWORD: LEAK-88\n    command: run --requirepass LEAK-66\n',
    );
    await expect(main(page).getByText(/can read “POSTGRES_PASSWORD”/)).toBeVisible();
    await tab(page, 'Dockerfile').click();
    await write(page, 'FROM node:22\nENV API_TOKEN=LEAK-99\n');
    await expect(main(page).getByText(/can read “API_TOKEN”/)).toBeVisible();
    await taskButton(page, 'Share').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('switch', { name: 'Include secrets' })).not.toBeChecked();
    await dialog.getByRole('button', { name: 'Create link' }).click();
    await expect(dialog.getByText(/\/s\/[a-z2-9]{8}/).first()).toBeVisible({ timeout: 20_000 });
    expect(sent.join('\n')).toContain('POSTGRES_PASSWORD');
    expect(sent.join('\n')).not.toMatch(/LEAK-(66|88|99)/);
    await page.keyboard.press('Escape');
    await taskButton(page, 'Save').click();
    await chooseMenuItem(page, 'Save to Library');
    await page.waitForTimeout(500);
    const library = await page.evaluate(() =>
        JSON.stringify(Object.entries({ ...localStorage }).filter(([key]) => /library/i.test(key))),
    );
    expect(library).toContain('can read “POSTGRES_PASSWORD”');
    expect(library).not.toMatch(/LEAK-(66|88|99)/);
});

test('A Dockerfile alone is checked, and opened files go to their own tab', async ({ page }) => {
    await openTool(page, 'docker-checker');
    await main(page)
        .locator('input[type=file]')
        .first()
        .setInputFiles({
            name: 'Dockerfile',
            mimeType: 'application/octet-stream',
            buffer: Buffer.from(DOCKERFILE),
        });
    await expect(tab(page, 'Dockerfile')).toHaveAttribute('aria-selected', 'true');
    await expect(main(page).getByText('Dockerfile line 1').first()).toBeVisible();
});

test('A Dockerfile pasted first opens its own lines, and Undo shows the tab it changes', async ({
    page,
}) => {
    await openTool(page, 'docker-checker');
    await write(page, DOCKERFILE);
    await main(page).getByRole('listitem').first().getByRole('button').click();
    await expect(tab(page, 'Compose')).toHaveAttribute('aria-selected', 'true');
    expect(await inputFields(page).first().inputValue()).toBe(DOCKERFILE);
    await tab(page, 'Dockerfile').click();
    await page.waitForTimeout(1200);
    await write(page, 'FROM node:22\n');
    await page.waitForTimeout(1200);
    await tab(page, 'Compose').click();
    await taskButton(page, 'Undo').click();
    await expect(tab(page, 'Dockerfile')).toHaveAttribute('aria-selected', 'true');
});

test('A .env alone says what is missing', async ({ page }) => {
    await openTool(page, 'docker-checker');
    await tab(page, '.env').click();
    await write(page, 'A=1');
    await expect(main(page).locator('[data-slot=result-empty]')).toBeVisible();
});

test('Linked test data downloads SQL from the start', async ({ page }) => {
    await openTool(page, 'linked-test-data');
    await write(page, TABLES);
    await expect(tab(page, /^customers · 20/)).toBeVisible();
    const [file] = await Promise.all([
        page.waitForEvent('download'),
        taskButton(page, 'Download')
            .click()
            .then(() => page.getByRole('menuitem').first().click()),
    ]);
    expect(file.suggestedFilename()).toMatch(/\.sql$/);
});

test('A shared comparison opens with both schemas', async ({ page }) => {
    await openTool(page, 'schema-compare');
    await write(page, OLD, 0);
    await write(page, NEW, 1);
    await expect(main(page).getByText('Deletes data').first()).toBeVisible();
    await taskButton(page, 'Share').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Create link' }).click();
    const link = dialog.getByText(/\/s\/[a-z2-9]{8}/).first();
    await expect(link).toBeVisible({ timeout: 20_000 });
    const address = /\/s\/[a-z2-9]{8}/.exec((await link.textContent()) ?? '')?.[0] ?? '';
    await page.evaluate(() => localStorage.clear());
    await page.goto(address);
    await page.getByRole('button', { name: 'Open in Schema compare' }).first().click();
    await expect(inputFields(page).nth(0)).toHaveValue(OLD);
    await expect(inputFields(page).nth(1)).toHaveValue(NEW);
});

test('The service map draws what waits for what', async ({ page }) => {
    await openTool(page, 'docker-checker');
    await write(page, COMPOSE);
    await show(page, 'Service map');
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    await expect(picture).toBeVisible({ timeout: 20_000 });
    const drawn = decodeURIComponent((await picture.getAttribute('src')) ?? '');
    for (const word of ['web', 'api', 'postgres:17', 'healthy']) expect(drawn).toContain(word);
});

async function expectTrueZoom(page: Page) {
    const picture = main(page).getByRole('img', { name: 'Diagram' });
    await expect(picture).toBeVisible({ timeout: 20_000 });
    await expect
        .poll(async () => {
            const shown = await page
                .getByRole('group', { name: 'Zoom' })
                .locator('span')
                .innerText();
            const real = await picture.evaluate(
                (node: HTMLImageElement) =>
                    (node.getBoundingClientRect().width / node.naturalWidth) * 100,
            );
            return Math.abs(Number.parseInt(shown, 10) - real) < 1;
        })
        .toBe(true);
}

for (const [id, text] of [
    [
        'mermaid-renderer',
        'flowchart LR\n  a[alpha] -->|when healthy| b[beta]\n  b --> c --> d --> e --> f',
    ],
    [
        'mermaid-renderer',
        'stateDiagram-v2\n  direction LR\n  Idle --> Running: start the job\n  Running --> Done: finish the job\n  Done --> Closed: close the job\n  Closed --> Gone: remove the job',
    ],
    ['docker-checker', COMPOSE],
] as const)
    test(`The ${id} ${text.split(/\W/)[0]} picture shows its real zoom and clear arrow labels`, async ({
        page,
    }) => {
        await openTool(page, id);
        await write(page, text);
        if (id === 'docker-checker') await show(page, 'Service map');
        await expectTrueZoom(page);
        const zoom = page.getByRole('group', { name: 'Zoom' });
        const fitted = Number.parseInt(await zoom.locator('span').innerText(), 10);
        expect(fitted).toBeLessThan(100);
        await zoom.getByRole('button', { name: 'Zoom in' }).click();
        await expectTrueZoom(page);
        await zoom.getByRole('button', { name: 'Fit' }).click();
        await page.setViewportSize({ width: 1024, height: 800 });
        await expectTrueZoom(page);
        const source = await main(page).getByRole('img', { name: 'Diagram' }).getAttribute('src');
        const label = await page.evaluate((address) => {
            const holder = document.createElement('div');
            holder.innerHTML = decodeURIComponent((address ?? '').split(',').slice(1).join(','));
            document.body.append(holder);
            const behind = [...holder.querySelectorAll('.edgeLabel rect')].find(
                (node) => node.getBoundingClientRect().width > 20,
            );
            const look = behind && getComputedStyle(behind);
            const found = look && [look.opacity, look.fill];
            holder.remove();
            return found;
        }, source);
        expect(label).toEqual(['1', 'rgb(255, 255, 255)']);
    });

test('A query plan marks the heaviest step and explains it', async ({ page }) => {
    await openTool(page, 'query-plan-viewer');
    await write(page, PLAN);
    const steps = main(page).getByRole('list', { name: 'Steps of the plan' }).getByRole('listitem');
    await expect(steps).toHaveCount(2);
    await expect(steps.nth(1)).toContainText('Heaviest step');
    await expect(steps.nth(1)).toContainText('orders');
    await expect(steps.nth(1).getByRole('meter')).toHaveAttribute('aria-valuenow', /^7[3-4]$/);
    await expect(
        main(page)
            .getByText(/work_mem/)
            .first(),
    ).toBeVisible();
    await page.getByRole('checkbox', { name: 'Show hints' }).click();
    await expect(main(page).getByText(/work_mem/)).toHaveCount(0);
    await show(page, 'Report');
    await expect(
        main(page)
            .getByText(/Seq Scan/)
            .last(),
    ).toBeVisible();
});

test('Linked rows fit together in the tables and the SQL', async ({ page }) => {
    await openTool(page, 'linked-test-data');
    await write(page, TABLES);
    await expect(tab(page, /^customers · 20/)).toBeVisible();
    await tab(page, /^orders · /).click();
    await expect(main(page).getByRole('columnheader', { name: 'customer_id' })).toBeVisible();
    const sql = await copiedResult(page);
    expect(sql.indexOf('INSERT INTO customers')).toBeGreaterThanOrEqual(0);
    expect(sql.indexOf('INSERT INTO customers')).toBeLessThan(sql.indexOf('INSERT INTO orders'));
    await show(page, 'Output');
    await expect(
        main(page)
            .getByText(/INSERT INTO orders/)
            .first(),
    ).toBeVisible();
    await page.reload();
    await expect.poll(() => copiedResult(page)).toBe(sql);
});

test('Two schemas give changes, a migration and a way back', async ({ page }) => {
    await openTool(page, 'schema-compare');
    await write(page, OLD, 0);
    await write(page, NEW, 1);
    await expect(
        main(page)
            .getByText(/^\+ .*age/)
            .first(),
    ).toBeVisible();
    await expect(main(page).getByText('Deletes data').first()).toBeVisible();
    await show(page, 'Migration');
    await expect(
        main(page)
            .getByText(/DROP COLUMN "?fax/i)
            .first(),
    ).toBeVisible();
    await show(page, 'Way back');
    await expect(
        main(page)
            .getByText(/DROP COLUMN "?age/i)
            .first(),
    ).toBeVisible();
    await write(page, OLD, 1);
    await expect(main(page).getByText('No differences').first()).toBeVisible();
});

test('The new tools fit a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const [id, text, seen] of [
        ['docker-checker', COMPOSE, /Compose line/],
        ['query-plan-viewer', PLAN, /Heaviest step/],
        ['linked-test-data', TABLES, /customers · 20/],
    ] as const) {
        await openTool(page, id);
        await write(page, text);
        await main(page).getByRole('radio', { name: 'Result', exact: true }).click();
        await expect(main(page).getByText(seen).first()).toBeVisible();
        const wide = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(wide, id).toBeLessThanOrEqual(0);
    }
});

const holds = (ok: boolean, what: string, detail = '') =>
    expect(ok, `${what} ${detail}`).toBe(true);

test('linked test data keeps to the rules of the tables', () => {
    const dataFor = (input: string, given: Record<string, unknown>) =>
        linkedTestData.run(input, linkedTestData.options.parse(given), idleContext()) as LinkedData;

    const made = (input: string, given: Record<string, unknown> = {}) =>
        dataFor(input, { rows: 6, ...given });
    const LOOP =
        'CREATE TABLE teams (id serial PRIMARY KEY, lead_id int); CREATE TABLE people (id serial PRIMARY KEY, team_id int NOT NULL REFERENCES teams, boss_id int REFERENCES people, code char(3) UNIQUE NOT NULL); ALTER TABLE teams ADD FOREIGN KEY (lead_id) REFERENCES people (id);';
    const RULES =
        "CREATE TABLE a (id int PRIMARY KEY, low int CHECK (low BETWEEN 3 AND 5), kind text NOT NULL CHECK (kind IN ('x', 'y')), first_day date NOT NULL, last_day date NOT NULL, CHECK (first_day < last_day), pin text NOT NULL CHECK (pin ~ '^[A-Z]{2}[0-9]{4}$'));";
    holds(
        linkedTestData.examples.every(
            ({ input, options: given, result }) =>
                JSON.stringify(dataFor(input, given)) === JSON.stringify(result),
        ),
        'the examples are exactly what the tool gives',
    );
    holds(
        made(LOOP).tables.every(({ sample }, index) =>
            sample.every(([, other]) => !other || Number(other) <= (index ? 6 : 18)),
        ) && /^UPDATE teams SET lead_id = \d+ WHERE id = \d+;$/m.test(made(LOOP).output),
        'tables that reference each other are joined by an UPDATE at the end',
    );
    holds(
        made(RULES, { rows: 50 }).tables[0].sample.every(
            ([, low, kind, first, last, pin]) =>
                /^[345]?$/.test(low) &&
                /^[xy]$/.test(kind) &&
                first < last &&
                /^[A-Z]{2}\d{4}$/.test(pin),
        ),
        'simple CHECK rules are kept',
    );
    holds(
        made(
            'CREATE TABLE a (id int PRIMARY KEY); CREATE TABLE b (x int REFERENCES a, y int REFERENCES a, PRIMARY KEY (x, y));',
            { rows: 3, counts: 'b: 20' },
        ).tables[1].count === 9,
        'a joining table never has more rows than there are pairs',
    );
    holds(
        [
            'ALTER COLUMN id SET DEFAULT nextval(',
            'ADD CHECK (',
            'ADD z int CHECK (id::numeric(',
        ].every(
            (end) => made(`CREATE TABLE a (id int); ALTER TABLE a ${end}`).tables[0].count === 6,
        ) && made('CREATE TABLE a (b char(2) NOT NULL CHECK (length(b) > 9))').tables.length === 1,
        'a half-typed statement and an impossible length never hang',
    );
    holds(
        made(
            'CREATE TABLE a (id int PRIMARY KEY, old int NOT NULL, x int, n text NOT NULL); ALTER TABLE a RENAME COLUMN old TO new; ALTER TABLE a DROP COLUMN x, ALTER COLUMN n TYPE varchar(2); ALTER TABLE a RENAME TO b;',
        ).output.startsWith('INSERT INTO b (id, new, n) VALUES') &&
            made(
                'CREATE TABLE a (id int NOT NULL); CREATE TABLE b (n int NOT NULL) INHERITS (a);',
            ).tables[1].columns.join() === 'id,n',
        'later changes to a table and inherited columns are followed',
    );
    holds(
        made(
            'CREATE TABLE a (id int PRIMARY KEY); CREATE TABLE b (x int REFERENCES a, y int REFERENCES a, PRIMARY KEY (x, y), CHECK (x < y));',
            { rows: 200, counts: 'b: 5000' },
        ).tables[1].count === 5000,
        'a joining table with a rule between its keys still fills up',
    );
    holds(
        made(
            'CREATE TABLE a (id int PRIMARY KEY, a_id int REFERENCES a, created_at timestamp NOT NULL);',
            { rows: 60 },
        ).tables[0].sample.every(
            ([, parent, at], _index, rows) => !parent || rows[Number(parent) - 1][2] <= at,
        ),
        'a row never starts before the row it belongs to in the same table',
    );
    holds(
        made('CREATE TABLE [a] ([Id] int IDENTITY(1,1) PRIMARY KEY, [ok] bit NOT NULL);', {
            rows: 1,
            dialect: 'mssql',
        }).output.startsWith('SET IDENTITY_INSERT [a] ON;\nINSERT INTO [a] ([Id], [ok]) VALUES'),
        'SQL Server gets its own names and identity switch',
    );
});

test('schema compare reads schemas the way databases write them', () => {
    const compared = (input: { a: string; b: string }, given: Record<string, unknown>) =>
        schemaCompare.run(
            input,
            schemaCompare.options.parse(given),
            idleContext(),
        ) as SchemaComparison;

    const linesOf = (a: string, b: string, dialect = 'postgres') =>
        compared({ a, b }, { dialect, renames: true })
            .changes.map(({ line }) => line)
            .join('\n');

    for (const example of schemaCompare.examples)
        holds(
            JSON.stringify(compared(example.input, example.options)) ===
                JSON.stringify(example.result),
            'schema-compare example',
        );
    holds(
        linesOf(
            "CREATE TABLE t (id serial, a int, b varchar(5) DEFAULT 'x', CHECK (a IN (1, 2)), CHECK (b BETWEEN 'a' AND 'c'))",
            "CREATE TABLE public.t (id integer NOT NULL, a integer, b character varying(5) DEFAULT 'x'::character varying, CONSTRAINT t_a_check CHECK ((a = ANY (ARRAY[1, 2]))), CONSTRAINT t_b_check CHECK ((((b)::text >= 'a'::text) AND ((b)::text <= 'c'::text)))); CREATE SEQUENCE public.t_id_seq; ALTER SEQUENCE public.t_id_seq OWNED BY public.t.id; ALTER TABLE ONLY public.t ALTER COLUMN id SET DEFAULT nextval('public.t_id_seq'::regclass);",
        ) === '',
        'a schema and its pg_dump are the same',
    );
    holds(
        linesOf(
            'CREATE TABLE t (id int, total int, CHECK (total > 0))',
            'CREATE TABLE t (id int, amount int, CHECK (amount > 0))',
        ) === '~ t.total → t.amount',
        'a renamed column takes its rules along',
    );
    holds(
        linesOf(
            'CREATE TABLE t (id int, first_name text, last_name text)',
            'CREATE TABLE t (id int, full_name text)',
        ) === '− t.first_name: text\n− t.last_name: text\n+ t.full_name: text',
        'two columns that could both be the new one aren’t a rename',
    );
    holds(
        linesOf(
            'CREATE TABLE `t` (`a` int(11) DEFAULT NULL, KEY `a` (`a`)) ENGINE=InnoDB AUTO_INCREMENT=7;',
            'create table t (a integer, index (a))',
            'mysql',
        ) === '',
        'MySQL’s own spelling of a table is the same table',
    );
    const riskOf = (from: string, to: string, dialect = 'postgres') => {
        const table = (type: string) => `CREATE TABLE t (id int, c ${type} UNIQUE)`;
        const { changes, migration } = compared(
            { a: table(from), b: table(to) },
            { dialect, renames: true },
        );
        return `${changes[0]?.risk}${migration.includes(' USING ') ? ' cast' : ''}`;
    };
    holds(
        riskOf('text', 'numeric(8,2)') === 'Deletes data cast' &&
            riskOf('text[]', 'varchar(3)[]') === 'May fail' &&
            riskOf('time', 'time(0)') === 'Deletes data' &&
            riskOf('timestamptz', 'timestamp') === 'Deletes data' &&
            riskOf('int', 'bigint') === 'Safe' &&
            riskOf('text', 'boolean', 'sqlite') === 'Deletes data' &&
            riskOf('text', 'text COLLATE nocase', 'sqlite') === 'May fail',
        'a type change that drops part of a value says so, and nothing is cut short in silence',
    );
    for (const typo of [
        'CREAT TABLE u (a int);',
        'CREATE INDEX i ON t (b);',
        'ALTER TABLE u ADD b int;',
    ]) {
        let title = '';
        try {
            linesOf('CREATE TABLE t (a int)', `CREATE TABLE t (a int); ${typo}`);
        } catch (error) {
            title = error instanceof ToolError ? error.message : '';
        }
        holds(
            title === 'The schema you want can’t be read',
            'a statement that can’t be right isn’t passed over',
            typo,
        );
    }
    holds(
        linesOf(
            'CREATE TABLE t (a int); CREATE TABLE u (a int);',
            'CREATE TABLE t (a int); CREATE TABLE u (LIKE t);',
        ) === '',
        'a table whose columns aren’t written out isn’t dropped',
    );
    holds(
        compared(
            {
                a: 'CREATE TABLE t (a int, b int, CHECK (a > b), CHECK (a < b + 9))',
                b: 'CREATE TABLE t (a int, b int, CHECK (a <> b), CHECK (a > b), CHECK (a < b + 9))',
            },
            { dialect: 'postgres', renames: true },
        ).migration.includes('RENAME CONSTRAINT t_check1 TO t_check1_moving'),
        'a constraint moves out of the way before another takes its name',
    );
    holds(
        linesOf(
            'CREATE TABLE t (id int GENERATED ALWAYS AS IDENTITY)',
            'CREATE TABLE t (id int GENERATED ALWAYS AS IDENTITY (START 100 CACHE 1))',
        ).endsWith('(START WITH 100)'),
        'the numbering of an identity column is compared',
    );
    holds(
        linesOf(
            'CREATE TABLE t (a int, c int)',
            'CREATE TABLE t (a int, b int); CREATE INDEX i ON t (b); ALTER TABLE t RENAME COLUMN b TO c; DROP INDEX i;',
        ) === '',
        'a script that changes its own tables is read to the end',
    );
    holds(
        linesOf(
            'CREATE TABLE t (a int, b int, CHECK (a::numeric / b > 1))',
            'CREATE TABLE t (a int, b int, CHECK (a / b > 1))',
        ) !== '',
        'a cast that changes the result is a change',
    );
});
