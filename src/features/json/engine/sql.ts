/**
 * The SQL engine (sql-formatter for formatting; works on the server and in the browser): format in
 * the chosen dialect, check syntax with line/column errors, minify without touching quoted text,
 * escape string literals, and colour SQL.
 */
import { format } from 'sql-formatter';

import type { ParseError } from './parse';
import { escapeHtml } from './types';

export const SQL_DIALECTS = [
    { value: 'sql', label: 'Standard' },
    { value: 'postgresql', label: 'PostgreSQL' },
    { value: 'mysql', label: 'MySQL' },
    { value: 'mariadb', label: 'MariaDB' },
    { value: 'sqlite', label: 'SQLite' },
    { value: 'tsql', label: 'SQL Server' },
    { value: 'plsql', label: 'Oracle' },
    { value: 'bigquery', label: 'BigQuery' },
    { value: 'snowflake', label: 'Snowflake' },
    { value: 'redshift', label: 'Redshift' },
    { value: 'duckdb', label: 'DuckDB' },
] as const;
export type SqlDialect = (typeof SQL_DIALECTS)[number]['value'];
export type KeywordCase = 'upper' | 'lower' | 'preserve';

export type SqlParseResult =
    { ok: true } | { ok: false; empty: true } | { ok: false; empty: false; error: ParseError };

/** sql-formatter's "Parse error: Unexpected "x" at line 3 column 5." → line, column and plain words. */
function toParseError(e: unknown): ParseError {
    const msg = e instanceof Error ? e.message.split('\n')[0] : String(e);
    const at = msg.match(/at line (\d+) column (\d+)/);
    const token =
        msg.match(/Unexpected "(.*?)"/)?.[1] ?? (/EOF/.test(msg) ? 'end of the query' : null);
    const quote = token && /^['"`]/.test(token);
    return {
        line: Number(at?.[1] ?? 1),
        col: Number(at?.[2] ?? 1),
        message: token ? `Unexpected ${token === 'end of the query' ? token : `“${token}”`}` : msg,
        hint: quote
            ? "A quoted value is not closed — add the closing quote (write a quote inside text as two: '')."
            : token === 'end of the query'
              ? 'The query stops too early — check for a missing ) or a clause left unfinished.'
              : 'Check this spot for a typo, a missing comma or a keyword this dialect does not know.',
    };
}

/** Check that the SQL can be read in this dialect. Never throws. */
export function parseSql(text: string, dialect: SqlDialect = 'sql'): SqlParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    try {
        format(text, { language: dialect });
        return { ok: true };
    } catch (e) {
        return { ok: false, empty: false, error: toParseError(e) };
    }
}

export function formatSql(
    text: string,
    {
        dialect = 'sql',
        indent = 2,
        keywordCase = 'upper',
    }: { dialect?: SqlDialect; indent?: number | 'tab'; keywordCase?: KeywordCase } = {},
): string {
    return format(text, {
        language: dialect,
        tabWidth: indent === 'tab' ? 2 : indent,
        useTabs: indent === 'tab',
        keywordCase,
        dataTypeCase: keywordCase,
        functionCase: keywordCase,
    }).trimEnd();
}

/**
 * Walk SQL as tokens that matter for rewriting: quoted text ('…', "…", `…`, […]), comments and the
 * rest. Quoted text is never changed.
 */
export function scanSql(
    text: string,
    onPiece: (kind: 'quoted' | 'line-comment' | 'block-comment' | 'code', s: string) => void,
) {
    let i = 0;
    let code = '';
    const flush = () => {
        if (code) onPiece('code', code);
        code = '';
    };
    while (i < text.length) {
        const ch = text[i];
        const close = ch === "'" || ch === '"' || ch === '`' ? ch : ch === '[' ? ']' : null;
        if (close) {
            flush();
            let j = i + 1;
            while (j < text.length) {
                if (text[j] === close) {
                    // '' inside '…' is an escaped quote
                    if (close !== ']' && text[j + 1] === close) {
                        j += 2;
                        continue;
                    }
                    break;
                }
                if (text[j] === '\\' && close !== ']' && close !== '`') j++;
                j++;
            }
            onPiece('quoted', text.slice(i, j + 1));
            i = j + 1;
        } else if (ch === '-' && text[i + 1] === '-') {
            flush();
            const end = text.indexOf('\n', i);
            const stop = end < 0 ? text.length : end;
            onPiece('line-comment', text.slice(i, stop));
            i = stop;
        } else if (ch === '/' && text[i + 1] === '*') {
            flush();
            const end = text.indexOf('*/', i + 2);
            const stop = end < 0 ? text.length : end + 2;
            onPiece('block-comment', text.slice(i, stop));
            i = stop;
        } else {
            code += ch;
            i++;
        }
    }
    flush();
}

/** One line: comments removed, spaces collapsed, none around , ; or inside ( ) — quoted text kept as is. */
export function minifySql(text: string): string {
    let out = '';
    scanSql(text, (kind, s) => {
        if (kind === 'quoted') out += s;
        else if (kind === 'code') out += s.replace(/\s+/g, ' ');
        else out += ' ';
    });
    // Tidy spacing only outside quotes: split again and touch code pieces only
    let tidy = '';
    scanSql(out, (kind, s) => {
        tidy +=
            kind === 'quoted'
                ? s
                : s
                      .replace(/\s+/g, ' ')
                      .replace(/\s*([,;])\s*/g, '$1')
                      .replace(/\(\s+/g, '(')
                      .replace(/\s+\)/g, ')');
    });
    return tidy.trim();
}

/** Text → the inside of a SQL string literal: ' becomes '' and \ becomes \\. */
export const escapeSqlString = (text: string) => text.replace(/\\/g, '\\\\').replace(/'/g, "''");
/** The inside of a SQL string literal → plain text. */
export const unescapeSqlString = (text: string) => text.replace(/''/g, "'").replace(/\\\\/g, '\\');

const KEYWORDS = new Set(
    `select from where and or not in is null like between exists join inner left right full outer cross on using group by order having limit offset union all distinct as case when then else end insert into values update set delete create table view index drop alter add column primary key foreign references unique default check constraint with recursive returning asc desc top fetch first next rows only over partition window filter begin commit rollback transaction grant revoke truncate merge if replace temporary temp cascade lateral natural interval any some true false`.split(
        ' ',
    ),
);

// ---------- Colouring (line-safe: no span crosses a line break) ----------
const wrapLines = (s: string, cls: string) =>
    s
        .split('\n')
        .map((l) => (l ? `<span class="${cls}">${escapeHtml(l)}</span>` : ''))
        .join('\n');

/** Keywords, strings, numbers and comments, using the tok-* classes. */
export function highlightSql(text: string): string {
    let out = '';
    scanSql(text, (kind, s) => {
        if (kind === 'quoted') out += wrapLines(s, s[0] === "'" ? 'tok-str' : 'tok-key');
        else if (kind !== 'code') out += wrapLines(s, 'tok-punc');
        else
            out += s.replace(/[A-Za-z_][\w$]*|\d+(?:\.\d+)?|[^A-Za-z_\d]+/g, (w) => {
                if (/^\d/.test(w)) return `<span class="tok-num">${w}</span>`;
                if (/^[A-Za-z_]/.test(w))
                    return KEYWORDS.has(w.toLowerCase())
                        ? `<span class="tok-bool">${w}</span>`
                        : escapeHtml(w);
                return escapeHtml(w);
            });
    });
    return out;
}
