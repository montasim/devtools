/*
 * What a shared text is: plain text, JSON, Markdown, YAML, XML, HTML, CSV, SQL, CSS or code.
 * Picked by the writer or detected from the text; it decides the colours in the editor and how
 * the recipient's page shows it.
 */
import type { EditorColour } from '@/features/json/components/code-editor';
import type { Language } from '@/features/json/engine';

export const SHARE_FORMATS = [
    'text',
    'json',
    'markdown',
    'yaml',
    'xml',
    'html',
    'csv',
    'sql',
    'css',
    'code',
] as const;
export type ShareFormat = (typeof SHARE_FORMATS)[number];

export const FORMAT: Record<
    ShareFormat,
    { label: string; colour: EditorColour; language: Language; ext: string }
> = {
    text: { label: 'Text', colour: false, language: 'text', ext: 'txt' },
    json: { label: 'JSON', colour: 'json', language: 'json', ext: 'json' },
    markdown: { label: 'Markdown', colour: 'markdown', language: 'markdown', ext: 'md' },
    yaml: { label: 'YAML', colour: 'yaml', language: 'yaml', ext: 'yaml' },
    xml: { label: 'XML', colour: 'xml', language: 'xml', ext: 'xml' },
    html: { label: 'HTML', colour: 'html', language: 'html', ext: 'html' },
    csv: { label: 'CSV', colour: 'csv', language: 'csv', ext: 'csv' },
    sql: { label: 'SQL', colour: 'sql', language: 'sql', ext: 'sql' },
    css: { label: 'CSS', colour: 'css', language: 'css', ext: 'css' },
    code: { label: 'Code', colour: false, language: 'text', ext: 'txt' },
};

const lines = (s: string) => s.split('\n').filter((l) => l.trim());

/** The most likely format of `text`; plain text when nothing fits clearly. */
export function detectFormat(raw: string): ShareFormat {
    const text = raw.trim();
    if (!text) return 'text';
    if (/^[[{]/.test(text))
        try {
            JSON.parse(text);
            return 'json';
        } catch {
            /* braces, but not JSON: maybe code */
        }
    if (
        /^<(!doctype html|html|head|body|div|p|span|section|main|ul|table|a|img|h[1-6])\b/i.test(
            text,
        )
    )
        return 'html';
    if (/^<(\?xml|[A-Za-z][\w:.-]*)[\s>/]/.test(text) && /<\/[\w:.-]+>|\/>/.test(text))
        return 'xml';
    if (
        /^\s*(select|insert\s+into|update|delete\s+from|create\s+(table|index|view)|alter\s+table|with\s+\w+\s+as)\b/i.test(
            text,
        )
    )
        return 'sql';
    const ls = lines(text);
    const md = ls.filter((l) =>
        // Numbered lists alone don't count: plain notes use them too
        /^(#{1,6}\s|[-*+]\s|>\s|```|\|.*\|)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*/.test(l),
    ).length;
    if (/^#{1,6}\s/.test(text) || /^```/m.test(text) || (md >= 2 && md / ls.length >= 0.3))
        return 'markdown';
    if (
        ls.length >= 2 &&
        /[.#]?[\w-]+[^{]*\{[^}]*:[^}]*;?[^}]*\}/.test(text.replace(/\n/g, ' ')) &&
        !/[;=]\s*$/m.test(ls[0])
    )
        return 'css';
    const commas = ls.map((l) => (l.match(/,/g) ?? []).length);
    // Same number of commas on every line, short cells, and no sentences
    const cells = ls.flatMap((l) => l.split(','));
    if (
        ls.length >= 2 &&
        commas[0] >= 1 &&
        commas.every((c) => c === commas[0]) &&
        !ls.some((l) => /[.?!]\s*$/.test(l)) &&
        cells.every((c) => c.trim().split(/\s+/).length <= 4)
    )
        return 'csv';
    const pairs = ls.filter((l) => /^\s*(- )?[\w"'.-]+:(\s|$)/.test(l)).length;
    if (ls.length >= 2 && pairs / ls.length >= 0.6 && !/[{};]$/.test(ls[0])) return 'yaml';
    const code = ls.filter((l) =>
        /(;|\{|\}|=>|\):)\s*$|^\s*(function|const|let|var|def|class|import|from|return|if|for|while|fn|func|package|public|private|#include)\b/.test(
            l,
        ),
    ).length;
    if (code >= 2 && code / ls.length >= 0.3) return 'code';
    return 'text';
}
