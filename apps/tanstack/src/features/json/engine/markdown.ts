/**
 * The Markdown engine (marked, GitHub-flavoured, line breaks kept as in the old tool): render to HTML,
 * count words, and colour Markdown source. The HTML is shown in a sandboxed frame, never inline.
 */
import { Marked } from 'marked';

import { SCROLLBAR_CSS } from '@/lib/scrollbar-css';

import { escapeHtml } from './types';

const md = new Marked({ gfm: true, breaks: true });

/** Markdown → HTML (not sanitised: show it only in a sandboxed frame). */
export const renderMarkdown = (text: string): string => md.parse(text, { async: false }).trimEnd();

export interface MarkdownStats {
    words: number;
    chars: number;
    lines: number;
    headings: number;
    /** Minutes to read at 200 words a minute (at least 1). */
    minutes: number;
}

export function markdownStats(text: string): MarkdownStats {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return {
        words,
        chars: text.length,
        lines: text ? text.split('\n').length : 0,
        headings: (text.match(/^#{1,6}\s/gm) ?? []).length,
        minutes: Math.max(1, Math.round(words / 200)),
    };
}

/** A whole HTML page around rendered Markdown (for Download → HTML and the preview frame). */
export function markdownPage(body: string, { dark = false, title = 'Document' } = {}): string {
    return `<!doctype html>
<html lang="en"${dark ? ' class="dark"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base target="_blank">
<title>${escapeHtml(title)}</title>
<style>${MARKDOWN_CSS}</style>
</head>
<body>
${body}
</body>
</html>`;
}

/** Readable document styles (light and dark), matching the app's slate/brand colours. */
const MARKDOWN_CSS = `
:root{color-scheme:light;--fg:#1e293b;--muted:#64748b;--line:#e2e8f0;--soft:#f8fafc;--code:#f1f5f9;--link:#16a34a}
.dark{color-scheme:dark;--fg:#e2e8f0;--muted:#94a3b8;--line:rgba(255,255,255,.1);--soft:rgba(255,255,255,.04);--code:rgba(255,255,255,.08);--link:#4ade80}
html{background:transparent}
body{margin:0;padding:20px 24px;font:14px/1.7 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);word-wrap:break-word}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.4em 0 .5em;font-weight:650}
h1{font-size:1.75em;padding-bottom:.3em;border-bottom:1px solid var(--line)}
h2{font-size:1.4em;padding-bottom:.25em;border-bottom:1px solid var(--line)}
h3{font-size:1.15em}
body>:first-child{margin-top:0}
p,ul,ol,blockquote,pre,table{margin:0 0 1em}
ul,ol{padding-left:1.6em}
li+li{margin-top:.2em}
a{color:var(--link);text-decoration:none}
a:hover{text-decoration:underline}
code{font:12.5px/1.6 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;background:var(--code);padding:.15em .4em;border-radius:5px}
pre{background:var(--code);padding:12px 14px;border-radius:10px;overflow:auto}
pre code{background:none;padding:0}
blockquote{margin-left:0;padding:.2em 1em;color:var(--muted);border-left:3px solid var(--line)}
hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}
table{border-collapse:collapse;display:block;overflow:auto}
th,td{border:1px solid var(--line);padding:6px 12px;text-align:left}
th{background:var(--soft);font-weight:600}
img{max-width:100%}
input[type=checkbox]{margin-right:.4em}
${SCROLLBAR_CSS}`;

// ---------- Colouring (line-safe: no span crosses a line break) ----------
/** Headings, emphasis, code, links, lists and quotes, using the tok-* classes. */
export function highlightMarkdown(text: string): string {
    let fence = false;
    return text
        .split('\n')
        .map((line) => {
            if (/^\s*(```|~~~)/.test(line)) {
                fence = !fence;
                return `<span class="tok-punc">${escapeHtml(line)}</span>`;
            }
            if (fence) return `<span class="tok-str">${escapeHtml(line)}</span>`;
            if (/^#{1,6}\s/.test(line)) return `<span class="tok-key">${escapeHtml(line)}</span>`;
            if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line))
                return `<span class="tok-punc">${escapeHtml(line)}</span>`;
            return escapeHtml(line)
                .replace(/^(\s*)(&gt;|[-*+]|\d+\.)(\s)/, '$1<span class="tok-punc">$2</span>$3')
                .replace(/(`[^`]+`)/g, '<span class="tok-str">$1</span>')
                .replace(/(\*\*|__)(?=\S)(.+?)(\1)/g, '<span class="tok-bool">$1$2$3</span>')
                .replace(/(!?\[[^\]]*\]\([^)]*\))/g, '<span class="tok-num">$1</span>');
        })
        .join('\n');
}
