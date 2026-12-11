// Checks the model bench's reply parsing and scoring: node scripts/check-model-bench.mjs
import assert from 'node:assert/strict';
const { parseCalls, score } = await import('../src/dev/model-bench/score.ts');
const { fillSettings, rerank, splitSteps } =
    await import('../src/features/ai/file-commands/settings.ts');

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

// The model-free setup: settings read from the request with the action's own schema
const num = (description, minimum, maximum) => ({ type: 'number', description, minimum, maximum });
const choice = (description, ...values) => ({ type: 'string', description, enum: values });
const text = (description) => ({ type: 'string', description });
const action = (properties) => ({ parameters: { properties } });
const flip = action({
    flipX: choice('Mirror horizontally', 'Off', 'On'),
    flipY: choice('Mirror vertically', 'Off', 'On'),
});
assert.deepEqual(fillSettings('flip this picture vertically', flip), { flipY: 'On', flipX: 'Off' });
const rotateAll = action({ angle: num('Rotation (°)', -180, 180) });
assert.deepEqual(fillSettings('turn it 90 degrees counterclockwise', rotateAll), { angle: -90 });
const watermark = action({
    text: text('Watermark text'),
    opacity: num('Opacity (%)', 0, 100),
    repeat: choice('Repeat across image', 'Off', 'On'),
});
assert.deepEqual(
    fillSettings('add a repeating watermark saying CONFIDENTIAL at 30% opacity', watermark),
    {
        text: 'CONFIDENTIAL',
        opacity: 30,
        repeat: 'On',
    },
);
// A number inside quoted text stays text
const caption = action({ text: text('Text'), fontSize: num('Font size (px)', 8, 256) });
assert.deepEqual(fillSettings('add the caption "Sale 50% off" in a 64px font', caption), {
    text: 'Sale 50% off',
    fontSize: 64,
});
const pageRange = action({ range: text('Pages (e.g. 1-3, 7)') });
assert.deepEqual(fillSettings('extract pages 2, 4 and 9', pageRange), { range: '2,4,9' });
assert.deepEqual(fillSettings('keep pages 1 to 5', pageRange), { range: '1-5' });
// A mode that is another setting's name follows from it; typos in choices
const compress = action({
    mode: choice('Compression', 'Lossless', 'Target size'),
    target: choice('Target size', '1 MB', '2 MB'),
});
assert.deepEqual(fillSettings('compress it under 1 MB', compress), {
    target: '1 MB',
    mode: 'Target size',
});
const position = action({ position: choice('Position', 'Top left', 'Bottom right') });
assert.deepEqual(fillSettings('numbers at the bottom rgiht', position), {
    position: 'Bottom right',
});
const gif = action({
    width: num('GIF width (px)', 32, 1024),
    loop: choice('Loop animation', 'Off', 'On'),
});
assert.deepEqual(fillSettings("make a gif 300px wide that doesn't loop", gif), {
    width: 300,
    loop: 'Off',
});
const frame = action({ padding: num('Padding (px)', 0, 300), shadow: num('Shadow (px)', 0, 72) });
assert.deepEqual(fillSettings('add a frame with no shadow', frame), { shadow: 0 });
// Nothing stated: nothing set
assert.deepEqual(fillSettings('rotate this', rotateAll), {});
assert.deepEqual(
    fillSettings(
        'make my screenshot look nice with a frame and title bar',
        action({ title: text('Window title') }),
    ),
    {},
);

// Several numbers: each by the name next to it, the rest in order (docs/tool-routing-bench.md)
const shadow = action({ blur: num('Blur (px)', 0, 100), layers: num('Layers', 1, 6) });
assert.deepEqual(fillSettings('an inset shadow with 40px blur and 3 layers', shadow), {
    blur: 40,
    layers: 3,
});
const gcd = action({ a: num('First number'), b: num('Second number') });
assert.deepEqual(fillSettings('gcd of 36 and 60', gcd), { a: 36, b: 60 });
// Two settings with the same choices: the one after the number is the first
const units = ['Inches', 'Centimetres'];
const length = action({ from: choice('From', ...units), to: choice('To', ...units) });
assert.deepEqual(fillSettings('how many inches in 30 centimetres', length), {
    from: 'Centimetres',
    to: 'Inches',
});
// A range fills a lowest / highest pair
const random = action({ min: num('Minimum'), max: num('Maximum'), count: num('How many', 1, 100) });
assert.deepEqual(fillSettings('random numbers from 1 to 50', random), { min: 1, max: 50 });
// Delimiters by name; one plain word after the setting's own key
assert.deepEqual(fillSettings('use semicolons', action({ delimiter: text('Delimiter') })), {
    delimiter: ';',
});
assert.deepEqual(
    fillSettings('decrypt with the password swordfish', action({ password: text('Password') })),
    {
        password: 'swordfish',
    },
);

// Steps: split before a verb or at "then", not between two settings
assert.deepEqual(splitSteps('add a sepia tone, add film grain, then a vignette'), [
    'add a sepia tone',
    'add film grain',
    'a vignette',
]);
assert.deepEqual(splitSteps('rotate these 90 degrees and convert them to webp'), [
    'rotate these 90 degrees',
    'convert them to webp',
]);
assert.deepEqual(splitSteps('set contrast to 80% and saturation to 120%'), [
    'set contrast to 80% and saturation to 120%',
]);
// Re-ranking: an action the request states a setting for passes a slightly closer one without
const blur = action({ blur: num('Blur radius (px)', 0, 50) });
const sepia = action({ strength: num('Strength (%)', 0, 100) });
const order = (text, weight) =>
    rerank(
        text,
        [
            { action: sepia, score: 0.5, id: 'sepia' },
            { action: blur, score: 0.47, id: 'blur' },
        ],
        weight,
    ).map((h) => h.id);
assert.deepEqual(order('blur it by 10 px', 0), ['sepia', 'blur']);
assert.deepEqual(order('blur it by 10 px', 0.06), ['blur', 'sepia']);
assert.deepEqual(order('make it old-looking', 0.06), ['sepia', 'blur']);

// PDF password actions: passwords only where one is named, permissions by what is denied
const pw = (description) => ({ type: 'string', description });
const allowed = (what) => ({ type: 'string', description: 'Allow ' + what, enum: ['On', 'Off'] });
const passwords = (name, keys, required) => ({
    name,
    secretKeys: keys,
    required,
    parameters: {
        properties: {
            ...Object.fromEntries(keys.map((k) => [k, pw(k)])),
            copy: allowed('copying'),
            edit: allowed('editing'),
            print: allowed('printing'),
        },
    },
});
const protect = passwords(
    'pdf_protect',
    ['newPassword', 'ownerPassword', 'currentPassword'],
    ['newPassword'],
);
const change = passwords(
    'pdf_change_password',
    ['currentPassword', 'newPassword', 'ownerPassword'],
    ['currentPassword', 'newPassword'],
);
const restrict = passwords('pdf_restrict', ['ownerPassword', 'currentPassword'], ['ownerPassword']);
assert.deepEqual(fillSettings('password protect this pdf with password hunter2', protect), {
    newPassword: 'hunter2',
});
assert.deepEqual(
    fillSettings('i want only people with a password to open this document', protect),
    {},
);
assert.deepEqual(fillSettings('encrypt this pdf, password: S3cret!.', protect), {
    newPassword: 'S3cret!',
});
assert.deepEqual(
    fillSettings(
        'protect it with the password "my secret 1" and owner password boss99, no printing',
        protect,
    ),
    { ownerPassword: 'boss99', newPassword: 'my secret 1', print: 'Off' },
);
assert.deepEqual(fillSettings('change the password from old111 to new222', change), {
    currentPassword: 'old111',
    newPassword: 'new222',
});
assert.deepEqual(fillSettings('swap the old pdf password for a new one', change), {});
assert.deepEqual(fillSettings('block printing and copying, owner password Admin1', restrict), {
    ownerPassword: 'Admin1',
    copy: 'Off',
    print: 'Off',
});
assert.deepEqual(fillSettings('restrict this pdf but allow printing, owner pw q1w2', restrict), {
    ownerPassword: 'q1w2',
    print: 'On',
});
assert.deepEqual(fillSettings('set an owner password on a pdf', restrict), {});
console.log('model bench scoring and settings rules: ok');
