import {
    colorFromHex,
    colorFromHsl,
    colorFromOklch,
    colorFromRgb,
    formatHex,
    formatHsl,
    formatOklch,
    formatRgb,
    type ColorState,
} from '@legacy/color/utils/color-operations';

/**
 * Reading a color the way CSS writes it: #rgb, #rrggbb, #rrggbbaa, rgb()/rgba(), hsl()/hsla() and
 * oklch(), with commas or spaces and an optional alpha. Null when it isn't one of those.
 */
export function parseColor(input: string): ColorState | null {
    const s = input.trim().toLowerCase();
    let m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
    if (m) {
        let h = m[1];
        if (h.length <= 4) h = [...h].map((c) => c + c).join('');
        const alpha = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
        return { ...colorFromHex(`#${h.slice(0, 6)}`), alpha: round(alpha) };
    }
    const nums = (body: string) =>
        body
            .replace(/[,/]/g, ' ')
            .trim()
            .split(/\s+/)
            .map((p) =>
                p.endsWith('%')
                    ? { v: parseFloat(p), pct: true }
                    : { v: parseFloat(p), pct: false },
            );
    m = /^rgba?\((.+)\)$/.exec(s);
    if (m) {
        const [r, g, b, a] = nums(m[1]);
        if (![r, g, b].every((x) => x && Number.isFinite(x.v))) return null;
        const ch = (x: { v: number; pct: boolean }) =>
            clamp(x.pct ? (x.v / 100) * 255 : x.v, 0, 255);
        return colorFromRgb(
            { r: Math.round(ch(r)), g: Math.round(ch(g)), b: Math.round(ch(b)) },
            alphaOf(a),
        );
    }
    m = /^hsla?\((.+)\)$/.exec(s);
    if (m) {
        const [h, sat, l, a] = nums(m[1].replace(/deg/g, ''));
        if (![h, sat, l].every((x) => x && Number.isFinite(x.v))) return null;
        return colorFromHsl(
            { h: ((h.v % 360) + 360) % 360, s: clamp(sat.v, 0, 100), l: clamp(l.v, 0, 100) },
            alphaOf(a),
        );
    }
    m = /^oklch\((.+)\)$/.exec(s);
    if (m) {
        const [l, c, h, a] = nums(m[1].replace(/deg/g, ''));
        if (![l, c, h].every((x) => x && Number.isFinite(x.v))) return null;
        return colorFromOklch({ l: l.pct ? l.v / 100 : l.v, c: c.v, h: h.v }, alphaOf(a));
    }
    m = /^hsva?\((.+)\)$/.exec(s);
    if (m) {
        const [h, sat, value, a] = nums(m[1].replace(/deg/g, ''));
        if (![h, sat, value].every((x) => x && Number.isFinite(x.v))) return null;
        const v = clamp(value.v / 100, 0, 1);
        const sv = clamp(sat.v / 100, 0, 1);
        const l = v * (1 - sv / 2);
        const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
        return colorFromHsl({ h: ((h.v % 360) + 360) % 360, s: sl * 100, l: l * 100 }, alphaOf(a));
    }
    return null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number) => Math.round(v * 100) / 100;
const alphaOf = (a?: { v: number; pct: boolean }) =>
    a && Number.isFinite(a.v) ? round(clamp(a.pct ? a.v / 100 : a.v, 0, 1)) : 1;

/** Relative luminance (WCAG). */
function luminance({ r, g, b }: ColorState['rgb']): number {
    const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast ratio against white or black, with the WCAG level it reaches for normal text. */
export function contrast(color: ColorState, against: 'white' | 'black'): string {
    const l = luminance(color.rgb);
    const ratio = against === 'white' ? 1.05 / (l + 0.05) : (l + 0.05) / 0.05;
    const level =
        ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large text only' : 'fails';
    return `${ratio.toFixed(2)} : 1 · ${level}`;
}

/** Every way to write the color. */
export const formats = (c: ColorState) => ({
    hex: formatHex(c),
    rgb: formatRgb(c),
    hsl: formatHsl(c),
    oklch: formatOklch(c),
});

export function formatHsv(c: ColorState) {
    const channels = [c.rgb.r, c.rgb.g, c.rgb.b].map((value) => value / 255);
    const hi = Math.max(...channels);
    const lo = Math.min(...channels);
    const saturation = hi ? (hi - lo) / hi : 0;
    return (
        'hsv(' +
        [round(c.hsl.h), round(saturation * 100) + '%', round(hi * 100) + '%'].join(', ') +
        (c.alpha < 1 ? ' / ' + c.alpha : '') +
        ')'
    );
}
