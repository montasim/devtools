// Self-check for the REST API's runner: every tool's documented examples, plus error cases.
// Run: pnpm check:api   (no database or server needed)
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    // Keep the API runner's dependency cache separate from the live development server.
    cacheDir: 'node_modules/.vite-check-api',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: {
        alias: {
            '@legacy': fileURLToPath(new URL('../src/legacy', import.meta.url)),
            '@': fileURLToPath(new URL('../src', import.meta.url)),
        },
    },
});
const { API_ENDPOINTS, apiEndpoint } = await vite.ssrLoadModule('/src/features/api/endpoints.ts');
const { runEndpoint } = await vite.ssrLoadModule('/src/features/api/endpoint.ts');
const call = (tool, slug, body) => runEndpoint(apiEndpoint(tool, slug), body);
const run = (slug, body) => call('json', slug, body);
// Endpoints whose data loads on the server first (the emoji list)
for (const list of Object.values(API_ENDPOINTS)) for (const e of list) await e.ready?.();
let n = 0;
const typesOf = (v) =>
    Array.isArray(v)
        ? v.slice(0, 1).map(typesOf)
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typesOf(x)]))
          : typeof v;
const check = async (name, fn) => {
    await fn();
    n++;
    console.log('ok', name);
};

// Every documented example runs, and gives exactly what the docs show
for (const [tool, list] of Object.entries(API_ENDPOINTS))
    // live: needs the database (short links, shared texts), checked on the running server
    for (const e of list.filter((x) => !x.example.live))
        await check(`example ${tool}/${e.slug}`, async () => {
            const out = await runEndpoint(e, e.example.body);
            assert.ok(out.ok, JSON.stringify(out.error));
            // Random results (new keys, salts): the same fields, of the same types
            if (e.example.varies) assert.deepEqual(typesOf(out.result), typesOf(e.example.result));
            else assert.deepEqual({ ...out.result }, { ...e.example.result });
        });

// Every raw output builds from its endpoint's example (live ones need the network: checked by hand)
for (const [tool, list] of Object.entries(API_ENDPOINTS))
    for (const e of list.filter((x) => x.raws && !x.example.live))
        await check(`raws ${tool}/${e.slug}`, async () => {
            const out = await runEndpoint(e, e.example.body);
            for (const [name, raw] of Object.entries(e.raws))
                assert.ok(raw.build(out.ran).length > 0, name);
        });

await check('HTML head: social metadata, escaping and invalid options', async () => {
    const generate = (options) => call('html-head', 'generate', { options });
    const social = {
        title: 'Studio </title> & Co.',
        description: 'A "short" description',
        canonical: 'https://example.com/page?a=1&b=2',
        favicon: '/favicon.ico',
        robots: 'noindex, nofollow',
        social: true,
        image: 'https://example.com/preview.png',
        imageAlt: 'Studio logo',
    };
    const result = await generate(social);
    assert.ok(result.ok, JSON.stringify(result.error));
    assert.equal(
        result.result.output,
        [
            '<head>',
            '  <meta charset="utf-8">',
            '  <meta name="viewport" content="width=device-width, initial-scale=1">',
            '  <title>Studio &lt;/title&gt; &amp; Co.</title>',
            '  <meta name="description" content="A &quot;short&quot; description">',
            '  <link rel="canonical" href="https://example.com/page?a=1&amp;b=2">',
            '  <link rel="icon" href="/favicon.ico">',
            '  <meta name="robots" content="noindex, nofollow">',
            '  <meta property="og:title" content="Studio &lt;/title&gt; &amp; Co.">',
            '  <meta property="og:type" content="website">',
            '  <meta property="og:url" content="https://example.com/page?a=1&amp;b=2">',
            '  <meta property="og:image" content="https://example.com/preview.png">',
            '  <meta property="og:image:alt" content="Studio logo">',
            '  <meta property="og:description" content="A &quot;short&quot; description">',
            '</head>',
        ].join('\n'),
    );
    for (const options of [
        {},
        { title: ' ' },
        { title: 'Site', canonical: '/page' },
        { title: 'Site', favicon: 'javascript:alert(1)' },
        { title: 'Site', favicon: '//example.com/favicon.ico' },
        { ...social, canonical: '' },
        { ...social, image: '' },
        { ...social, image: '/preview.png' },
    ]) {
        const result = await generate(options);
        assert.equal(result.error?.code, 'bad_options', JSON.stringify(options));
    }
});

await check('reference tool parity: code targets and invalid input', async () => {
    const sample = { input: '[{"id":1},{"id":2,"nickname":"Ada"}]' };
    for (const [language, text] of Object.entries({
        typescript: 'readonly',
        go: 'struct',
        rust: 'serde',
        python: 'dataclass',
        swift: 'Codable',
        kotlin: 'data class',
        'json-schema': '2020-12',
    })) {
        const result = await run('code', { ...sample, options: { language, tsReadonly: true } });
        assert.ok(result.ok, JSON.stringify(result.error));
        assert.ok(result.result.output.includes(text), language);
    }
    const schema = JSON.parse(
        (
            await run('code', {
                ...sample,
                options: { language: 'json-schema' },
            })
        ).result.output,
    );
    const root = schema.$defs?.RootItem ?? schema.items;
    if (root.required) assert.deepEqual(root.required, ['id']);

    assert.ok(
        !(
            await call('xml', 'inspect', {
                input: '<!DOCTYPE a><a/>',
                options: { expression: '/a' },
            })
        ).ok,
    );
    assert.ok(!(await call('asn1', 'inspect', { input: '30800000' })).ok);
    assert.ok(!(await call('cert-decoder', 'inspect', { input: 'invalid certificate' })).ok);
    assert.ok(!(await call('checksum', 'crc', { input: 'xyz', options: { encoding: 'hex' } })).ok);
    assert.ok(
        !(
            await call('html', 'jsx', {
                input: '<div/>',
                options: { component: true, componentName: 'bad-name' },
            })
        ).ok,
    );
    assert.ok(!(await call('db-diagram', 'convert', { input: 'Table {' })).ok);
    const svg = await call('svg-optimizer', 'css', {
        input: '<svg><script>alert(1)</script><image href="https://example.test/"/><path d="M0 0h1"/></svg>',
        options: { optimize: false },
    });
    assert.ok(svg.ok, JSON.stringify(svg.error));
    assert.doesNotMatch(svg.result.svg, /<script|<image|https:\/\/example/);
    const rust = await call('curl', 'convert', {
        input: 'curl https://example.test/items',
        options: { language: 'rust', rustAsync: true },
    });
    assert.ok(rust.result.output.includes('.await'));
});

await check('format: 4 spaces, tab, sort keys', () => {
    assert.equal(
        run('format', { input: { b: 1, a: 2 }, options: { indent: 4, sortKeys: true } }).result
            .output,
        '{\n    "a": 2,\n    "b": 1\n}',
    );
    assert.equal(
        run('format', { input: '{"a":1}', options: { indent: 'tab' } }).result.output,
        '{\n\t"a": 1\n}',
    );
});
await check('query: JSONPath matches, no matches, a bad query', () => {
    const doc = { a: [{ n: 1 }, { n: 2 }, { m: 3 }], b: { n: 4 } };
    assert.deepEqual(
        run('query', { input: doc, options: { path: '$..n' } }).result.matches.map((m) => m.value),
        [1, 2, 4],
    );
    assert.equal(
        run('query', { input: doc, options: { path: '$.a[?(@.n > 1)].n' } }).result.count,
        1,
    );
    assert.equal(
        run('query', { input: doc, options: { path: '$.a[-1:]' } }).result.matches[0].path,
        "$['a'][2]",
    );
    assert.equal(run('query', { input: doc, options: { path: '$.nope' } }).result.count, 0);
    const bad = run('query', { input: doc, options: { path: '$.a[' } });
    assert.equal(bad.ok, false);
    assert.equal(bad.error.status, 422);
});
await check('toml: broken documents, from JSON needs an object, nulls left out', async () => {
    const toml = (slug, body) => call('toml', slug, body);
    const bad = await toml('validate', { input: 'a = 1\na = 2' });
    assert.equal(bad.result.valid, false);
    assert.equal(bad.result.error.line, 2);
    assert.equal((await toml('format', { input: 'a = ' })).error.status, 422);
    assert.equal((await toml('from-json', { input: [1, 2] })).error.status, 422);
    assert.equal((await toml('from-json', { input: { a: 1, b: null } })).result.output, 'a = 1');
    // Dates stay dates through Format, and are ISO text in JSON
    assert.equal((await toml('format', { input: 'd=1979-05-27' })).result.output, 'd = 1979-05-27');
    assert.deepEqual((await toml('tree', { input: 'd = 1979-05-27' })).result.value, {
        d: '1979-05-27',
    });
});
await check('json: code types, one fixture per language', async () => {
    assert.equal(
        (
            await run('code', {
                input: '{"id":1,"user-name":"ada","tags":["a"],"n":null,"items":[{"q":1},{"q":2.5,"r":true}]}',
                options: { language: 'go' },
            })
        ).result.output,
        'type Item struct {\n\tQ float64 `json:"q"`\n\tR *bool   `json:"r,omitempty"`\n}\n\ntype Root struct {\n\tId       int64       `json:"id"`\n\tUserName string      `json:"user-name"`\n\tTags     []string    `json:"tags"`\n\tN        interface{} `json:"n"`\n\tItems    []Item      `json:"items"`\n}',
    );
    assert.equal(
        (
            await run('code', {
                input: '{"id":1,"user-name":"ada","tags":["a"],"n":null,"items":[{"q":1},{"q":2.5,"r":true}]}',
                options: { language: 'python' },
            })
        ).result.output,
        'from dataclasses import dataclass\nfrom typing import Any, Optional\n\n\n@dataclass\nclass Item:\n    q: float\n    r: Optional[bool] = None\n\n\n@dataclass\nclass Root:\n    id: int\n    user_name: str  # "user-name" in the JSON\n    tags: list[str]\n    n: Any\n    items: list[Item]',
    );
    assert.equal(
        (
            await run('code', {
                input: '{"id":1,"user-name":"ada","tags":["a"],"n":null,"items":[{"q":1},{"q":2.5,"r":true}]}',
                options: { language: 'zod' },
            })
        ).result.output,
        'import { z } from \'zod\';\n\nexport const Item = z.object({\n    q: z.number(),\n    r: z.boolean().optional(),\n});\n\nexport const Root = z.object({\n    id: z.number().int(),\n    "user-name": z.string(),\n    tags: z.array(z.string()),\n    n: z.any(),\n    items: z.array(Item),\n});\n\nexport type Root = z.infer<typeof Root>;',
    );
    assert.equal(
        (
            await run('code', {
                input: '{"id":1,"user-name":"ada","tags":["a"],"n":null,"items":[{"q":1},{"q":2.5,"r":true}]}',
                options: { language: 'rust' },
            })
        ).result.output,
        'use serde::{Deserialize, Serialize};\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Item {\n    pub q: f64,\n    pub r: Option<bool>,\n}\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Root {\n    pub id: i64,\n    #[serde(rename = "user-name")]\n    pub user_name: String,\n    pub tags: Vec<String>,\n    pub n: serde_json::Value,\n    pub items: Vec<Item>,\n}',
    );
    assert.equal(
        (
            await run('code', {
                input: '{"id":1,"user-name":"ada","tags":["a"],"n":null,"items":[{"q":1},{"q":2.5,"r":true}]}',
                options: { language: 'csharp' },
            })
        ).result.output,
        'using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\npublic record Item(\n    [property: JsonPropertyName("q")] double Q,\n    [property: JsonPropertyName("r")] bool? R\n);\n\npublic record Root(\n    [property: JsonPropertyName("id")] long Id,\n    [property: JsonPropertyName("user-name")] string UserName,\n    [property: JsonPropertyName("tags")] List<string> Tags,\n    [property: JsonPropertyName("n")] object? N,\n    [property: JsonPropertyName("items")] List<Item> Items\n);',
    );
    assert.equal(
        (await run('code', { input: '{}', options: { language: 'rust' } })).result.output,
        'use serde::{Deserialize, Serialize};\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Root {}',
    );
    assert.equal(
        (await run('code', { input: '{"a":1}', options: { language: 'cobol' } })).error.code,
        'bad_options',
    );
});
await check('env: quotes, multi-line values, broken files, masking', async () => {
    const env = (slug, body) => call('env', slug, body);
    const { parseEnv, formatEnv, maskEnv } = await vite.ssrLoadModule(
        '/src/features/json/engine/env.ts',
    );
    const file =
        '# c\nexport A="x\\ny"\nB=\'$HOME stays\'\nC="multi\nline"\nD=plain # note\nE=${MISSING}\n';
    const r = parseEnv(file);
    assert.deepEqual(r.value, {
        A: 'x\ny',
        B: '$HOME stays',
        C: 'multi\nline',
        D: 'plain',
        E: '${MISSING}',
    });
    // Format keeps every value as written, so reading it back gives the same values
    assert.deepEqual(parseEnv(formatEnv(r.items)).value, r.value);
    const masked = maskEnv(file);
    assert.ok(!/x\\ny|HOME|multi|plain/.test(masked), masked);
    assert.match(masked, /^export A=••••$/m);
    const check = (await env('check', { input: file })).result;
    assert.deepEqual(
        check.issues.map((i) => i.kind),
        ['undefined'],
    );
    const broken = (await env('check', { input: 'A="open\nB=1' })).result;
    assert.equal(broken.valid, false);
    assert.equal(broken.error.line, 1);
    assert.equal((await env('check', { input: 'NOT A LINE' })).result.valid, false);
    assert.equal((await env('from-json', { input: { A: { b: 1 } } })).error.status, 422);
    assert.equal((await env('from-json', { input: { 'bad key': 1 } })).error.status, 422);
    const back = (await env('from-json', { input: { Q: 'say "hi"\n$x' } })).result.output;
    assert.equal(parseEnv(back).value.Q, 'say "hi"\n$x');
});
await check('jq: flags, errors, an endless filter is stopped', async () => {
    const jq = (input, options) => call('jq', 'run', { input, options });
    assert.equal(
        (await jq({ a: [1, 2] }, { filter: '.a', flags: ['compact'] })).result.output,
        '[1,2]',
    );
    assert.equal((await jq('1 2 3', { filter: 'add', flags: ['slurp'] })).result.output, '6');
    const bad = await jq({}, { filter: '.a |||' });
    assert.equal(bad.error.status, 422);
    assert.match(bad.error.message, /syntax error/);
    assert.equal((await jq('{"x":', { filter: '.' })).error.status, 422);
    const endless = await jq({}, { filter: 'repeat(1)' });
    assert.equal(endless.error.status, 422);
    assert.match(endless.error.message, /stopped/);
    assert.equal((await jq({ a: 1 }, { filter: '.a' })).result.output, '1');
});
await check('JSON value or JSON text give the same result', () => {
    assert.deepEqual(
        run('minify', { input: { a: [1, 2] } }).result.output,
        run('minify', { input: '{ "a": [1, 2] }' }).result.output,
    );
});
await check('invalid JSON → 422 with line, col, hint', () => {
    const out = run('format', { input: '{"a":1,,}' });
    assert.equal(out.ok, false);
    assert.equal(out.error.status, 422);
    assert.equal(out.error.code, 'invalid_input');
    assert.equal(out.error.line, 1);
    assert.ok(out.error.hint);
});
await check('validate: invalid JSON is an answer', () => {
    const out = run('validate', { input: '{"a":' });
    assert.equal(out.ok, false);
    assert.equal(out.result.valid, false);
    assert.ok(out.result.error.message);
});
await check('missing, empty, wrong type, bad options, bad body', () => {
    assert.equal(run('format', {}).error.code, 'missing_input');
    assert.equal(run('format', { input: '   ' }).error.code, 'empty_input');
    assert.equal(run('escape', { input: { a: 1 } }).error.code, 'bad_input');
    assert.equal(run('format', { input: '{}', options: { indent: 3 } }).error.code, 'bad_options');
    assert.equal(
        run('format', { input: '{}', options: { nope: 1 } }).ok,
        true,
        'unknown options are ignored',
    );
    assert.equal(
        run('minify', { input: '{}', options: { indent: 4 } }).error.code,
        'bad_options',
        'tasks without options reject them',
    );
    assert.equal(
        run('typescript', { input: '{}', options: { rootName: 'not a name' } }).error.code,
        'bad_options',
    );
    assert.equal(run('format', []).error.code, 'bad_request');
    assert.equal(run('format', { input: 'x'.repeat(1_000_001) }).error.status, 413);
});
await check('odd inputs: {}, [], scalars', () => {
    assert.equal(run('format', { input: {} }).result.output, '{}');
    assert.equal(run('format', { input: [] }).result.output, '[]');
    assert.equal(run('yaml', { input: 42 }).ok, true);
    assert.equal(run('tree', { input: 'null' }).result.value, null);
});
await check('csv needs a list → 422', () => {
    const out = run('csv', { input: '"just text"' });
    assert.equal(out.ok, false);
    assert.equal(out.error.code, 'cannot_convert');
});
await check('compare: identical, options, errors name the side', () => {
    assert.equal(run('compare', { a: { x: 1 }, b: { x: 1 } }).result.identical, true);
    assert.equal(
        run('compare', { a: { x: 'Ada' }, b: { x: 'ada' }, options: { ignoreCase: true } }).result
            .identical,
        true,
    );
    assert.equal(
        run('compare', { a: { x: 1, y: 2 }, b: { y: 2, x: 1 }, options: { ignoreOrder: false } })
            .result.changes[0].kind,
        'moved',
    );
    assert.equal(run('compare', { a: '{}', b: '{' }).error.field, 'b');
    assert.equal(run('compare', { a: '{}' }).error.code, 'missing_input');
});
await check('schema check: passes, fails, needs a schema, bad schema', () => {
    const schema = { type: 'object', properties: { age: { type: 'number' } } };
    assert.deepEqual(
        run('schema', { input: { age: 3 }, options: { mode: 'check', schema } }).result,
        { valid: true, problems: [] },
    );
    const bad = run('schema', {
        input: { age: 'x' },
        options: { mode: 'check', schema: JSON.stringify(schema) },
    }).result;
    assert.equal(bad.valid, false);
    assert.equal(bad.problems[0].path, '$.age');
    assert.equal(
        run('schema', { input: {}, options: { mode: 'check' } }).error.code,
        'missing_schema',
    );
    assert.equal(
        run('schema', { input: {}, options: { mode: 'check', schema: '{' } }).error.code,
        'invalid_schema',
    );
});
await check('unescape: quotes optional, a lone backslash → 422', () => {
    assert.equal(
        run('unescape', { input: 'no quotes' }).result.output,
        'no quotes',
        'outer quotes are optional',
    );
    assert.equal(run('unescape', { input: 'bad \\x' }).error.code, 'cannot_convert');
});
await check('compare raws', () => {
    const e = apiEndpoint('json', 'compare');
    const out = runEndpoint(e, { a: { x: 1 }, b: { x: 2 } });
    assert.match(e.raws.diff.build(out.ran), /-\s+"x": 1/);
    assert.deepEqual(JSON.parse(e.raws.patch.build(out.ran)), [
        { op: 'replace', path: '/x', value: 2 },
    ]);
    assert.match(e.raws.markdown.build(out.ran), /\| changed \| `\$\.x` \| `1` \| `2` \|/);
});

// ---------- The other tools ----------

await check('xml: broken XML → 422; validate answers it; indent', () => {
    const bad = call('xml', 'format', { input: '<a><b></a>' });
    assert.equal(bad.ok, false);
    assert.equal(bad.error.code, 'invalid_input');
    assert.ok(bad.error.line);
    assert.equal(call('xml', 'validate', { input: '<a><b></a>' }).result.valid, false);
    assert.match(
        call('xml', 'format', { input: '<a><b/></a>', options: { indent: 4 } }).result.output,
        /\n {4}<b/,
    );
    assert.equal(call('xml', 'format', { input: { a: 1 } }).error.code, 'bad_input');
});
await check('yaml: tab indent refused, from-json takes JSON, broken YAML → 422', () => {
    assert.equal(
        call('yaml', 'format', { input: 'a: 1', options: { indent: 'tab' } }).error.code,
        'bad_options',
    );
    assert.equal(call('yaml', 'from-json', { input: '{"a":[1]}' }).result.output, 'a:\n  - 1');
    assert.equal(call('yaml', 'to-json', { input: 'a: [1' }).error.code, 'invalid_input');
    assert.equal(call('yaml', 'validate', { input: 'a: [1' }).result.valid, false);
});
await check('csv: delimiters, from-json needs a list', () => {
    const t = call('csv', 'table', { input: 'a;b\n1;2', options: { delimiter: ';' } }).result;
    assert.deepEqual(t.columns, ['a', 'b']);
    assert.equal(
        call('csv', 'format', { input: 'a,b\n1,2', options: { outputDelimiter: '\t' } }).result
            .output,
        'a\tb\n1\t2',
    );
    assert.equal(
        call('csv', 'format', { input: 'a,b', options: { outputDelimiter: '#' } }).error.code,
        'bad_options',
    );
    assert.equal(call('csv', 'from-json', { input: '"text"' }).error.code, 'cannot_convert');
});
await check('SQL diagrams: inline and composite keys, malformed DDL, quoted identifiers', () => {
    const input = `CREATE TABLE app.users (id INT, tenant INT, PRIMARY KEY (id, tenant));
        CREATE TABLE app.orders (
            id INT PRIMARY KEY, user_id INT, tenant INT,
            note VARCHAR(40) DEFAULT 'commas, parens)',
            FOREIGN KEY (user_id, tenant) REFERENCES users (id, tenant)
        );`;
    const out = call('sql', 'diagram', { input });
    assert.ok(out.ok);
    assert.equal(out.result.tables, 2);
    assert.equal(out.result.relations, 1);
    assert.match(out.result.output, /app_users \|o\.\.o\{ app_orders/);
    assert.match(out.result.output, /INT user_id FK/);
    assert.doesNotMatch(out.ran.result.keptInput, /commas/);
    assert.deepEqual(
        call('sql', 'diagram', { input: out.ran.result.keptInput }).result,
        out.result,
    );
    assert.equal(call('sql', 'diagram', { input: 'SELECT 1' }).error.status, 422);
    assert.equal(
        call('sql', 'diagram', { input: 'CREATE TABLE missing (id INT' }).error.status,
        422,
    );
    const quoted = call('sql', 'diagram', { input: 'CREATE TABLE "my table" ("primary" INT)' });
    assert.match(quoted.result.output, /my_table/);
});

await check('AI text cleaner: punctuation, citations and code', () => {
    const input = '“hello”\u200b 【4†source】\n\n`value[1]` and 🌈\u200d⭐';
    const out = call('text', 'ai-clean', { input });
    assert.ok(out.ok);
    assert.equal(out.result.output, '"hello"\n\n`value[1]` and 🌈\u200d⭐');
    assert.equal(
        call('text', 'ai-clean', { input, options: { steps: ['unknown'] } }).error.code,
        'bad_options',
    );
});

await check('email headers: folded fields, oldest delivery first, body ignored', () => {
    const input = [
        'Received: from relay.example.test by mx.example.test with ESMTPS; Sun, 06 Dec 2026 12:00:05 +0000',
        'Received: from sender.example.test (host [192.0.2.9])',
        ' by relay.example.test; Sun, 06 Dec 2026 12:00:02 +0000',
        'Date: Sun, 06 Dec 2026 12:00:00 +0000',
        'ARC-Authentication-Results: i=1; mx.example.test; dkim=pass (note; detail) header.d=example.test; arc=pass',
        'Received-SPF: softfail smtp.mailfrom=private@example.test',
        'Authorization: Bearer fixture-text',
        '',
        'Received: from ignored.example.test by never.example.test',
    ].join('\r\n');
    const out = call('email-headers', 'analyze', { input });
    assert.ok(out.ok);
    assert.equal(out.result.hops.length, 2);
    assert.equal(out.result.hops[0].from, 'sender.example.test');
    assert.equal(out.result.hops[0].ip, '192.0.2.9');
    assert.equal(out.result.hops[1].delayMs, 3000);
    assert.equal(out.result.totalDelayMs, 5000);
    assert.deepEqual(
        out.result.auth.map(({ method, result }) => [method, result]),
        [
            ['dkim', 'pass'],
            ['arc', 'pass'],
            ['spf', 'softfail'],
        ],
    );
    assert.doesNotMatch(JSON.stringify(out.result), /private@|fixture-text|ignored\.example/);
    assert.equal(call('email-headers', 'analyze', { input: 'hello' }).error.status, 422);
});

await check('token count: invalid context and non-text input', async () => {
    assert.equal(
        (await call('token-counter', 'count', { input: 'hello', options: { context: 0 } })).error
            .code,
        'bad_options',
    );
    assert.equal((await call('token-counter', 'count', { input: 123 })).error.code, 'bad_input');
});

await check('redactor: placeholders repeat, the restore map stays out of API results', () => {
    const out = call('redactor', 'redact', {
        input: 'ada@example.com, ada@example.com',
        options: { style: 'placeholder' },
    });
    assert.deepEqual(out.result, { output: '<REDACTED_1>, <REDACTED_1>', count: 2 });
    const cards = call('redactor', 'redact', {
        input: 'card: 4111 1111 1111 1111',
        options: { personalData: true },
    });
    assert.deepEqual(cards.result, { output: 'card: [REDACTED]', count: 1 });
});

await check('redactor: quoted credentials, private keys, and no matches', () => {
    const input = '{"password":"test-value","email":"a@example.test","value":"hello"}';
    const out = call('redactor', 'redact', { input });
    assert.deepEqual(out.result, {
        output: '{"password":"[REDACTED]","email":"[REDACTED]","value":"hello"}',
        count: 2,
    });
    const pem = '-----BEGIN PRIVATE KEY-----\nfixture\n-----END PRIVATE KEY-----';
    assert.deepEqual(call('redactor', 'redact', { input: pem }).result, {
        output: '[REDACTED]',
        count: 1,
    });
    assert.equal(call('redactor', 'redact', { input: 5 }).error.code, 'bad_input');
    assert.deepEqual(call('redactor', 'redact', { input: 'hello' }).result, {
        output: 'hello',
        count: 0,
    });
});

await check('sql: dialects, keyword case, compare ignores spacing', () => {
    assert.match(
        call('sql', 'format', { input: 'select 1', options: { keywordCase: 'lower' } }).result
            .output,
        /^select/,
    );
    assert.equal(
        call('sql', 'format', { input: 'select 1', options: { dialect: 'nope' } }).error.code,
        'bad_options',
    );
    assert.equal(
        call('sql', 'format', { input: 'SELECT 1', options: { dialect: 'postgresql' } }).ok,
        true,
    );
    assert.equal(
        call('sql', 'compare', {
            a: 'SELECT 1\nFROM t',
            b: 'SELECT   1\n\nFROM t',
            options: { ignoreSpace: true },
        }).result.identical,
        true,
    );
    assert.equal(call('sql', 'compare', { a: 'SELECT 1' }).error.code, 'missing_input');
});
await check('markdown: empty → 400; text compares have no JSON Patch', () => {
    assert.equal(call('markdown', 'to-html', { input: '  ' }).error.code, 'empty_input');
    assert.equal(apiEndpoint('markdown', 'compare').raws.patch, undefined);
});
await check('sample: same seed same records, limits, library', () => {
    const a = call('sample', 'generate', { options: { count: 3, seed: 9 } }).result;
    assert.deepEqual(a, call('sample', 'generate', { options: { count: 3, seed: 9 } }).result);
    assert.equal(a.count, 3);
    assert.match(
        call('sample', 'generate', { options: { count: 1, format: 'sql' } }).result.output,
        /^CREATE TABLE people/,
    );
    for (const options of [{ count: 1001 }, { fields: [] }, { fields: ['nope'] }])
        assert.equal(call('sample', 'generate', { options }).error.code, 'bad_options');
    assert.equal(call('sample', 'generate', {}).ok, true, 'no options: the page defaults');
    const all = call('sample', 'library', {}).result;
    assert.ok(all.count > 10);
    const one = call('sample', 'library', { options: { id: all.samples[0].id } }).result.sample;
    assert.ok(one.content.length > 0);
    assert.equal(call('sample', 'library', { options: { id: 'nope' } }).error.code, 'cannot_run');
});
await check('base64: url-safe, round trip, file bytes, not text', () => {
    const text = 'ÿ?>~ héllo';
    const safe = call('base64', 'encode', { input: text, options: { urlSafe: true } }).result
        .output;
    assert.ok(!/[+/=]/.test(safe));
    assert.equal(call('base64', 'decode', { input: safe }).result.output, text);
    const e = apiEndpoint('base64', 'to-file');
    const out = runEndpoint(e, { input: 'data:text/plain;base64,SGk=' });
    const raw = e.raw(out.ran);
    assert.equal(raw.mime, 'text/plain');
    assert.deepEqual([...raw.body], [72, 105]);
    assert.equal(call('base64', 'decode', { input: '!!!' }).ok, false);
});
await check('url and html entities: modes and broken input', () => {
    assert.equal(
        call('url-encode', 'encode', { input: 'a b/c?d', options: { mode: 'uri' } }).result.output,
        'a%20b/c?d',
    );
    assert.equal(call('url-encode', 'decode', { input: '%E0%A4%A' }).error.status, 422);
    assert.equal(
        call('html-entity', 'encode', { input: '©', options: { mode: 'hexadecimal' } }).result
            .output,
        '&#xA9;',
    );
    assert.equal(
        call('html-entity', 'encode', { input: '©', options: { mode: 'x' } }).error.code,
        'bad_options',
    );
});
await check('unicode and emoji: input left out lists them all', () => {
    assert.ok(call('unicode', 'lookup', {}).result.count > 10);
    assert.ok(call('unicode', 'lookup', { input: '  ' }).result.count > 10);
    assert.equal(call('unicode', 'inspect', {}).error.code, 'missing_input');
    const all = call('emoji', 'browse', {}).result.count;
    assert.ok(all > 1000);
    assert.ok(call('emoji', 'browse', { options: { category: 'Flags' } }).result.count < all);
});
await check('styles: make, decode round trip, list filter', () => {
    for (const tool of ['fancy-text', 'leet-text', 'text-art']) {
        const [make, , list] = API_ENDPOINTS[tool];
        assert.ok(runEndpoint(make, { input: 'Hi' }).ok, tool);
        const all = runEndpoint(list, {}).result;
        assert.ok(
            Object.values(all).some((v) => Array.isArray(v) && v.length > 0),
            tool,
        );
    }
    const bold = call('fancy-text', 'decode', { input: '𝐇𝐞𝐥𝐥𝐨' }).result;
    assert.equal(bold.output, 'Hello');
});
await check('security: generators follow their options', async () => {
    const pw = (
        await call('password', 'generate', {
            options: { length: 30, numbers: false, uppercase: false, symbols: false, count: 3 },
        })
    ).result;
    assert.equal(pw.count, 3);
    for (const { password } of pw.passwords) assert.match(password, /^[a-z]{30}$/);
    const none = await call('password', 'generate', {
        options: { uppercase: false, lowercase: false, numbers: false },
    });
    assert.equal(none.error.code, 'cannot_run');
    const words = (
        await call('password', 'generate', {
            options: { type: 'passphrase', words: 6, separator: '.' },
        })
    ).result;
    assert.equal(words.passwords[0].password.split('.').length, 6);
    const phrase = (await call('passphrase', 'generate', { options: { case: 'upper', count: 1 } }))
        .result;
    assert.equal(phrase.passphrases[0].passphrase, phrase.passphrases[0].passphrase.toUpperCase());
    assert.equal(
        (await call('password', 'generate', { options: { count: 51 } })).error.code,
        'bad_options',
    );
});
await check('security: hash, verify, leaks', async () => {
    const h = (
        await call('password', 'hash', {
            input: 'pw',
            options: { algorithm: 'argon2id', memorySize: 1024, iterations: 1 },
        })
    ).result;
    assert.match(h.hash, /^\$argon2id\$/);
    assert.equal(
        (await call('password', 'verify', { input: 'pw', options: { hash: h.hash } })).result.match,
        true,
    );
    assert.equal(
        (await call('password', 'verify', { input: 'nope', options: { hash: h.hash } })).result
            .match,
        false,
    );
    assert.equal(
        (await call('password', 'verify', { input: 'pw', options: { hash: 'abc' } })).error.status,
        422,
    );
    assert.equal((await call('password', 'verify', { input: 'pw' })).error.code, 'bad_options');
    assert.equal(
        (await call('password', 'hash', { input: 'x'.repeat(73) })).error.status,
        422,
        'bcrypt: 72 bytes',
    );
    assert.equal(
        (await call('password', 'leaked', { input: 'Zq8#unlikely!pw' })).result.leaked,
        false,
    );
});
await check('security: lists, RSA, certificates', async () => {
    const all = (await call('password', 'common', {})).result;
    assert.equal(all.total, 100000);
    assert.equal(all.passwords.length, 100);
    assert.equal(all.passwords[0].rank, 1);
    assert.equal(all.next, 100);
    // offset pages past the first 1000
    const deep = (await call('password', 'common', { options: { limit: 1000, offset: 99500 } }))
        .result;
    assert.deepEqual(
        [deep.passwords.length, deep.passwords[0].rank, deep.next],
        [500, 99501, null],
    );
    const second = (await call('passphrase', 'words', { options: { limit: 2, offset: 2 } })).result;
    const firstFour = (await call('passphrase', 'words', { options: { limit: 4 } })).result;
    assert.deepEqual(second.words, firstFour.words.slice(2));
    assert.equal(
        (await call('password', 'common', { options: { offset: -1 } })).error.code,
        'bad_options',
    );
    const m = (await call('passphrase', 'words', { options: { startsWith: 'q', limit: 5 } }))
        .result;
    assert.ok(m.words.every((w) => w.word.startsWith('q')));
    const rsa = (await call('rsa-key', 'generate', { options: { format: 'der-base64' } })).result;
    assert.ok(!rsa.privateKey.includes('BEGIN'));
    assert.equal(
        (await call('rsa-key', 'generate', { options: { size: 1024 } })).error.code,
        'bad_options',
    );
    assert.equal(
        (await call('cert-decoder', 'decode', { input: 'not a certificate' })).error.status,
        422,
    );
    for (const tool of ['password', 'passphrase', 'rsa-key'])
        assert.ok(API_ENDPOINTS[tool].find((e) => e.slug === 'generate').secretReply, tool);
    // SSH: the public line with its comment, an OpenSSH private key, ssh-keygen's fingerprint
    const ed = (await call('rsa-key', 'ssh', { options: { comment: 'me@box' } })).result;
    assert.match(ed.publicKey, /^ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI[\w+/]+ me@box$/);
    assert.match(ed.privateKey, /^-----BEGIN OPENSSH PRIVATE KEY-----\n/);
    assert.match(ed.fingerprint, /^SHA256:[\w+/]{43}$/);
    const sshRsa = (
        await call('rsa-key', 'ssh', { options: { type: 'rsa-3072', format: 'pkcs8' } })
    ).result;
    assert.match(sshRsa.publicKey, /^ssh-rsa AAAAB3NzaC1yc2EAAAADAQAB[\w+/=]+$/);
    assert.match(sshRsa.privateKey, /^-----BEGIN PRIVATE KEY-----\n/);
    assert.equal(
        (await call('rsa-key', 'ssh', { options: { type: 'dsa' } })).error.code,
        'bad_options',
    );
    assert.ok(API_ENDPOINTS['rsa-key'].find((e) => e.slug === 'ssh').secretReply);
});
await check('generators: ids follow their options, and check', async () => {
    const v4 = (await call('ids', 'uuid', { options: { count: 3 } })).result;
    assert.equal(v4.count, 3);
    for (const { id } of v4.ids) assert.match(id, /^[0-9a-f-]{36}$/);
    const nano = (
        await call('ids', 'nanoid', { options: { size: 8, alphabet: 'lowercase', count: 1 } })
    ).result;
    assert.match(nano.ids[0].id, /^[0-9a-z]{8}$/);
    const ulid = (await call('ids', 'ulid', { options: { count: 1 } })).result.ids[0];
    assert.equal(
        (await call('ids', 'check', { input: ulid.id, options: { kind: 'ulid' } })).result.valid,
        true,
    );
    assert.equal((await call('ids', 'check', { input: 'nope' })).result.valid, false);
    assert.equal((await call('ids', 'nanoid', { options: { size: 7 } })).error.code, 'bad_options');
});
await check('generators: QR, branch names, cron', async () => {
    const e = apiEndpoint('qr-code', 'create');
    const png = await runEndpoint(e, { input: 'hi', options: { format: 'png', size: 64 } });
    const raw = e.raw(png.ran);
    assert.equal(raw.mime, 'image/png');
    assert.deepEqual([...raw.body.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
    assert.equal((await call('qr-code', 'create', { input: 'x'.repeat(5000) })).error.status, 422);
    assert.equal(
        (await call('qr-code', 'create', { input: 'x', options: { dark: 'red' } })).error.code,
        'bad_options',
    );
    const b = (await call('git-branch', 'name', { input: 'Fix login', options: { type: 'none' } }))
        .result;
    assert.equal(b.output, 'fix-login');
    assert.equal((await call('git-branch', 'name', { input: '!!!' })).error.status, 422);
    assert.equal((await call('chmod', 'convert', { input: '644' })).result.symbolic, 'rw-r--r--');
    assert.equal((await call('chmod', 'convert', { input: 'drwxrwxrwt' })).result.octal, '1777');
    assert.deepEqual((await call('chmod', 'convert', { input: '777' })).result.warnings, [
        'Anyone on the system can change this file.',
    ]);
    assert.equal((await call('chmod', 'convert', { input: '789' })).error.status, 422);
    assert.equal((await call('chmod', 'convert', { input: 'rwxr-xr-' })).error.status, 422);
    const words = (
        await call('lorem', 'generate', { options: { unit: 'words', count: 5, seed: 1 } })
    ).result;
    assert.equal(words.output, 'Lorem ipsum dolor sit amet');
    const list = (
        await call('lorem', 'generate', {
            options: { unit: 'list', count: 2, format: 'html', start: false, seed: 3 },
        })
    ).result.output;
    assert.match(list, /^<ul>\n {2}<li>.+<\/li>\n {2}<li>.+<\/li>\n<\/ul>$/);
    assert.equal(
        (await call('lorem', 'generate', { options: { unit: 'paragraphs', count: 51 } })).error
            .status,
        422,
    );
    const slug = await call('text', 'case', {
        input: 'Crème Brûlée & Straße\n!!!',
        options: { case: 'slug' },
    });
    assert.equal(slug.result.output, 'creme-brulee-strasse\n');
    // JWT: sign then verify with RS256 keys, a changed token, alg none, broken input
    const kp = await crypto.subtle.generateKey(
        {
            name: 'RSASSA-PKCS1-v1_5',
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
        },
        true,
        ['sign', 'verify'],
    );
    const pem = (der, kind) =>
        '-----BEGIN ' +
        kind +
        '-----\n' +
        Buffer.from(der).toString('base64') +
        '\n-----END ' +
        kind +
        '-----';
    const priv = pem(await crypto.subtle.exportKey('pkcs8', kp.privateKey), 'PRIVATE KEY');
    const pub = pem(await crypto.subtle.exportKey('spki', kp.publicKey), 'PUBLIC KEY');
    const signed = (
        await call('jwt', 'sign', {
            input: { sub: 'a' },
            options: { alg: 'RS256', key: priv, ttl: 60 },
        })
    ).result.output;
    assert.equal(
        (await call('jwt', 'verify', { input: signed, options: { key: pub } })).result.valid,
        true,
    );
    assert.equal(
        (await call('jwt', 'verify', { input: signed.slice(0, -2) + 'AA', options: { key: pub } }))
            .result.valid,
        false,
    );
    assert.equal((await call('jwt', 'decode', { input: signed })).result.warnings.length, 0);
    const none = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJhIn0.';
    assert.equal(
        (await call('jwt', 'verify', { input: none, options: { key: 'x' } })).result.valid,
        false,
    );
    assert.equal((await call('jwt', 'decode', { input: 'abc' })).error.status, 422);
    assert.equal(
        (await call('jwt', 'sign', { input: '[1]', options: { key: 'k' } })).error.status,
        422,
    );
    // Encrypt: every cipher round-trips; a wrong password, both or neither secret, bad text fail
    for (const cipher of ['gcm', 'cbc', 'ctr', 'openssl']) {
        const c = (
            await call('encrypt', 'encrypt', {
                input: 'héllo ✓',
                options: { cipher, password: 'pw' },
            })
        ).result.output;
        const d = (await call('encrypt', 'decrypt', { input: c, options: { password: 'pw' } }))
            .result;
        assert.deepEqual(d, { output: 'héllo ✓', cipher, with: 'password' });
        assert.equal(
            (await call('encrypt', 'decrypt', { input: c, options: { password: 'no' } })).error
                .status,
            422,
        );
    }
    const aesKey = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
    const byKey = (await call('encrypt', 'encrypt', { input: 'k', options: { key: aesKey } }))
        .result;
    assert.equal(byKey.with, 'key');
    assert.equal(
        (await call('encrypt', 'decrypt', { input: byKey.output, options: { key: aesKey } })).result
            .output,
        'k',
    );
    assert.equal(
        (await call('encrypt', 'decrypt', { input: byKey.output, options: { password: 'pw' } }))
            .error.status,
        422,
    );
    assert.equal(
        (await call('encrypt', 'encrypt', { input: 'a', options: { password: 'p', key: aesKey } }))
            .error.status,
        422,
    );
    assert.equal((await call('encrypt', 'encrypt', { input: 'a', options: {} })).error.status, 422);
    assert.equal(
        (await call('encrypt', 'encrypt', { input: 'a', options: { key: 'abc' } })).error.status,
        422,
    );
    assert.equal(
        (
            await call('encrypt', 'decrypt', {
                input: 'aGVsbG8gd29ybGQ=',
                options: { password: 'p' },
            })
        ).error.status,
        422,
    );
    // TOTP: the RFC 6238 vectors for SHA-256 and SHA-512, a bad secret, setup's address
    const sha256 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA';
    const t256 = await call('totp', 'code', {
        input: sha256,
        options: { time: 1111111109, digits: 8, algorithm: 'SHA256' },
    });
    assert.equal(t256.result.code, '68084774');
    const sha512 =
        'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA';
    const t512 = await call('totp', 'code', {
        input: sha512,
        options: { time: 20000000000, digits: 8, algorithm: 'SHA512' },
    });
    assert.equal(t512.result.code, '47863826');
    assert.equal((await call('totp', 'code', { input: 'not base32!' })).error.status, 422);
    const setup = (await call('totp', 'setup', { options: { account: 'a@b.c', digits: 8 } }))
        .result;
    assert.match(setup.uri, /^otpauth:\/\/totp\/a%40b\.c\?secret=[A-Z2-7]{32}&digits=8$/);
    const c = (await call('cron', 'explain', { input: '0 9 * * 1', options: { runs: 3 } })).result;
    assert.equal(c.nextRuns.length, 3);
    assert.equal((await call('cron', 'explain', { input: '61 * * * *' })).error.status, 422);
    const built = (
        await call('cron', 'build', { options: { minute: { mode: 'step', start: 0, every: 15 } } })
    ).result;
    assert.equal(built.expression, '0/15 * * * *');
});
await check('generators: links refuse bad input before the database', async () => {
    assert.equal(
        (await call('url-shortener', 'shorten', { input: 'javascript:alert(1)' })).error.status,
        422,
    );
    assert.equal(
        (await call('url-shortener', 'stats', { options: { codes: ['BAD'] } })).error.code,
        'bad_options',
    );
    assert.equal(
        (await call('share', 'revoke', { options: { code: 'k7m2q9xa' } })).error.code,
        'bad_options',
    );
    assert.equal(
        (await call('share', 'create', { input: 'x', options: { expiry: '2y' } })).error.code,
        'bad_options',
    );
    for (const tool of ['url-shortener', 'share'])
        assert.ok(API_ENDPOINTS[tool][0].secretReply, tool);
});
await check('code & text: options, broken input, regex limits', async () => {
    // CSS: indent, broken CSS → 422, compare ignores spacing
    assert.equal(
        call('css', 'format', { input: 'a{color:red}', options: { indent: 4 } }).result.output,
        'a {\n    color: red\n}',
    );
    assert.equal(call('css', 'format', { input: 'a { color: red' }).error.status, 422);
    assert.equal(call('css', 'minify', { input: '   ' }).error.status, 400);
    const css = { a: 'a {\n  color: red;\n}', b: 'a {\n    color: red;\n}' };
    assert.equal(call('css', 'compare', css).result.identical, false);
    assert.equal(
        call('css', 'compare', { ...css, options: { ignoreSpace: true } }).result.identical,
        true,
    );
    // JavaScript: tab indent, broken code is a 200 for validate and a 422 for minify
    assert.equal(
        call('javascript', 'format', { input: 'if(a){b()}', options: { indent: 'tab' } }).result
            .output,
        'if (a) {\n\tb()\n}',
    );
    const badJs = call('javascript', 'validate', { input: 'let x = (1;' });
    assert.equal(badJs.result.valid, false);
    assert.equal(badJs.result.error.line, 1);
    assert.equal(call('javascript', 'minify', { input: 'let x = (1;' }).error.status, 422);
    assert.equal(call('javascript', 'minify', { input: 'type A = string;' }).error.status, 422);
    assert.equal(call('javascript', 'validate', { input: 'interface A {}' }).result.valid, false);
    assert.equal(call('javascript', 'validate', { input: '  ' }).error.status, 400);
    // HTML: a clean fragment is valid with no issues; compare has no JSON Patch
    const ok = call('html', 'validate', { input: '<p>Hi</p>' }).result;
    assert.deepEqual([ok.valid, ok.errors, ok.warnings], [true, 0, 0]);
    assert.equal(call('html', 'validate', { input: '<div><span>x</div>' }).result.valid, false);
    assert.equal('patch' in call('html', 'compare', { a: '<p>', b: '<p>' }).result, false);
    // Text: every case and step by name; unknown ones refused
    assert.equal(
        call('text', 'case', { input: 'hello world', options: { case: 'constant' } }).result.output,
        'HELLO_WORLD',
    );
    assert.equal(
        call('text', 'case', { input: 'x', options: { case: 'shout' } }).error.status,
        400,
    );
    assert.equal(
        call('text', 'clean', { input: 'b\na\nb', options: { steps: ['sort'] } }).result.output,
        'a\nb\nb',
    );
    assert.equal(
        call('text', 'clean', { input: 'x', options: { steps: ['nope'] } }).error.status,
        400,
    );
    assert.equal(
        call('text', 'diff', { a: 'A', b: 'a', options: { ignoreCase: true } }).result.identical,
        true,
    );
    // Regex: no g finds the first; nothing found is an answer; zero-width matches end
    const first = await call('regex', 'test', {
        input: 'a1 b2',
        options: { pattern: '\\d', flags: '' },
    });
    assert.deepEqual([first.result.count, first.result.matches[0].text], [1, '1']);
    const none = await call('regex', 'test', { input: 'abc', options: { pattern: 'z' } });
    assert.deepEqual([none.result.count, 'replaced' in none.result], [0, false]);
    assert.equal(
        (await call('regex', 'test', { input: 'abc', options: { pattern: '' } })).error.status,
        400,
    );
    assert.equal(
        (await call('regex', 'test', { input: 'abc', options: { pattern: 'x?' } })).result.count,
        4,
    );
    // Unnamed groups by number; bad pattern, bad or repeated flags, no pattern
    assert.deepEqual(
        (await call('regex', 'test', { input: 'ab', options: { pattern: '(a)(b)' } })).result
            .matches[0].groups,
        [
            { name: '1', value: 'a' },
            { name: '2', value: 'b' },
        ],
    );
    const bad = await call('regex', 'test', { input: 'x', options: { pattern: '(' } });
    assert.equal(bad.error.status, 422);
    assert.match(bad.error.message, /doesn’t compile/);
    for (const flags of ['gg', 'x'])
        assert.equal(
            (await call('regex', 'test', { input: 'x', options: { pattern: 'x', flags } })).error
                .status,
            400,
        );
    assert.equal((await call('regex', 'test', { input: 'x' })).error.status, 400);
    // A pattern that backtracks forever is stopped, not left to block the server
    const slow = await call('regex', 'test', {
        input: `${'a'.repeat(40)}!`,
        options: { pattern: '^(a+)+$' },
    });
    assert.equal(slow.error.status, 422);
    assert.match(slow.error.message, /longer than/);
    // Escape round trip; unescape gives the text only
    const text = 'a.b*c (d) [e] {f} | ^g$ \\ h/i';
    const pattern = call('regex', 'escape', { input: text }).result.pattern;
    assert.ok(new RegExp(`^${pattern}$`).test(text));
    assert.deepEqual(
        call('regex', 'escape', { input: pattern, options: { mode: 'unescape' } }).result,
        {
            text,
        },
    );
});

await check('convert & time: bad input and options', async () => {
    assert.equal((await call('timestamp', 'convert', { input: 'soon' })).error.status, 422);
    assert.equal(
        (await call('timestamp', 'convert', { input: '0', options: { zone: 'Mars/Base' } })).error
            .code,
        'bad_options',
    );
    const ms = (await call('timestamp', 'convert', { input: '1700000000000' })).result;
    assert.equal(ms.unix, 1700000000);
    const sv = (slug, body) => call('semver', slug, body);
    assert.equal(
        (await sv('check', { options: { version: '2.0.0', range: '^1.2' } })).result.satisfies,
        false,
    );
    assert.equal(
        (await sv('check', { options: { version: '1.0.0-rc.1' } })).result.satisfies,
        null,
    );
    assert.equal((await sv('check', { options: { version: '1.2' } })).error.status, 422);
    assert.equal(
        (await sv('check', { options: { version: '1.2.3', range: '^^1' } })).error.status,
        422,
    );
    assert.deepEqual(
        (await sv('sort', { input: '1.0.0, 1.0.0-alpha, x', options: { order: 'asc' } })).result
            .sorted,
        ['1.0.0-alpha', '1.0.0'],
    );
    assert.equal((await sv('sort', { input: 'nope' })).error.status, 422);
    assert.equal(
        (await sv('bump', { options: { version: '1.2.3', kind: 'major' } })).result.version,
        '2.0.0',
    );
    assert.equal(
        (await sv('bump', { options: { version: '1.2.3', kind: 'sideways' } })).error.code,
        'bad_options',
    );
    const diff = async (options) => (await call('timestamp', 'diff', { options })).result;
    assert.equal(
        (await diff({ start: '2024-01-31', end: '2024-03-01' })).text,
        '1 month and 1 day',
    );
    assert.equal(
        (await diff({ start: '2025-01-01', end: '2025-01-03', includeEnd: true })).totalDays,
        3,
    );
    assert.equal((await diff({ start: '2025-03-10', end: '2025-03-03' })).backwards, true);
    assert.equal(
        (await call('timestamp', 'diff', { options: { start: '2025-02-30', end: '2025-03-01' } }))
            .error.code,
        'bad_options',
    );
    const add = async (options) => (await call('timestamp', 'add', { options })).result.result;
    assert.equal(await add({ start: '2025-01-31', amount: 1, unit: 'months' }), '2025-02-28');
    assert.equal(
        await add({ start: '2025-03-10', amount: -1, unit: 'business days' }),
        '2025-03-07',
    );
    assert.equal(await add({ start: '2024-02-29', amount: 1, unit: 'years' }), '2025-02-28');
    assert.equal(
        (await call('timestamp', 'add', { options: { start: '9999-12-30', amount: 5 } })).error
            .status,
        422,
    );
    assert.equal(
        (await call('timezones', 'clock', { options: { zones: ['Nowhere/City'] } })).error.code,
        'bad_options',
    );
    const all = (await call('timezones', 'countries', {})).result;
    assert.ok(all.count > 200, String(all.count));
    const ist = (
        await call('timezones', 'countries', {
            input: '+5:30',
            options: { at: '2025-01-01T00:00:00Z' },
        })
    ).result;
    assert.deepEqual(
        ist.countries.map((c) => c.code),
        ['IN', 'LK'],
    );
    // A binary unit asked for in decimal becomes its decimal twin, as on the page
    assert.equal((await call('units', 'data', { options: { unit: 'gib' } })).result.unit, 'gb');
    assert.equal(
        (await call('units', 'timezone', { options: { time: '9am' } })).error.code,
        'bad_options',
    );
    const signed = (
        await call('number-base', 'convert', { input: '255', options: { signed: true, bits: 8 } })
    ).result;
    assert.equal(signed.decimal, '-1');
    assert.equal(
        (await call('number-base', 'convert', { input: '12', options: { readAs: 'binary' } })).error
            .status,
        422,
    );
    assert.equal((await call('color', 'convert', { input: 'nope' })).error.status, 422);
    assert.equal(
        (
            await call('color', 'palette', {
                input: 'hsl(0 100% 50%)',
                options: { mode: 'tetradic' },
            })
        ).result.colors.length,
        4,
    );
    assert.equal(
        (
            await call('css-units', 'convert', {
                options: { value: 1, unit: 'rem', rootFontSize: 20 },
            })
        ).result.px,
        20,
    );
});
await check('reference: lists, searches and categories', async () => {
    const ref = await vite.ssrLoadModule('/src/features/utilities/reference.ts');
    const enumOf = (tool) =>
        API_ENDPOINTS[tool][0].options.shape.category.unwrap().options.slice(1);
    assert.deepEqual(enumOf('http-status'), ref.STATUS_CATEGORIES);
    assert.deepEqual(enumOf('mime-types'), ref.MIME_CATEGORIES);
    assert.deepEqual(enumOf('content-types'), ref.CONTENT_CATEGORIES);
    assert.deepEqual(enumOf('ascii-table'), ref.ASCII_CATEGORIES);
    assert.equal((await call('http-status', 'search', {})).result.count, ref.STATUSES.length);
    const fours = (
        await call('http-status', 'search', { input: '5', options: { category: '5xx' } })
    ).result;
    assert.ok(fours.codes.every((c) => String(c.code).startsWith('5')));
    assert.equal((await call('ascii-table', 'search', {})).result.count, 256);
    assert.equal(
        (await call('ascii-table', 'search', { input: '0x41' })).result.characters[0].character,
        'A',
    );
    assert.equal(
        (await call('ascii-table', 'search', { input: 'a' })).result.characters[0].decimal,
        97,
    );
    const common = (await call('content-types', 'search', { options: { commonOnly: true } }))
        .result;
    assert.ok(common.types.length > 0 && common.types.every((t) => t.common));
    assert.equal(
        (await call('mime-types', 'search', { input: 'nothing-like-this' })).result.count,
        0,
    );
});
await check('email: lists, limits and categories', async () => {
    const spam = await vite.ssrLoadModule('/src/features/utilities/spam.ts');
    const cats = API_ENDPOINTS['spam-words'][1].options.shape.category.unwrap().options.slice(1);
    assert.deepEqual(cats, spam.SPAM_CATEGORIES);
    const everyWord = (await call('spam-words', 'words', {})).result;
    assert.deepEqual(
        [everyWord.total, everyWord.words.length, everyWord.next],
        [spam.SPAM_WORDS.length, spam.SPAM_WORDS.length, null],
    );
    // Pages of 200 add up to the whole list, in order
    const pages = [];
    for (let offset = 0; offset !== null;) {
        const p = (await call('spam-words', 'words', { options: { limit: 200, offset } })).result;
        pages.push(...p.words);
        offset = p.next;
    }
    assert.deepEqual(pages, everyWord.words);
    const past = (await call('spam-words', 'words', { options: { offset: 5000 } })).result;
    assert.deepEqual([past.total, past.words.length, past.next], [spam.SPAM_WORDS.length, 0, null]);
    assert.equal(
        (
            await call('spam-words', 'check', {
                input: 'The meeting notes are attached; see you on Tuesday.',
            })
        ).result.risk,
        'none',
    );
    const bad = (await call('temp-email', 'check', { input: 'not an address' })).result;
    assert.equal(bad.invalid, 3);
    assert.equal((await call('temp-email', 'check', { input: ' ' })).error.status, 400);
    const many = Array.from({ length: 1001 }, (_, i) => `a${i}@x.com`).join('\n');
    assert.equal((await call('free-email', 'check', { input: many })).error.status, 422);
});
// Paste into scripts/check-api.mjs before the "unknown tool or task" check.
// The examples (non-live) are already covered by the loop over API_ENDPOINTS.
await check('web & network: pure tools and their errors', async () => {
    // cURL: every language, and an unreadable command
    for (const language of ['fetch', 'axios', 'python', 'go', 'httpie', 'powershell'])
        assert.ok(
            (
                await call('curl', 'convert', {
                    input: 'curl https://example.com',
                    options: { language },
                })
            ).result.output.length > 0,
            language,
        );
    assert.equal(
        (await call('curl', 'convert', { input: 'wget https://example.com' })).error.status,
        422,
    );
    assert.equal(
        (await call('curl', 'run', { input: "curl https://example.com -F 'file=@a.png'" })).error
            .status,
        422,
    );
    // IP: IPv6, a bad address, a /128 subnet, a dotted mask, and a bad prefix
    const v6 = (await call('ip', 'analyze', { input: '2001:db8::1' })).result;
    assert.equal(v6.kind, 'Documentation');
    assert.equal(v6.expanded, '2001:0db8:0000:0000:0000:0000:0000:0001');
    assert.equal((await call('ip', 'analyze', { input: '999.1.1.1' })).error.status, 422);
    assert.equal(
        (await call('ip', 'cidr', { input: '2001:db8::/48' })).result.addresses,
        (2n ** 80n).toString(),
    );
    assert.equal(
        (await call('ip', 'cidr', { input: '10.0.0.0 255.255.0.0' })).result.network,
        '10.0.0.0/16',
    );
    assert.equal((await call('ip', 'cidr', { input: '10.0.0.0/33' })).error.status, 422);
    // Headers: a request gets no findings; text with no headers is an error
    const req = (
        await call('http-headers', 'parse', { input: 'GET /api HTTP/1.1\nHost: example.com' })
    ).result;
    assert.equal(req.kind, 'request');
    assert.equal(req.method, 'GET');
    assert.deepEqual(req.findings, []);
    assert.equal((await call('http-headers', 'parse', { input: 'just words' })).error.status, 422);
    // CSP: a strong policy grades A, its weak spots are named, CSP strength feeds the header audit
    const csp = async (input) => (await call('http-headers', 'csp-check', { input })).result;
    const strong = await csp(
        "default-src 'self'; script-src 'self' 'nonce-r4nd0m' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
    );
    assert.equal(strong.grade, 'A');
    const weak = (await csp('script-src self data: *; object-src x')).findings.map((f) => f.title);
    for (const t of [
        'script-src: self needs quotes',
        'Scripts from data: *',
        "No object-src 'none'",
        'No default-src',
    ])
        assert.ok(weak.includes(t), t);
    assert.equal((await call('http-headers', 'csp-check', { input: ' ; ' })).error.status, 422);
    assert.equal(
        (await call('http-headers', 'csp-build', { options: { directives: {} } })).error.code,
        'bad_options',
    );
    const flag = (
        await call('http-headers', 'csp-build', {
            options: { directives: { 'default-src': ["'self'"], 'upgrade-insecure-requests': [] } },
        })
    ).result;
    assert.equal(flag.policy, "default-src 'self'; upgrade-insecure-requests");
    const audit = (
        await call('http-headers', 'parse', {
            input: "HTTP/1.1 200 OK\nContent-Security-Policy: script-src 'unsafe-inline'",
        })
    ).result.findings;
    assert.equal(audit.find((f) => f.tile === 'CSP').status, 'Weak');
    // User agent: a bot; samples list all, by group, and the groups match the page's
    assert.equal(
        (
            await call('user-agent', 'analyze', {
                input: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
            })
        ).result.device,
        'Bot',
    );
    const ua = await vite.ssrLoadModule('/src/features/network/ua-samples.ts');
    assert.deepEqual(API_ENDPOINTS['user-agent'][1].options.shape.group.unwrap().options.slice(1), [
        ...ua.SAMPLE_GROUPS,
    ]);
    assert.equal((await call('user-agent', 'samples', {})).result.count, ua.SAMPLES.length);
    const bots = (await call('user-agent', 'samples', { options: { group: 'Bots and crawlers' } }))
        .result;
    assert.ok(bots.count > 0 && bots.agents.every((a) => a.device === 'Bot'));
    // RSS: Atom, broken XML, XML that isn't a feed
    const atom = (
        await call('rss', 'analyze', {
            input: '<feed xmlns="http://www.w3.org/2005/Atom"><title>T</title><link href="https://e.com"/><entry><title>A &amp; B</title><link href="https://e.com/a"/><id>a</id><updated>2026-12-01T00:00:00Z</updated><summary type="html">&lt;p&gt;Hi&amp;nbsp;there&lt;/p&gt;</summary></entry></feed>',
        })
    ).result;
    assert.equal(atom.format, 'Atom');
    assert.equal(atom.items[0].title, 'A & B');
    assert.equal(atom.items[0].link, 'https://e.com/a');
    assert.equal(atom.items[0].summary, 'Hi there');
    assert.equal((await call('rss', 'analyze', { input: '<rss><channel>' })).error.status, 422);
    assert.equal((await call('rss', 'analyze', { input: '<note>hi</note>' })).error.status, 422);
    // Options checked before anything is sent
    assert.equal(
        (await call('webhook', 'requests', { options: { id: 'nope' } })).error.status,
        400,
    );
    assert.equal((await call('cors', 'check', { input: 'https://example.com' })).error.status, 400);
    assert.equal(
        (await call('dns', 'lookup', { input: 'example.com', options: { type: 'ANY' } })).error
            .status,
        400,
    );
    assert.equal(
        (
            await call('api-builder', 'request', {
                input: 'https://example.com',
                options: { method: 'POST', body: '{nope', bodyType: 'json' },
            })
        ).error.status,
        422,
    );
});

await check('robots.txt rules, sitemaps, link tags; private addresses refused', async () => {
    const robots = (input, url, userAgent) =>
        Promise.resolve(call('robots', 'check', { input, options: { url, userAgent } })).then(
            (r) => r.result,
        );
    const file =
        'User-agent: *\nDisallow: /\nAllow: /$\nAllow: /pub\nDisallow: /*.pdf$\n\nUser-agent: Googlebot\nDisallow: /nogoogle\n\nnot a line\nCrawl-delay: 5';
    assert.equal((await robots(file, '/', 'Bingbot')).allowed, true); // Allow: /$ is longer than Disallow: /
    assert.equal((await robots(file, '/x', 'Bingbot')).allowed, false);
    assert.equal((await robots(file, '/public/a', '*')).allowed, true);
    assert.equal((await robots(file, '/public/a.pdf', '*')).allowed, false); // longer rule wins
    assert.equal((await robots(file, '/public/a.pdf?v=1', '*')).allowed, true); // $ is the end
    // Googlebot has its own group, so the * group doesn't apply to it
    const g = await robots(
        file,
        'https://example.com/x',
        'Mozilla/5.0 (compatible; Googlebot/2.1)',
    );
    assert.equal(g.agent, 'googlebot');
    assert.equal(g.allowed, true);
    assert.equal((await robots(file, '/nogoogle/a', 'Googlebot')).rule.line, 8);
    assert.equal((await robots(file, '/robots.txt', 'Bingbot')).allowed, true);
    assert.deepEqual(
        (await robots(file, '/', '*')).problems.map((p) => p.line),
        [10],
    );
    // A tie between Allow and Disallow of the same length: Allow wins
    assert.equal((await robots('User-agent: *\nDisallow: /a\nAllow: /a', '/a', '*')).allowed, true);
    assert.equal((await robots('', '/', '*')).allowed, true);
    // Options are checked before anything is fetched
    assert.equal(
        (await call('ssl', 'check', { input: 'example.com', options: { port: 0 } })).error.status,
        400,
    );
    assert.equal(
        (await call('whois', 'lookup', { input: 'example.com', options: { x: 1 } })).error.status,
        400,
    );
    // Sitemaps and link tags (the engines the server runs)
    const sm = await vite.ssrLoadModule('/src/features/network/sitemap.ts');
    const s = sm.readSitemap(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://e.com/</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://e.com/</loc></url><url><loc>/rel</loc></url><url><loc>https://other.com/</loc><lastmod>last week</lastmod></url></urlset>',
        'https://e.com/sitemap.xml',
    );
    assert.equal(s.file.kind, 'urlset');
    assert.deepEqual(
        sm.sitemapIssues('https://e.com/sitemap.xml', [s.file], s.urls).map((i) => i.kind),
        ['duplicate', 'relative', 'other-host', 'bad-date'],
    );
    assert.deepEqual(
        sm.readSitemap(
            '<sitemapindex><sitemap><loc>https://e.com/a.xml</loc></sitemap></sitemapindex>',
            'u',
        ).sitemaps,
        ['https://e.com/a.xml'],
    );
    assert.equal(sm.readSitemap('<html></html>', 'u').file.kind, 'error');
    assert.equal(sm.readSitemap('<urlset>', 'u').file.kind, 'error');
    const og = await vite.ssrLoadModule('/src/features/network/og.ts');
    const m = og.readMeta(
        '<head><title>A &amp; B</title><meta property="og:image" content="/i.png"><meta name=description content=\'Hi\'></head><body><meta property="og:title" content="not in head"></body>',
        'https://e.com/p/q',
    );
    assert.equal(m.title, 'A & B');
    assert.equal(m.image, 'https://e.com/i.png');
    assert.equal(m.description, 'Hi');
    assert.equal(og.metaChecks(m).find((c) => c.label === 'og:title').level, 'warn');
    // Private, loopback and link-local addresses are refused before anything is sent
    const ls = await vite.ssrLoadModule('/src/features/network/lookups.server.ts');
    const refused = (p) =>
        p.then(
            () => assert.fail('not refused'),
            (e) => assert.match(e.message, /private|reserved|not a public/),
        );
    await refused(ls.checkTlsHost('127.0.0.1', 443));
    await refused(ls.checkTlsHost('https://169.254.169.254/latest', 443));
    await refused(ls.checkTlsHost('localhost', 443));
    await refused(ls.fetchText('http://169.254.169.254/latest/meta-data/', 'text/html'));
    await refused(ls.fetchText('http://10.0.0.1/robots.txt', 'text/plain'));
    await refused(ls.crawlSitemap('http://10.1.2.3/sitemap.xml'));
    await refused(ls.crawlSitemap('http://[::1]/sitemap.xml'));
    await refused(ls.fetchResponseHeaders('http://10.0.0.1/'));
    await refused(ls.fetchResponseHeaders('169.254.169.254'));
    await refused(ls.fetchResponseHeaders('http://[::1]:8080/'));
    assert.equal((await ls.probeImage('http://192.168.1.1/a.png')).status, 0);
});

await check('graphql: broken queries, schemas, a bad endpoint', async () => {
    const g = (slug, input, options) => call('graphql', slug, { input, options });
    const broken = await g('format', 'query { user(', {});
    assert.equal(broken.error.status, 422);
    assert.match(broken.error.message, /line 1/);
    assert.equal((await g('minify', 'fragment F on User { id }', {})).result.fragments[0], 'F');
    const syntax = await g('validate', '{ a b }', {});
    assert.deepEqual([syntax.result.valid, syntax.result.against], [true, 'syntax']);
    const bad = await g('validate', '{ a(', {});
    assert.deepEqual([bad.result.valid, bad.result.problems.length], [false, 1]);
    const schema = await g('validate', '{ a }', { schema: 'type Query {' });
    assert.equal(schema.error.status, 422);
    assert.match(schema.error.message, /schema can’t be read/);
    const ok = await g('validate', 'query($id: ID!) { user(id: $id) { name } }', {
        schema: 'type Query { user(id: ID!): User }\ntype User { name: String }',
    });
    assert.equal(ok.result.valid, true);
    assert.equal((await g('request', '{ a }', { endpoint: 'not a url' })).error.status, 400);
});

await check('project files: merged .gitignore, filled licenses, bad ids', async () => {
    const p = (slug, options) => call('project-files', slug, { options });
    const g = (await p('gitignore', { templates: ['node', 'python', 'node'] })).result;
    assert.deepEqual(g.templates, ['node', 'python']);
    assert.match(g.output, /^### Node ###\n/);
    assert.match(g.output, /\n### Python ###\n/);
    // .env is in both: the second copy is left out
    assert.equal(g.output.match(/^\.env$/gm).length, 1);
    assert.ok(g.dropped > 0);
    const unknown = await p('gitignore', { templates: ['node', 'cobol'] });
    assert.equal(unknown.error.status, 422);
    assert.match(unknown.error.message, /Unknown template: cobol/);
    assert.equal((await p('gitignore', { templates: [] })).error.code, 'bad_options');
    const apache = (await p('license', { license: 'Apache-2.0', year: '2026', name: 'Acme' }))
        .result;
    assert.match(apache.output, /Copyright 2026 Acme\n/);
    assert.equal(apache.patentGrant, true);
    const gpl = (await p('license', { license: 'GPL-3.0', year: '2020-2026', name: 'Ada' })).result;
    assert.match(gpl.output, /^\s+GNU GENERAL PUBLIC LICENSE\n\s+Version 3, 29 June 2007/);
    assert.match(gpl.output, /Copyright \(C\) 2020-2026 {2}Ada\n/);
    const mpl = (await p('license', { license: 'MPL-2.0', name: 'Ada' })).result;
    assert.doesNotMatch(mpl.output, /Ada/);
    const bsd = (await p('license', { license: 'BSD-3-Clause', name: 'Ada' })).result.output;
    assert.match(bsd, new RegExp(`Copyright \\(c\\) ${new Date().getFullYear()}, Ada\n`));
    assert.equal((await p('license', { license: 'WTFPL' })).error.code, 'bad_options');
    assert.equal((await p('license', { year: 'last year' })).error.code, 'bad_options');
});

await check('docker: run ↔ compose, flags kept or listed, broken input', async () => {
    const d = (slug, input) => call('docker', slug, { input });
    const c = (
        await d(
            'to-compose',
            `sudo docker run -dit --name api -p8080:80 -e "MSG=hi there" -e TOKEN \\
  --network shop --gpus all -v "C:\\data:/data" --mount type=volume,src=cache,dst=/cache,readonly \\
  --health-cmd 'curl -f localhost || exit 1' --stop-timeout 20 my/api:2 serve --port 80
docker container run redis:7`,
        )
    ).result;
    assert.deepEqual(c.services, ['api', 'redis']);
    assert.match(c.output, /container_name: api\n/);
    assert.match(c.output, /- 8080:80\n/);
    assert.match(c.output, /MSG: hi there\n {6}TOKEN: null\n/);
    assert.match(c.output, /stdin_open: true\n {4}tty: true\n/);
    assert.match(c.output, /- CMD-SHELL\n {8}- curl -f localhost \|\| exit 1\n/);
    assert.match(c.output, /stop_grace_period: 20s\n/);
    assert.match(c.output, /command:\n {6}- serve\n {6}- --port\n {6}- "80"\n/);
    // A Windows path is a bind mount; only named volumes go in volumes:
    assert.match(c.output, /\nvolumes:\n {2}cache:\nnetworks:\n {2}shop:\n {4}external: true\n$/);
    assert.deepEqual(c.notes, ['--gpus all: not converted (Compose has no direct key for it).']);
    // And back: the same flags, one command per service
    const back = (await d('to-run', c.output)).result;
    assert.deepEqual(back.services, ['api', 'redis']);
    assert.match(back.output, /--name api \\\n/);
    assert.match(back.output, /-e 'MSG=hi there' \\\n {2}-e TOKEN \\\n/);
    assert.match(back.output, /--mount type=volume,source=cache,target=\/cache,readonly \\\n/);
    assert.match(back.output, /--health-cmd 'curl -f localhost \|\| exit 1' \\\n/);
    assert.match(back.output, /--stop-timeout 20 \\\n/);
    assert.match(back.output, /my\/api:2 serve --port 80\n/);
    assert.deepEqual(back.notes, []);
    const built = (
        await d('to-run', 'services:\n  app:\n    build: .\n    develop: {}\n    x-custom: 1\n')
    ).result;
    assert.match(built.output, /app-image\n$/);
    assert.equal(built.notes.length, 4);
    assert.equal((await d('to-compose', 'echo hi')).error.status, 422);
    assert.equal((await d('to-compose', 'docker run "unclosed')).error.status, 422);
    assert.equal((await d('to-compose', 'docker run -d -p')).error.status, 422);
    assert.equal((await d('to-run', 'services: [')).error.status, 422);
    assert.equal((await d('to-run', 'name: x')).error.status, 422);
});

await check('excel: sheets, formulas, merged cells, dates, round trip, errors', async () => {
    const X = await import('xlsx');
    const wb = X.utils.book_new();
    const ws = X.utils.aoa_to_sheet([
        ['name', 'qty', 'total', ''],
        ['Pen', 3, { t: 'n', v: 6, f: 'B2*2' }, 'note'],
        ['Long label over two cells', '', 1, ''],
    ]);
    ws['!merges'] = [{ s: { r: 2, c: 0 }, e: { r: 2, c: 1 } }];
    X.utils.book_append_sheet(wb, ws, 'Data');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([]), 'Empty');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['only', 'headers']]), 'Head');
    const b64 = X.write(wb, { type: 'base64', bookType: 'xlsx' });
    const csv = (options) => call('csv', 'from-excel', { input: b64, options });
    const all = (await csv({})).result.sheets;
    assert.deepEqual(
        all.map((s) => [s.name, s.rows, s.columns.length]),
        [
            ['Data', 2, 4],
            ['Empty', 0, 0],
            ['Head', 0, 2],
        ],
    );
    // The formula's last value; a blank header is named; the merged value sits in its first cell
    assert.equal(
        all[0].output,
        'name,qty,total,Column 4\nPen,3,6,note\nLong label over two cells,,1,',
    );
    assert.equal(all[1].output, '');
    assert.equal(all[2].output, 'only,headers');
    const json = (await csv({ format: 'json', sheet: 'Data' })).result.sheets;
    assert.equal(json.length, 1);
    assert.deepEqual(json[0].output[0], { name: 'Pen', qty: 3, total: 6, 'Column 4': 'note' });
    const missing = await csv({ sheet: 'Nope' });
    assert.equal(missing.error.status, 422);
    assert.match(missing.error.message, /the sheets are Data, Empty, Head/);
    assert.equal((await call('csv', 'from-excel', { input: '***' })).error.status, 422);
    const notSheet = await call('csv', 'from-excel', { input: btoa('name,qty\nPen,3') });
    assert.equal(notSheet.error.status, 422);
    assert.match(notSheet.error.message, /isn’t a spreadsheet/);
    assert.equal(
        (await call('csv', 'from-excel', { input: 'A'.repeat(4_200_001) })).error.status,
        413,
    );
    // CSV → .xlsx → read back: numbers typed, text (with a leading zero) kept as text
    const made = (
        await call('csv', 'to-excel', {
            input: 'code,qty\n007,3\nA1,2.5',
            options: { sheet: 'Stock' },
        })
    ).result;
    const back = X.read(made.base64, { type: 'base64' });
    assert.deepEqual(back.SheetNames, ['Stock']);
    assert.deepEqual(X.utils.sheet_to_json(back.Sheets.Stock, { header: 1 }), [
        ['code', 'qty'],
        ['007', 3],
        ['A1', 2.5],
    ]);
    assert.equal((await call('csv', 'to-excel', { input: '' })).error.status, 400);
    assert.equal((await call('csv', 'to-excel', { input: 'a,b\n"open,1' })).error.status, 422);
});

await check(
    'binary: RFC 8949 and MessagePack vectors, round trips, Protobuf guesses, errors',
    async () => {
        const value = async (tool, input, options) => {
            const out = await call('binary', tool, { input, options });
            assert.ok(out.ok, `${tool} ${input}: ${out.error?.message}`);
            return out.result.value;
        };
        // RFC 8949 appendix A (decoding)
        const CBOR = [
            ['1bffffffffffffffff', '18446744073709551615'],
            ['3bffffffffffffffff', '-18446744073709551616'],
            ['f93e00', 1.5],
            ['f90001', 5.960464477539063e-8],
            ['f97c00', { $float: 'Infinity' }],
            ['f7', { $simple: 'undefined' }],
            [
                'c11a514b67b0',
                {
                    $tag: 1,
                    value: 1363896240,
                    about: 'epoch time',
                    date: '2013-03-21T20:04:00.000Z',
                },
            ],
            ['63e6b0b4', '水'],
            ['5f42010243030405ff', { $bytes: '0102030405' }],
            ['bf61610161629f0203ffff', { a: 1, b: [2, 3] }],
        ];
        for (const [hex, want] of CBOR)
            assert.deepEqual(await value('cbor-decode', hex), want, hex);
        const MP = [
            ['cfffffffffffffffff', '18446744073709551615'],
            ['d0df', -33],
            ['c403010203', { $bytes: '010203' }],
            [
                'd6ff00000000',
                { $ext: -1, $bytes: '00000000', timestamp: '1970-01-01T00:00:00.000Z' },
            ],
        ];
        for (const [hex, want] of MP)
            assert.deepEqual(await value('msgpack-decode', hex), want, hex);
        const big = await call('binary', 'msgpack-decode', { input: 'cfffffffffffffffff' });
        assert.match(big.result.notes[0], /2\^53/);
        // Round trips through the encoders, and the raw file
        const doc = { s: 'ü', n: [-1, 300, 1.5, 70000], b: { $bytes: '00ff' }, z: null, t: true };
        for (const f of ['msgpack', 'cbor']) {
            const enc = await call('binary', `${f}-encode`, { input: doc });
            assert.deepEqual(await value(`${f}-decode`, enc.result.base64, { as: 'base64' }), doc);
            const raw = apiEndpoint('binary', `${f}-encode`).raw(enc.ran);
            assert.equal(Buffer.from(raw.body).toString('hex'), enc.result.hex);
        }
        const tag = await call('binary', 'cbor-encode', { input: { $tag: 1, value: 1363896240 } });
        assert.equal(tag.result.hex, 'c11a514b67b0');
        const bigint = await call('binary', 'cbor-encode', {
            input: { $int: '18446744073709551616' },
        });
        assert.equal(bigint.result.hex, 'c249010000000000000000');
        // Protobuf: nested message, repeated field, a 10-byte negative varint
        assert.deepEqual(
            await value('protobuf-decode', '1a03089601 0801 0802 10ffffffffffffffffff01'),
            {
                1: [1, 2],
                2: -1,
                3: { 1: 150 },
            },
        );
        assert.deepEqual(await value('protobuf-decode', '0a03ff0001'), { 1: { $bytes: 'ff0001' } });
        // Errors: 422 with what went wrong, 400 for nothing sent
        const fails = [
            ['cbor-decode', '9f01', /ends early/],
            ['cbor-decode', '1c', /reserves/],
            ['msgpack-decode', 'c1', /never uses/],
            ['msgpack-decode', 'zz!', /neither hex nor base64/],
            ['protobuf-decode', '0a0501', /isn’t a Protobuf message/],
            ['msgpack-encode', '{"a":', /not valid/],
            ['msgpack-encode', '{"$tag": 1, "value": 2}', /CBOR/],
            ['cbor-encode', '12345678901234567890', /\$int/],
        ];
        for (const [slug, input, message] of fails) {
            const out = await call('binary', slug, { input });
            assert.equal(out.error?.status, 422, `${slug} ${input}`);
            assert.match(out.error.message, message);
        }
        assert.equal((await call('binary', 'cbor-decode', { input: '' })).error.status, 400);
        assert.equal(
            (await call('binary', 'cbor-decode', { input: '00', options: { as: 'octal' } })).error
                .code,
            'bad_options',
        );
    },
);

await check('unknown tool or task', () => {
    assert.equal(apiEndpoint('nope', 'format'), undefined);
    assert.equal(apiEndpoint('xml', 'nope'), undefined);
});

await vite.close();
console.log(`\n${n} checks passed`);
