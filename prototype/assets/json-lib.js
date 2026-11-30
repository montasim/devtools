// Pure JSON helpers for the prototype. No DOM access here.
(function () {
    'use strict';

    const escHtml = (s) =>
        String(s).replace(
            /[&<>"']/g,
            (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
        );

    // ---------- Parse with a human-friendly error ----------
    function lineColFromPos(text, pos) {
        const before = text.slice(0, pos);
        const line = before.split('\n').length;
        const col = pos - before.lastIndexOf('\n');
        return { line, col };
    }

    function friendlyHint(text, line) {
        const src = text.split('\n')[line - 1] || '';
        const prev =
            text
                .split('\n')
                .slice(0, line - 1)
                .reverse()
                .find((l) => l.trim()) || '';
        if (/,\s*,/.test(src)) return 'There are two commas in a row — remove one of them.';
        if (/,\s*[}\]]/.test(src) || (/,\s*$/.test(prev) && /^\s*[}\]]/.test(src)))
            return 'Remove the trailing comma before the closing bracket.';
        if (/'[^']*'\s*:/.test(src) || /:\s*'[^']*'/.test(src))
            return 'JSON needs double quotes ("), not single quotes (\').';
        if (/^\s*[A-Za-z_$][\w$]*\s*:/.test(src))
            return 'Keys must be wrapped in double quotes, e.g. "name": …';
        if (/"\s*$/.test(prev.trim()) || /[\d\]}el]\s*$/.test(prev.trim()))
            return 'A comma is probably missing at the end of the previous line.';
        if (/\/\/|\/\*/.test(src)) return 'Comments are not allowed in JSON.';
        return 'Check the highlighted line for a missing quote, comma or bracket.';
    }

    function parse(text) {
        if (!text || !text.trim()) return { ok: false, empty: true };
        try {
            return { ok: true, value: JSON.parse(text) };
        } catch (e) {
            const msg = String(e.message);
            let line, col;
            const lc = msg.match(/line (\d+) column (\d+)/);
            const pos = msg.match(/position (\d+)/);
            if (lc) {
                line = +lc[1];
                col = +lc[2];
            } else if (pos) ({ line, col } = lineColFromPos(text, +pos[1]));
            else ({ line, col } = lineColFromPos(text, text.length));
            const short = msg
                .replace(/^JSON\.parse: /, '')
                .replace(/ in JSON.*$/, '')
                .replace(/^Unexpected/, 'Unexpected');
            return {
                ok: false,
                error: { line, col, message: short, hint: friendlyHint(text, line) },
            };
        }
    }

    // ---------- Format / minify ----------
    function sortDeep(v) {
        if (Array.isArray(v)) return v.map(sortDeep);
        if (v && typeof v === 'object')
            return Object.keys(v)
                .sort((a, b) => a.localeCompare(b))
                .reduce((o, k) => ((o[k] = sortDeep(v[k])), o), {});
        return v;
    }
    const format = (value, indent = 2, sortKeys = false) =>
        JSON.stringify(
            sortKeys ? sortDeep(value) : value,
            null,
            indent === 'tab' ? '\t' : Number(indent),
        );
    const minify = (value) => JSON.stringify(value);

    // ---------- Syntax highlight (for output panes) ----------
    function highlight(json) {
        return escHtml(json).replace(
            /(&quot;(?:\\.|[^&\\]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],]/g,
            (m, str, colon, bool) => {
                if (str)
                    return colon
                        ? `<span class="tok-key">${str}</span><span class="tok-punc">${colon}</span>`
                        : `<span class="tok-str">${str}</span>`;
                if (bool) return `<span class="tok-bool">${m}</span>`;
                if (m === 'null') return `<span class="tok-null">${m}</span>`;
                if (/^[{}\[\],]$/.test(m)) return `<span class="tok-punc">${m}</span>`;
                return `<span class="tok-num">${m}</span>`;
            },
        );
    }

    // ---------- Inspect ----------
    const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
    function inspect(value, text) {
        const counts = { object: 0, array: 0, string: 0, number: 0, boolean: 0, null: 0 };
        let depth = 0,
            keys = 0;
        const paths = [];
        (function walk(v, d, path) {
            depth = Math.max(depth, d);
            const t = typeOf(v);
            counts[t]++;
            if (paths.length < 400)
                paths.push({
                    path: path || '$',
                    type: t,
                    preview:
                        t === 'object'
                            ? `${Object.keys(v).length} keys`
                            : t === 'array'
                              ? `${v.length} items`
                              : JSON.stringify(v),
                });
            if (t === 'object')
                for (const k of Object.keys(v)) {
                    keys++;
                    walk(
                        v[k],
                        d + 1,
                        `${path || '$'}.${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `["${k}"]`}`,
                    );
                }
            if (t === 'array') v.forEach((x, i) => walk(x, d + 1, `${path || '$'}[${i}]`));
        })(value, 0, '');
        return {
            rootType: typeOf(value),
            topLevel:
                typeOf(value) === 'object'
                    ? Object.keys(value).length
                    : typeOf(value) === 'array'
                      ? value.length
                      : 1,
            keys,
            depth,
            counts,
            paths,
            bytes: new Blob([text]).size,
            minBytes: new Blob([JSON.stringify(value)]).size,
        };
    }

    // ---------- Tree (HTML) ----------
    function tree(value, key = null, depth = 0) {
        const t = typeOf(value);
        const label =
            key === null
                ? '<span class="text-slate-500 dark:text-slate-400">root</span>'
                : `<span class="tok-key">${escHtml(key)}</span>`;
        if (t === 'object' || t === 'array') {
            const entries = t === 'object' ? Object.entries(value) : value.map((v, i) => [i, v]);
            const meta =
                t === 'object'
                    ? `{ } ${entries.length} key${entries.length === 1 ? '' : 's'}`
                    : `[ ] ${entries.length} item${entries.length === 1 ? '' : 's'}`;
            return `<details ${depth < 2 ? 'open' : ''} class="pl-${depth ? 4 : 0}">
<summary class="flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-slate-100 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-brand-500"><i class="chev hgi-stroke hgi-arrow-right-01 text-xs text-slate-400"></i>${label}<span class="text-xs text-slate-400">${meta}</span></summary>
<div class="ml-2 border-l border-slate-200 pl-2 dark:border-white/10">${entries.map(([k, v]) => tree(v, String(k), depth + 1)).join('')}</div></details>`;
        }
        const cls = { string: 'tok-str', number: 'tok-num', boolean: 'tok-bool', null: 'tok-null' }[
            t
        ];
        return `<div class="flex items-baseline gap-1.5 px-1 py-0.5 pl-5"><span>${label}</span><span class="tok-punc">:</span><span class="${cls} break-all">${escHtml(JSON.stringify(value))}</span></div>`;
    }

    // ---------- Converters ----------
    const pascal = (s) =>
        String(s)
            .replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''))
            .replace(/^./, (c) => c.toUpperCase()) || 'Item';
    function toTypeScript(value, rootName = 'Root') {
        const out = [];
        const seen = new Map();
        function typeFor(v, name) {
            const t = typeOf(v);
            if (t === 'object') return iface(v, name);
            if (t === 'array') {
                if (!v.length) return 'unknown[]';
                const types = [
                    ...new Set(v.map((x) => typeFor(x, name.replace(/s$/, '') || name))),
                ];
                return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`;
            }
            return t;
        }
        function iface(obj, name) {
            name = pascal(name);
            const body = Object.entries(obj)
                .map(
                    ([k, v]) =>
                        `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${v === null ? '?' : ''}: ${v === null ? 'unknown' : typeFor(v, k)};`,
                )
                .join('\n');
            const sig = body;
            if (seen.has(sig)) return seen.get(sig);
            seen.set(sig, name);
            out.push(`export interface ${name} {\n${body}\n}`);
            return name;
        }
        const top = typeFor(value, rootName);
        if (typeOf(value) !== 'object') out.push(`export type ${pascal(rootName)} = ${top};`);
        return out.reverse().join('\n\n');
    }

    function toYAML(v, ind = 0) {
        const pad = '  '.repeat(ind);
        const scalar = (x) => {
            if (x === null) return 'null';
            if (typeof x === 'string')
                return x === '' ||
                    /^\s|\s$|^[-?:,\[\]{}#&*!|>'"%@`]|: | #|\n|^(true|false|null|yes|no|on|off|~|[-+.\d][\d.eE:+-]*)$/i.test(
                        x,
                    )
                    ? JSON.stringify(x)
                    : x;
            return String(x);
        };
        const t = typeOf(v);
        if (t === 'array') {
            if (!v.length) return '[]';
            return v
                .map((x) => {
                    const tx = typeOf(x);
                    if (tx === 'object' && Object.keys(x).length)
                        return `${pad}- ${toYAML(x, ind + 1).trimStart()}`;
                    if (tx === 'array' && x.length) return `${pad}-\n${toYAML(x, ind + 1)}`;
                    return `${pad}- ${tx === 'object' ? '{}' : tx === 'array' ? '[]' : scalar(x)}`;
                })
                .join('\n');
        }
        if (t === 'object') {
            if (!Object.keys(v).length) return '{}';
            return Object.entries(v)
                .map(([k, x]) => {
                    const tx = typeOf(x);
                    const key = /^[\w.-]+$/.test(k) ? k : JSON.stringify(k);
                    if ((tx === 'object' && Object.keys(x).length) || (tx === 'array' && x.length))
                        return `${pad}${key}:\n${toYAML(x, ind + 1)}`;
                    return `${pad}${key}: ${tx === 'object' ? '{}' : tx === 'array' ? '[]' : scalar(x)}`;
                })
                .join('\n');
        }
        return scalar(v);
    }

    function flatten(obj, prefix = '', out = {}) {
        for (const [k, v] of Object.entries(obj)) {
            const key = prefix ? `${prefix}.${k}` : k;
            if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
            else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
        }
        return out;
    }
    function toCSV(value) {
        let rows = Array.isArray(value)
            ? value
            : typeOf(value) === 'object'
              ? Object.values(value).find(Array.isArray) || [value]
              : null;
        if (!rows || !rows.length) throw new Error('CSV needs a list (array) of objects.');
        rows = rows.map((r) => (typeOf(r) === 'object' ? flatten(r) : { value: r }));
        const cols = [...new Set(rows.flatMap(Object.keys))];
        const cell = (x) => {
            if (x === undefined || x === null) return '';
            const s = String(x);
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join(
            '\n',
        );
    }

    function toXML(value, root = 'root') {
        const tag = (k) => (/^[A-Za-z_][\w.-]*$/.test(k) ? k : 'item');
        const x = (s) =>
            String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
        function node(v, name, ind) {
            const pad = '  '.repeat(ind);
            const t = typeOf(v);
            if (t === 'array') return v.map((i) => node(i, name, ind)).join('\n');
            if (t === 'object')
                return `${pad}<${name}>\n${Object.entries(v)
                    .map(([k, c]) => node(c, tag(k), ind + 1))
                    .join('\n')}\n${pad}</${name}>`;
            if (t === 'null') return `${pad}<${name}/>`;
            return `${pad}<${name}>${x(v)}</${name}>`;
        }
        const body =
            typeOf(value) === 'array'
                ? `<${root}>\n${node(value, 'item', 1)}\n</${root}>`
                : node(value, root, 0);
        return `<?xml version="1.0" encoding="UTF-8"?>\n${body}`;
    }

    // TOON (Token-Oriented Object Notation) — compact subset: key: value, tabular arrays, inline primitive arrays.
    function toonScalar(v) {
        if (v === null) return 'null';
        if (typeof v === 'string')
            return v === '' || /[,:\n"]|^\s|\s$|^(true|false|null|-?\d+(\.\d+)?)$/.test(v)
                ? JSON.stringify(v)
                : v;
        return String(v);
    }
    function toTOON(v, ind = 0) {
        const pad = '  '.repeat(ind);
        const t = typeOf(v);
        if (t !== 'object') return pad + toonScalar(v);
        return Object.entries(v)
            .map(([k, x]) => {
                const tx = typeOf(x);
                if (tx === 'array') {
                    const allPrim = x.every((i) => typeOf(i) !== 'object' && typeOf(i) !== 'array');
                    if (allPrim) return `${pad}${k}[${x.length}]: ${x.map(toonScalar).join(',')}`;
                    const allObj = x.every((i) => typeOf(i) === 'object');
                    const cols = allObj ? Object.keys(x[0] || {}) : [];
                    const uniform =
                        allObj &&
                        x.every(
                            (i) =>
                                Object.keys(i).join() === cols.join() &&
                                Object.values(i).every(
                                    (c) => typeOf(c) !== 'object' && typeOf(c) !== 'array',
                                ),
                        );
                    if (uniform)
                        return `${pad}${k}[${x.length}]{${cols.join(',')}}:\n${x.map((i) => `${pad}  ${cols.map((c) => toonScalar(i[c])).join(',')}`).join('\n')}`;
                    return `${pad}${k}[${x.length}]:\n${x.map((i) => `${pad}  - ${JSON.stringify(i)}`).join('\n')}`;
                }
                if (tx === 'object') return `${pad}${k}:\n${toTOON(x, ind + 1)}`;
                return `${pad}${k}: ${toonScalar(x)}`;
            })
            .join('\n');
    }
    function fromTOONScalar(s) {
        s = s.trim();
        if (s.startsWith('"')) return JSON.parse(s);
        if (s === 'null') return null;
        if (s === 'true' || s === 'false') return s === 'true';
        if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
        return s;
    }
    function splitRow(s) {
        const out = [];
        let cur = '',
            q = false;
        for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (c === '"' && s[i - 1] !== '\\') q = !q;
            if (c === ',' && !q) {
                out.push(cur);
                cur = '';
            } else cur += c;
        }
        out.push(cur);
        return out.map(fromTOONScalar);
    }
    function fromTOON(text) {
        const lines = text
            .replace(/\t/g, '  ')
            .split('\n')
            .filter((l) => l.trim() && !l.trim().startsWith('#'));
        let i = 0;
        const indentOf = (l) => l.match(/^ */)[0].length;
        function block(level) {
            const obj = {};
            while (i < lines.length && indentOf(lines[i]) >= level) {
                const line = lines[i].trim();
                const m = line.match(/^("[^"]*"|[^:\[]+)(\[(\d+)\])?(\{([^}]*)\})?:\s*(.*)$/);
                if (!m) throw new Error(`Line ${i + 1}: expected "key: value".`);
                const key = m[1].startsWith('"') ? JSON.parse(m[1]) : m[1].trim();
                const rest = m[6];
                i++;
                if (m[2] && m[4]) {
                    const cols = m[5].split(',').map((c) => c.trim());
                    const arr = [];
                    while (i < lines.length && indentOf(lines[i]) > level) {
                        const vals = splitRow(lines[i].trim());
                        arr.push(Object.fromEntries(cols.map((c, j) => [c, vals[j]])));
                        i++;
                    }
                    obj[key] = arr;
                } else if (m[2]) {
                    if (rest) obj[key] = splitRow(rest);
                    else {
                        const arr = [];
                        while (i < lines.length && indentOf(lines[i]) > level) {
                            arr.push(JSON.parse(lines[i].trim().replace(/^-\s*/, '')));
                            i++;
                        }
                        obj[key] = arr;
                    }
                } else if (rest === '') {
                    obj[key] = block(i < lines.length ? indentOf(lines[i]) : level + 2);
                } else obj[key] = fromTOONScalar(rest);
            }
            return obj;
        }
        if (!lines.length) throw new Error('Nothing to convert.');
        return block(indentOf(lines[0]));
    }

    // ---------- JSON Schema (draft-07): generate + a small validator ----------
    function schemaFor(v) {
        const t = typeOf(v);
        if (t === 'object')
            return {
                type: 'object',
                properties: Object.fromEntries(
                    Object.entries(v).map(([k, x]) => [k, schemaFor(x)]),
                ),
                required: Object.keys(v),
            };
        if (t === 'array') return { type: 'array', items: v.length ? schemaFor(v[0]) : {} };
        if (t === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' };
        return { type: t };
    }
    const generateSchema = (v) => ({
        $schema: 'http://json-schema.org/draft-07/schema#',
        ...schemaFor(v),
    });

    function validate(data, schema, path = '$', errors = []) {
        if (!schema || typeof schema !== 'object') return errors;
        const t = typeOf(data);
        if (schema.type) {
            const types = [].concat(schema.type);
            const ok = types.some(
                (s) =>
                    s === t ||
                    (s === 'integer' && t === 'number' && Number.isInteger(data)) ||
                    (s === 'number' && t === 'number'),
            );
            if (!ok) {
                errors.push({ path, message: `should be ${types.join(' or ')}, but is ${t}` });
                return errors;
            }
        }
        if (schema.enum && !schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(data)))
            errors.push({
                path,
                message: `should be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`,
            });
        if (t === 'string') {
            if (schema.minLength != null && data.length < schema.minLength)
                errors.push({
                    path,
                    message: `should have at least ${schema.minLength} characters`,
                });
            if (schema.pattern && !new RegExp(schema.pattern).test(data))
                errors.push({ path, message: `should match pattern ${schema.pattern}` });
        }
        if (t === 'number') {
            if (schema.minimum != null && data < schema.minimum)
                errors.push({ path, message: `should be ≥ ${schema.minimum}` });
            if (schema.maximum != null && data > schema.maximum)
                errors.push({ path, message: `should be ≤ ${schema.maximum}` });
        }
        if (t === 'object') {
            (schema.required || []).forEach((k) => {
                if (!(k in data))
                    errors.push({ path, message: `is missing required field "${k}"` });
            });
            Object.entries(schema.properties || {}).forEach(([k, s]) => {
                if (k in data) validate(data[k], s, `${path}.${k}`, errors);
            });
            if (schema.additionalProperties === false)
                Object.keys(data)
                    .filter((k) => !(schema.properties || {})[k])
                    .forEach((k) => errors.push({ path, message: `has unexpected field "${k}"` }));
        }
        if (t === 'array' && schema.items)
            data.forEach((x, i) => validate(x, schema.items, `${path}[${i}]`, errors));
        return errors;
    }

    // ---------- Structural diff ----------
    function diff(a, b, opts = {}, path = '$', out = []) {
        const ta = typeOf(a),
            tb = typeOf(b);
        if (ta !== tb) {
            out.push({ kind: 'changed', path, from: a, to: b });
            return out;
        }
        if (ta === 'object') {
            const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
            if (!opts.ignoreOrder) {
                const ka = Object.keys(a).filter((k) => k in b),
                    kb = Object.keys(b).filter((k) => k in a);
                if (ka.join('\u0000') !== kb.join('\u0000'))
                    out.push({ kind: 'moved', path, from: ka, to: kb });
            }
            for (const k of keys) {
                const p = `${path}.${k}`;
                if (!(k in b)) out.push({ kind: 'removed', path: p, from: a[k] });
                else if (!(k in a)) out.push({ kind: 'added', path: p, to: b[k] });
                else diff(a[k], b[k], opts, p, out);
            }
            return out;
        }
        if (ta === 'array') {
            const n = Math.max(a.length, b.length);
            for (let i = 0; i < n; i++) {
                const p = `${path}[${i}]`;
                if (i >= b.length) out.push({ kind: 'removed', path: p, from: a[i] });
                else if (i >= a.length) out.push({ kind: 'added', path: p, to: b[i] });
                else diff(a[i], b[i], opts, p, out);
            }
            return out;
        }
        let x = a,
            y = b;
        if (opts.ignoreCase && typeof x === 'string') {
            x = x.toLowerCase();
            y = y.toLowerCase();
        }
        if (x !== y) out.push({ kind: 'changed', path, from: a, to: b });
        return out;
    }

    window.JsonLib = {
        escHtml,
        parse,
        format,
        minify,
        highlight,
        inspect,
        tree,
        typeOf,
        toTypeScript,
        toYAML,
        toCSV,
        toXML,
        toTOON,
        fromTOON,
        generateSchema,
        validate,
        diff,
    };
})();
