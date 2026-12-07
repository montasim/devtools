import { escapeHtml, type Indent, type Json, isObject } from './types';

const keyOrder = new Intl.Collator('en');

function formatSorted(value: Json, indent: string, depth = 0): string {
    const array = Array.isArray(value);
    const open = array ? '[' : '{';
    const close = array ? ']' : '}';
    const padding = indent.repeat(depth + 1);
    // Build the object text in sorted order, including keys such as "2" and "10".
    const fields = array
        ? value.map((child) => formatSorted(child, indent, depth + 1))
        : isObject(value)
          ? Object.keys(value)
                .sort(keyOrder.compare)
                .map(
                    (key) =>
                        JSON.stringify(key) + ': ' + formatSorted(value[key], indent, depth + 1),
                )
          : undefined;
    if (!fields) return JSON.stringify(value);
    if (!fields.length) return open + close;
    return (
        open + '\n' + padding + fields.join(',\n' + padding) + '\n' + indent.repeat(depth) + close
    );
}

export const formatJson = (value: Json, indent: Indent = 2, sortKeys = false) =>
    sortKeys
        ? formatSorted(value, indent === 'tab' ? '\t' : ' '.repeat(indent))
        : JSON.stringify(value, null, indent === 'tab' ? '\t' : indent);

export const minifyJson = (value: Json) => JSON.stringify(value);

/** Colour JSON (or JSON-like text, even invalid) with tok-* classes. Safe: escapes first. */
export function highlightJson(text: string): string {
    return escapeHtml(text).replace(
        /(&quot;(?:\\.|[^&\\]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],]/g,
        (m, str?: string, colon?: string, bool?: string) => {
            if (str)
                return colon
                    ? `<span class="tok-key">${str}</span><span class="tok-punc">${colon}</span>`
                    : `<span class="tok-str">${str}</span>`;
            if (bool) return `<span class="tok-bool">${m}</span>`;
            if (m === 'null') return `<span class="tok-null">${m}</span>`;
            if (/^[{}[\],]$/.test(m)) return `<span class="tok-punc">${m}</span>`;
            return `<span class="tok-num">${m}</span>`;
        },
    );
}
