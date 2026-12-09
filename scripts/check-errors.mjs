// Checks the plain-words error help: node scripts/check-errors.mjs
import assert from 'node:assert/strict';
const { explainError } = await import('../src/features/security/components/error-help.ts');

// The page's own words pass through untouched
const own = 'Choose a file of 100 MB or less.';
assert.deepEqual(explainError(own), { message: own });
assert.deepEqual(explainError('Use a recording of at most 15 minutes.'), {
    message: 'Use a recording of at most 15 minutes.',
});

for (const mine of [
    'Your daily API quota is used up.',
    'Unexpected token } in JSON at position 5',
    'Invalid header name: x y',
    'Use at most 500 pages.',
    'Enter the password to check.',
    'Set a timeout between 1 and 60 seconds.',
])
    assert.deepEqual(explainError(mine), { message: mine }, mine);

// Runtime messages become plain words, keeping the original as details
const net = explainError('TypeError: Failed to fetch');
assert.equal(net.message, 'Couldn’t reach the server.');
assert.ok(net.hint);
assert.equal(net.technical, 'TypeError: Failed to fetch');

assert.equal(
    explainError('Cannot perform Construct on a detached ArrayBuffer').message,
    'Something went wrong inside the tool.',
);
assert.equal(explainError('Array buffer allocation failed').message, 'This ran out of memory.');
assert.equal(explainError('HTTP 429').message, 'Too many requests in a short time.');
assert.equal(explainError('Unable to decode audio data').message, 'This file couldn’t be read.');
assert.equal(
    explainError('QuotaExceededError: exceeded the quota').message.startsWith(
        'Your browser’s storage',
    ),
    true,
);
console.log('errors ok');
