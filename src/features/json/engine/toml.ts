/**
 * The TOML engine (on `smol-toml`, TOML 1.0; works on the server and in the browser): parse with the
 * line and column of errors and a plain-language hint, format, and convert to and from JSON.
 * Format rewrites the document from its values, so comments are not kept.
 */
import { parse, stringify, TomlError } from 'smol-toml';

import type { ParseError } from './parse';
import { escapeHtml, type Json } from './types';

/** The parsed document: dates stay TOML dates so Format writes them back as dates. */
export type TomlTable = Record<string, unknown>;

export type TomlParseResult =
    | { ok: true; table: TomlTable; value: Json }
    | { ok: false; empty: true }
    | { ok: false; empty: false; error: ParseError };

const HINTS: [RegExp, string][] = [
    [/redefine/, 'Each key and [table] can be defined only once — rename or merge them.'],
    [
        /invalid value/,
        'Values are "text" in quotes, numbers, true / false, dates, [lists] or { inline tables }.',
    ],
    [
        /unterminated|unexpected end/i,
        'Something is not closed — check for a missing quote, ] or }.',
    ],
    [/key/, 'Keys are bare (a-z, 0-9, _ and -) or "quoted", followed by = and a value.'],
];
const DEFAULT_HINT = 'Each line is key = value, a [table] header, or a # comment.';

/** Dates become their ISO text, the way JSON shows them. */
const jsonSafe = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null)) as Json;

/** Parse a TOML document. Never throws. */
export function parseToml(text: string): TomlParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    try {
        const table = parse(text) as TomlTable;
        return { ok: true, table, value: jsonSafe(table) };
    } catch (e) {
        const err = e as TomlError;
        const message = (err.message ?? String(e))
            .split('\n')[0]
            .replace(/^Invalid TOML document: /, '');
        const pretty = message.charAt(0).toUpperCase() + message.slice(1);
        return {
            ok: false,
            empty: false,
            error: {
                line: err instanceof TomlError ? err.line : 1,
                col: err instanceof TomlError ? err.column : 1,
                message: pretty,
                hint: HINTS.find(([re]) => re.test(message))?.[1] ?? DEFAULT_HINT,
            },
        };
    }
}

/** Write the document again, laid out the standard way (comments are not kept). */
export function formatToml(table: TomlTable): string {
    return stringify(table).trim();
}

/** null has no TOML form: how many a JSON value holds (they are left out). */
export function countNulls(v: Json): number {
    if (v === null) return 1;
    if (typeof v !== 'object') return 0;
    return Object.values(v).reduce<number>((n, x) => n + countNulls(x as Json), 0);
}

/** A JSON object as TOML. The top level must be an object; nulls are left out. */
export function jsonToToml(value: Json): string {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        throw new Error(
            'A TOML document is a table of keys: give a JSON object, like { "name": "app" }.',
        );
    return stringify(value).trim();
}

/** Line-safe colouring: comments, [tables], keys, and the value after =. */
export function highlightToml(text: string): string {
    return text
        .split('\n')
        .map((line) => {
            if (/^\s*#/.test(line)) return `<span class="tok-null">${escapeHtml(line)}</span>`;
            if (/^\s*\[/.test(line)) return `<span class="tok-bool">${escapeHtml(line)}</span>`;
            const m = /^(\s*)([^=]+?)(\s*=\s*)(.*)$/.exec(line);
            if (!m) return escapeHtml(line);
            const v = m[4];
            const cls = /^["']/.test(v)
                ? 'tok-str'
                : /^(true|false)\b/.test(v)
                  ? 'tok-bool'
                  : /^[+-]?[\d.]|^(inf|nan)\b/.test(v)
                    ? 'tok-num'
                    : '';
            const val = cls ? `<span class="${cls}">${escapeHtml(v)}</span>` : escapeHtml(v);
            return `${m[1]}<span class="tok-key">${escapeHtml(m[2])}</span>${escapeHtml(m[3])}${val}`;
        })
        .join('\n');
}
