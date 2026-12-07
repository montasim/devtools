/**
 * Encode & decode tools (Base64, URL, HTML entities, Unicode, Fancy text, Leet text, Text art):
 * pure functions that turn input into code, cards or lists for the shared result views.
 * The style tables come from the old tools unchanged. Emoji data is loaded by its view, on demand.
 */
import { autoDecodeArt } from './art-decode';
import { ART_CATEGORIES, ART_STYLES } from './art-styles';
import { autoDecodeFancy } from './fancy-decode';
import { categorize, describeStyle, extractCharMap, FANCY_CATEGORIES } from './fancy-info';
import { STYLE_DEFS } from './fancy-styles';
import {
    ALL_LEVELS,
    autoDecode as autoDecodeLeet,
    getCategories,
    leetEncode,
    upsideDownEncode,
} from './leet';
import {
    detectMimeFromBase64,
    extractDataUrlParts,
    getMediaCategory,
    type MediaCategory,
} from './mime';

export { ENTITY_MODES, type EntityMode, htmlDecode, htmlEncode } from './html-entities';
export {
    ALL_CATEGORIES as UNICODE_CATEGORIES,
    describeChar,
    type UnicodeEntry,
    searchUnicode,
} from './unicode-data';
export type { MediaCategory };

// ---------- Cards: one named result each (generators, charts, style lists) ----------
export interface Card {
    id: string;
    name: string;
    /** The filter group ("Mathematical", "ASCII Banner"…). */
    group: string;
    description?: string;
    /** What Copy copies, and what is shown (unless `chart`). */
    text: string;
    /** Character chart (a → 4) instead of text. */
    chart?: [string, string][];
    /** Text art: keep spacing, smaller monospace. */
    art?: boolean;
}

const matches = (c: Card, q: string) =>
    !q ||
    [c.name, c.group, c.description ?? ''].some((s) => s.toLowerCase().includes(q.toLowerCase()));
const inGroup = (c: Card, group: string) => group === 'all' || c.group === group;

// ---------- Fancy text ----------
export const FANCY_GROUPS: readonly string[] = FANCY_CATEGORIES;
export function fancyCards(text: string, group = 'all'): Card[] {
    return STYLE_DEFS.map((s) => ({
        id: s.id,
        name: s.name,
        group: categorize(s.id),
        text: s.transform(text),
    })).filter((c) => inGroup(c, group));
}
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789';
/** Every style's character chart, filtered by the search text and group. */
export function fancyChart(query: string, group = 'all'): Card[] {
    return STYLE_DEFS.map((s) => {
        const map = extractCharMap(s.id);
        // Reference previews must agree on the server and in the browser.
        let seed = 1;
        const random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 2 ** 32;
        };
        return {
            id: s.id,
            name: s.name,
            group: categorize(s.id),
            description: describeStyle(s.id),
            text: s.transform(ALPHABET, random),
            chart: map ? [...map.entries()] : undefined,
        };
    }).filter((c) => inGroup(c, group) && matches(c, query));
}
export function decodeFancy(text: string) {
    const r = autoDecodeFancy(text);
    return {
        text: r.decoded,
        found: r.confidence > 0 ? r.styleName : null,
        confidence: r.confidence,
    };
}

// ---------- Leet text ----------
export const LEET_GROUPS: readonly string[] = getCategories();
const leetText = (text: string, l: (typeof ALL_LEVELS)[number]) =>
    l.isUpsideDown ? upsideDownEncode(text) : leetEncode(text, l);
export function leetCards(text: string, group = 'all'): Card[] {
    return ALL_LEVELS.map((l) => ({
        id: l.id,
        name: l.name,
        group: l.category,
        description: l.description,
        text: leetText(text, l),
    })).filter((c) => inGroup(c, group));
}
export function leetChart(query: string, group = 'all'): Card[] {
    return ALL_LEVELS.map((l) => ({
        id: l.id,
        name: l.name,
        group: l.category,
        description: l.isUpsideDown
            ? 'Uses Unicode upside-down characters with text reversal.'
            : l.description,
        text: leetText('Hello world', l),
        chart: l.isUpsideDown
            ? undefined
            : (Object.entries(l.encodeMap).sort(([a], [b]) => a.localeCompare(b)) as [
                  string,
                  string,
              ][]),
    })).filter((c) => inGroup(c, group) && matches(c, query));
}
export function decodeLeet(text: string) {
    const r = autoDecodeLeet(text);
    return {
        text: r.decoded,
        found: r.confidence > 0 ? r.levelName : null,
        confidence: r.confidence,
    };
}

// ---------- Text art ----------
export const ART_GROUPS: readonly string[] = ART_CATEGORIES;
export function artCards(text: string, group = 'all'): Card[] {
    return ART_STYLES.map((s) => ({
        id: s.id,
        name: s.name,
        group: s.category,
        description: s.description,
        text: s.generate(text),
        art: true,
    })).filter((c) => inGroup(c, group));
}
/** Every art style previewed on “Hello”, filtered by the search text and group. */
export const artStyles = (query: string, group = 'all'): Card[] =>
    artCards('Hello', group).filter((c) => matches(c, query));
export function decodeArt(text: string) {
    const r = autoDecodeArt(text);
    return { text: r.decoded, found: r.confidence > 0 ? r.method : null, confidence: r.confidence };
}

// ---------- URL ----------
export type UrlMode = 'component' | 'uri';
/** Encode for a query value (encodeURIComponent) or a whole address (encodeURI, keeps : / ? & =). */
export const urlEncode = (text: string, mode: UrlMode = 'component') =>
    mode === 'uri' ? encodeURI(text) : encodeURIComponent(text);
export function urlDecode(text: string): string {
    try {
        return decodeURIComponent(text);
    } catch {
        throw new Error(
            'This has a broken %-code (a % must be followed by two hex digits, like %20).',
        );
    }
}

// ---------- Base64 ----------
const toBinary = (bytes: Uint8Array) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return s;
};
/** Text (UTF-8) → Base64; URL-safe uses - and _ and drops the = padding. */
export function base64Encode(text: string, urlSafe = false): string {
    const b64 = btoa(toBinary(new TextEncoder().encode(text)));
    return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}
/** Base64 (standard, URL-safe or a data: URL; spaces ignored) → bytes. */
export function base64Bytes(input: string): Uint8Array {
    let s = input
        .trim()
        .replace(/^data:[^,]*;base64,/, '')
        .replace(/\s/g, '')
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    if (/[^A-Za-z0-9+/=]/.test(s))
        throw new Error(
            'This isn’t Base64: it may only use A–Z, a–z, 0–9, +, / (or - and _) and = at the end.',
        );
    s = s.replace(/=+$/, '');
    if (s.length % 4 === 1)
        throw new Error('This Base64 is cut short (one character too many or too few).');
    s += '='.repeat((4 - (s.length % 4)) % 4);
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}
/** Base64 → text (UTF-8). Throws when the bytes aren't text (use To file instead). */
export function base64Decode(input: string): string {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(base64Bytes(input));
    } catch (e) {
        if (e instanceof TypeError)
            throw new Error(
                'This decodes to a file, not text — use “To file” to preview and download it.',
            );
        throw e;
    }
}

export interface MediaInfo {
    mime: string;
    extension: string;
    category: MediaCategory;
    bytes: number;
    /** data: URL for the preview and download. */
    dataUrl: string;
    /** The Base64 alone (no data: prefix). */
    base64: string;
}
/** What a Base64 string or data: URL holds: type (declared or sniffed from the first bytes) and size. */
export function mediaInfo(input: string): MediaInfo {
    const bytes = base64Bytes(input);
    const parts = extractDataUrlParts(input.trim().replace(/\s/g, ''));
    const base64 =
        parts?.base64 ?? input.trim().replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const { mime, extension } = detectMimeFromBase64(
        parts ? `data:${parts.mime};base64,${parts.base64}` : base64,
    );
    return {
        mime,
        extension,
        category: getMediaCategory(mime),
        bytes: bytes.length,
        dataUrl: `data:${mime};base64,${base64}`,
        base64,
    };
}

/** Emoji categories (kept here so the options bar doesn't load the emoji data). */
export const EMOJI_CATEGORIES = [
    'Smileys & Emotion',
    'People & Body',
    'Animals & Nature',
    'Food & Drink',
    'Travel & Places',
    'Activities',
    'Objects',
    'Symbols',
    'Flags',
] as const;

/** Emoji skin tones (the modifier characters themselves live with the emoji data). */
export const SKIN_TONE_CHOICES = [
    { value: 'default', label: '✋', title: 'Default' },
    { value: 'light', label: '✋🏻', title: 'Light' },
    { value: 'medium_light', label: '✋🏼', title: 'Medium-light' },
    { value: 'medium', label: '✋🏽', title: 'Medium' },
    { value: 'medium_dark', label: '✋🏾', title: 'Medium-dark' },
    { value: 'dark', label: '✋🏿', title: 'Dark' },
] as const;
