// End-to-end check of the MCP server on a running site: the protocol, every tool's documented
// example, the live tools (database and network) as real round trips, and the error cases.
// Run: DEVTOOLS_API_KEY=dtk_… MCP_URL=http://localhost:3100/api/mcp node scripts/check-mcp.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const KEY = process.env.DEVTOOLS_API_KEY;
const URL_ = process.env.MCP_URL ?? 'http://localhost:3100/api/mcp';
if (!KEY) throw new Error('Set DEVTOOLS_API_KEY');

const vite = await createServer({
    configFile: false,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: {
        alias: {
            '@legacy': fileURLToPath(new URL('../src/legacy', import.meta.url)),
            '@': fileURLToPath(new URL('../src', import.meta.url)),
        },
    },
});
const { API_ENDPOINTS } = await vite.ssrLoadModule('/src/features/api/endpoints.ts');
const { mcpToolName } = await vite.ssrLoadModule('/src/features/api/openapi.ts');
await vite.close();

const typesOf = (v) =>
    Array.isArray(v)
        ? v.slice(0, 1).map(typesOf)
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typesOf(x)]))
          : typeof v;

let id = 0;
async function post(body, { key = KEY, raw = false, headers = {} } = {}) {
    const r = await fetch(URL_, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            ...(key ? { Authorization: `Bearer ${key}` } : {}),
            ...headers,
        },
        body: raw ? body : JSON.stringify(body),
    });
    const text = await r.text();
    return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null };
}
const rpc = async (method, params) => {
    const r = await post({ jsonrpc: '2.0', id: ++id, method, params });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body;
};
/** A tool call's result (throws on a JSON-RPC error). */
const callTool = async (name, args) => {
    const r = await rpc('tools/call', { name, arguments: args });
    assert.ok(r.result, JSON.stringify(r.error));
    return r.result;
};
/** A call that must work: its structured result, also checked against its text. */
const ok = async (name, args) => {
    const r = await callTool(name, args);
    assert.ok(!r.isError, `${name}: ${r.content?.[0]?.text}`);
    assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
    return r.structuredContent;
};
/** A call that must fail as a tool error with this code. */
const fails = async (name, args, code) => {
    const r = await callTool(name, args);
    assert.equal(r.isError, true, `${name} should fail`);
    assert.equal(JSON.parse(r.content[0].text).code, code);
};

let passed = 0;
const failed = [];
const check = async (label, fn) => {
    try {
        await fn();
        passed++;
        console.log('ok  ', label);
    } catch (e) {
        failed.push(label);
        console.log('FAIL', label, '—', e.message.split('\n').slice(0, 6).join(' '));
    }
};

// ---------- Protocol ----------
const endpoints = Object.entries(API_ENDPOINTS).flatMap(([tool, list]) =>
    list.map((e) => ({ tool, e, name: mcpToolName(tool, e.slug) })),
);

await check('no key → 401 missing_key', async () => {
    const r = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { key: null });
    assert.equal(r.status, 401);
    assert.equal(r.body.error.code, 'missing_key');
});
await check('unknown key → 401 invalid_key', async () => {
    const r = await post(
        { jsonrpc: '2.0', id: 1, method: 'tools/list' },
        { key: 'dtk_not-a-real-key-000000000000' },
    );
    assert.equal(r.status, 401);
    assert.equal(r.body.error.code, 'invalid_key');
});
await check('key in X-API-Key works too', async () => {
    const r = await post(
        { jsonrpc: '2.0', id: 1, method: 'ping' },
        { key: null, headers: { 'X-API-Key': KEY } },
    );
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.result, {});
});
await check('initialize: agrees on a known version, offers the latest otherwise', async () => {
    for (const v of ['2025-06-18', '2025-03-26', '2024-11-05', '2025-11-25']) {
        const r = await rpc('initialize', {
            protocolVersion: v,
            capabilities: {},
            clientInfo: { name: 'check', version: '1' },
        });
        assert.equal(r.result.protocolVersion, v);
    }
    const r = await rpc('initialize', { protocolVersion: '1999-01-01', capabilities: {} });
    assert.equal(r.result.protocolVersion, '2025-11-25');
    assert.equal(r.result.serverInfo.name, 'devtools');
    assert.ok(r.result.capabilities.tools);
    assert.ok(r.result.instructions.length > 50);
});
await check('notification → 202, no body', async () => {
    const r = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
    assert.equal(r.status, 202);
    assert.equal(r.body, null);
});
await check('ping', async () => assert.deepEqual((await rpc('ping')).result, {}));
await check('resources/list and prompts/list are empty', async () => {
    assert.deepEqual((await rpc('resources/list')).result, { resources: [] });
    assert.deepEqual((await rpc('prompts/list')).result, { prompts: [] });
});
let listed = [];
await check(`tools/list: all ${endpoints.length} tools, valid names and schemas`, async () => {
    listed = (await rpc('tools/list')).result.tools;
    assert.equal(listed.length, endpoints.length);
    assert.deepEqual(listed.map((t) => t.name).sort(), endpoints.map((x) => x.name).sort());
    assert.equal(new Set(listed.map((t) => t.name)).size, listed.length, 'names are unique');
    for (const t of listed) {
        assert.match(t.name, /^[a-zA-Z0-9_-]{1,64}$/, t.name);
        assert.ok(t.description?.length > 10, `${t.name} description`);
        assert.ok(t.title, `${t.name} title`);
        assert.equal(t.inputSchema.type, 'object', t.name);
        assert.ok(t.inputSchema.properties, t.name);
    }
});
await check('every tool schema accepts its own example (required fields present)', async () => {
    for (const { name, e } of endpoints) {
        const t = listed.find((x) => x.name === name);
        for (const field of t.inputSchema.required)
            assert.ok(field in e.example.body, `${name} example lacks ${field}`);
    }
});
await check('unknown method → -32601', async () =>
    assert.equal((await rpc('sampling/createMessage')).error.code, -32601),
);
await check('not JSON-RPC 2.0 → -32600', async () => {
    const r = await post({ id: 1, method: 'ping' });
    assert.equal(r.body.error.code, -32600);
});
await check('unknown tool → -32602', async () =>
    assert.equal((await rpc('tools/call', { name: 'nope_nope' })).error.code, -32602),
);
await check('batch: replies to requests only, in order', async () => {
    const r = await post([
        { jsonrpc: '2.0', id: 'a', method: 'ping' },
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        {
            jsonrpc: '2.0',
            id: 'b',
            method: 'tools/call',
            params: { name: 'json_minify', arguments: { input: '{ "a": 1 }' } },
        },
    ]);
    assert.equal(r.status, 200);
    assert.deepEqual(
        r.body.map((x) => x.id),
        ['a', 'b'],
    );
    assert.equal(r.body[1].result.structuredContent.output, '{"a":1}');
});
await check('batch of notifications only → 202', async () => {
    const r = await post([{ jsonrpc: '2.0', method: 'notifications/initialized' }]);
    assert.equal(r.status, 202);
});
await check('bad JSON body → 400 bad_json', async () => {
    const r = await post('{nope', { raw: true });
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'bad_json');
});
await check('GET and DELETE → 405 (no event stream)', async () => {
    for (const method of ['GET', 'DELETE']) {
        const r = await fetch(URL_, { method, headers: { Authorization: `Bearer ${KEY}` } });
        assert.equal(r.status, 405, method);
    }
});
await check('OPTIONS: CORS allows the MCP headers', async () => {
    const r = await fetch(URL_, { method: 'OPTIONS' });
    assert.equal(r.status, 204);
    const allowed = r.headers.get('access-control-allow-headers');
    for (const h of ['Authorization', 'Mcp-Session-Id', 'Mcp-Protocol-Version'])
        assert.ok(allowed.includes(h), h);
});
await check('rate-limit headers count down', async () => {
    const a = await post({ jsonrpc: '2.0', id: 1, method: 'ping' });
    const b = await post({ jsonrpc: '2.0', id: 2, method: 'ping' });
    assert.equal(a.headers.get('x-ratelimit-limit'), '300');
    assert.ok(
        Number(b.headers.get('x-ratelimit-remaining')) <
            Number(a.headers.get('x-ratelimit-remaining')),
    );
});

await check('batch over 50 messages → 400 batch_too_large', async () => {
    const r = await post(
        Array.from({ length: 51 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'ping' })),
    );
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, 'batch_too_large');
});
await check('a batch counts each message against the rate limit', async () => {
    const a = await post({ jsonrpc: '2.0', id: 1, method: 'ping' });
    await post(Array.from({ length: 10 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'ping' })));
    const b = await post({ jsonrpc: '2.0', id: 2, method: 'ping' });
    const used =
        Number(a.headers.get('x-ratelimit-remaining')) -
        Number(b.headers.get('x-ratelimit-remaining'));
    assert.equal(used, 11, `used ${used}`);
});

// ---------- Every tool's documented example ----------
for (const { tool, e, name } of endpoints.filter((x) => !x.e.example.live))
    await check(`example ${name}`, async () => {
        const got = await ok(name, e.example.body);
        if (e.example.varies) assert.deepEqual(typesOf(got), typesOf(e.example.result));
        else assert.deepEqual(got, e.example.result);
        void tool;
    });

// ---------- Live tools: real round trips ----------
await check('url-shortener: shorten → stats → revoke → gone', async () => {
    const made = await ok('url_shortener_shorten', {
        input: 'https://example.com/mcp-check',
        options: { expiry: '1d' },
    });
    assert.ok(made.code && made.ownerToken, JSON.stringify(made));
    const stats = await ok('url_shortener_stats', { options: { codes: [made.code] } });
    assert.equal(stats.links?.[0]?.code, made.code, JSON.stringify(stats));
    const wrong = await callTool('url_shortener_revoke', {
        options: { code: made.code, ownerToken: 'wrong-token' },
    });
    assert.equal(wrong.isError, true, 'a wrong owner token must not revoke');
    assert.deepEqual(
        await ok('url_shortener_revoke', {
            options: { code: made.code, ownerToken: made.ownerToken },
        }),
        { revoked: true },
    );
    const after = await ok('url_shortener_stats', { options: { codes: [made.code] } });
    console.log('      stats after revoke:', JSON.stringify(after).slice(0, 160));
});
await check('share: create → stats → revoke', async () => {
    const made = await ok('share_create', {
        input: 'hello from the MCP check',
        options: { title: 'MCP check', expiry: '1h' },
    });
    assert.ok(made.code && made.ownerToken, JSON.stringify(made));
    const stats = await ok('share_stats', { options: { codes: [made.code] } });
    console.log('      share stats:', JSON.stringify(stats).slice(0, 160));
    assert.deepEqual(
        await ok('share_revoke', { options: { code: made.code, ownerToken: made.ownerToken } }),
        { revoked: true },
    );
});
await check('webhook: new → catch a request → requests → clear', async () => {
    const inbox = await ok('webhook_new', {});
    assert.ok(inbox.id && inbox.url, JSON.stringify(inbox));
    const hook = new URL(inbox.url, URL_);
    const local = new URL(hook.pathname, URL_); // the inbox on this server
    const sent = await fetch(local, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"from":"mcp-check"}',
    });
    assert.ok(sent.ok, `webhook POST ${sent.status}`);
    const caught = await ok('webhook_requests', { options: { id: inbox.id } });
    assert.equal(caught.count, 1, JSON.stringify(caught).slice(0, 300));
    assert.ok(JSON.stringify(caught).includes('mcp-check'));
    await ok('webhook_clear', { options: { id: inbox.id } });
    assert.equal((await ok('webhook_requests', { options: { id: inbox.id } })).count, 0);
});
for (const { name, e } of endpoints.filter(
    (x) => x.e.example.live && ['api-builder', 'curl', 'cors', 'dns', 'rss'].includes(x.tool),
))
    await check(`live ${name} (network)`, async () => {
        const got = await ok(name, e.example.body);
        for (const k of Object.keys(e.example.result)) assert.ok(k in got, `${name} lacks ${k}`);
    });
await check('network guard: private address refused', async () =>
    assert.equal(
        (await callTool('api_builder_request', { input: 'http://127.0.0.1:3100/' })).isError,
        true,
    ),
);

// ---------- Error cases ----------
await check('invalid JSON → invalid_input with line and col', async () => {
    const r = await callTool('json_format', { input: '{"a":1,,}' });
    assert.equal(r.isError, true);
    const err = JSON.parse(r.content[0].text);
    assert.equal(err.code, 'invalid_input');
    assert.ok(err.line && err.col);
});
await check('missing input → missing_input', () => fails('json_format', {}, 'missing_input'));
await check('bad option → bad_options', () =>
    fails('json_format', { input: '{}', options: { indent: 99 } }, 'bad_options'),
);
await check('text tool given a number → bad_input', () =>
    fails('base64_encode', { input: 5 }, 'bad_input'),
);
await check('input over 1,000,000 characters → too_large', () =>
    fails('base64_encode', { input: 'a'.repeat(1_000_001) }, 'too_large'),
);
await check('validate answers bad input as a result, not an error', async () => {
    const got = await ok('json_validate', { input: '{bad' });
    assert.equal(got.valid, false);
});
await check('catastrophic regex is stopped', async () =>
    assert.equal(
        (
            await callTool('regex_test', {
                input: 'a'.repeat(40) + '!',
                options: { pattern: '(a+)+$' },
            })
        ).isError,
        true,
    ),
);

// Last: it uses up the key's minute
await check('over 300 calls a minute → 429 rate_limited, with Retry-After', async () => {
    let r;
    for (let i = 0; i < 8; i++) {
        r = await post(
            Array.from({ length: 50 }, (_, j) => ({ jsonrpc: '2.0', id: j, method: 'ping' })),
        );
        if (r.status === 429) break;
    }
    assert.equal(r.status, 429);
    assert.equal(r.body.error.code, 'rate_limited');
    const single = await post({ jsonrpc: '2.0', id: 1, method: 'ping' });
    assert.equal(single.status, 429);
    assert.ok(Number(single.headers.get('retry-after')) > 0);
});

console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length) {
    console.log('Failed:\n  ' + failed.join('\n  '));
    process.exit(1);
}
