// Checks the meaning-based text tools' logic with hand-made vectors: node scripts/check-meaning.mjs
import assert from 'node:assert/strict';
const m = await import('../src/features/ai/meaning-text.ts');
const { DIM, groupByMeaning, keyPhrases, meaningLines, phraseCandidates, similarPairs } = m;
// unit vectors along chosen axes, slightly mixed
const vec = (...axes) => {
    const v = new Float32Array(DIM);
    for (const [a, w] of axes) v[a] = w;
    const n = Math.hypot(...v);
    return v.map((x) => x / n);
};
const flat = (rows) => {
    const f = new Float32Array(rows.length * DIM);
    rows.forEach((r, i) => f.set(r, i * DIM));
    return f;
};
const lines = [
    'shipping was late',
    'delivery took forever',
    'great price',
    'very cheap',
    'arrived slowly',
];
const vs = flat([
    vec([0, 1]),
    vec([0, 1], [1, 0.2]),
    vec([5, 1]),
    vec([5, 1], [6, 0.3]),
    vec([0, 1], [2, 0.3]),
]);
const groups = groupByMeaning(lines, vs, 'Balanced');
assert.equal(groups.length, 2);
assert.deepEqual(groups[0].lines, ['shipping was late', 'delivery took forever', 'arrived slowly']);
assert.deepEqual(groups[1].lines, ['great price', 'very cheap']);
const pairs = similarPairs(lines, vs, 'Close');
assert.ok(pairs.length >= 2 && pairs.every((p) => p.score >= 80));
assert.ok(!pairs.some((p) => (p.a + p.b).includes('price') && (p.a + p.b).includes('late')));
assert.deepEqual(meaningLines(' a \n\nb\na\n'), ['a', 'b']);
const cands = phraseCandidates('The budget report is due. The budget report covers travel.');
assert.equal(cands[0], 'budget report');
assert.ok(!cands.includes('the') && !cands.includes('is due'));
const kp = keyPhrases(
    ['budget', 'budget report', 'travel'],
    flat([vec([0, 1]), vec([0, 1], [1, 0.1]), vec([3, 1], [0, 0.5])]),
    flat([vec([0, 1])]),
    1,
    2,
);
assert.equal(kp.length, 2);
assert.deepEqual(
    kp.map((k) => k.phrase),
    ['budget', 'travel'],
); // 'budget report' contains 'budget': skipped
// unrelated phrases (0% match) are dropped, but one result always stays
assert.deepEqual(
    keyPhrases(['a b', 'zzz'], flat([vec([0, 1]), vec([7, 1])]), flat([vec([0, 1])]), 1, 2).map(
        (k) => k.phrase,
    ),
    ['a b'],
);
console.log('meaning ok');
