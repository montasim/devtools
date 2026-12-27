import { z } from 'zod';

import {
    codeNotes,
    headerLines,
    losesBody,
    snippets,
    type FormPart,
    type HttpRequest,
} from '@/lib/http-snippet';
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { shellCommands } from '@/tools/dev/shell';
import { base64Of, bytesOf, textTool } from '@/tools/dev/text-tool';

const VALUE_FLAGS: Record<string, string> = {
    '-X': 'method',
    '--request': 'method',
    '-H': 'header',
    '--header': 'header',
    '-d': 'data',
    '--data': 'data',
    '--data-ascii': 'data',
    '--data-raw': 'raw',
    '--data-binary': 'data',
    '--data-urlencode': 'urlencode',
    '--json': 'json',
    '-u': 'user',
    '--user': 'user',
    '-A': 'agent',
    '--user-agent': 'agent',
    '-e': 'referer',
    '--referer': 'referer',
    '-b': 'cookie',
    '--cookie': 'cookie',
    '--url': 'url',
    '-F': 'form',
    '--form': 'form',
    '--form-string': 'plain',
    '--oauth2-bearer': 'bearer',
};
const IGNORED_VALUES = new Set(
    '-o --output -m --max-time --connect-timeout -x --proxy -c --cookie-jar --cacert --cert --key -w --write-out --retry --resolve -T --upload-file --max-redirs -E -K --config --limit-rate --interface -U --proxy-user -r --range --retry-delay --retry-max-time --cert-type --key-type --pass --ciphers --tls-max --dns-servers --doh-url --noproxy --connect-to --unix-socket --keepalive-time --keepalive-cnt --max-filesize -C --continue-at -y --speed-time -Y --speed-limit -z --time-cond -D --dump-header --output-dir --trace --trace-ascii --stderr --aws-sigv4 --request-target --proxy-header --rate --capath --pinnedpubkey --url-query --variable --abstract-unix-socket --alt-svc --create-file-mode --crlfile --curves --delegation --dns-interface --dns-ipv4-addr --dns-ipv6-addr --ech --egd-file --engine --etag-compare --etag-save --expect100-timeout --ftp-account --ftp-alternative-to-user --ftp-method -P --ftp-port --ftp-ssl-ccc-mode --happy-eyeballs-timeout-ms --haproxy-clientip --hostpubmd5 --hostpubsha256 --hsts --ip-tos --ipfs-gateway --knownhosts --krb --libcurl --local-port --login-options --mail-auth --mail-from --mail-rcpt --netrc-file --parallel-max --parallel-max-host --preproxy --proto --proto-default --proto-redir --proxy-cacert --proxy-capath --proxy-cert --proxy-cert-type --proxy-ciphers --proxy-crlfile --proxy-key --proxy-key-type --proxy-pass --proxy-pinnedpubkey --proxy-service-name --proxy-tls13-ciphers --proxy-tlsauthtype --proxy-tlspassword --proxy-tlsuser --proxy1.0 --pubkey -Q --quote --random-file --sasl-authzid --service-name --sigalgs --socks4 --socks4a --socks5 --socks5-gssapi-service --socks5-hostname --ssl-sessions -t --telnet-option --tftp-blksize --tls13-ciphers --tlsauthtype --tlspassword --tlsuser --trace-config --upload-flags --vlan-priority'.split(
        ' ',
    ),
);
const LONE_FLAGS = 'sSLkivfgNOJ#0';

export type CurlRequest = HttpRequest & { notes: string[] };

function formPart(text: string, plain: boolean): FormPart {
    const at = text.indexOf('=');
    if (at < 1)
        throw new ToolError(
            'Can’t read a form field',
            `“${text.slice(0, 60)}” isn’t “name=value”.`,
        );
    const name = text.slice(0, at);
    const given = text.slice(at + 1);
    if (plain) return { name, value: given };
    const mark = /^[@<]/.exec(given)?.[0];
    const rest = mark ? given.slice(1) : given;
    const cut = rest.search(/;\s*(?:type|filename|encoder|headers)=/i);
    const held = (cut < 0 ? rest : rest.slice(0, cut)).replace(/^"(.*)"$/s, '$1');
    const extra = (key: string) =>
        cut < 0
            ? undefined
            : new RegExp(`;\\s*${key}=("[^"]*"|[^;]*)`, 'i')
                  .exec(rest.slice(cut))?.[1]
                  ?.replace(/^"|"$/g, '');
    if (mark === '<' || (mark && held === '-'))
        throw new ToolError(
            'This form field can’t be converted',
            `“${name}” reads its text from a file or from another command. Write the text itself, or use @ to send the file.`,
        );
    const type = extra('type');
    return {
        name,
        value: mark ? (extra('filename') ?? '') : held,
        ...(mark ? { file: held } : {}),
        ...(type ? { type } : {}),
    };
}

const isCurl = (word = '') => /(^|[/\\])curl(\.exe)?$/i.test(word);

export function readCurl(source: string): CurlRequest[] {
    const commands = shellCommands(source, 'curl');
    const others = commands.filter(([word]) => !isCurl(word));
    if (others.length === commands.length)
        throw new ToolError('Not a cURL command', 'The command must start with “curl”.');
    const requests = commands
        .filter(([word]) => isCurl(word))
        .flatMap(([program = '', ...words]) => {
            const cuts = words.flatMap((word, at) => (/^(--next|-:)$/.test(word) ? [at] : []));
            return [-1, ...cuts].flatMap((cut, at) =>
                readRequest([program, ...words.slice(cut + 1, cuts[at])]),
            );
        });
    if (others.length)
        requests[0]?.notes.push(
            ...others.map(([word = '']) => `“${word.slice(0, 40)}” isn’t a cURL command, left out`),
        );
    return requests;
}

type GivenHeader = { name: string; value: string; typed: boolean };

function joinedHeaders(given: GivenHeader[]) {
    const kept = new Map<string, GivenHeader>();
    for (const header of given) {
        const id = header.name.toLowerCase();
        const before = kept.get(id);
        const both = before && (id === 'cookie' || (before.typed && header.typed));
        if (!before || both || header.typed || !before.typed)
            kept.set(id, {
                ...header,
                value: both
                    ? `${before.value}${id === 'cookie' ? '; ' : ', '}${header.value}`
                    : header.value,
            });
    }
    return [...kept.values()].map(({ name, value }): [string, string] => [name, value]);
}

function withQuery(url: string, query: string) {
    const [address = '', ...after] = url.split('#');
    const joint = address.includes('?') ? '&' : '?';
    return `${address}${joint}${query}${after.length ? `#${after.join('#')}` : ''}`;
}

const decoded = (text: string) => {
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
};

function signedIn(address: string) {
    const [, scheme = '', user = '', rest = ''] =
        /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]*)@(.*)$/is.exec(address) ?? [];
    if (!scheme) return { url: address, basic: '' };
    const at = user.indexOf(':');
    const name = decoded(at < 0 ? user : user.slice(0, at));
    const password = at < 0 ? '' : decoded(user.slice(at + 1));
    return { url: `${scheme}${rest}`, basic: base64Of(bytesOf(`${name}:${password}`)) };
}

function readRequest(words: string[]): CurlRequest[] {
    let method = '';
    const urls: string[] = [];
    const form: FormPart[] = [];
    let asQuery = false;
    let head = false;
    const given: GivenHeader[] = [];
    const removed = new Set<string>();
    const data: string[] = [];
    const notes: string[] = [];
    const set = (name: string, value: string, typed = false) => given.push({ name, value, typed });
    const fromFile = (value: string) => {
        if (value === '-')
            throw new ToolError(
                'The body isn’t in the command',
                'It comes from another command or a file. Write it in quotes after -d.',
            );
        notes.push(`the body comes from the file ${value}: add it yourself`);
    };
    const add = (kind: string, value: string) => {
        if (kind === 'method') method = value.toUpperCase();
        if (kind === 'url') urls.push(value);
        if (kind === 'header') {
            const at = value.search(/[:;]/);
            const name = value.slice(0, at).trim();
            const held = value.slice(at + 1).trim();
            if (value.startsWith('@'))
                notes.push(`the headers come from the file ${value.slice(1)}, left out`);
            else if (at > 0 && value[at] === ':' && !held) removed.add(name.toLowerCase());
            else if (at > 0) set(name, held, true);
        }
        if (kind === 'data' || kind === 'raw' || kind === 'json') {
            if (value.startsWith('@') && kind !== 'raw') fromFile(value.slice(1));
            data.push(kind === 'json' ? `${data.pop() ?? ''}${value}` : value);
        }
        if (kind === 'json') {
            set('Content-Type', 'application/json');
            set('Accept', 'application/json');
        }
        if (kind === 'urlencode' && !value.includes('=') && value.includes('@')) {
            fromFile(value.slice(value.indexOf('@') + 1));
            data.push(value);
        } else if (kind === 'urlencode') {
            const at = value.indexOf('=');
            data.push(
                at < 0
                    ? encodeURIComponent(value)
                    : `${value.slice(0, at + 1)}${encodeURIComponent(value.slice(at + 1))}`.replace(
                          /^=/,
                          '',
                      ),
            );
        }
        if (kind === 'user') set('Authorization', `Basic ${base64Of(bytesOf(value))}`);
        if (kind === 'agent') set('User-Agent', value);
        if (kind === 'referer') set('Referer', value);
        if (kind === 'cookie' && value.includes('=')) set('Cookie', value);
        else if (kind === 'cookie') notes.push(`the cookies come from the file ${value}, left out`);
        if (kind === 'bearer') set('Authorization', `Bearer ${value}`);
        if (kind === 'form' || kind === 'plain') form.push(formPart(value, kind === 'plain'));
    };
    for (let index = 1; index < words.length; index += 1) {
        const word = words[index] ?? '';
        const [flag = '', inline] = word.startsWith('--') ? word.split(/=(.*)/s) : [word];
        const next = () => {
            if (inline !== undefined) return inline;
            index += 1;
            const value = words[index];
            if (value === undefined)
                throw new ToolError('Value missing', `${flag} needs a value after it.`);
            return value;
        };
        if (VALUE_FLAGS[flag]) add(VALUE_FLAGS[flag], next());
        else if (IGNORED_VALUES.has(flag)) {
            next();
            notes.push(`${flag} left out`);
        } else if (flag === '-G' || flag === '--get') asQuery = true;
        else if (flag === '-I' || flag === '--head') head = true;
        else if (word.startsWith('--')) {
            if (!/^--(silent|show-error|location|compressed|include|verbose|fail)$/.test(flag))
                notes.push(`${flag} left out`);
        } else if (/^-[A-Za-z#\d]/.test(word)) {
            let rest = word.slice(1);
            while (rest) {
                const short = `-${rest[0]}`;
                rest = rest.slice(1);
                if (VALUE_FLAGS[short] || IGNORED_VALUES.has(short)) {
                    if (VALUE_FLAGS[short]) add(VALUE_FLAGS[short], rest || next());
                    else if (!rest) next();
                    break;
                }
                if (short === '-G') asQuery = true;
                else if (short === '-I') head = true;
                else if (!LONE_FLAGS.includes(short[1] ?? '')) notes.push(`${short} left out`);
                else if (short === '-k') notes.push('-k (skip certificate checks) left out');
            }
        } else urls.push(word);
    }
    if (!urls.length) throw new ToolError('No URL', 'The command has no address to call.');
    if (form.length && data.length)
        throw new ToolError(
            'Two kinds of body',
            'cURL can’t send -d and -F in one request. Keep one of them.',
        );
    const body = data.join('&');
    const sent = asQuery ? '' : body;
    const posts = data.length > 0 && !asQuery;
    const headers = joinedHeaders(
        given.filter(({ name, typed }) => typed || !removed.has(name.toLowerCase())),
    );
    if (
        posts &&
        !removed.has('content-type') &&
        !headers.some(([name]) => name.toLowerCase() === 'content-type')
    )
        headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
    const kept = form.length
        ? headers.filter(
              ([name, value]) =>
                  name.toLowerCase() !== 'content-type' || !/^multipart\/form-data/i.test(value),
          )
        : headers;
    if (kept.length < headers.length) notes.push('Content-Type left out: the form sets its own');
    return urls.map((address, index) => {
        const { url, basic } = signedIn(
            /^[a-z][a-z0-9+.-]*:\/\//i.test(address) ? address : `http://${address}`,
        );
        const signs =
            basic &&
            !removed.has('authorization') &&
            !kept.some(([name]) => name.toLowerCase() === 'authorization');
        return {
            method: method || (head ? 'HEAD' : posts || form.length ? 'POST' : 'GET'),
            url: asQuery && body ? withQuery(url, body) : url,
            headers: signs ? [...kept, ['Authorization', `Basic ${basic}`]] : kept,
            body: sent,
            ...(form.length ? { form } : {}),
            notes: index ? [] : [...new Set(notes)],
        };
    });
}

export const curlConverter = textTool({
    id: 'curl-converter',
    description:
        'Turn cURL commands into fetch, Axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell code, form uploads included.',
    options: {
        language: z
            .enum(['fetch', 'axios', 'python', 'go', 'httpie', 'powershell', 'node', 'php', 'rust'])
            .default('fetch')
            .describe('The language or tool to write'),
        rustAsync: z.boolean().default(false).describe('Rust only: use the async client'),
    },
    run: (text, options) =>
        snippets(options.language, readCurl(text), { rustAsync: options.rustAsync }).join('\n'),
    summary: (_result, options, input) => {
        const requests = readCurl(input);
        const [first] = requests;
        const parts = requests.flatMap((request) => request.form ?? []);
        const files = parts.filter((part) => part.file !== undefined).length;
        return [
            ...(first && requests.length === 1
                ? [
                      first.method,
                      countOf(first.headers.length, 'header'),
                      ...(first.body && !losesBody(options.language, first) ? ['With a body'] : []),
                  ]
                : [countOf(requests.length, 'request')]),
            ...(parts.length ? [countOf(parts.length, 'form field')] : []),
            ...(files ? [countOf(files, 'file')] : []),
            ...new Set(
                requests.flatMap((request) => [
                    ...request.notes,
                    ...codeNotes(options.language, request),
                ]),
            ),
        ];
    },
    api: ['curl', 'convert'],
    examples: [
        [
            'curl https://api.example.com/items -H \'Content-Type: application/json\' -d \'{"name":"Pen"}\'',
            {},
            "const res = await fetch('https://api.example.com/items', {\n    method: 'POST',\n    headers: {\n        'Content-Type': 'application/json',\n    },\n    body: JSON.stringify({\"name\":\"Pen\"}),\n});\nif (!res.ok) throw new Error('HTTP ' + res.status);\nconst data = await res.json();",
        ],
        [
            "curl https://a.example.com/1\ncurl -F 'photo=@pic.png;type=image/png' -F title=Sea https://b.example.com/2",
            { language: 'python' },
            'import requests\n\nres = requests.request("GET", "https://a.example.com/1",\n)\ndata = res.json()\n\nres2 = requests.request("POST", "https://b.example.com/2",\n    files=[\n        ("photo", ("pic.png", open("pic.png", "rb"), "image/png")),\n        ("title", (None, "Sea")),\n    ],\n)\ndata2 = res2.json()',
        ],
    ],
});

export const typedHeaders = (text: string) => {
    const bad = text
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line && !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+\s*:/.test(line));
    if (bad)
        throw new ToolError('Can’t read a header', `“${bad.slice(0, 60)}” isn’t “Name: value”.`);
    return headerLines(text);
};
