import { z } from 'zod';

import { headerLines, snippet, type HttpRequest } from '@/lib/http-snippet';
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { shellWords } from '@/tools/dev/shell';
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
    '--data-binary': 'raw',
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
};
const IGNORED_VALUES = new Set(
    '-o --output -m --max-time --connect-timeout -x --proxy -c --cookie-jar --cacert --cert --key -w --write-out --retry --resolve -T --upload-file --max-redirs -E -K --config'.split(
        ' ',
    ),
);
const LONE_FLAGS = 'sSLkivfgNOJ#0';

export type CurlRequest = HttpRequest & { notes: string[] };

export function readCurl(source: string): CurlRequest {
    const words = shellWords(source);
    if (!/(^|[/\\])curl(\.exe)?$/i.test(words[0] ?? ''))
        throw new ToolError('Not a cURL command', 'The command must start with “curl”.');
    let method = '';
    let url = '';
    let asQuery = false;
    let head = false;
    const headers: [string, string][] = [];
    const data: string[] = [];
    const notes: string[] = [];
    const has = (name: string) => headers.some(([key]) => key.toLowerCase() === name.toLowerCase());
    const add = (kind: string, value: string) => {
        if (kind === 'method') method = value.toUpperCase();
        if (kind === 'url') url = value;
        if (kind === 'header') {
            const at = value.search(/[:;]/);
            if (at > 0) headers.push([value.slice(0, at).trim(), value.slice(at + 1).trim()]);
        }
        if (kind === 'data' || kind === 'raw' || kind === 'json') {
            if (value.startsWith('@') && kind !== 'raw')
                notes.push(`the body comes from the file ${value.slice(1)}`);
            data.push(value);
        }
        if (kind === 'json')
            for (const [name, type] of [
                ['Content-Type', 'application/json'],
                ['Accept', 'application/json'],
            ] as const)
                if (!has(name)) headers.push([name, type]);
        if (kind === 'urlencode') {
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
        if (kind === 'user') headers.push(['Authorization', `Basic ${base64Of(bytesOf(value))}`]);
        if (kind === 'agent') headers.push(['User-Agent', value]);
        if (kind === 'referer') headers.push(['Referer', value]);
        if (kind === 'cookie') headers.push(['Cookie', value]);
        if (kind === 'form')
            throw new ToolError(
                'Form uploads aren’t converted',
                '-F sends files as multipart form data. Convert commands that use -d or --json.',
            );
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
        } else if (/^-[A-Za-z#0]/.test(word)) {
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
        } else if (!url) url = word;
        else notes.push('only the first URL is used');
    }
    if (!url) throw new ToolError('No URL', 'The command has no address to call.');
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `http://${url}`;
    const body = data.join('&');
    if (asQuery && body) url += `${url.includes('?') ? '&' : '?'}${body}`;
    const sent = asQuery ? '' : body;
    if (sent && !has('Content-Type'))
        headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
    return {
        method: method || (head ? 'HEAD' : sent ? 'POST' : 'GET'),
        url,
        headers,
        body: sent,
        notes: [...new Set(notes)],
    };
}

export const curlConverter = textTool({
    id: 'curl-converter',
    description:
        'Turn a cURL command into fetch, Axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell code.',
    options: {
        language: z
            .enum(['fetch', 'axios', 'python', 'go', 'httpie', 'powershell', 'node', 'php', 'rust'])
            .default('fetch')
            .describe('The language or tool to write'),
        rustAsync: z.boolean().default(false).describe('Rust only: use the async client'),
    },
    run: (text, options) => snippet(options.language, readCurl(text), options.rustAsync).join('\n'),
    summary: (_result, _options, input) => {
        const request = readCurl(input);
        return [
            request.method,
            countOf(request.headers.length, 'header'),
            ...(request.body ? ['With a body'] : []),
            ...request.notes,
        ];
    },
    api: ['curl', 'convert'],
    examples: [
        [
            'curl https://api.example.com/items -H \'Content-Type: application/json\' -d \'{"name":"Pen"}\'',
            {},
            "const res = await fetch('https://api.example.com/items', {\n    method: 'POST',\n    headers: {\n        'Content-Type': 'application/json',\n    },\n    body: JSON.stringify({\"name\":\"Pen\"}),\n});\nconst data = await res.json();",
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
