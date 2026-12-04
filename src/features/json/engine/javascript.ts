/**
 * The JavaScript engine: format (js-beautify, which also copes with most TypeScript), validate and
 * minify (terser, JavaScript only). Terser is large, so it loads on demand: the JavaScript pages and
 * the API call `loadTerser()` first, and the workspace re-runs once it is in.
 */
import beautify from 'js-beautify';

import type { ParseError } from './parse';
import { escapeHtml } from './types';

type Terser = typeof import('terser');
let terser: Terser | null = null;
let loading: Promise<void> | null = null;

export const terserReady = () => terser !== null;
export function loadTerser(): Promise<void> {
    loading ??= import('terser').then((m) => {
        terser = m;
    });
    return loading;
}

export function formatJs(text: string, indent: number | 'tab' = 2): string {
    return beautify
        .js(text, {
            indent_size: indent === 'tab' ? 1 : indent,
            indent_char: indent === 'tab' ? '\t' : ' ',
            preserve_newlines: true,
            max_preserve_newlines: 2,
            space_after_anon_function: true,
            end_with_newline: false,
        })
        .trim();
}

const HINTS: [RegExp, string][] = [
    [/Unexpected token: punc \(\)\)/, 'There is a ) with no ( before it, or a missing value'],
    [
        /Unexpected token: punc \(\}\)/,
        'There is a } with no { before it, or something unfinished before it',
    ],
    [/Unterminated string/, 'Close the string with the same quote it starts with'],
    [/Unterminated (template|multiline comment)/, 'Close it: ` for a template, */ for a comment'],
    [/Unexpected token: name/, 'Two names in a row: a missing comma, operator or semicolon?'],
    [/Unexpected token: keyword/, 'A keyword where a value belongs'],
    [/Unexpected token: eof/, 'The code ends too early: a bracket or brace is never closed'],
    [
        /Unexpected token: operator \(</,
        'TypeScript or JSX? Validate and Minify read plain JavaScript only',
    ],
    [
        /Unexpected token: punc \(:\)/,
        'A type annotation? Validate and Minify read plain JavaScript only',
    ],
];

/** Where terser's parser stopped, in the same shape as the other languages' errors. */
function parseErrorOf(e: unknown): ParseError {
    const err = e as { message?: string; line?: number; col?: number };
    const message = (err.message ?? 'Not valid JavaScript').replace(
        /\s*\(line \d+, col \d+, pos \d+\)$/,
        '',
    );
    return {
        line: err.line ?? 1,
        col: (err.col ?? 0) + 1,
        message,
        hint:
            HINTS.find(([re]) => re.test(message))?.[1] ?? 'Check the code just before this point',
    };
}

/**
 * terser 5.51 never returns on a `type X` or `interface X` statement (it loops until memory runs
 * out), so those are caught here first.
 * shortcut: a line inside a template string that starts with `type X` is flagged too; fine until
 * terser fixes the loop.
 */
function typeDeclaration(text: string): ParseError | null {
    const m =
        /(^|[;{}])([ \t]*(?:export[ \t]+)?(?:declare[ \t]+)?)(type|interface)[ \t]+[A-Za-z_$]/m.exec(
            text,
        );
    if (!m) return null;
    const at = m.index + m[1].length + m[2].length;
    const before = text.slice(0, at);
    return {
        line: before.split('\n').length,
        col: at - before.lastIndexOf('\n'),
        message: `A TypeScript ${m[3]} declaration`,
        hint: 'Validate and Minify read plain JavaScript only: remove the types first',
    };
}

/** Parse as JavaScript. Before terser has loaded there is nothing to say yet (ok). */
export function parseJs(text: string): { ok: true } | { ok: false; error: ParseError } {
    if (!terser) return { ok: true };
    const ts = typeDeclaration(text);
    if (ts) return { ok: false, error: ts };
    try {
        terser.minify_sync(text, { compress: false, mangle: false, module: true });
        return { ok: true };
    } catch (e) {
        return { ok: false, error: parseErrorOf(e) };
    }
}

export function minifyJs(text: string): string {
    if (!terser) throw new Error('The minifier is still loading…');
    const ts = typeDeclaration(text);
    if (ts) throw new Error(`Line ${ts.line}:${ts.col} ${ts.message}`);
    try {
        return terser.minify_sync(text, { module: true, compress: true, mangle: true }).code ?? '';
    } catch (e) {
        const p = parseErrorOf(e);
        throw new Error(`Line ${p.line}:${p.col} ${p.message}`);
    }
}

const KEYWORDS =
    'as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|finally|for|from|function|get|if|implements|import|in|instanceof|interface|let|new|null|of|private|protected|public|readonly|return|set|static|super|switch|this|throw|true|try|type|typeof|undefined|var|void|while|with|yield';

/** Colour for the editor and results: comments, strings, numbers and keywords. */
export function highlightJs(text: string): string {
    const re = new RegExp(
        String.raw`(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|` +
            '`' +
            String.raw`(?:\\.|[^` +
            '`' +
            String.raw`\\])*` +
            '`?' +
            String.raw`)|\b(0[xXbBoO][\da-fA-F_]+n?|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?)\b|\b(${KEYWORDS})\b`,
        'g',
    );
    let out = '';
    let last = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        out += escapeHtml(text.slice(last, m.index));
        const [all, comment, str, num] = m;
        const cls = comment ? 'tok-null' : str ? 'tok-str' : num ? 'tok-num' : 'tok-bool';
        out += `<span class="${cls}">${escapeHtml(all)}</span>`;
        last = m.index + all.length;
    }
    return out + escapeHtml(text.slice(last));
}
