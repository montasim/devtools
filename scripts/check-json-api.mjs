// Self-check for the JSON REST API's runner: every endpoint's documented example, plus error cases.
// Run: pnpm check:api   (no database or server needed)
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const vite = await createServer({
    configFile: false,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
});
const { JSON_ENDPOINTS, jsonEndpoint, runJsonEndpoint } = await vite.ssrLoadModule(
    '/src/features/api/json-endpoints.ts',
);
const run = (slug, body) => runJsonEndpoint(jsonEndpoint(slug), body);
let n = 0;
const check = (name, fn) => {
    fn();
    n++;
    console.log('ok', name);
};

// Every documented example runs, and gives exactly what the docs show
for (const e of JSON_ENDPOINTS)
    check(`example ${e.slug}`, () => {
        const out = runJsonEndpoint(e, e.example.body);
        assert.ok(out.ok, JSON.stringify(out.error));
        const got = { ...out.result };
        const want = { ...e.example.result };
        assert.deepEqual(got, want);
    });

check('format: 4 spaces, tab, sort keys', () => {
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
check('JSON value or JSON text give the same result', () => {
    assert.deepEqual(
        run('minify', { input: { a: [1, 2] } }).result.output,
        run('minify', { input: '{ "a": [1, 2] }' }).result.output,
    );
});
check('invalid JSON → 422 with line, col, hint', () => {
    const out = run('format', { input: '{"a":1,,}' });
    assert.equal(out.ok, false);
    assert.equal(out.error.status, 422);
    assert.equal(out.error.code, 'invalid_input');
    assert.equal(out.error.line, 1);
    assert.ok(out.error.hint);
});
check('validate: invalid JSON is an answer', () => {
    const out = run('validate', { input: '{"a":' });
    assert.equal(out.ok, false);
    assert.equal(out.result.valid, false);
    assert.ok(out.result.error.message);
});
check('missing, empty, wrong type, bad options, bad body', () => {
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
check('odd inputs: {}, [], scalars', () => {
    assert.equal(run('format', { input: {} }).result.output, '{}');
    assert.equal(run('format', { input: [] }).result.output, '[]');
    assert.equal(run('yaml', { input: 42 }).ok, true);
    assert.equal(run('tree', { input: 'null' }).result.value, null);
});
check('csv needs a list → 422', () => {
    const out = run('csv', { input: '"just text"' });
    assert.equal(out.ok, false);
    assert.equal(out.error.code, 'cannot_convert');
});
check('compare: identical, options, errors name the side', () => {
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
check('schema check: passes, fails, needs a schema, bad schema', () => {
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
check('unescape: quotes optional, a lone backslash → 422', () => {
    assert.equal(
        run('unescape', { input: 'no quotes' }).result.output,
        'no quotes',
        'outer quotes are optional',
    );
    assert.equal(run('unescape', { input: 'bad \\x' }).error.code, 'cannot_convert');
});
check('compare raws', () => {
    const e = jsonEndpoint('compare');
    const out = runJsonEndpoint(e, { a: { x: 1 }, b: { x: 2 } });
    assert.match(e.raws.diff.build(out.ran), /-\s+"x": 1/);
    assert.deepEqual(JSON.parse(e.raws.patch.build(out.ran)), [
        { op: 'replace', path: '/x', value: 2 },
    ]);
    assert.match(e.raws.markdown.build(out.ran), /\| changed \| `\$\.x` \| `1` \| `2` \|/);
});

await vite.close();
console.log(`\n${n} checks passed`);
