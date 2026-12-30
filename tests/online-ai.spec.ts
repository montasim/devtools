import { createServer, type Server } from 'node:http';

import { expect, test, type Page } from '@playwright/test';

import { fileKinds, outgoingRequest } from '../src/lib/online-request';
import { awake, stubBrowser } from './support';

const FAKE_PORT = 3399;
const ANSWERS: Record<string, string[]> = {
    'my photo is sideways': ['image-rotator', 'made-up-tool', 'image-flipper'],
    'shout at everyone': ['uppercase'],
};

test('only the request leaves the device, without secrets', () => {
    expect(outgoingRequest('translate this:\nDear Jane, I resign')).toBe('translate this');
    expect(outgoingRequest('shout "my secret plan"')).toBe('shout');
    expect(outgoingRequest('open my pdf, password is hunter2')).not.toContain('hunter2');
    expect(outgoingRequest('is jane@example.com real')).not.toContain('jane');
    expect(outgoingRequest(`make ${'long '.repeat(200)}`).length).toBeLessThanOrEqual(300);
    expect(outgoingRequest('5 foot 9 in cm')).toBe('5 foot 9 in cm');
    expect(fileKinds(['Jane passport.JPG'])).toEqual(['jpg']);
});

test.describe('with online AI', () => {
    test.skip(!process.env.ONLINE, 'ONLINE=1 starts the app with a stand-in for OpenRouter');
    test.describe.configure({ mode: 'serial' });

    let server: Server;
    let sent: string[] = [];
    let status = 200;

    test.beforeAll(async () => {
        server = createServer((request, response) => {
            let body = '';
            request.on('data', (part: Buffer) => (body += part.toString()));
            request.on('end', () => {
                sent.push(body);
                const { messages } = JSON.parse(body) as { messages: { content: string }[] };
                const asked = JSON.parse(messages[1]?.content ?? '{}') as { request: string };
                const tools = ANSWERS[asked.request] ?? [];
                setTimeout(() => {
                    response.writeHead(status, { 'Content-Type': 'application/json' });
                    response.end(
                        JSON.stringify({
                            model: 'stand-in',
                            choices: [{ message: { content: JSON.stringify({ tools }) } }],
                        }),
                    );
                }, 600);
            });
        });
        await new Promise<void>((done) => server.listen(FAKE_PORT, done));
    });
    test.beforeEach(() => {
        sent = [];
        status = 200;
    });
    test.afterAll(() => {
        server.close();
    });

    async function visit(page: Page, path: string, changes: Record<string, unknown> = {}) {
        await stubBrowser(page);
        await page.route(/huggingface\.co|hf\.co|cdn-lfs/, (route) => route.abort());
        await page.addInitScript((settings) => {
            localStorage.setItem(
                'devtools.settings',
                JSON.stringify({ state: { changes: settings }, version: 0 }),
            );
        }, changes);
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        if (path === '/ai') await awake(page);
    }

    async function search(page: Page, text: string) {
        const box = page.getByPlaceholder(/or describe what/).first();
        await expect(async () => {
            await box.fill(text);
            await expect(page.locator('[cmdk-item]').first()).toBeVisible({ timeout: 1000 });
        }).toPass();
    }

    test('search puts the best match first and Enter opens it', async ({ page }) => {
        await visit(page, '/');
        await search(page, 'my photo is sideways');
        await expect(page.getByText('Reading your request…').first()).toBeVisible();
        const best = page.locator('[cmdk-item][data-value="best image-rotator"]');
        await expect(best).toBeVisible();
        await expect(best).toHaveAttribute('data-selected', 'true');
        await expect(page.locator('[data-value^="best "]')).toHaveCount(2);
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/tools\/image-rotator/);
        expect(sent).toHaveLength(1);
        const body = JSON.parse(sent[0] ?? '{}') as {
            models: string[];
            provider: { data_collection: string };
            messages: { content: string }[];
        };
        expect(body.models.every((model) => model.endsWith(':free'))).toBe(true);
        expect(body.provider.data_collection).toBe('deny');
        expect(body.messages[0]?.content.match(/^[a-z0-9-]+: /gm)).toHaveLength(634);
    });

    test('the chat runs the tool it names and sends no pasted text', async ({ page }) => {
        await visit(page, '/ai');
        const box = page.getByRole('textbox', { name: 'Message' });
        await expect(page.getByText(/Online AI reads your request/)).toBeVisible();
        await box.fill('shout at everyone: good morning');
        await page.getByRole('button', { name: 'Send' }).click();
        await expect(page.getByText('Finding the right tool…')).toBeVisible();
        await expect(page.getByText('GOOD MORNING').first()).toBeVisible();
        await expect(page.getByText('· with online AI')).toBeVisible();
        expect(sent.join()).toContain('shout at everyone');
        expect(sent.join()).not.toContain('good morning');
    });

    test('turned off, nothing is sent', async ({ page }) => {
        await visit(page, '/', {
            'AI workspace: Understand requests with online AI': false,
        });
        await search(page, 'compress my photo please');
        await expect(page.locator('[cmdk-item]').first()).toBeVisible();
        await page.waitForTimeout(1500);
        expect(sent).toHaveLength(0);
        await expect(page.getByText('Best matches')).toHaveCount(0);
    });

    test('when it is busy, word matches stay', async ({ page }) => {
        status = 429;
        await visit(page, '/');
        await search(page, 'merge my pdf files');
        await expect.poll(() => sent.length).toBe(1);
        await expect(page.getByText('Best matches')).toHaveCount(0);
        await expect(page.locator('[cmdk-item][data-value="merge-pdf"]')).toBeVisible();
    });
});
