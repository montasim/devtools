// Checks the upscale tiling: node scripts/check-upscale.mjs
import assert from 'node:assert/strict';
const { upscaleTiles, fitPixels, TILE, OVERLAP } =
    await import('../src/features/image/upscale-tiles.ts');

for (const [w, h] of [
    [1, 1],
    [192, 192],
    [193, 50],
    [500, 500],
    [480, 1040],
]) {
    const seen = new Uint8Array(w * h);
    for (const t of upscaleTiles(w, h)) {
        assert.ok(t.w <= TILE && t.h <= TILE);
        assert.ok(t.sx <= t.x && t.sy <= t.y && t.sx >= 0 && t.sy >= 0);
        assert.ok(t.sx + t.sw >= t.x + t.w && t.sx + t.sw <= w && t.sy + t.sh <= h);
        assert.ok(t.sw <= TILE + 2 * OVERLAP && t.sh <= TILE + 2 * OVERLAP);
        for (let y = t.y; y < t.y + t.h; y++)
            for (let x = t.x; x < t.x + t.w; x++) seen[y * w + x]++;
    }
    assert.ok(
        seen.every((n) => n === 1),
        `${w}×${h} covered once`,
    );
}
assert.deepEqual(fitPixels(400, 300, 5e5), { width: 400, height: 300 });
const fit = fitPixels(1290, 2796, 5e5);
assert.ok(fit.width * fit.height <= 5e5 && Math.abs(fit.width / fit.height - 1290 / 2796) < 0.01);
console.log('upscale ok');
