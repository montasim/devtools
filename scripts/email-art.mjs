// Draws the animated header for DevTools emails and writes it as a GIF (the one animated format
// email apps play: Gmail, Apple Mail, Outlook on the web; desktop Outlook shows the first frame,
// so frame 0 is the finished picture). No dependencies.
//
// Run from apps/tanstack:  node scripts/email-art.mjs   →  public/email/share.gif
import { mkdirSync, writeFileSync } from 'node:fs';

const W = 480; // drawn size in CSS pixels; the file is SCALE× for sharp screens
const H = 150;
const SCALE = 2;
const SS = 4; // supersamples per axis, for smooth edges

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const C = {
    white: hex('#ffffff'),
    tint: hex('#eef7f1'),
    brand: hex('#21804f'),
    brandLight: hex('#2f9e66'),
    line: hex('#e2e8f0'),
    track: hex('#cbd5e1'),
    muted: hex('#94a3b8'),
    amber: hex('#d97706'),
    violet: hex('#7c3aed'),
};

// ---------- palette: every colour, and blends between each pair, so smooth edges survive ----------
const keys = Object.values(C);
const palette = [];
const add = (c) => palette.length < 256 && palette.push(c.map(Math.round));
keys.forEach(add);
for (let i = 0; i < keys.length; i++)
    for (let j = i + 1; j < keys.length; j++)
        for (const t of [0.2, 0.4, 0.6, 0.8]) add(keys[i].map((v, k) => v + (keys[j][k] - v) * t));
const nearest = new Map();
function index(r, g, b) {
    const key = (r << 16) | (g << 8) | b;
    let hit = nearest.get(key);
    if (hit !== undefined) return hit;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < palette.length; i++) {
        const p = palette[i];
        const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2;
        if (d < bestD) [best, bestD] = [i, d];
    }
    nearest.set(key, best);
    return best;
}

// ---------- drawing: shapes are "is this point inside" tests, filled with coverage ----------
function frame() {
    const px = new Float32Array(W * SCALE * H * SCALE * 3);
    const fill = (test, [x0, y0, x1, y1], color, alpha = 1) => {
        const X0 = Math.max(0, Math.floor(x0 * SCALE));
        const Y0 = Math.max(0, Math.floor(y0 * SCALE));
        const X1 = Math.min(W * SCALE, Math.ceil(x1 * SCALE));
        const Y1 = Math.min(H * SCALE, Math.ceil(y1 * SCALE));
        for (let y = Y0; y < Y1; y++)
            for (let x = X0; x < X1; x++) {
                let n = 0;
                for (let sy = 0; sy < SS; sy++)
                    for (let sx = 0; sx < SS; sx++)
                        if (test((x + (sx + 0.5) / SS) / SCALE, (y + (sy + 0.5) / SS) / SCALE)) n++;
                if (!n) continue;
                const a = (n / (SS * SS)) * alpha;
                const o = (y * W * SCALE + x) * 3;
                for (let k = 0; k < 3; k++) px[o + k] += (color[k] - px[o + k]) * a;
            }
    };
    const rrect = (x, y, w, h, r, color, alpha) =>
        fill(
            (px_, py) => {
                const dx = Math.max(x + r - px_, 0, px_ - (x + w - r));
                const dy = Math.max(y + r - py, 0, py - (y + h - r));
                return (
                    px_ >= x && px_ <= x + w && py >= y && py <= y + h && dx * dx + dy * dy <= r * r
                );
            },
            [x, y, x + w, y + h],
            color,
            alpha,
        );
    const circle = (cx, cy, r, color, alpha) =>
        fill(
            (a, b) => (a - cx) ** 2 + (b - cy) ** 2 <= r * r,
            [cx - r, cy - r, cx + r, cy + r],
            color,
            alpha,
        );
    // A thick line with round ends
    const seg = (ax, ay, bx, by, w, color, alpha) => {
        const L2 = (bx - ax) ** 2 + (by - ay) ** 2;
        fill(
            (x, y) => {
                const t = Math.max(
                    0,
                    Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2),
                );
                return (
                    (x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2 <= (w / 2) ** 2
                );
            },
            [
                Math.min(ax, bx) - w,
                Math.min(ay, by) - w,
                Math.max(ax, bx) + w,
                Math.max(ay, by) + w,
            ],
            color,
            alpha,
        );
    };
    // start white
    for (let i = 0; i < px.length; i += 3) [px[i], px[i + 1], px[i + 2]] = C.white;
    return { px, rrect, circle, seg };
}

// ---------- the picture at a moment: what's visible and how far things have moved ----------
const LINES = [
    { y: 50, key: 30, val: 70, kc: C.violet, vc: C.track },
    { y: 66, key: 22, val: 84, kc: C.violet, vc: C.amber },
    { y: 82, key: 34, val: 48, kc: C.violet, vc: C.brandLight },
    { y: 98, key: 26, val: 66, kc: C.violet, vc: C.track },
];
function draw({ lines = 4, check = 1, dots = [], cursor = true }) {
    const f = frame();
    f.rrect(0, 0, W, H, 16, C.tint);
    // The logo: a green tile with ">_"
    f.rrect(48, 43, 64, 64, 16, C.brand);
    f.seg(66, 62, 79, 75, 6, C.white);
    f.seg(79, 75, 66, 88, 6, C.white);
    if (cursor) f.seg(86, 88, 96, 88, 6, C.white);
    // The dashed track, and the dots travelling along it
    for (let x = 132; x < 288; x += 12) f.seg(x, 75, x + 5, 75, 2, C.track);
    for (const t of dots) {
        if (t < 0 || t > 1) continue;
        const fade = Math.min(1, t * 6, (1 - t) * 6);
        f.circle(132 + t * 156, 75, 5, C.brandLight, fade);
    }
    // The result card and its code lines
    f.rrect(299, 27, 142, 96, 13, C.line);
    f.rrect(300, 28, 140, 94, 12, C.white);
    LINES.forEach((l, i) => {
        const a = Math.max(0, Math.min(1, lines - i));
        if (!a) return;
        f.rrect(316, l.y - 3, l.key * a, 6, 3, l.kc);
        if (a > 0.4) f.rrect(316 + l.key + 6, l.y - 3, (l.val * (a - 0.4)) / 0.6, 6, 3, l.vc);
    });
    // The check, popping in (scale over 1 overshoots a little)
    if (check > 0) {
        const r = 13 * check;
        f.circle(436, 30, r + 2, C.white);
        f.circle(436, 30, r, C.brand);
        if (check > 0.6) {
            f.seg(430, 30, 434.5, 34.5, 3.4 * check, C.white);
            f.seg(434.5, 34.5, 442.5, 25.5, 3.4 * check, C.white);
        }
    }
    return f.px;
}

// ---------- timeline: frame 0 is the finished picture (held), then it plays out again ----------
const frames = [];
frames.push({ px: draw({}), delay: 160 });
const N = 30;
for (let i = 0; i < N; i++) {
    const t = i / (N - 1); // 0 → 1 over the run
    frames.push({
        px: draw({
            dots: [t * 2.2 - 0.1, t * 2.2 - 0.45, t * 2.2 - 0.8],
            lines: Math.max(0, (t - 0.38) / 0.12),
            check:
                t < 0.86
                    ? 0
                    : [0.55, 1.15, 1.05, 1, 1][Math.min(4, Math.round((t - 0.86) / 0.035))],
            cursor: Math.floor(i / 5) % 2 === 0,
        }),
        delay: i === N - 1 ? 120 : 6,
    });
}

// ---------- GIF writer (89a, global palette, looping) ----------
function lzw(indices, minCode) {
    const clear = 1 << minCode;
    const eoi = clear + 1;
    let size = minCode + 1;
    let next = eoi + 1;
    let dict = new Map();
    const out = [];
    let cur = 0;
    let bits = 0;
    const emit = (code) => {
        cur |= code << bits;
        bits += size;
        while (bits >= 8) {
            out.push(cur & 255);
            cur >>= 8;
            bits -= 8;
        }
    };
    emit(clear);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
        const k = indices[i];
        const key = prefix * 256 + k;
        const hit = dict.get(key);
        if (hit !== undefined) {
            prefix = hit;
            continue;
        }
        emit(prefix);
        if (next < 4096) {
            dict.set(key, next++);
            if (next > 1 << size && size < 12) size++;
        } else {
            emit(clear);
            dict = new Map();
            size = minCode + 1;
            next = eoi + 1;
        }
        prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (bits > 0) out.push(cur & 255);
    return out;
}

const fw = W * SCALE;
const fh = H * SCALE;
const bytes = [];
const u16 = (n) => bytes.push(n & 255, (n >> 8) & 255);
bytes.push(...Buffer.from('GIF89a'));
u16(fw);
u16(fh);
bytes.push(0xf7, 0, 0); // global table of 256
for (let i = 0; i < 256; i++) bytes.push(...(palette[i] ?? [0, 0, 0]));
bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0); // loop forever
for (const { px, delay } of frames) {
    bytes.push(0x21, 0xf9, 4, 0);
    u16(delay);
    bytes.push(0, 0);
    bytes.push(0x2c);
    u16(0);
    u16(0);
    u16(fw);
    u16(fh);
    bytes.push(0);
    const idx = new Uint8Array(fw * fh);
    for (let i = 0; i < idx.length; i++)
        idx[i] = index(Math.round(px[i * 3]), Math.round(px[i * 3 + 1]), Math.round(px[i * 3 + 2]));
    bytes.push(8);
    const data = lzw(idx, 8);
    for (let i = 0; i < data.length; i += 255) {
        const chunk = data.slice(i, i + 255);
        bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0);
}
bytes.push(0x3b);

mkdirSync('public/email', { recursive: true });
writeFileSync('public/email/share.gif', Buffer.from(bytes));
console.log(
    `public/email/share.gif: ${frames.length} frames, ${(bytes.length / 1024).toFixed(1)} KB`,
);
