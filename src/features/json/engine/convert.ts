import { type Json, type JsonObject, isObject, typeOf } from './types';

// ---------- TypeScript ----------
const pascal = (s: string) =>
    s
        .replace(/[^A-Za-z0-9]+(.)?/g, (_, c?: string) => (c ? c.toUpperCase() : ''))
        .replace(/^./, (c) => c.toUpperCase()) || 'Item';
const safeProp = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));

/** Interfaces for the value; identical shapes are reused instead of repeated. */
export function toTypeScript(value: Json, rootName = 'Root'): string {
    const out: string[] = [];
    const seen = new Map<string, string>();
    const typeFor = (v: Json, name: string): string => {
        if (isObject(v)) return iface(v, name);
        if (Array.isArray(v)) {
            if (!v.length) return 'unknown[]';
            const types = [...new Set(v.map((x) => typeFor(x, name.replace(/s$/, '') || name)))];
            return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`;
        }
        return typeOf(v);
    };
    const iface = (obj: JsonObject, raw: string): string => {
        const name = pascal(raw);
        const body = Object.entries(obj)
            .map(
                ([k, v]) =>
                    `  ${safeProp(k)}${v === null ? '?' : ''}: ${v === null ? 'unknown' : typeFor(v, k)};`,
            )
            .join('\n');
        const known = seen.get(body);
        if (known) return known;
        seen.set(body, name);
        out.push(`export interface ${name} {\n${body}\n}`);
        return name;
    };
    const top = typeFor(value, rootName);
    if (!isObject(value)) out.push(`export type ${pascal(rootName)} = ${top};`);
    return out.reverse().join('\n\n');
}

// ---------- YAML ----------
const YAML_NEEDS_QUOTES =
    /^\s|\s$|^[-?:,[\]{}#&*!|>'"%@`]|: | #|\n|^(true|false|null|yes|no|on|off|~|[-+.\d][\d.eE:+-]*)$/i;
const yamlScalar = (x: Json) =>
    x === null
        ? 'null'
        : typeof x === 'string'
          ? x === '' || YAML_NEEDS_QUOTES.test(x)
              ? JSON.stringify(x)
              : x
          : String(x);
const isEmpty = (x: Json) =>
    Array.isArray(x) ? !x.length : isObject(x) ? !Object.keys(x).length : false;
const emptyOf = (x: Json) => (Array.isArray(x) ? '[]' : isObject(x) ? '{}' : yamlScalar(x));

export function toYAML(v: Json, ind = 0): string {
    const pad = '  '.repeat(ind);
    if (Array.isArray(v)) {
        if (!v.length) return '[]';
        return v
            .map((x) => {
                if (isObject(x) && !isEmpty(x)) return `${pad}- ${toYAML(x, ind + 1).trimStart()}`;
                if (Array.isArray(x) && x.length) return `${pad}-\n${toYAML(x, ind + 1)}`;
                return `${pad}- ${emptyOf(x)}`;
            })
            .join('\n');
    }
    if (isObject(v)) {
        if (!Object.keys(v).length) return '{}';
        return Object.entries(v)
            .map(([k, x]) => {
                const key = /^[\w.-]+$/.test(k) ? k : JSON.stringify(k);
                return (isObject(x) || Array.isArray(x)) && !isEmpty(x)
                    ? `${pad}${key}:\n${toYAML(x, ind + 1)}`
                    : `${pad}${key}: ${emptyOf(x)}`;
            })
            .join('\n');
    }
    return yamlScalar(v);
}

// ---------- CSV ----------
type Row = Record<string, Json | undefined>;
function flatten(obj: JsonObject, prefix = '', out: Row = {}): Row {
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (isObject(v)) flatten(v, key, out);
        else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
    }
    return out;
}

/** Rows and columns from a list of objects (nested fields become `a.b` columns). */
export function toTable(value: Json): { cols: string[]; rows: Row[] } {
    const list = Array.isArray(value)
        ? value
        : isObject(value)
          ? ((Object.values(value).find(Array.isArray) as Json[] | undefined) ?? [value])
          : null;
    if (!list || !list.length) throw new Error('CSV needs a list (array) of objects.');
    const rows = list.map((r) => (isObject(r) ? flatten(r) : { value: r }));
    return { cols: [...new Set(rows.flatMap((r) => Object.keys(r)))], rows };
}

export function toCSV(value: Json): string {
    const { cols, rows } = toTable(value);
    const cell = (x: Json | undefined) => {
        if (x === undefined || x === null) return '';
        const s = String(x);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
}

// ---------- XML ----------
export function toXML(value: Json, root = 'root'): string {
    const tag = (k: string) => (/^[A-Za-z_][\w.-]*$/.test(k) ? k : 'item');
    const esc = (s: Json) =>
        String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] ?? c);
    const node = (v: Json, name: string, ind: number): string => {
        const pad = '  '.repeat(ind);
        if (Array.isArray(v)) return v.map((i) => node(i, name, ind)).join('\n');
        if (isObject(v))
            return `${pad}<${name}>\n${Object.entries(v)
                .map(([k, c]) => node(c, tag(k), ind + 1))
                .join('\n')}\n${pad}</${name}>`;
        if (v === null) return `${pad}<${name}/>`;
        return `${pad}<${name}>${esc(v)}</${name}>`;
    };
    const body = Array.isArray(value)
        ? `<${root}>\n${node(value, 'item', 1)}\n</${root}>`
        : node(value, root, 0);
    return `<?xml version="1.0" encoding="UTF-8"?>\n${body}`;
}

// ---------- Strings ----------
export const escapeAsJsonString = (text: string) => JSON.stringify(text);
export function unescapeJsonString(text: string): string {
    const t = text.trim();
    if (t.startsWith('"') && t.endsWith('"')) return JSON.parse(t) as string;
    return JSON.parse(`"${t.replace(/(?<!\\)"/g, '\\"')}"`) as string;
}
