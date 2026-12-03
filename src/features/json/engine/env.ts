/**
 * The .env engine (no dependency; works on the server and in the browser): read KEY=value lines with
 * `export `, # comments, single, double and backtick quotes and multi-line quoted values; tidy them;
 * convert to and from JSON; and find duplicate keys, empty values and ${VAR}s that point nowhere.
 * ${VAR} is shown as written, never expanded.
 */
import type { ParseError } from './parse';
import { escapeHtml, type Json } from './types';

export interface EnvEntry {
    key: string;
    value: string;
    /** The line the key is on (1-based). */
    line: number;
    exported: boolean;
    /** The value as written (quotes kept), which Format writes back unchanged. */
    raw: string;
    /** An inline # comment after the value. */
    note?: string;
}

/** A line of the file as Format writes it back: an entry, a comment or a blank line. */
export type EnvItem = EnvEntry | { comment: string } | { blank: true };

export type EnvParseResult =
    | { ok: true; items: EnvItem[]; entries: EnvEntry[]; value: Record<string, string> }
    | { ok: false; empty: true }
    | { ok: false; empty: false; error: ParseError };

const KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', '"': '"', '\\': '\\', $: '$' };

const fail = (line: number, col: number, message: string, hint: string): EnvParseResult => ({
    ok: false,
    empty: false,
    error: { line, col, message, hint },
});

/** Read a .env file. Never throws: errors come back with line, column and a hint. Later keys win. */
export function parseEnv(text: string): EnvParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const items: EnvItem[] = [];
    const entries: EnvEntry[] = [];
    for (let i = 0; i < lines.length; i++) {
        const src = lines[i];
        const t = src.trim();
        if (!t) {
            if (items.length && !('blank' in items[items.length - 1])) items.push({ blank: true });
            continue;
        }
        if (t.startsWith('#')) {
            items.push({ comment: t });
            continue;
        }
        const line = i + 1;
        const exported = /^export\s+/.test(t);
        const body = exported ? t.replace(/^export\s+/, '') : t;
        const eq = body.indexOf('=');
        if (eq < 0)
            return fail(
                line,
                1,
                `“${body.slice(0, 40)}” is not KEY=value`,
                'Each line is KEY=value, a # comment, or blank.',
            );
        const key = body.slice(0, eq).trim();
        if (!KEY.test(key))
            return fail(
                line,
                1,
                `“${key || '(nothing)'}” is not a valid name`,
                'Names start with a letter or _ and hold letters, digits and _ (like API_URL).',
            );
        let rest = body.slice(eq + 1).replace(/^[ \t]+/, '');
        const col = src.indexOf('=') + 2;
        let value: string;
        let raw: string;
        let note: string | undefined;
        const q = rest[0];
        if (q === '"' || q === "'" || q === '`') {
            // A quoted value may run over several lines, up to its closing quote
            let buf = rest.slice(1);
            let end = -1;
            let j = i;
            for (;;) {
                end = closing(buf, q);
                if (end >= 0 || j + 1 >= lines.length) break;
                j++;
                buf += '\n' + lines[j];
            }
            if (end < 0)
                return fail(
                    line,
                    col,
                    `The value of ${key} opens a ${q} quote that is never closed`,
                    `Add the closing ${q} at the end of the value.`,
                );
            const inner = buf.slice(0, end);
            const after = buf.slice(end + 1).trim();
            raw = q + buf.slice(0, end + 1);
            if (after) note = after;
            if (after && !after.startsWith('#'))
                return fail(
                    j + 1,
                    1,
                    `Text after the closing quote of ${key}`,
                    'Put the whole value inside the quotes, or start a comment with #.',
                );
            value =
                q === '"' ? inner.replace(/\\([nrt"\\$])/g, (_, c: string) => ESCAPES[c]) : inner;
            i = j;
        } else {
            // Unquoted: up to an inline “ #” comment
            const hash = rest.search(/\s#/);
            if (hash >= 0) {
                note = rest.slice(hash).trim();
                rest = rest.slice(0, hash);
            }
            value = rest.trim();
            raw = value;
        }
        const entry: EnvEntry = { key, value, line, exported, raw, ...(note && { note }) };
        items.push(entry);
        entries.push(entry);
    }
    if (items.length && 'blank' in items[items.length - 1]) items.pop();
    const value: Record<string, string> = {};
    for (const e of entries) value[e.key] = e.value;
    return { ok: true, items, entries, value };
}

/** Where the closing quote is (a backslash escapes it inside double quotes). */
function closing(s: string, q: string) {
    for (let k = 0; k < s.length; k++) {
        if (q === '"' && s[k] === '\\') k++;
        else if (s[k] === q) return k;
    }
    return -1;
}

/** A value for the file: bare when safe, in single quotes (taken literally: a $ stays a $) when it can be, else in double quotes. */
export function envValue(value: string): string {
    if (value === '') return '';
    if (/^[\w./:@,+=%~-]+$/.test(value)) return value;
    if (!/['\n\r]/.test(value)) return `'${value}'`;
    return `"${value.replace(/\\/g, '\\\\').replace(/\$/g, '\\$').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`;
}

/** Tidy the layout: one KEY=value per line, no spaces around =, single blank lines. Values and comments stay as written. */
export function formatEnv(items: EnvItem[]): string {
    return items
        .map((it) =>
            'blank' in it
                ? ''
                : 'comment' in it
                  ? it.comment
                  : `${it.exported ? 'export ' : ''}${it.key}=${it.raw}${it.note ? ` ${it.note}` : ''}`,
        )
        .join('\n');
}

/** A flat JSON object as a .env file. Nested values can't be written: they are an error. */
export function jsonToEnv(value: Json): string {
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        throw new Error(
            'A .env file is a list of names and values: give a JSON object, like { "PORT": 3000 }.',
        );
    return Object.entries(value)
        .map(([k, v]) => {
            if (!KEY.test(k))
                throw new Error(
                    `“${k}” can't be a .env name: use letters, digits and _, starting with a letter or _.`,
                );
            if (v !== null && typeof v === 'object')
                throw new Error(
                    `${k} holds ${Array.isArray(v) ? 'a list' : 'an object'}: .env values are plain text. Flatten it first.`,
                );
            return `${k}=${envValue(v === null ? '' : String(v))}`;
        })
        .join('\n');
}

export interface EnvIssue {
    kind: 'duplicate' | 'empty' | 'undefined';
    key: string;
    lines: number[];
    message: string;
}

/** Duplicate names (the last one wins), empty values, and ${VAR}s no line of the file defines. */
export function envIssues(entries: EnvEntry[]): EnvIssue[] {
    const out: EnvIssue[] = [];
    const seen = new Map<string, number[]>();
    for (const e of entries) seen.set(e.key, [...(seen.get(e.key) ?? []), e.line]);
    for (const [key, lines] of seen)
        if (lines.length > 1)
            out.push({
                kind: 'duplicate',
                key,
                lines,
                message: `Set ${lines.length} times (lines ${lines.join(', ')}); the last one, line ${lines[lines.length - 1]}, wins.`,
            });
    for (const e of entries)
        if (e.value === '')
            out.push({
                kind: 'empty',
                key: e.key,
                lines: [e.line],
                message: `Empty on line ${e.line}.`,
            });
    for (const e of entries)
        for (const m of e.value.matchAll(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g))
            if (!seen.has(m[1]))
                out.push({
                    kind: 'undefined',
                    key: e.key,
                    lines: [e.line],
                    message: `Uses \${${m[1]}} on line ${e.line}, which this file doesn't set (it may come from the environment).`,
                });
    return out;
}

/** The file with every value replaced by •••• (names, comments and layout kept), for sharing. */
export function maskEnv(text: string): string {
    const r = parseEnv(text);
    if (!r.ok) return r.empty ? text : '# (values hidden)';
    return formatEnv(r.items.map((it) => ('key' in it && it.value ? { ...it, raw: '••••' } : it)));
}

const maskLeaves = (v: unknown): unknown =>
    v !== null && typeof v === 'object'
        ? Array.isArray(v)
            ? v.map(maskLeaves)
            : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, maskLeaves(x)]))
        : '••••';

/** The .env tool's input with every value hidden — a .env file, or the JSON of From JSON. */
export function withoutValues(text: string, json: boolean): string {
    if (!json) return maskEnv(text);
    try {
        return JSON.stringify(maskLeaves(JSON.parse(text)), null, 2);
    } catch {
        return '';
    }
}

/** Line-safe colouring: comments, names, and the value after =. */
export function highlightEnv(text: string): string {
    return text
        .split('\n')
        .map((line) => {
            const m = /^(\s*)(export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)(\s*=)(.*)$/.exec(line);
            if (/^\s*#/.test(line)) return `<span class="tok-null">${escapeHtml(line)}</span>`;
            if (!m) return escapeHtml(line);
            return `${m[1]}${m[2] ? `<span class="tok-bool">${m[2]}</span>` : ''}<span class="tok-key">${escapeHtml(m[3])}</span>${escapeHtml(m[4])}<span class="tok-str">${escapeHtml(m[5])}</span>`;
        })
        .join('\n');
}
