import assert from 'node:assert';
import { explainRegex } from '../src/features/utilities/regex.ts';
const r = explainRegex('(\\d{3})-(\\d{4})');
assert.deepEqual(
    r.map((x) => x.token),
    ['(', '\\d{3}', ')', '-', '(', '\\d{4}', ')'],
);
assert.equal(r[1].meaning, 'a digit, 3 times');
assert.equal(explainRegex('abc+')[0].token, 'ab');
assert.equal(explainRegex('[^a-z]+')[0].meaning, 'one character not in a-z, one or more times');
assert.equal(explainRegex('(?<year>\\d+)')[0].meaning, 'start of group “year”, captured');
console.log('ok');
