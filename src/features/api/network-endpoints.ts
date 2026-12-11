import { z } from 'zod';

import type { TaskResult } from '@/features/json/tasks/run-task';
import { judgeCors } from '@/features/network/cors';
import { LANGUAGES, type Language, parseCurl, convertCurl } from '@/features/network/curl';
import { dnsQuery, readDns } from '@/features/network/dns-insights';
import { cadence, feedChecks, parseFeed } from '@/features/network/feed';
import { buildCsp, cspIssues, cspSnippets, parseCsp } from '@/features/network/csp';
import { auditResponse, grade, parseHeaders, securityCheck } from '@/features/network/headers';
import { INBOX_ID } from '@/features/network/inbox';
import {
    binaryIp,
    countLabel,
    expandIp,
    formatIp,
    kindOf,
    parseIp,
    parseSubnet,
    reverseName,
} from '@/features/network/ip';
import {
    BODY_TYPES,
    type BodyType,
    jsonBodyError,
    sendsBody,
    withContentType,
    withParams,
} from '@/features/network/request';
import { readUserAgent, uaTokens } from '@/features/network/ua';

import { type Endpoint, noOptions, type Ran } from './endpoint';

/**
 * The REST API of the Web & network tools (/api/v1/tools/<tool>/<slug>). Each runs the page's own
 * code; requests, CORS checks, DNS lookups, feeds by URL and webhook inboxes go through the same
 * server functions as the pages (public addresses only, same rate limits).
 */

const carrying = <T>(copy: string, filename: string, data: T, mime = 'text/plain') =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime,
        data,
    }) as TaskResult & { data: T };
const dataOf = <T>(r: Ran) => (r.result as TaskResult & { data: T }).data;
const asData = (r: Ran) => dataOf<object>(r);
const json = (v: unknown) => JSON.stringify(v, null, 2);

const net = () => import('@/features/network/network.functions');

// Kept here (not imported from network.functions) so this list holds no server code
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;
const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'SRV', 'PTR'] as const;

const pairs = (what: string) =>
    z
        .array(z.tuple([z.string().max(256), z.string().max(8192)]))
        .max(60)
        .default([])
        .describe(`${what}, as [name, value] pairs`);

/** Send through the page's server function; its error (blocked address, timeout…) is the answer. */
async function send(req: {
    method: string;
    url: string;
    headers: [string, string][];
    body?: string;
}) {
    const { sendRequest } = await net();
    const res = await sendRequest({ data: { ...req, method: req.method as 'GET' } });
    if (!res.ok) throw new Error(res.error);
    return res.response;
}
type Fetched = Awaited<ReturnType<typeof send>>;
const response = (r: Fetched) =>
    carrying(r.body, 'response.txt', {
        status: r.status,
        statusText: r.statusText,
        url: r.url,
        redirects: r.redirects,
        time: r.time,
        size: r.size,
        truncated: r.truncated,
        headers: r.headers,
        body: r.body,
    });
const RESPONSE_EXAMPLE = {
    status: 200,
    statusText: 'OK',
    url: 'https://httpbin.org/get?page=2',
    redirects: [],
    time: 412,
    size: 254,
    truncated: false,
    headers: [
        ['content-type', 'application/json'],
        ['content-length', '254'],
    ],
    body: '{\n  "args": {\n    "page": "2"\n  }, …\n}',
};

// ---------- API builder ----------

export const API_BUILDER_ENDPOINTS: Endpoint[] = [
    {
        slug: 'request',
        task: 'api-request',
        summary: 'Request',
        description:
            'Send an HTTP request from this server (no CORS in the way; public addresses only) and get the status, headers and body back. Bodies over 1 MB are cut.',
        input: 'text',
        inputAbout: 'The address to send the request to (http or https)',
        // The remote reply may carry cookies or tokens: Save, Share and email leave it out
        secretReply: true,
        options: z.object({
            method: z
                .enum(METHODS)
                .default('GET')
                .describe(`Method: ${METHODS.join(', ')}`),
            params: pairs('Query parameters added to the address'),
            headers: pairs('Request headers'),
            body: z
                .string()
                .max(1_000_000)
                .default('')
                .describe('The body (not sent with GET or HEAD)'),
            bodyType: z
                .enum(BODY_TYPES.map((b) => b.value) as [BodyType, ...BodyType[]])
                .default('json')
                .describe(
                    'json, text or form: sets Content-Type when headers have none; json must parse',
                ),
        }),
        run: async (o, input) => {
            const method = o.method as string;
            const body = o.body as string;
            const bodyType = o.bodyType as BodyType;
            const bad = jsonBodyError(method, body, bodyType);
            if (bad) throw new Error(`The body is not valid JSON: ${bad}`);
            return response(
                await send({
                    method,
                    url: withParams(input.trim(), o.params as [string, string][]),
                    headers: withContentType(
                        o.headers as [string, string][],
                        method,
                        body,
                        bodyType,
                    ),
                    body: sendsBody(method, body) ? body : undefined,
                }),
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'https://httpbin.org/get',
                options: { params: [['page', '2']], headers: [['Accept', 'application/json']] },
            },
            result: RESPONSE_EXAMPLE,
            varies: true,
            live: true,
        },
    },
];

// ---------- cURL ----------

const LANGUAGE_VALUES = LANGUAGES.map((l) => l.value) as [Language, ...Language[]];

export const CURL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'curl-convert',
        summary: 'Convert',
        secretReply: true,
        description:
            'Convert a POSIX or Windows CMD cURL command to fetch, axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell.',
        input: 'text',
        inputAbout: 'A cURL command (Copy as cURL from the network panel gives one)',
        output: (o) => LANGUAGES.find((l) => l.value === o.language)?.language ?? 'text',
        options: z.object({
            language: z
                .enum(LANGUAGE_VALUES)
                .default('fetch')
                .describe(`The code to write: ${LANGUAGE_VALUES.join(', ')}`),
            rustAsync: z.boolean().default(false),
        }),
        run: (o, input) => {
            const { code, request } = convertCurl(
                input,
                o.language as Language,
                o.rustAsync as boolean,
            );
            return carrying(code, 'request.txt', { output: code, request });
        },
        shape: asData,
        example: {
            body: {
                input: 'curl -X POST https://api.example.com/items -H \'Content-Type: application/json\' -d \'{"name":"Pen"}\'',
                options: { language: 'fetch' },
            },
            result: {
                output: "const response = await fetch('https://api.example.com/items', {\n  method: 'POST',\n  headers: {\n    'Content-Type': 'application/json',\n  },\n  body: JSON.stringify({\n    \"name\": \"Pen\"\n  }),\n});\nconst data = await response.json();",
                request: {
                    method: 'POST',
                    url: 'https://api.example.com/items',
                    headers: [['Content-Type', 'application/json']],
                    body: '{"name":"Pen"}',
                    form: [],
                    notes: [],
                },
            },
        },
    },
    {
        slug: 'run',
        task: 'curl-run',
        summary: 'Run',
        description:
            'Run a cURL command from this server (public addresses only) and get the response. Form uploads (-F) can’t be sent; use -d.',
        input: 'text',
        inputAbout: 'A cURL command',
        secretReply: true,
        options: noOptions,
        run: async (_o, input) => {
            const req = parseCurl(input);
            if (req.form.length)
                throw new Error('Form uploads (-F) can’t be sent from here; use -d or --data-raw.');
            return response(
                await send({
                    method: req.method,
                    url: req.url,
                    headers: req.headers,
                    body: req.body ?? undefined,
                }),
            );
        },
        shape: asData,
        example: {
            body: { input: "curl 'https://httpbin.org/get?page=2' -H 'Accept: application/json'" },
            result: RESPONSE_EXAMPLE,
            varies: true,
            live: true,
        },
    },
];

// ---------- Webhook inbox ----------

const inboxId = z.object({
    id: z
        .string()
        .regex(INBOX_ID, 'An inbox id is 16 lower-case letters and digits')
        .describe('The inbox id New gave you'),
});

export const WEBHOOK_ENDPOINTS: Endpoint[] = [
    {
        slug: 'new',
        task: 'webhook-inbox',
        summary: 'New inbox',
        description:
            'A new inbox: an address that records every request sent to it (any method). Requests are kept 24 hours, the last 100 per inbox. Anyone with the address can read them: keep it to yourself.',
        input: 'none',
        options: noOptions,
        run: async () => {
            const { newInbox } = await net();
            const box = await newInbox();
            return carrying(box.url, 'webhook-address.txt', box);
        },
        shape: asData,
        example: {
            body: {},
            result: {
                id: 'k2m9q4x7a1b8c3d6',
                url: 'https://devtools.example/api/webhook/k2m9q4x7a1b8c3d6',
            },
            varies: true,
            live: true,
        },
    },
    {
        slug: 'requests',
        task: 'webhook-inbox',
        summary: 'Requests',
        description:
            'The requests an inbox has caught, newest first: method, path, query, headers, body (first 64 KB), sender and time.',
        input: 'none',
        options: inboxId,
        run: async (o) => {
            const { readInbox } = await net();
            const list = await readInbox({ data: { id: o.id as string } });
            const requests = list.map((r) => ({ ...r, at: new Date(r.at).toISOString() }));
            return carrying(json(requests), 'webhook-requests.json', requests, 'application/json');
        },
        shape: (r) => {
            const requests = dataOf<object[]>(r);
            return { count: requests.length, requests };
        },
        example: {
            body: { options: { id: 'k2m9q4x7a1b8c3d6' } },
            result: {
                count: 1,
                requests: [
                    {
                        id: '6f1c2d3e-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
                        method: 'POST',
                        path: '/api/webhook/k2m9q4x7a1b8c3d6',
                        query: [['source', 'shop']],
                        headers: [
                            ['content-type', 'application/json'],
                            ['x-event', 'order.created'],
                        ],
                        body: '{"event":"order.created","order":{"id":1042}}',
                        size: 45,
                        truncated: false,
                        contentType: 'application/json',
                        from: '203.0.113.7',
                        at: '2026-12-03T10:00:00.000Z',
                    },
                ],
            },
            varies: true,
            live: true,
        },
    },
    {
        slug: 'clear',
        task: 'webhook-inbox',
        summary: 'Clear',
        description: 'Empty an inbox. The address keeps working for new requests.',
        input: 'none',
        options: inboxId,
        run: async (o) => {
            const { emptyInbox } = await net();
            const r = await emptyInbox({ data: { id: o.id as string } });
            return carrying('cleared', 'clear.txt', { cleared: r.ok });
        },
        shape: asData,
        example: {
            body: { options: { id: 'k2m9q4x7a1b8c3d6' } },
            result: { cleared: true },
            live: true,
        },
    },
];

// ---------- CORS ----------

export const CORS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'cors-check',
        summary: 'Check',
        description:
            'Ask an address the way a browser would (the preflight when one is needed, then the request) and say whether a page on your origin could read the answer, header by header.',
        input: 'text',
        inputAbout: 'The address to check (http or https)',
        options: z.object({
            origin: z
                .string()
                .min(1)
                .max(512)
                .describe('The site asking, like https://app.example.com'),
            method: z
                .enum(METHODS)
                .default('GET')
                .describe(`Method: ${METHODS.join(', ')}`),
            headers: z
                .string()
                .max(512)
                .default('')
                .describe('Request headers the page would send, comma-separated'),
            credentials: z
                .boolean()
                .default(false)
                .describe('Whether the page sends cookies or auth'),
        }),
        run: async (o, input) => {
            const ask = {
                origin: (o.origin as string).trim(),
                method: o.method as string,
                headers: (o.headers as string)
                    .split(',')
                    .map((h) => h.trim().toLowerCase())
                    .filter(Boolean),
                credentials: o.credentials as boolean,
            };
            const { checkCors } = await net();
            const { preflight, actual } = await checkCors({
                data: {
                    url: input.trim(),
                    origin: ask.origin,
                    method: ask.method as 'GET',
                    headers: ask.headers.join(', '),
                    credentials: ask.credentials,
                },
            });
            const verdict = judgeCors(
                ask,
                preflight.ok ? preflight.headers : null,
                actual.ok ? actual.headers : null,
            );
            return carrying(
                verdict.rows
                    .map(
                        (r) =>
                            `${r.label}\tasks: ${r.asked || '-'}\tallows: ${r.allowed}\t${r.level}${r.note ? `\t${r.note}` : ''}`,
                    )
                    .join('\n'),
                'cors.txt',
                { ...verdict, ask, preflight: verdict.preflighted ? preflight : null, actual },
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'https://api.github.com/zen',
                options: { origin: 'https://app.example.com', method: 'GET' },
            },
            result: {
                preflighted: false,
                allowed: true,
                failure: '',
                rows: [
                    {
                        label: 'Origin',
                        asked: 'https://app.example.com',
                        allowed: '*',
                        level: 'good',
                        note: '',
                    },
                ],
                ask: {
                    origin: 'https://app.example.com',
                    method: 'GET',
                    headers: [],
                    credentials: false,
                },
                preflight: null,
                actual: {
                    ok: true,
                    status: 200,
                    statusText: 'OK',
                    headers: [['access-control-allow-origin', '*']],
                    time: 180,
                },
            },
            varies: true,
            live: true,
        },
    },
];

// ---------- DNS ----------

export const DNS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'lookup',
        task: 'dns-lookup',
        summary: 'Lookup',
        description:
            'A domain’s records from public resolvers (Cloudflare, then Google), and what they say: addresses, mail and DNS hosts, SPF, verified services, who may issue certificates.',
        input: 'text',
        inputAbout: 'A domain (a pasted URL works) or an IP address',
        options: z.object({
            type: z
                .enum(['all', ...DNS_TYPES])
                .default('all')
                .describe(
                    `all (the common types, or PTR for an IP address), or one of ${DNS_TYPES.join(', ')}`,
                ),
        }),
        run: async (o, input) => {
            const q = dnsQuery(input, o.type as 'all');
            if (!q) throw new Error('Send a domain or an IP address.');
            const { lookupDns } = await net();
            const r = await lookupDns({ data: q });
            const found = r.results.filter((x) => x.records.length);
            return carrying(
                found
                    .flatMap((x) =>
                        x.records.map(
                            (rec) =>
                                `${x.type}\t${rec.priority !== undefined ? `${rec.priority} ` : ''}${rec.value}`,
                        ),
                    )
                    .join('\n'),
                'dns.txt',
                { ...r, insights: r.exists ? readDns(r.results) : null },
            );
        },
        shape: asData,
        example: {
            body: { input: 'github.com', options: { type: 'MX' } },
            result: {
                name: 'github.com',
                time: 24,
                resolver: '1.1.1.1 · 8.8.8.8',
                exists: true,
                results: [
                    {
                        type: 'MX',
                        records: [{ value: 'github-com.mail.protection.outlook.com', priority: 0 }],
                        error: '',
                    },
                ],
                insights: {
                    addresses: [],
                    alias: '',
                    mail: {
                        provider: 'Microsoft 365',
                        hosts: ['github-com.mail.protection.outlook.com'],
                    },
                    dnsHost: null,
                    spf: null,
                    spfCount: 0,
                    verified: [],
                    caa: [],
                    other: 0,
                },
            },
            varies: true,
            live: true,
        },
    },
];

// ---------- IP tools ----------

export const IP_ENDPOINTS: Endpoint[] = [
    {
        slug: 'analyze',
        task: 'ip-analyze',
        summary: 'Analyze',
        description:
            'What kind of address it is (public, private, carrier-grade NAT, loopback…) and every way to write it, IPv4 or IPv6.',
        input: 'text',
        inputAbout: 'An IPv4 or IPv6 address',
        options: noOptions,
        run: (_o, input) => {
            const ip = parseIp(input);
            if (!ip)
                throw new Error(
                    'That isn’t an IP address. IPv4 looks like 192.168.1.10; IPv6 like 2001:db8::1.',
                );
            const v4 = ip.family === 4;
            const data = {
                address: formatIp(ip),
                family: v4 ? 'IPv4' : 'IPv6',
                ...kindOf(ip),
                ...(!v4 && { expanded: expandIp(ip) }),
                integer: ip.value.toString(),
                hex: `0x${ip.value.toString(16).padStart(v4 ? 8 : 32, '0')}`,
                binary: binaryIp(ip),
                ...(v4 && { ipv6: `::ffff:${formatIp(ip)}` }),
                reverseDns: reverseName(ip),
            };
            return carrying(json(data), 'ip-address.json', data, 'application/json');
        },
        shape: asData,
        example: {
            body: { input: '192.168.1.10' },
            result: {
                address: '192.168.1.10',
                family: 'IPv4',
                kind: 'Private',
                note: 'RFC 1918 private network',
                public: false,
                integer: '3232235786',
                hex: '0xc0a8010a',
                binary: '11000000.10101000.00000001.00001010',
                ipv6: '::ffff:192.168.1.10',
                reverseDns: '10.1.168.192.in-addr.arpa',
            },
        },
    },
    {
        slug: 'cidr',
        task: 'ip-cidr',
        summary: 'CIDR',
        description:
            'A subnet’s range: network, last address, usable hosts, size, mask and wildcard. Write it with a prefix (10.0.0.0/16) or a mask (10.0.0.0 255.255.0.0), IPv4 or IPv6.',
        input: 'text',
        inputAbout: 'A subnet, like 10.0.0.0/16 or 2001:db8::/48',
        options: noOptions,
        run: (_o, input) => {
            const s = parseSubnet(input);
            if ('error' in s) throw new Error(s.error);
            const v4 = s.family === 4;
            const data = {
                network: `${formatIp(s.network)}/${s.prefix}`,
                family: v4 ? 'IPv4' : 'IPv6',
                prefix: s.prefix,
                networkBits: s.prefix,
                hostBits: (v4 ? 32 : 128) - s.prefix,
                first: formatIp(s.network),
                last: formatIp(s.last),
                firstHost: formatIp(s.firstHost),
                lastHost: formatIp(s.lastHost),
                // As text: an IPv6 subnet holds more than a JSON number can
                addresses: s.size.toString(),
                usable: s.usable.toString(),
                addressesText: countLabel(s.size),
                ...(v4 && { mask: formatIp(s.mask), wildcard: formatIp(s.wildcard) }),
                kind: kindOf(s.network).kind,
            };
            return carrying(json(data), 'subnet.json', data, 'application/json');
        },
        shape: asData,
        example: {
            body: { input: '10.0.0.0/22' },
            result: {
                network: '10.0.0.0/22',
                family: 'IPv4',
                prefix: 22,
                networkBits: 22,
                hostBits: 10,
                first: '10.0.0.0',
                last: '10.0.3.255',
                firstHost: '10.0.0.1',
                lastHost: '10.0.3.254',
                addresses: '1024',
                usable: '1022',
                addressesText: '1,024',
                mask: '255.255.252.0',
                wildcard: '0.0.3.255',
                kind: 'Private',
            },
        },
    },
];

// ---------- HTTP headers ----------

export const HTTP_HEADERS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'parse',
        task: 'headers-parse',
        summary: 'Parse',
        description:
            'Raw headers (a request or a response, as DevTools, curl -i or a log shows them), each explained and grouped. A response also gets its security checks, with the header to add for each problem.',
        input: 'text',
        inputAbout: 'Raw HTTP headers; the first line may be a request or status line',
        options: noOptions,
        run: (_o, input) => {
            const p = parseHeaders(input);
            if (!p.headers.length) throw new Error('No headers found: each line is Name: value.');
            const findings = p.kind === 'response' ? auditResponse(p.headers) : [];
            return carrying(
                p.headers.map((h) => `${h.name}: ${h.value}`).join('\n'),
                'headers.txt',
                {
                    kind: p.kind,
                    ...(p.method && { method: p.method, path: p.path }),
                    ...(p.status !== undefined && { status: p.status, reason: p.reason }),
                    ...(p.version && { version: p.version }),
                    count: p.headers.length,
                    headers: p.headers,
                    skippedLines: p.skipped,
                    findings,
                },
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'HTTP/1.1 200 OK\nContent-Type: text/html\nX-Powered-By: Express\nSet-Cookie: sid=abc; Path=/; HttpOnly',
            },
            result: {
                kind: 'response',
                status: 200,
                reason: 'OK',
                version: 'HTTP/1.1',
                count: 3,
                headers: [
                    {
                        name: 'Content-Type',
                        value: 'text/html',
                        line: 2,
                        group: 'Content',
                        about: 'The media type and charset of the body',
                    },
                    {
                        name: 'X-Powered-By',
                        value: 'Express',
                        line: 3,
                        group: 'Response',
                        about: 'The framework behind the server (reveals your stack; remove it)',
                    },
                    {
                        name: 'Set-Cookie',
                        value: 'sid=abc; Path=/; HttpOnly',
                        line: 4,
                        group: 'Cookies',
                        about: 'A cookie for the browser to store',
                    },
                ],
                skippedLines: [],
                findings: [
                    {
                        level: 'warn',
                        title: 'No Strict-Transport-Security',
                        detail: 'Without it, a first visit over plain HTTP can be intercepted. Add: max-age=31536000; includeSubDomains',
                        tile: 'HSTS',
                        status: 'Missing',
                        fix: '# Without it, a first visit over plain HTTP can be intercepted.\nStrict-Transport-Security: max-age=31536000; includeSubDomains',
                    },
                    {
                        level: 'warn',
                        title: 'No Content-Security-Policy',
                        detail: "It is the main defence against injected scripts. Add: default-src 'self'",
                        tile: 'CSP',
                        status: 'Missing',
                        fix: "# It is the main defence against injected scripts.\nContent-Security-Policy: default-src 'self'",
                    },
                    {
                        level: 'warn',
                        title: 'No X-Content-Type-Options',
                        detail: 'Browsers may guess a file is a script. Add: nosniff',
                        tile: 'No sniffing',
                        status: 'Missing',
                        fix: '# Browsers may guess a file is a script.\nX-Content-Type-Options: nosniff',
                    },
                    {
                        level: 'warn',
                        title: 'No X-Frame-Options',
                        detail: 'Other sites could frame the page (clickjacking). Add: DENY',
                        tile: 'Framing',
                        status: 'Missing',
                        fix: '# Other sites could frame the page (clickjacking).\nX-Frame-Options: DENY',
                    },
                    {
                        level: 'warn',
                        title: 'No Referrer-Policy',
                        detail: 'Full addresses (with tokens in them) may leak to other sites. Add: strict-origin-when-cross-origin',
                        tile: 'Referrer',
                        status: 'Missing',
                        fix: '# Full addresses (with tokens in them) may leak to other sites.\nReferrer-Policy: strict-origin-when-cross-origin',
                    },
                    {
                        level: 'warn',
                        title: 'No Permissions-Policy',
                        detail: 'The page and its frames may ask for the camera, microphone or location. Add: camera=(), microphone=(), geolocation=()',
                        tile: 'Permissions',
                        status: 'Missing',
                        fix: '# The page and its frames may ask for the camera, microphone or location.\nPermissions-Policy: camera=(), microphone=(), geolocation=()',
                    },
                    {
                        level: 'warn',
                        title: 'No Cross-Origin-Opener-Policy',
                        detail: 'Pages it opens (or that open it) keep a handle on its window. Add: same-origin',
                        tile: 'COOP',
                        status: 'Missing',
                        fix: '# Pages it opens (or that open it) keep a handle on its window.\nCross-Origin-Opener-Policy: same-origin',
                    },
                    {
                        level: 'warn',
                        title: 'No Cross-Origin-Resource-Policy',
                        detail: 'Other sites can embed this response (images, scripts) and read side effects. Add: same-origin',
                        tile: 'CORP',
                        status: 'Missing',
                        fix: '# Other sites can embed this response (images, scripts) and read side effects.\nCross-Origin-Resource-Policy: same-origin',
                    },
                    {
                        level: 'warn',
                        title: 'X-Powered-By reveals the stack',
                        detail: '“Express” tells attackers what to try. Remove the header.',
                        tile: 'Stack hidden',
                        status: 'Shows Express',
                        fix: '# Remove X-Powered-By: “Express” tells attackers what to try',
                    },
                    {
                        level: 'warn',
                        title: 'Cookie “sid” lacks Secure, SameSite',
                        detail: 'Secure keeps it off HTTP, HttpOnly away from scripts, SameSite out of cross-site requests.',
                        tile: 'Cookie sid',
                        status: 'No Secure, SameSite',
                        fix: '# Secure keeps it off HTTP, HttpOnly away from scripts, SameSite out of cross-site requests\nSet-Cookie: sid=abc; Path=/; HttpOnly; Secure; SameSite=Lax',
                    },
                ],
            },
        },
    },
    {
        slug: 'security',
        task: 'headers-security',
        summary: 'Security check',
        description:
            'Fetch a page (public addresses only) and grade its security headers: HSTS, CSP, X-Content-Type-Options, framing, Referrer-Policy, Permissions-Policy, COOP and CORP (COEP when set), with the header line to add for each problem. Only the headers are read.',
        input: 'text',
        inputAbout: 'The page’s address (https:// is assumed when left out)',
        options: noOptions,
        run: async (_o, input) => {
            const { fetchHeaders } = await net();
            const r = await fetchHeaders({ data: { url: input.trim() } });
            const c = securityCheck(r.headers, r.url);
            const data = {
                url: r.url,
                status: r.status,
                redirects: r.redirects,
                grade: c.grade,
                findings: c.findings,
                headers: r.headers,
            };
            return carrying(JSON.stringify(data, null, 2), 'security-headers.json', data);
        },
        shape: asData,
        example: {
            body: { input: 'https://github.com' },
            result: {
                url: 'https://github.com/',
                status: 200,
                redirects: [],
                grade: 'C',
                findings: [
                    {
                        level: 'warn',
                        title: 'No Permissions-Policy',
                        detail: 'The page and its frames may ask for the camera, microphone or location. Add: camera=(), microphone=(), geolocation=()',
                        tile: 'Permissions',
                        status: 'Missing',
                        fix: '# The page and its frames may ask for the camera, microphone or location.\nPermissions-Policy: camera=(), microphone=(), geolocation=()',
                    },
                    {
                        level: 'good',
                        title: 'Strict-Transport-Security',
                        detail: 'max-age=31536000; includeSubdomains; preload',
                        tile: 'HSTS',
                        status: 'max-age=31536000; includeSubdomains; preload',
                    },
                ],
                headers: [
                    ['strict-transport-security', 'max-age=31536000; includeSubdomains; preload'],
                ],
            },
            varies: true,
            live: true,
        },
    },
    {
        slug: 'csp-check',
        task: 'csp-build',
        summary: 'Check a CSP',
        description:
            "A Content-Security-Policy read into directives and checked: unquoted keywords, 'unsafe-inline' or 'unsafe-eval' scripts, scripts from *, https: or data:, no object-src 'none', no base-uri, no frame-ancestors, unknown directives. Each problem comes with the line that fixes it.",
        input: 'text',
        inputAbout: 'The policy (a leading “Content-Security-Policy:” is fine)',
        options: noOptions,
        run: (_o, input) => {
            const d = parseCsp(input);
            if (!d.length)
                throw new Error("No directives found: they look like script-src 'self'.");
            const findings = cspIssues(d);
            const data = {
                policy: buildCsp(d),
                grade: grade(findings),
                directives: Object.fromEntries(d),
                findings,
            };
            return carrying(data.policy, 'csp.txt', data);
        },
        shape: asData,
        example: {
            body: {
                input: "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'",
            },
            result: {
                policy: "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'",
                grade: 'F',
                directives: {
                    'default-src': ["'self'"],
                    'script-src': ["'self'", "'unsafe-inline'"],
                    'object-src': ["'none'"],
                },
                findings: [
                    {
                        level: 'bad',
                        title: "'unsafe-inline' scripts",
                        detail: 'Injected <script> tags and onclick=… run, which is what a CSP is meant to stop. Use nonces or hashes instead.',
                        tile: 'Scripts',
                        status: "'unsafe-inline' scripts",
                        fix: '# Injected <script> tags and onclick=… run, which is what a CSP is meant to stop. Use nonces or hashes instead.',
                    },
                    {
                        level: 'warn',
                        title: 'No base-uri',
                        detail: "An injected <base href> can send relative script addresses to another site. Add base-uri 'self' (it has no fallback).",
                        tile: 'Base URI',
                        status: 'No base-uri',
                        fix: "# An injected <base href> can send relative script addresses to another site. Add base-uri 'self' (it has no fallback).\nbase-uri 'self';",
                    },
                    {
                        level: 'warn',
                        title: 'No frame-ancestors',
                        detail: "Other sites can show this page in a frame (clickjacking). Add frame-ancestors 'none' or 'self'.",
                        tile: 'Framing',
                        status: 'No frame-ancestors',
                        fix: "# Other sites can show this page in a frame (clickjacking). Add frame-ancestors 'none' or 'self'.\nframe-ancestors 'none';",
                    },
                    {
                        level: 'good',
                        title: "object-src 'none'",
                        detail: 'Plugins (<object>, <embed>) can’t load.',
                        tile: 'Plugins',
                        status: "'none'",
                    },
                ],
            },
        },
    },
    {
        slug: 'csp-build',
        task: 'csp-build',
        summary: 'Build a CSP',
        description:
            'A Content-Security-Policy from directives, with the header line, a <meta> tag, nginx and Apache config, and its checks.',
        input: 'none',
        options: z.object({
            directives: z
                .record(z.string().regex(/^[a-z-]+$/), z.array(z.string().min(1).max(512)).max(50))
                .refine((d) => Object.keys(d).length > 0, 'Give at least one directive')
                .describe(
                    'Each directive with its sources, like {"script-src": ["\'self\'"]}; [] for a flag like upgrade-insecure-requests',
                ),
        }),
        run: (o) => {
            const d = Object.entries(o.directives as Record<string, string[]>);
            const policy = buildCsp(d);
            const findings = cspIssues(d);
            const data = {
                policy,
                grade: grade(findings),
                snippets: Object.fromEntries(cspSnippets(policy).map((s) => [s.label, s.text])),
                findings,
            };
            return carrying(`Content-Security-Policy: ${policy}`, 'csp.txt', data);
        },
        shape: asData,
        example: {
            body: {
                options: {
                    directives: {
                        'default-src': ["'self'"],
                        'img-src': ["'self'", 'data:'],
                        'object-src': ["'none'"],
                        'base-uri': ["'self'"],
                        'frame-ancestors': ["'none'"],
                    },
                },
            },
            result: {
                policy: "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
                grade: 'A',
                snippets: {
                    'HTTP header':
                        "Content-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
                    'HTML <meta>':
                        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\">",
                    nginx: "add_header Content-Security-Policy \"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\" always;",
                    Apache: "Header always set Content-Security-Policy \"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\"",
                },
                findings: [
                    {
                        level: 'good',
                        title: 'Scripts are limited',
                        detail: 'Scripts run only from the sources listed.',
                        tile: 'Scripts',
                        status: "'self'",
                    },
                    {
                        level: 'good',
                        title: "object-src 'none'",
                        detail: 'Plugins (<object>, <embed>) can’t load.',
                        tile: 'Plugins',
                        status: "'none'",
                    },
                    {
                        level: 'good',
                        title: 'base-uri set',
                        detail: 'A <base> tag can’t point relative links elsewhere.',
                        tile: 'Base URI',
                        status: "'self'",
                    },
                    {
                        level: 'good',
                        title: 'frame-ancestors set',
                        detail: 'Only the listed sites may frame this page.',
                        tile: 'Framing',
                        status: "'none'",
                    },
                ],
            },
        },
    },
];

// ---------- User agent ----------

type Samples = typeof import('@/features/network/ua-samples');
let samples: Samples | undefined;
// Kept here so the schema needs no data (checked against the list by check-api)
const SAMPLE_GROUPS = [
    'Current browsers',
    'Desktop',
    'Phones and tablets',
    'Bots and crawlers',
] as const;

export const USER_AGENT_ENDPOINTS: Endpoint[] = [
    {
        slug: 'analyze',
        task: 'ua-analyze',
        summary: 'Analyze',
        description:
            'The browser, engine, system and device a user agent names, with what can’t be trusted in it (frozen macOS and Windows versions), and each part of the string explained.',
        input: 'text',
        inputAbout: 'A User-Agent header',
        options: noOptions,
        run: (_o, input) => {
            const ua = input.trim();
            const data = { ...readUserAgent(ua), tokens: uaTokens(ua) };
            return carrying(json(data), 'user-agent.json', data, 'application/json');
        },
        shape: asData,
        example: {
            body: {
                input: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
            },
            result: {
                browser: 'Safari',
                version: '17.5',
                engine: 'WebKit',
                os: 'iOS',
                osVersion: '17.5',
                osNote: '',
                device: 'Mobile',
                brand: 'Apple',
                model: '',
                bot: '',
                tokens: [
                    {
                        text: 'Mozilla/5.0',
                        kind: 'legacy',
                        note: 'Sent by every browser for old sites; means nothing',
                    },
                    {
                        text: '(iPhone; CPU iPhone OS 17_5 like Mac OS X)',
                        kind: 'platform',
                        note: 'Platform: system, CPU and device',
                    },
                    {
                        text: 'AppleWebKit/605.1.15',
                        kind: 'engine',
                        note: 'The rendering engine',
                    },
                    {
                        text: '(KHTML, like Gecko)',
                        kind: 'compat',
                        note: 'Says it renders like the old engines',
                    },
                    {
                        text: 'Version/17.5',
                        kind: 'browser',
                        note: 'Safari’s real version number',
                    },
                    {
                        text: 'Mobile/15E148',
                        kind: 'device',
                        note: 'A phone-sized browser',
                    },
                    {
                        text: 'Safari/604.1',
                        kind: 'compat',
                        note: 'Safari’s build number',
                    },
                ],
            },
        },
    },
    {
        slug: 'samples',
        task: 'ua-samples',
        summary: 'Samples',
        description:
            'Real user agents of browsers, phones and crawlers, read and grouped; or those containing what you send. Leave input out for all of them.',
        input: 'text',
        inputAbout: 'Part of a browser, system or device, like “iPhone” or “Googlebot”',
        optionalInput: true,
        options: z.object({
            group: z
                .enum(['all', ...SAMPLE_GROUPS])
                .default('all')
                .describe(`Only this group: all, ${SAMPLE_GROUPS.join(', ')}`),
        }),
        ready: async () => {
            samples ??= await import('@/features/network/ua-samples');
        },
        run: (o, input) => {
            if (!samples) throw new Error('The list is still loading; try again.');
            const { SAMPLES, sampleMatches } = samples;
            const q = input.trim().toLowerCase();
            const agents = SAMPLES.filter(
                (s) => (!q || sampleMatches(s, q)) && (o.group === 'all' || s.group === o.group),
            );
            return carrying(agents.map((s) => s.ua).join('\n'), 'user-agents.txt', agents);
        },
        shape: (r) => {
            const agents = dataOf<object[]>(r);
            return { count: agents.length, agents };
        },
        example: {
            body: { input: 'googlebot' },
            result: {
                count: 1,
                agents: [
                    {
                        ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
                        browser: 'Googlebot',
                        system: 'Unknown',
                        device: 'Bot',
                        label: 'Googlebot',
                        group: 'Current browsers',
                    },
                ],
            },
        },
    },
];

// ---------- RSS ----------

const readFeed = (xml: string) => {
    const feed = parseFeed(xml);
    const data = {
        format: feed.format,
        title: feed.title,
        link: feed.link,
        description: feed.description,
        image: feed.image,
        language: feed.language,
        updated: feed.updated?.toISOString() ?? null,
        count: feed.items.length,
        cadence: cadence(feed.items),
        problems: feed.problems,
        checks: feedChecks(feed),
        items: feed.items.map((i) => ({ ...i, date: i.date?.toISOString() ?? null })),
    };
    return carrying(
        feed.items.map((i) => `${i.date?.toISOString() ?? ''}\t${i.title}\t${i.link}`).join('\n'),
        'feed-items.txt',
        data,
    );
};

export const RSS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'analyze',
        task: 'rss-analyze',
        summary: 'Analyze',
        description:
            'Read an RSS 2.0, RSS 1.0 or Atom feed: the channel, its items newest first, how often it posts, and what feed readers trip over (missing dates, links, ids).',
        input: 'text',
        inputAbout: 'The feed’s XML',
        options: noOptions,
        run: (_o, input) => readFeed(input),
        shape: asData,
        example: {
            body: {
                input: '<rss version="2.0"><channel><title>Release notes</title><link>https://example.com</link><description>What changed</description><item><title>2.4 is out</title><link>https://example.com/2-4</link><guid>2-4</guid><pubDate>Tue, 01 Dec 2026 09:00:00 GMT</pubDate></item><item><title>2.3 is out</title><link>https://example.com/2-3</link><guid>2-3</guid><pubDate>Tue, 24 Nov 2026 09:00:00 GMT</pubDate></item></channel></rss>',
            },
            result: {
                format: 'RSS 2.0',
                title: 'Release notes',
                link: 'https://example.com',
                description: 'What changed',
                image: '',
                language: '',
                updated: null,
                count: 2,
                cadence: {
                    perWeek: 1,
                    gapDays: 7,
                },
                problems: [],
                checks: [
                    {
                        label: 'Title',
                        ok: true,
                        detail: 'Release notes',
                    },
                    {
                        label: 'Website link',
                        ok: true,
                        detail: 'https://example.com',
                    },
                    {
                        label: 'Description',
                        ok: true,
                        detail: 'Present',
                    },
                    {
                        label: 'Logo',
                        ok: false,
                        detail: 'Readers show a blank icon',
                    },
                    {
                        label: 'Dates',
                        ok: true,
                        detail: 'All 2',
                    },
                    {
                        label: 'Links',
                        ok: true,
                        detail: 'All 2',
                    },
                    {
                        label: 'Guids',
                        ok: true,
                        detail: 'All 2',
                    },
                    {
                        label: 'Unique ids',
                        ok: true,
                        detail: 'No repeats',
                    },
                    {
                        label: 'HTTPS links',
                        ok: true,
                        detail: 'All secure',
                    },
                ],
                items: [
                    {
                        title: '2.4 is out',
                        link: 'https://example.com/2-4',
                        date: '2026-12-01T09:00:00.000Z',
                        author: '',
                        summary: '',
                        categories: [],
                        id: '2-4',
                    },
                    {
                        title: '2.3 is out',
                        link: 'https://example.com/2-3',
                        date: '2026-11-24T09:00:00.000Z',
                        author: '',
                        summary: '',
                        categories: [],
                        id: '2-3',
                    },
                ],
            },
        },
    },
    {
        slug: 'url',
        task: 'rss-url',
        summary: 'From URL',
        description:
            'Fetch a feed from its address (from this server; public addresses only) and read it like Analyze.',
        input: 'text',
        inputAbout: 'The feed’s address',
        options: noOptions,
        run: async (_o, input) => {
            const r = await send({
                method: 'GET',
                url: input.trim(),
                headers: [
                    [
                        'Accept',
                        'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5',
                    ],
                ],
            });
            if (r.status >= 400) throw new Error(`The server answered ${r.status} ${r.statusText}`);
            return readFeed(r.body);
        },
        shape: asData,
        example: {
            body: { input: 'https://github.blog/feed/' },
            result: {
                format: 'RSS 2.0',
                title: 'The GitHub Blog',
                link: 'https://github.blog/',
                description: 'Updates, ideas, and inspiration from GitHub',
                image: '',
                language: 'en-US',
                updated: '2026-12-02T17:00:00.000Z',
                count: 1,
                cadence: { perWeek: 14, gapDays: 0.5 },
                problems: [],
                checks: [{ label: 'Title', ok: true, detail: 'The GitHub Blog' }],
                items: [
                    {
                        title: 'A post',
                        link: 'https://github.blog/a-post/',
                        date: '2026-12-02T17:00:00.000Z',
                        author: 'GitHub',
                        summary: 'The first lines of the post…',
                        categories: ['News'],
                        id: 'https://github.blog/?p=1',
                    },
                ],
            },
            varies: true,
            live: true,
        },
    },
];
