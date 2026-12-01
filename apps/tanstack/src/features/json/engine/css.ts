/*
 * The CSS engine: check (line and column of the first problem), format (js-beautify), minify and
 * colour. Strings, url(…) and comments are read as such, so a ; or } inside them is never a rule's.
 */
import beautify from 'js-beautify';

import { escapeHtml } from './types';

export interface CssParseError {
    line: number;
    col: number;
    message: string;
    hint: string;
}
export type CssParseResult =
    | { ok: true }
    | { ok: false; empty: true }
    | { ok: false; empty?: false; error: CssParseError };

/** Line and column (1-based) of an offset. */
function position(text: string, at: number) {
    const before = text.slice(0, at);
    const line = before.split('\n').length;
    return { line, col: at - before.lastIndexOf('\n') };
}

/** Braces, brackets, quotes and comments must all close; nothing may close that wasn't opened. */
export function parseCss(text: string): CssParseResult {
    if (!text.trim()) return { ok: false, empty: true };
    const fail = (at: number, message: string, hint: string): CssParseResult => ({
        ok: false,
        error: { ...position(text, at), message, hint },
    });
    const open: { ch: string; at: number }[] = [];
    const pairs: Record<string, string> = { '}': '{', ')': '(', ']': '[' };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '/' && text[i + 1] === '*') {
            const end = text.indexOf('*/', i + 2);
            if (end < 0) return fail(i, 'This comment is never closed', 'End it with */');
            i = end + 1;
        } else if (ch === '"' || ch === "'") {
            let j = i + 1;
            for (; j < text.length; j++) {
                if (text[j] === '\\') j++;
                else if (text[j] === ch) break;
                else if (text[j] === '\n')
                    return fail(
                        i,
                        'This quote is never closed',
                        `Close it with ${ch} on the same line`,
                    );
            }
            if (j >= text.length)
                return fail(i, 'This quote is never closed', `Close it with ${ch}`);
            i = j;
        } else if (ch === '{' || ch === '(' || ch === '[') {
            open.push({ ch, at: i });
        } else if (ch === '}' || ch === ')' || ch === ']') {
            const top = open.pop();
            if (!top)
                return fail(
                    i,
                    `This ${ch} closes nothing`,
                    `Remove it, or add the opening ${pairs[ch]}`,
                );
            if (top.ch !== pairs[ch]) {
                const want = { '{': '}', '(': ')', '[': ']' }[top.ch]!;
                return fail(
                    top.at,
                    `This ${top.ch} is never closed`,
                    `Close it with ${want} before ${ch}`,
                );
            }
        }
    }
    const left = open.pop();
    if (left) {
        const want = { '{': '}', '(': ')', '[': ']' }[left.ch]!;
        return fail(
            left.at,
            `This ${left.ch} is never closed`,
            `Add ${want} at the end of the block`,
        );
    }
    return { ok: true };
}

/** Indent rules, one declaration per line; comments are kept. */
export function formatCss(text: string, indent: number | 'tab' = 2): string {
    return beautify
        .css(text, {
            indent_size: indent === 'tab' ? 1 : indent,
            indent_char: indent === 'tab' ? '\t' : ' ',
            newline_between_rules: true,
            selector_separator_newline: true,
            space_around_combinator: true,
            preserve_newlines: true,
            max_preserve_newlines: 2,
        })
        .trim();
}

/**
 * One line, no comments (a /*! licence comment is kept), no spaces the browser doesn't need.
 * Strings and url(…) are copied as they are; calc(1px + 2px) keeps the spaces it needs.
 */
export function minifyCss(text: string): string {
    let out = '';
    let depth = 0; // { } nesting: inside a block, "a: b" loses the space after ":"
    let parens = 0; // ( ) nesting: "+" and "-" need their spaces in calc()
    let space = false; // whitespace seen since the last thing written
    const tight = (c: string) => '{};,'.includes(c) || (parens === 0 && '>~+'.includes(c));
    const write = (s: string) => {
        const prev = out[out.length - 1];
        const keepSpace =
            space && !!out && !tight(prev) && !tight(s[0]) && !(depth > 0 && prev === ':');
        out += (keepSpace ? ' ' : '') + s;
        space = false;
    };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '/' && text[i + 1] === '*') {
            const end = text.indexOf('*/', i + 2);
            const stop = end < 0 ? text.length : end + 2;
            if (text[i + 2] === '!') write(text.slice(i, stop));
            else space = true;
            i = stop - 1;
        } else if (ch === '"' || ch === "'") {
            let j = i + 1;
            while (j < text.length && text[j] !== ch) j += text[j] === '\\' ? 2 : 1;
            write(text.slice(i, j + 1));
            i = j;
        } else if (/^url\(\s*[^'"\s]/i.test(text.slice(i, i + 6))) {
            // Unquoted url(…): copied as is (a quoted one is read as a string)
            const end = text.indexOf(')', i);
            const stop = end < 0 ? text.length : end + 1;
            write('url(' + text.slice(i + 4, stop).replace(/^\s+|\s*\)$/g, '') + ')');
            i = stop - 1;
        } else if (/\s/.test(ch)) {
            space = true;
        } else {
            if (ch === '{') depth++;
            if (ch === '(') parens++;
            if (ch === ')') parens = Math.max(0, parens - 1);
            if (ch === '}') {
                depth = Math.max(0, depth - 1);
                if (out.endsWith(';')) out = out.slice(0, -1); // the last ; in a block is optional
            }
            write(ch);
        }
    }
    return out.trim();
}

/** Colour for the editor and results: comments, at-rules, properties, strings and numbers. */
export function highlightCss(text: string): string {
    const re =
        /(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|(@[\w-]+)|(#[\da-fA-F]{3,8}\b|-?\d*\.?\d+(?:%|[a-zA-Z]+)?)|([\w-]+)(?=\s*:(?!:)[^{};]*[;}\n])/g;
    let out = '';
    let last = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        out += escapeHtml(text.slice(last, m.index));
        const [all, comment, str, at, num, prop] = m;
        const cls = comment
            ? 'tok-null'
            : str
              ? 'tok-str'
              : at
                ? 'tok-bool'
                : num
                  ? 'tok-num'
                  : prop
                    ? 'tok-key'
                    : '';
        out += cls ? `<span class="${cls}">${escapeHtml(all)}</span>` : escapeHtml(all);
        last = m.index + all.length;
    }
    return out + escapeHtml(text.slice(last));
}
