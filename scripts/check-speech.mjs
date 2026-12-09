// Checks how speech is split into pieces for Whisper: node scripts/check-speech.mjs
import assert from 'node:assert/strict';
const { speechPieces, PIECE_SECONDS } = await import('../src/features/media/speech-pieces.ts');

const rate = 100;
// 70 s of loud "speech" with a silent pause from 26.0 s to 26.4 s
const mono = new Float32Array(70 * rate).fill(0.5);
mono.fill(0, 26 * rate, 26.4 * rate);
const pieces = speechPieces(mono, rate);

assert.equal(pieces[0][0], 0);
assert.equal(pieces.at(-1)[1], mono.length, 'covers the whole recording');
for (let i = 1; i < pieces.length; i++)
    assert.equal(pieces[i][0], pieces[i - 1][1], 'no gaps or overlaps');
for (const [a, b] of pieces)
    assert.ok(b - a <= PIECE_SECONDS * rate && b > a, 'each piece fits Whisper');
const cut = pieces[0][1] / rate;
assert.ok(cut >= 26 && cut <= 26.4, `first cut falls in the pause (got ${cut} s)`);

assert.deepEqual(
    speechPieces(new Float32Array(5 * rate), rate),
    [[0, 5 * rate]],
    'short audio is one piece',
);
assert.deepEqual(speechPieces(new Float32Array(0), rate), [], 'empty audio has no pieces');
console.log('speech ok');
