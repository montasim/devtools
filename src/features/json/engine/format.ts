import { escapeHtml, type Indent, type Json, type JsonObject, isObject } from './types';

function sortDeep(v: Json): Json {
    if (Array.isArray(v)) return v.map(sortDeep);
    if (isObject(v))
        return Object.keys(v)
            .sort((a, b) => a.localeCompare(b))
            .reduce<JsonObject>((o, k) => ((o[k] = sortDeep(v[k])), o), {});
    return v;
}

export const formatJson = (value: Json, indent: Indent = 2, sortKeys = false) =>
    JSON.stringify(sortKeys ? sortDeep(value) : value, null, indent === 'tab' ? '\t' : indent);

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
