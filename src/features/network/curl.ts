/*
 * cURL commands: read one the way a shell would (quotes, $'…', backslash line breaks), pick out
 * the request it makes, and write that request in other languages.
 */

import {
    generateCode,
    isCmdSyntax,
    parseCurl as parseSnippet,
    type CurlRequest as SnippetRequest,
} from './curl-snippets';

export interface CurlRequest {
    method: string;
    url: string;
    headers: [string, string][];
    /** The body as sent (-d values joined with &), or null. */
    body: string | null;
    /** -F fields: a multipart form instead of a body. */
    form: [string, string][];
    /** Flags that change nothing here but are worth knowing about (-k, -L…). */
    notes: string[];
}

/** Shell words: 'single', "double" (with \ escapes), $'ANSI-C', and \ + newline joins lines. */
export function shellWords(input: string): string[] {
    const words: string[] = [];
    let word = '';
    let has = false;
    const s = input.replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' '); // bash \ and Windows ^ continuations
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (/\s/.test(c)) {
            if (has) words.push(word);
            word = '';
            has = false;
        } else if (c === "'") {
            const end = s.indexOf("'", i + 1);
            word += s.slice(i + 1, end < 0 ? undefined : end);
            i = end < 0 ? s.length : end;
            has = true;
        } else if (c === '$' && s[i + 1] === "'") {
            let j = i + 2;
            for (; j < s.length && s[j] !== "'"; j++) {
                if (s[j] === '\\' && j + 1 < s.length) {
                    const e = s[++j];
                    word +=
                        { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' }[e] ??
                        `\\${e}`;
                } else word += s[j];
            }
            i = j;
            has = true;
        } else if (c === '"') {
            let j = i + 1;
            for (; j < s.length && s[j] !== '"'; j++) {
                if (s[j] === '\\' && '"\\$`'.includes(s[j + 1])) word += s[++j];
                else word += s[j];
            }
            i = j;
            has = true;
        } else if (c === '\\' && i + 1 < s.length) {
            word += s[++i];
            has = true;
        } else {
            word += c;
            has = true;
        }
    }
    if (has) words.push(word);
    return words;
}

const DATA = new Set([
    '-d',
    '--data',
    '--data-raw',
    '--data-binary',
    '--data-ascii',
    '--data-urlencode',
]);

/** The request a cURL command makes. Throws with a plain message when it isn't one. */
export function parseCurl(input: string): CurlRequest {
    const words = shellWords(input.trim());
    if (words[0]?.toLowerCase() !== 'curl')
        throw new Error('Start with curl, e.g. curl https://example.com');
    const out: CurlRequest = { method: '', url: '', headers: [], body: null, form: [], notes: [] };
    const data: string[] = [];
    let get = false;
    let basic: string | null = null;
    let head = false;
    for (let i = 1; i < words.length; i++) {
        let w = words[i];
        // --header=value and -HValue forms
        let inline: string | null = null;
        const eq = /^(--[a-z-]+)=(.*)$/s.exec(w);
        if (eq) [w, inline] = [eq[1], eq[2]];
        else if (/^-[HdXAeubF]./.test(w) && !w.startsWith('--'))
            [w, inline] = [w.slice(0, 2), w.slice(2)];
        const value = () => inline ?? words[++i] ?? '';
        if (w === '-X' || w === '--request') out.method = value().toUpperCase();
        else if (w === '-H' || w === '--header') {
            const h = value();
            const at = h.indexOf(':');
            if (at > 0) out.headers.push([h.slice(0, at).trim(), h.slice(at + 1).trim()]);
        } else if (DATA.has(w)) {
            const v = value();
            data.push(
                w === '--data-urlencode'
                    ? encodeData(v)
                    : w === '--data-raw' || w === '--data-binary'
                      ? v
                      : v.replace(/[\r\n]/g, ''),
            );
        } else if (w === '--json') {
            data.push(value());
            if (!out.headers.some(([k]) => /^content-type$/i.test(k)))
                out.headers.push(['Content-Type', 'application/json']);
            if (!out.headers.some(([k]) => /^accept$/i.test(k)))
                out.headers.push(['Accept', 'application/json']);
        } else if (w === '-F' || w === '--form' || w === '--form-string') {
            const f = value();
            const at = f.indexOf('=');
            if (at > 0) out.form.push([f.slice(0, at), f.slice(at + 1)]);
        } else if (w === '-u' || w === '--user') {
            basic = value();
        } else if (w === '-A' || w === '--user-agent') out.headers.push(['User-Agent', value()]);
        else if (w === '-e' || w === '--referer') out.headers.push(['Referer', value()]);
        else if (w === '-b' || w === '--cookie') out.headers.push(['Cookie', value()]);
        else if (w === '-G' || w === '--get') get = true;
        else if (w === '-I' || w === '--head') head = true;
        else if (w === '--url') out.url = value();
        else if (w === '-k' || w === '--insecure')
            out.notes.push('-k skips TLS certificate checks');
        else if (w === '-L' || w === '--location') out.notes.push('-L follows redirects');
        else if (
            [
                '-o',
                '--output',
                '-m',
                '--max-time',
                '--connect-timeout',
                '-w',
                '--write-out',
                '--retry',
                '-x',
                '--proxy',
            ].includes(w)
        ) {
            out.notes.push(`${w} ${value()} is ignored`);
        } else if (w.startsWith('-')) {
            if (
                ![
                    '--compressed',
                    '-s',
                    '--silent',
                    '-S',
                    '--show-error',
                    '-v',
                    '--verbose',
                    '-i',
                    '--include',
                    '-f',
                    '--fail',
                ].includes(w)
            )
                out.notes.push(`${w} is ignored`);
        } else if (!out.url) out.url = w;
    }
    if (!out.url) throw new Error('No URL in the command');
    // As curl does: an Authorization header you set wins over -u
    if (basic !== null && !out.headers.some(([k]) => /^authorization$/i.test(k)))
        out.headers.push([
            'Authorization',
            `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(basic)))}`,
        ]);
    if (!/^[a-z]+:\/\//i.test(out.url)) out.url = `http://${out.url}`;
    if (data.length) {
        if (get) {
            const u = new URL(out.url);
            out.url = `${out.url}${u.search ? '&' : '?'}${data.join('&')}`;
        } else {
            out.body = data.join('&');
            if (!out.headers.some(([k]) => /^content-type$/i.test(k)))
                out.headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
        }
    }
    out.method ||= head ? 'HEAD' : out.body !== null || out.form.length ? 'POST' : 'GET';
    return out;
}

/** --data-urlencode "name=value" encodes the value part. */
function encodeData(v: string) {
    const at = v.indexOf('=');
    return at < 0
        ? encodeURIComponent(v)
        : `${v.slice(0, at)}=${encodeURIComponent(v.slice(at + 1))}`;
}

export const LANGUAGES = [
    { value: 'fetch', label: 'fetch', language: 'typescript' },
    { value: 'axios', label: 'axios', language: 'typescript' },
    { value: 'python', label: 'Python', language: 'text' },
    { value: 'go', label: 'Go', language: 'text' },
    { value: 'httpie', label: 'HTTPie', language: 'text' },
    { value: 'powershell', label: 'PowerShell', language: 'text' },
    { value: 'node', label: 'Node.js', language: 'typescript' },
    { value: 'php', label: 'PHP', language: 'text' },
    { value: 'rust', label: 'Rust', language: 'text' },
] as const;
export type Language = (typeof LANGUAGES)[number]['value'];

const q = (s: string) =>
    "'" +
    JSON.stringify(s)
        .slice(1, -1)
        .replace(/'/g, "\\'")
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029') +
    "'";
const dq = (s: string) => JSON.stringify(s);
const isJson = (r: CurlRequest) =>
    r.headers.some(([k, v]) => /^content-type$/i.test(k) && /json/i.test(v)) &&
    !!r.body &&
    (() => {
        try {
            JSON.parse(r.body!);
            return true;
        } catch {
            return false;
        }
    })();

/** The same request in another language. */
export function toCode(r: CurlRequest, lang: Language): string {
    const json = isJson(r);
    switch (lang) {
        case 'node':
        case 'php':
        case 'rust':
            throw new Error('This target requires the original cURL command.');
        case 'fetch': {
            const lines = [
                `const response = await fetch(${q(r.url)}, {`,
                `  method: ${q(r.method)},`,
            ];
            if (r.headers.length)
                lines.push(
                    '  headers: {',
                    ...r.headers.map(([k, v]) => `    ${q(k)}: ${q(v)},`),
                    '  },',
                );
            if (r.form.length)
                lines.splice(
                    0,
                    0,
                    'const form = new FormData();',
                    ...r.form.map(([k, v]) => `form.append(${q(k)}, ${q(v)});`),
                    '',
                );
            if (r.form.length) lines.push('  body: form,');
            else if (r.body !== null)
                lines.push(
                    json
                        ? `  body: JSON.stringify(${JSON.stringify(JSON.parse(r.body), null, 2).replace(/\n/g, '\n  ')}),`
                        : `  body: ${q(r.body)},`,
                );
            lines.push(
                '});',
                json || r.headers.some(([k, v]) => /^accept$/i.test(k) && /json/.test(v))
                    ? 'const data = await response.json();'
                    : 'const text = await response.text();',
            );
            return lines.join('\n');
        }
        case 'axios': {
            const lines = [
                "import axios from 'axios';",
                '',
                'const { data } = await axios({',
                `  method: ${q(r.method.toLowerCase())},`,
                `  url: ${q(r.url)},`,
            ];
            if (r.headers.length)
                lines.push(
                    '  headers: {',
                    ...r.headers.map(([k, v]) => `    ${q(k)}: ${q(v)},`),
                    '  },',
                );
            if (r.form.length)
                lines.push(
                    `  data: { ${r.form.map(([k, v]) => `${q(k)}: ${q(v)}`).join(', ')} }, // sent as multipart with axios.postForm`,
                );
            else if (r.body !== null)
                lines.push(
                    json
                        ? `  data: ${JSON.stringify(JSON.parse(r.body), null, 2).replace(/\n/g, '\n  ')},`
                        : `  data: ${q(r.body)},`,
                );
            lines.push('});');
            return lines.join('\n');
        }
        case 'python': {
            const lines = ['import requests', ''];
            if (r.headers.length)
                lines.push(
                    'headers = {',
                    ...r.headers.map(([k, v]) => `    ${dq(k)}: ${dq(v)},`),
                    '}',
                    '',
                );
            const args = [dq(r.url)];
            if (r.headers.length) args.push('headers=headers');
            if (r.form.length) {
                lines.push(
                    `files = {${r.form.map(([k, v]) => `${dq(k)}: (None, ${dq(v)})`).join(', ')}}`,
                    '',
                );
                args.push('files=files');
            } else if (r.body !== null) {
                lines.push(
                    json
                        ? `payload = ${JSON.stringify(JSON.parse(r.body), null, 4)
                              .replace(/\btrue\b/g, 'True')
                              .replace(/\bfalse\b/g, 'False')
                              .replace(/\bnull\b/g, 'None')}`
                        : `payload = ${dq(r.body)}`,
                    '',
                );
                args.push(json ? 'json=payload' : 'data=payload');
            }
            lines.push(
                `response = requests.request(${dq(r.method)}, ${args.join(', ')})`,
                'print(response.status_code, response.text)',
            );
            return lines.join('\n');
        }
        case 'go': {
            const lines = ['package main', '', 'import (', '\t"fmt"', '\t"io"', '\t"net/http"'];
            if (r.body !== null) lines.push('\t"strings"');
            lines.push(')', '', 'func main() {');
            lines.push(
                r.body !== null
                    ? `\tbody := strings.NewReader(${'`' + r.body.replace(/`/g, '` + "`" + `') + '`'})`
                    : '\tvar body io.Reader',
            );
            lines.push(
                `\treq, err := http.NewRequest(${dq(r.method)}, ${dq(r.url)}, body)`,
                '\tif err != nil {',
                '\t\tpanic(err)',
                '\t}',
            );
            lines.push(...r.headers.map(([k, v]) => `\treq.Header.Set(${dq(k)}, ${dq(v)})`));
            lines.push(
                '\tres, err := http.DefaultClient.Do(req)',
                '\tif err != nil {',
                '\t\tpanic(err)',
                '\t}',
                '\tdefer res.Body.Close()',
                '\tout, _ := io.ReadAll(res.Body)',
                '\tfmt.Println(res.Status, string(out))',
                '}',
            );
            if (r.form.length)
                lines.splice(1, 0, '// -F form fields: build them with mime/multipart');
            return lines.join('\n');
        }
        case 'httpie': {
            const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
            const parts = [
                'http',
                ...(r.form.length ? ['--multipart'] : []),
                r.method,
                sq(r.url),
                ...r.headers.map(([k, v]) => sq(`${k}:${v}`)),
            ];
            if (r.form.length) parts.push(...r.form.map(([k, v]) => sq(`${k}=${v}`)));
            else if (r.body !== null) parts.push(`--raw ${sq(r.body)}`);
            return parts.join(' \\\n  ');
        }
        case 'powershell': {
            const ps = (s: string) => `'${s.replace(/'/g, "''")}'`;
            const lines: string[] = [];
            const headers = r.headers.filter(([k]) => !/^content-type$/i.test(k));
            const type = r.headers.find(([k]) => /^content-type$/i.test(k))?.[1];
            if (headers.length)
                lines.push(
                    '$headers = @{',
                    ...headers.map(([k, v]) => `    ${ps(k)} = ${ps(v)}`),
                    '}',
                );
            const args = [`-Method ${r.method}`, `-Uri ${ps(r.url)}`];
            if (headers.length) args.push('-Headers $headers');
            if (type) args.push(`-ContentType ${ps(type)}`);
            if (r.form.length)
                args.push(`-Form @{ ${r.form.map(([k, v]) => `${ps(k)} = ${ps(v)}`).join('; ')} }`);
            else if (r.body !== null) args.push(`-Body ${ps(r.body)}`);
            lines.push(`Invoke-RestMethod ${args.join(' `\n  ')}`);
            return lines.join('\n');
        }
    }
}

/** Back to a cURL command (the API builder's "Copy as cURL"). */
export function convertCurl(source: string, lang: Language, asyncRust = false) {
    const rich = parseSnippet(source);
    const richSyntax = isCmdSyntax(source) || /^\s*(?:\$\s+|curl\.exe\b)/i.test(source);
    const original = richSyntax ? requestSummary(rich) : parseCurl(source);
    const target = lang === 'fetch' ? 'javascript' : lang;
    const needsRich =
        richSyntax ||
        rich.insecure ||
        rich.followRedirects ||
        rich.body?.kind === 'multipart' ||
        rich.http2 ||
        rich.timeout !== null ||
        rich.compressed ||
        rich.notes.length > 0;
    const code =
        target === 'node' ||
        target === 'php' ||
        target === 'rust' ||
        ((target === 'javascript' ||
            target === 'python' ||
            target === 'go' ||
            target === 'httpie') &&
            needsRich)
            ? generateCode(rich, target, { rustAsync: asyncRust })
            : toCode(original, lang);
    const request = needsRich ? requestSummary(rich) : original;
    return { code, request };
}

function requestSummary(request: SnippetRequest): CurlRequest {
    const { method, url, body, notes, ignoredFlags, unknownFlags } = request;
    const headers = [...request.headers];
    if (request.auth && !headers.some(([name]) => /^authorization$/i.test(name))) {
        const credentials = new TextEncoder().encode(
            request.auth.user + ':' + request.auth.password,
        );
        let binary = '';
        for (const byte of credentials) binary += String.fromCharCode(byte);
        headers.push(['Authorization', 'Basic ' + btoa(binary)]);
    }
    return {
        method,
        url,
        headers,
        body: body && body.kind !== 'multipart' ? body.text : null,
        form:
            body?.kind === 'multipart'
                ? body.fields.map((field) => [
                      field.name,
                      'file' in field ? '@' + field.file : field.value,
                  ])
                : [],
        notes: [
            ...notes,
            ...ignoredFlags.map((flag) => flag + ' was ignored'),
            ...unknownFlags.map((flag) => flag + ' was not recognized'),
        ],
    };
}

export function toCurl(r: Pick<CurlRequest, 'method' | 'url' | 'headers' | 'body'>): string {
    const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
    const parts = ['curl', ...(r.method !== 'GET' || r.body ? [`-X ${r.method}`] : []), sq(r.url)];
    for (const [k, v] of r.headers) parts.push(`-H ${sq(`${k}: ${v}`)}`);
    if (r.body) parts.push(`--data-raw ${sq(r.body)}`);
    return parts.join(' \\\n  ');
}
