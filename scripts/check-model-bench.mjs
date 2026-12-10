// Checks the model bench's reply parsing and scoring: node scripts/check-model-bench.mjs
import assert from 'node:assert/strict';
const { parseCalls, score } = await import('../src/dev/model-bench/score.ts');

const rotate = {
    name: 'image_rotate',
    defaults: { angle: 90, flipX: 'Off', flipY: 'Off' },
    parameters: {
        properties: {
            angle: { type: 'number', minimum: -180, maximum: 180 },
            flipX: { type: 'string', enum: ['Off', 'On'] },
            flipY: { type: 'string', enum: ['Off', 'On'] },
        },
    },
};
const extract = {
    name: 'pdf_extract_pages',
    defaults: { range: '' },
    parameters: { properties: { range: { type: 'string' } } },
};
const actions = new Map([rotate, extract].map((a) => [a.name, a]));

// Each family's way of writing the same call
const want = [{ name: 'image_rotate', args: { angle: 180 } }];
assert.deepEqual(
    parseCalls(
        '<tool_call>\n{"name": "image_rotate", "arguments": {"angle": 180}}\n</tool_call>',
        'qwen',
    ),
    want,
);
assert.deepEqual(
    parseCalls('<|tool_call_start|>[image_rotate(angle=180)]<|tool_call_end|>', 'lfm'),
    want,
);
assert.deepEqual(
    parseCalls(
        '<|tool_call_start|>[{"name": "image_rotate", "arguments": {"angle": 180}}]<|tool_call_end|>',
        'lfm',
    ),
    want,
);
assert.deepEqual(
    parseCalls('<start_function_call>call:image_rotate{angle:180}<end_function_call>', 'gemma'),
    want,
);
// Text with commas, several calls, an unfinished reply, no call, a broken call
assert.deepEqual(
    parseCalls(
        '<start_function_call>call:pdf_extract_pages{range:<escape>1, 3<escape>}<end_function_call><start_function_call>call:image_rotate{}<end_function_call>',
        'gemma',
    ),
    [
        { name: 'pdf_extract_pages', args: { range: '1, 3' } },
        { name: 'image_rotate', args: {} },
    ],
);
assert.deepEqual(
    parseCalls(
        '<|tool_call_start|>[pdf_extract_pages(range="3-5"), image_rotate(angle=-90, flipX=\'On\')]',
        'lfm',
    ),
    [
        { name: 'pdf_extract_pages', args: { range: '3-5' } },
        { name: 'image_rotate', args: { angle: -90, flipX: 'On' } },
    ],
);
assert.deepEqual(parseCalls('I can’t do that with these tools.', 'qwen'), []);
assert.equal(
    parseCalls('<tool_call>{"name": "image_rotate", "arguments": {</tool_call>', 'qwen'),
    null,
);
assert.equal(parseCalls('<|tool_call_start|>[image_rotate(angle=]<|tool_call_end|>', 'lfm'), null);

// Scoring: defaults may be repeated, numbers may come as text, other settings are wrong
const test = { answers: [[{ name: 'image_rotate', args: { angle: 180 } }]] };
const lfm = (s) => `<|tool_call_start|>[${s}]<|tool_call_end|>`;
assert.deepEqual(
    [score(test, lfm('image_rotate(angle="180", flipX="off")'), 'lfm', actions)].map((s) => [
        s.action,
        s.settings,
        s.invalid,
    ]),
    [[true, true, false]],
);
const wrong = score(test, lfm('image_rotate(angle=180, flipY="On")'), 'lfm', actions);
assert.deepEqual([wrong.action, wrong.settings, wrong.invalid], [true, false, false]);
const invalid = score(test, lfm('image_rotate(angle=400)'), 'lfm', actions);
assert.deepEqual([invalid.action, invalid.settings, invalid.invalid], [true, false, true]);
const unknown = score(test, lfm('image_spin(angle=180)'), 'lfm', actions);
assert.deepEqual([unknown.action, unknown.invalid], [false, true]);
// Ranges compare without spaces; "none" is right only without a call
const pages = { answers: [[{ name: 'pdf_extract_pages', args: { range: '2,4,9' } }]] };
assert.equal(
    score(pages, lfm('pdf_extract_pages(range="2, 4, 9")'), 'lfm', actions).settings,
    true,
);
const none = { answers: [[]] };
assert.equal(score(none, 'Sorry, I can’t translate files.', 'lfm', actions).settings, true);
assert.equal(score(none, lfm('image_rotate()'), 'lfm', actions).action, false);
console.log('model bench scoring: ok');
