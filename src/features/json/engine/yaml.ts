/**
 * The YAML engine (on the `yaml` library; works on the server and in the browser): parse with exact
 * line/column errors and plain-language hints, format with the chosen indent (comments are kept),
 * convert to and from JSON, and the editor line of every key so Compare can mark differences.
 */
import { Document, isMap, isScalar, isSeq, LineCounter, parseDocument } from 'yaml';

import type { ParseError } from './parse';
import { escapeHtml, type Json } from './types';

export type YamlDocument = Document.Parsed;

export type YamlParseResult =
    | { ok: true; doc: YamlDocument; lines: LineCounter; value: Json }
    | { ok: false; empty: true }
    | { ok: false; empty: false; error: ParseError };

/** What to do about the library's error codes, in plain words. */
const HINTS: Record<string, string> = {
    TAB_AS_INDENT: 'YAML indents with spaces only — replace the tab with spaces.',
    BAD_INDENT: 'Line this up with the other keys at the same level (same number of spaces).',
    DUPLICATE_KEY: 'Each key can appear only once in the same map — rename or remove one.',
    MULTIPLE_DOCS: 'This has more than one document (separated by ---). Keep one, or split them.',
    MISSING_CHAR: 'Something is not closed — check for a missing quote, ] or }.',
    MULTILINE_IMPLICIT_KEY: 'A key must fit on one line — add the missing “: ” or quote the text.',
    BLOCK_AS_IMPLICIT_KEY: 'A value with “: ” in it needs quotes: key: "value: more".',
    UNEXPECTED_TOKEN: 'Check this line for a stray character — quote values that contain : or #.',
    BAD_SCALAR_START: 'Quote values that start with a special character (@, `, %, | or >).',
    ALIAS_PROPS: 'An alias (*name) cannot have its own tag or anchor.',
    BAD_ALIAS: 'This alias points to an anchor (&name) that is not defined earlier.',
};
/** Library messages that read like code are replaced with plain words. */
const MESSAGES: Record<string, string> = {
    MULTIPLE_DOCS: 'There is more than one YAML document here',
    BLOCK_AS_IMPLICIT_KEY: 'A value contains “: ” without quotes',
};
const DEFAULT_HINT = 'Check the indentation and the “key: value” spacing on this line.';

/** Values YAML has but JSON doesn't (dates, undefined…) become their JSON form. */
const jsonSafe = (v: unknown): Json => JSON.parse(JSON.stringify(v ?? null)) as Json;

/** Parse one YAML document. Never throws: errors come back with line, column and a hint. */
export function parseYaml(text: string): YamlParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    const lines = new LineCounter();
    const doc = parseDocument(text, { lineCounter: lines, prettyErrors: true, uniqueKeys: true });
    const err = doc.errors[0];
    if (err) {
        const pos = err.linePos?.[0] ?? { line: 1, col: 1 };
        const message =
            MESSAGES[err.code] ??
            err.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, '');
        return {
            ok: false,
            empty: false,
            error: { line: pos.line, col: pos.col, message, hint: HINTS[err.code] ?? DEFAULT_HINT },
        };
    }
    try {
        return { ok: true, doc, lines, value: jsonSafe(doc.toJS({ maxAliasCount: 100 })) };
    } catch (e) {
        return {
            ok: false,
            empty: false,
            error: {
                line: 1,
                col: 1,
                message: (e as Error).message,
                hint: 'Check anchors (&) and aliases (*) for loops.',
            },
        };
    }
}

/** YAML indents with spaces only, so "tab" means 2. */
const spaces = (indent: number | 'tab') => (indent === 'tab' ? 2 : indent);

/** Re-indent the document (comments and key order are kept). */
export function formatYaml(doc: YamlDocument, indent: number | 'tab' = 2): string {
    return doc.toString({ indent: spaces(indent), lineWidth: 0 }).trimEnd();
}

/** Any JSON value as YAML. */
export function jsonToYaml(value: Json, indent: number | 'tab' = 2): string {
    return new Document(value).toString({ indent: spaces(indent), lineWidth: 0 }).trimEnd();
}

/** The editor line of every path (`$.limits.users`, `$.regions[2]`), matching the JSON diff's paths. */
export function yamlPathLines(doc: YamlDocument, lines: LineCounter): Map<string, number> {
    const out = new Map<string, number>();
    const lineAt = (offset: number | undefined) =>
        offset == null ? null : lines.linePos(offset).line;
    const walk = (node: unknown, path: string) => {
        if (isMap(node)) {
            for (const pair of node.items) {
                const key = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
                const p = `${path}.${key}`;
                const line = lineAt(isScalar(pair.key) ? pair.key.range?.[0] : undefined);
                if (line) out.set(p, line);
                walk(pair.value, p);
            }
        } else if (isSeq(node)) {
            node.items.forEach((item, i) => {
                const p = `${path}[${i}]`;
                const line = lineAt(
                    (item as { range?: [number, number, number] } | null)?.range?.[0],
                );
                if (line) out.set(p, line);
                walk(item, p);
            });
        }
    };
    walk(doc.contents, '$');
    return out;
}

// ---------- Colouring (line-safe: no span crosses a line break) ----------
const VALUE = /^(\s*)(.*?)(\s*)$/;

function colourValue(raw: string): string {
    const [, lead, v, trail] = raw.match(VALUE) ?? ['', '', raw, ''];
    if (!v) return raw;
    const cls = /^(["']).*\1$/.test(v)
        ? 'tok-str'
        : /^-?(\d[\d_]*(\.\d+)?([eE][+-]?\d+)?|0x[\da-fA-F]+|\.inf|\.nan)$/.test(v)
          ? 'tok-num'
          : /^(true|false|yes|no|on|off)$/i.test(v)
            ? 'tok-bool'
            : /^(null|~)$/.test(v)
              ? 'tok-null'
              : /^[[{]/.test(v)
                ? ''
                : 'tok-str';
    return cls
        ? `${lead}<span class="${cls}">${escapeHtml(v)}</span>${trail}`
        : `${lead}${escapeHtml(v)}${trail}`;
}

/** Keys, strings, numbers, booleans, null and comments, using the tok-* classes. */
export function highlightYaml(text: string): string {
    return text
        .split('\n')
        .map((line) => {
            // Comment: whole line, or after a space (not inside quotes — good enough for colouring)
            const hash = line.search(/(^|\s)#(?=[^"']*$)/);
            const body = hash >= 0 ? line.slice(0, hash) : line;
            const comment =
                hash >= 0 ? `<span class="tok-punc">${escapeHtml(line.slice(hash))}</span>` : '';
            if (/^\s*(---|\.\.\.)\s*$/.test(body))
                return `<span class="tok-punc">${escapeHtml(body)}</span>${comment}`;
            const kv = body.match(/^(\s*(?:-\s+)*)([^\s#'"-][^:]*?|"[^"]*"|'[^']*'):(\s|$)(.*)$/);
            if (kv) {
                const [, lead, key, sp, rest] = kv;
                return `${escapeHtml(lead)}<span class="tok-key">${escapeHtml(key)}</span><span class="tok-punc">:</span>${sp}${colourValue(rest)}${comment}`;
            }
            const item = body.match(/^(\s*-\s+)(.*)$/);
            if (item)
                return `<span class="tok-punc">${escapeHtml(item[1])}</span>${colourValue(item[2])}${comment}`;
            return `${escapeHtml(body)}${comment}`;
        })
        .join('\n');
}
