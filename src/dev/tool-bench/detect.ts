/**
 * What kind of text was given: the tool-routing bench keeps only the tasks that take it. A task's
 * own kind is this function on its documented example, so nothing is mapped by hand.
 */
export type Kind =
    | 'json'
    | 'jwt'
    | 'url'
    | 'html'
    | 'xml'
    | 'sql'
    | 'toml'
    | 'env'
    | 'yaml'
    | 'csv'
    | 'markdown'
    | 'code'
    | 'text';

const lines = (s: string) => s.split(/\r?\n/).filter((l) => l.trim());

function isJwt(s: string) {
    if (!/^[\w-]+\.[\w-]+\.[\w-]*$/.test(s)) return false;
    try {
        return JSON.parse(atob(s.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) !== null;
    } catch {
        return false;
    }
}

/** HTML when the first tag is one of HTML's own; an RSS feed or <note> with a <title> inside is XML. */
const HTML_ROOT =
    /^<(!doctype|html|head|body|div|span|p|a|ul|ol|li|h[1-6]|table|tr|td|img|br|meta|link|script|style|section|header|footer|nav|button|form|input|strong|em|b|i|main|article|label|select|textarea|pre|code)\b/i;
const SQL =
    /^(select\b[\s\S]*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b|(create|alter|drop)\s+(table|index|view|database|schema)\b|with\s+\w+\s+as\s*\()/i;
const CODE = /^(const|let|var|function|import|export|class|async|interface|type)\s/m;

export function detect(raw: string | null | undefined): Kind | null {
    if (raw == null) return null;
    const s = raw.trim();
    if (!s) return 'text';
    const ls = lines(s);
    if (/^[[{]/.test(s))
        try {
            JSON.parse(s);
            return 'json';
        } catch {
            // Broken JSON is still JSON to a validator; a TOML table header or Markdown link isn't
            if (/^\{\s*"|^\[\s*[[{"\d]/.test(s)) return 'json';
        }
    if (isJwt(s)) return 'jwt';
    if (ls.length === 1 && /^https?:\/\/\S+$/i.test(s)) return 'url';
    if (s.startsWith('<')) return HTML_ROOT.test(s) ? 'html' : 'xml';
    if (SQL.test(s)) return 'sql';
    if (CODE.test(s) && /[;{}()=]/.test(s)) return 'code';
    if (
        ls.some((l) => /^[A-Z_][A-Z0-9_]*=/.test(l)) &&
        ls.every((l) => /^[A-Z_][A-Z0-9_]*=/.test(l) || l.startsWith('#'))
    )
        return 'env';
    if (
        !s.includes('&') &&
        (ls.some((l) => /^\[[\w.-]+\]$/.test(l.trim())) ||
            (ls.every((l) => /^[\w.-]+\s*=\s*\S/.test(l) || /^\[/.test(l) || l.startsWith('#')) &&
                ls.some((l) => /=\s*("|\d|true|false|\[)/.test(l))))
    )
        return 'toml';
    if (/^(#{1,6} |```|> |\* |- \[[ x]\])/m.test(s) || /\[[^\]]+\]\([^)]+\)/.test(s))
        return 'markdown';
    if (
        ls.length >= 2 &&
        ls.every((l) => /^\s*(- |[\w"'-][\w "'-]*:(\s|$))/.test(l) || /^\s+\S/.test(l))
    )
        return 'yaml';
    for (const sep of [',', '\t', ';']) {
        const counts = ls.map((l) => l.split(sep).length - 1);
        if (ls.length >= 2 && counts[0] > 0 && counts.every((c) => c === counts[0])) return 'csv';
        if (sep === ',' && ls.length >= 3 && counts.every((c) => c > 0)) return 'csv';
    }
    return 'text';
}

// Self-check: pnpm check:model-bench style, run on import in the bench page
const CASES: [string, Kind][] = [
    ['{"a":1}', 'json'],
    ['[1,2]', 'json'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig', 'jwt'],
    ['https://example.com/a?b=1', 'url'],
    ['<?xml version="1.0"?><a/>', 'xml'],
    ['<note><to>Ann</to></note>', 'xml'],
    ['<div><p>Hi</p></div>', 'html'],
    ['SELECT * FROM users', 'sql'],
    ['[server]\nport = 8080', 'toml'],
    ['name = "app"\nversion = 2', 'toml'],
    ['API_KEY=abc\nDEBUG=true', 'env'],
    ['name: app\nports:\n  - 80', 'yaml'],
    ['a,b\n1,2', 'csv'],
    ['a\tb\n1\t2', 'csv'],
    ['# Title\n\nSome text', 'markdown'],
    ['# Intro\n## Setup', 'markdown'],
    ['a=1&b=2', 'text'],
    ['Hello there, how are you?', 'text'],
    ['Update the documentation', 'text'],
    ['UPDATE users SET a = 1', 'sql'],
    ['let count = 1;\nlog(count);', 'code'],
    ['<rss version="2.0"><channel><title>x</title></channel></rss>', 'xml'],
    ['{"name": "Ada", }', 'json'],
    ['a,b,c\n1,2\n3,4,5', 'csv'],
];
for (const [input, kind] of CASES)
    console.assert(
        detect(input) === kind,
        `detect(${JSON.stringify(input)}) = ${detect(input)}, not ${kind}`,
    );
