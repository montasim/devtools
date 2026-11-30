import { type Json, type JsonObject, isObject } from './types';

/** TOON (Token-Oriented Object Notation): `key: value`, tabular arrays and inline primitive arrays. */
const isPrimitive = (v: Json) => !isObject(v) && !Array.isArray(v);

function scalar(v: Json): string {
    if (v === null) return 'null';
    if (typeof v === 'string')
        return v === '' || /[,:\n"]|^\s|\s$|^(true|false|null|-?\d+(\.\d+)?)$/.test(v)
            ? JSON.stringify(v)
            : v;
    return String(v);
}

export function toTOON(v: Json, ind = 0): string {
    const pad = '  '.repeat(ind);
    if (!isObject(v)) return pad + scalar(v);
    return Object.entries(v)
        .map(([k, x]) => {
            if (Array.isArray(x)) {
                if (x.every(isPrimitive))
                    return `${pad}${k}[${x.length}]: ${x.map(scalar).join(',')}`;
                const cols = x.every(isObject) ? Object.keys((x[0] as JsonObject) ?? {}) : [];
                const uniform =
                    cols.length > 0 &&
                    x.every(
                        (i) =>
                            isObject(i) &&
                            Object.keys(i).join() === cols.join() &&
                            Object.values(i).every(isPrimitive),
                    );
                if (uniform)
                    return `${pad}${k}[${x.length}]{${cols.join(',')}}:\n${x.map((i) => `${pad}  ${cols.map((c) => scalar((i as JsonObject)[c])).join(',')}`).join('\n')}`;
                return `${pad}${k}[${x.length}]:\n${x.map((i) => `${pad}  - ${JSON.stringify(i)}`).join('\n')}`;
            }
            if (isObject(x)) return `${pad}${k}:\n${toTOON(x, ind + 1)}`;
            return `${pad}${k}: ${scalar(x)}`;
        })
        .join('\n');
}

function parseScalar(raw: string): Json {
    const s = raw.trim();
    if (s.startsWith('"')) return JSON.parse(s) as Json;
    if (s === 'null') return null;
    if (s === 'true' || s === 'false') return s === 'true';
    if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
    return s;
}

function splitRow(s: string): Json[] {
    const out: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '"' && s[i - 1] !== '\\') quoted = !quoted;
        if (c === ',' && !quoted) {
            out.push(cur);
            cur = '';
        } else cur += c;
    }
    out.push(cur);
    return out.map(parseScalar);
}

/** Parse TOON back into JSON. Throws `Line N: …` errors for the editor. */
export function fromTOON(text: string): Json {
    const lines = text
        .replace(/\t/g, '  ')
        .split('\n')
        .filter((l) => l.trim() && !l.trim().startsWith('#'));
    if (!lines.length) throw new Error('Line 1: Nothing to convert.');
    let i = 0;
    const indentOf = (l: string) => l.match(/^ */)?.[0].length ?? 0;
    const block = (level: number): JsonObject => {
        const obj: JsonObject = {};
        while (i < lines.length && indentOf(lines[i]) >= level) {
            const m = lines[i].trim().match(/^("[^"]*"|[^:[]+)(\[(\d+)\])?(\{([^}]*)\})?:\s*(.*)$/);
            if (!m) throw new Error(`Line ${i + 1}: expected "key: value".`);
            const key = m[1].startsWith('"') ? (JSON.parse(m[1]) as string) : m[1].trim();
            const rest = m[6];
            i++;
            if (m[2] && m[4]) {
                const cols = m[5].split(',').map((c) => c.trim());
                const arr: JsonObject[] = [];
                while (i < lines.length && indentOf(lines[i]) > level) {
                    const vals = splitRow(lines[i].trim());
                    arr.push(Object.fromEntries(cols.map((c, j) => [c, vals[j] ?? null])));
                    i++;
                }
                obj[key] = arr;
            } else if (m[2]) {
                if (rest) obj[key] = splitRow(rest);
                else {
                    const arr: Json[] = [];
                    while (i < lines.length && indentOf(lines[i]) > level)
                        arr.push(JSON.parse(lines[i++].trim().replace(/^-\s*/, '')) as Json);
                    obj[key] = arr;
                }
            } else if (rest === '')
                obj[key] = block(i < lines.length ? indentOf(lines[i]) : level + 2);
            else obj[key] = parseScalar(rest);
        }
        return obj;
    };
    return block(indentOf(lines[0]));
}
