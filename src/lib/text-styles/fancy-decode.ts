import { STYLE_DEFS } from '@/lib/text-styles/fancy-styles';
export interface DecodeResult {
    decoded: string;
    styleId: string;
    styleName: string;
    confidence: number;
}
const COMBINING_RANGES: Array<[number, number]> = [
    [0x0300, 0x036f],
    [0x1ab0, 0x1aff],
    [0x20d0, 0x20ff],
    [0xfe20, 0xfe2f],
    [0x20e3, 0x20e3],
    [0x20dd, 0x20dd],
    [0x20de, 0x20de],
    [0x20d1, 0x20d1],
    [0x20ee, 0x20ee],
    [0x20ef, 0x20ef],
    [0x20db, 0x20dc],
];
function isCombiningMark(cp: number): boolean {
    return COMBINING_RANGES.some(([start, end]) => cp >= start && cp <= end);
}
function stripCombining(text: string): string {
    let out = '';
    for (const ch of text) {
        if (!isCombiningMark(ch.codePointAt(0) ?? 0)) {
            out += ch;
        }
    }
    return out;
}
function extractForwardMap(styleId: string): Map<string, string> | null {
    const style = STYLE_DEFS.find((s) => s.id === styleId);
    if (!style) return null;
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const digits = '0123456789';
    const forward = new Map<string, string>();
    for (const char of lower + upper + digits) {
        const encoded = style.transform(char).replace(/[\u169B\u169C]/g, '');
        if (encoded && encoded !== char) forward.set(char, encoded);
    }
    if (forward.size === 0) return null;
    return forward;
}
const COMMON = 'etaoinshrdlcumwfgypbvkjxqzETAOINSHRDLCUMWFGYPBVKJXQZ0123456789';
function reverseForwardMap(forward: Map<string, string>): Map<string, string> {
    const rev = new Map<string, string>();
    for (const [src, dst] of [...forward].sort(([a], [b]) => COMMON.indexOf(a) - COMMON.indexOf(b)))
        if (!rev.has(dst)) rev.set(dst, src);
    return rev;
}
const reverseMaps = new Map<string, Map<string, string>>();
function getReverseMap(styleId: string): Map<string, string> | null {
    if (!reverseMaps.has(styleId)) {
        const forward = extractForwardMap(styleId);
        if (!forward) {
            reverseMaps.set(styleId, new Map());
        } else {
            reverseMaps.set(styleId, reverseForwardMap(forward));
        }
    }
    const map = reverseMaps.get(styleId);
    return map?.size ? map : null;
}
const COMBINING_STYLES = new Set([
    'strikethrough',
    'strikethrough-caps',
    'underline',
    'underline-caps',
    'zalgo',
    'zalgo-light',
    'zalgo-heavy',
    'overline',
    'enclosing-circle',
    'enclosing-square',
    'ring-above',
    'caron',
    'breve',
    'long-stroke',
    'arrow-above',
    'keycap',
    'three-dots',
    'four-dots',
    'bridge-above',
    'double-breve',
    'equals-below',
    'left-arrow-below',
    'right-arrow-below',
    'wavy',
    'dotted',
    'double-underline',
    'crossed-bold',
    'bold-underline',
    'bold-wavy',
    'italic-strikethrough',
    'bold-overline',
    'script-underline',
    'fraktur-strikethrough',
    'sans-bold-strikethrough',
    'sans-bold-underline',
    'monospace-strikethrough',
    'double-struck-underline',
    'bold-italic-underline',
    'sans-italic-underline',
    'fullwidth-strikethrough',
]);
const SKIP_STYLES = new Set([
    'morse',
    'nato',
    'clap',
    'clap-caps',
    'binary',
    'hex',
    'uwu',
    'spaced-out',
    'spaced-caps',
    'spongemock',
    'leet',
    'regional-indicator',
    'aesthetic',
    'alternating-upper',
    'title-case',
]);
function decodeWithMap(text: string, map: Map<string, string>): string {
    const chars = Array.from(text);
    const longest = Math.max(1, ...[...map.keys()].map((key) => Array.from(key).length));
    let out = '';
    for (let at = 0; at < chars.length;) {
        let size = Math.min(longest, chars.length - at);
        while (size > 1 && !map.has(chars.slice(at, at + size).join(''))) size--;
        const piece = chars.slice(at, at + size).join('');
        out += map.get(piece) ?? piece;
        at += size;
    }
    return out;
}

const BRAILLE_NUMBER = /\u283C([\u281A\u2801\u2803\u2809\u2819\u2811\u280B\u281B\u2813\u280A]+)/g;
const BRAILLE_DIGIT = '\u281A\u2801\u2803\u2809\u2819\u2811\u280B\u281B\u2813\u280A';
const withoutMarks = (text: string) =>
    text
        .replace(/[\u169B\u169C\u200B]/g, '')
        .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, (flag) =>
            String.fromCharCode(97 + (flag.codePointAt(0) ?? 0) - 0x1f1e6),
        )
        .replace(BRAILLE_NUMBER, (_, cells: string) =>
            [...cells].map((cell) => BRAILLE_DIGIT.indexOf(cell)).join(''),
        );
function reverseString(text: string): string {
    return Array.from(text).reverse().join('');
}
function rot13Decode(text: string): string {
    return text.replace(/[a-zA-Z]/g, (ch) => {
        const base = ch <= 'Z' ? 65 : 97;
        return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
    });
}
const UPSIDE_DOWN_REVERSE: Record<string, string> = {
    '\u0250': 'a',
    q: 'b',
    '\u0254': 'c',
    p: 'd',
    '\u01DD': 'e',
    '\u025F': 'f',
    '\u0253': 'g',
    '\u0265': 'h',
    '\u0131': 'i',
    '\u027E': 'j',
    '\u029E': 'k',
    '\u026F': 'm',
    u: 'n',
    d: 'p',
    b: 'q',
    '\u0279': 'r',
    '\u0287': 't',
    '\u028C': 'v',
    '\u028D': 'w',
    '\u028E': 'y',
    '\u2200': 'A',
    '\u15FA': 'B',
    '\u0186': 'C',
    '\u15E1': 'D',
    '\u018E': 'E',
    '\u2132': 'F',
    '\u2141': 'G',
    '\u017F': 'J',
    '\u22CA': 'K',
    '\u2142': 'L',
    '\u0500': 'P',
    '\u038C': 'Q',
    '\u1D1A': 'R',
    '\u22A5': 'T',
    '\u2229': 'U',
    '\u039B': 'V',
    '\u2144': 'Y',
    '\u00BF': '?',
    '\u00A1': '!',
    '\u02D9': '.',
    '\u061B': ';',
    '\u214B': '&',
    '\u201E': '"',
    '\u203E': '_',
};
function decodeUpsideDown(text: string): string {
    const chars = Array.from(text);
    chars.reverse();
    let out = '';
    for (const ch of chars) {
        out += UPSIDE_DOWN_REVERSE[ch] ?? ch;
    }
    return out;
}
const UNSTYLED_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const unstyled = (char: string) =>
    UNSTYLED_SCRIPT.test(char) || /^[A-Za-z]\p{M}+$/u.test(char.normalize('NFD'));
export const plainEnough = (text: string) =>
    [...text].every((char) => /[\x20-\x7e]/.test(char) || unstyled(char));
function scoreDecoded(decoded: string, original: string): number {
    if (decoded === original) return 0;
    const counted = [...decoded.replace(/[\s\p{P}\d]/gu, '')].filter((char) => !unstyled(char));
    if (counted.length === 0) return 0;
    const asciiLetters = counted.filter((char) => /[a-zA-Z]/.test(char)).length;
    return asciiLetters / counted.length;
}
export function autoDecodeFancy(original: string): DecodeResult {
    const text = withoutMarks(original);
    if (text !== original && plainEnough(text))
        return { decoded: text, styleId: 'marks', styleName: 'Marked letters', confidence: 1 };
    let best: DecodeResult = {
        decoded: text,
        styleId: 'none',
        styleName: 'Unknown',
        confidence: 0,
    };
    const stripped = stripCombining(text);
    if (stripped !== text && stripped.length < text.length) {
        const ratio = stripped.length / text.length;
        if (ratio < 0.8) {
            const confidence = 1 - ratio;
            best = {
                decoded: stripped,
                styleId: 'combining-strip',
                styleName: 'Decorative (marks stripped)',
                confidence,
            };
        }
    }
    for (const style of STYLE_DEFS) {
        if (COMBINING_STYLES.has(style.id)) continue;
        if (SKIP_STYLES.has(style.id)) continue;
        const revMap = getReverseMap(style.id);
        if (!revMap) continue;
        const decoded = decodeWithMap(text, revMap);
        if (decoded === text) continue;
        const confidence = scoreDecoded(decoded, text);
        if (confidence > best.confidence) {
            best = { decoded, styleId: style.id, styleName: style.name, confidence };
        }
    }
    const upsideDecoded = decodeUpsideDown(text);
    if (upsideDecoded !== text) {
        const confidence = scoreDecoded(upsideDecoded, text);
        if (confidence > best.confidence) {
            best = {
                decoded: upsideDecoded,
                styleId: 'upside-down',
                styleName: 'Upside Down',
                confidence,
            };
        }
    }
    const reversed = reverseString(text);
    if (reversed !== text) {
        const confidence = scoreDecoded(reversed, text);
        if (confidence > best.confidence) {
            best = { decoded: reversed, styleId: 'reverse', styleName: 'Reverse', confidence };
        }
    }
    const rot13 = rot13Decode(text);
    if (rot13 !== text) {
        const confidence = scoreDecoded(rot13, text);
        if (confidence > best.confidence) {
            best = { decoded: rot13, styleId: 'rot13', styleName: 'ROT13', confidence };
        }
    }
    return best;
}
