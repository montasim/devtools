import {
    type AsciiCategory,
    type AsciiEntry,
    CATEGORY_META as ASCII_META,
    getAllEntries,
} from '@legacy/ascii-table/utils/ascii-data';
import {
    CATEGORY_META as CONTENT_META,
    CONTENT_TYPES,
    type ContentCategory,
} from '@legacy/content-type/utils/content-type-data';
import {
    CATEGORY_META as STATUS_META,
    HTTP_STATUS_CODES,
    type StatusCodeCategory,
} from '@legacy/http-status/utils/http-status-data';
import {
    CATEGORY_META as MIME_META,
    MIME_TYPES,
    type MimeCategory,
} from '@legacy/mime-type/utils/mime-type-data';

/*
 * The reference lists and how their searches match (`query` lowercased, `raw` as typed): shared by
 * the reference pages and their REST API (src/features/api/reference-endpoints.ts).
 */

export { STATUS_META, MIME_META, CONTENT_META, ASCII_META };
export const STATUS_CATEGORIES = Object.keys(STATUS_META) as StatusCodeCategory[];
export const MIME_CATEGORIES = Object.keys(MIME_META) as MimeCategory[];
export const CONTENT_CATEGORIES = Object.keys(CONTENT_META) as ContentCategory[];
export const ASCII_CATEGORIES = Object.keys(ASCII_META) as AsciiCategory[];

// ---------- HTTP status codes ----------

export const STATUSES = HTTP_STATUS_CODES;
export type Status = (typeof STATUSES)[number];
/** "4", "40", "404" find codes starting so; anything else searches phrases and descriptions. */
export const statusMatches = (s: Status, q: string) =>
    /^\d{1,3}$/.test(q)
        ? String(s.code).startsWith(q)
        : `${s.phrase} ${s.description}`.toLowerCase().includes(q);

// ---------- MIME types ----------

// The data lists a few types twice (under two categories): the position keeps rows apart
export const MIMES = MIME_TYPES.map((m, i) => ({ ...m, key: `${m.mimeType}#${i}` }));
export type Mime = (typeof MIMES)[number];
/** ".webp" or "webp" finds by extension; anything else searches the type. */
export const mimeMatches = (m: Mime, q: string) => {
    const ext = q.startsWith('.') ? q : `.${q}`;
    return m.mimeType.includes(q) || m.extensions.some((e) => e.toLowerCase().startsWith(ext));
};

// ---------- Content types ----------

/** Common ones first. */
export const CONTENTS = CONTENT_TYPES.map((c, i) => ({ ...c, key: `${c.contentType}#${i}` })).sort(
    (a, b) => Number(b.common) - Number(a.common),
);
export type Content = (typeof CONTENTS)[number];
export const contentMatches = (c: Content, q: string) =>
    `${c.contentType} ${c.description} ${c.extensions.join(' ')}`.toLowerCase().includes(q);

// ---------- ASCII ----------

/** 128–159 are the C1 control codes: nothing to draw, so their standard short names. */
const C1 =
    'PAD HOP BPH NBH IND NEL SSA ESA HTS HTJ VTS PLD PLU RI SS2 SS3 DCS PU1 PU2 STS CCH MW SPA EPA SOS SGCI SCI CSI ST OSC PM APC'.split(
        ' ',
    );
/** The data names 128–255 just "Extended 80": give them real names. */
export const ASCII: AsciiEntry[] = getAllEntries().map((e) => {
    const d = e.decimal;
    if (d >= 128 && d < 160)
        return { ...e, name: C1[d - 128], description: `C1 control ${C1[d - 128]}` };
    if (d === 160) return { ...e, name: 'NBSP', description: 'No-break space' };
    if (d === 173) return { ...e, name: 'SHY', description: 'Soft hyphen' };
    if (e.category === 'extended')
        return { ...e, name: e.char, description: `Latin-1 “${e.char}”` };
    return e;
});
export const isControl = (e: AsciiEntry) => e.decimal < 32 || (e.decimal >= 127 && e.decimal < 160);
export const asciiHex = (e: AsciiEntry) => e.hex.toUpperCase().padStart(2, '0');

/**
 * A number (65), hex (0x41, \x41) or the character itself (A, case kept) finds that character;
 * anything else searches names and descriptions.
 */
export function asciiMatches(e: AsciiEntry, query: string, raw: string): boolean {
    if (/^\d{1,3}$/.test(query)) return e.decimal === Number(query);
    const h = /^(?:0x|\\x)([0-9a-f]{1,2})$/.exec(query);
    if (h) return e.decimal === parseInt(h[1], 16);
    if (raw.length === 1) return String.fromCharCode(e.decimal) === raw;
    return `${e.name} ${e.description}`.toLowerCase().includes(query);
}

/** Every way to write a character. */
export function asciiForms(e: AsciiEntry): { label: string; value: string }[] {
    const ch = String.fromCharCode(e.decimal);
    const hex = asciiHex(e);
    return [
        ...(isControl(e) ? [] : [{ label: 'Character', value: ch }]),
        { label: 'Decimal', value: String(e.decimal) },
        { label: 'Hexadecimal', value: `0x${hex}` },
        { label: 'Octal', value: `0o${e.decimal.toString(8).padStart(3, '0')}` },
        { label: 'Binary', value: e.binary },
        { label: 'Unicode', value: `U+${hex.padStart(4, '0')}` },
        { label: 'HTML', value: e.htmlEntity || `&#${e.decimal};` },
        {
            label: 'URL',
            value: encodeURIComponent(ch).length > 1 ? encodeURIComponent(ch) : `%${hex}`,
        },
        { label: 'Escape', value: e.escapeSequence || `\\x${hex}` },
    ];
}
