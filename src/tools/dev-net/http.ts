import { z } from 'zod';

import { isSecretName } from '@/lib/secret-headers';
import { byteLabel } from '@/lib/text-counts';
import { defineTool, ToolError } from '@/tools/define';
import { callNet, headerOf, type NetResponse, type Pair } from '@/tools/dev-net/caller';
import { msText, addressFrom } from '@/tools/dev-net/report';

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;
export const BODY_TYPES = ['json', 'text', 'form'] as const;
export const AUTH_TYPES = ['none', 'bearer', 'basic'] as const;
export const SEND_VIA = ['Server', 'This browser'] as const;

const CONTENT_TYPES = {
    json: 'application/json',
    text: 'text/plain; charset=utf-8',
    form: 'application/x-www-form-urlencoded',
};

const splitPair = (line: string): Pair => {
    const at = line.search(/[:=]/);
    return at < 0 ? [line.trim(), ''] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
};

const listFrom = (text: string): unknown => {
    try {
        return text.trim().startsWith('[') ? JSON.parse(text) : text;
    } catch {
        return text;
    }
};

export function pairsFrom(given: unknown): Pair[] {
    const value = typeof given === 'string' ? listFrom(given) : given;
    const list = typeof value === 'string' ? value.split('\n') : Array.isArray(value) ? value : [];
    return list.flatMap((entry: unknown): Pair[] => {
        if (typeof entry === 'string') return entry.trim() ? [splitPair(entry)] : [];
        if (Array.isArray(entry))
            return entry[0] ? [[String(entry[0]), String(entry[1] ?? '')]] : [];
        const { name, value: held } = (entry ?? {}) as { name?: unknown; value?: unknown };
        return name ? [[String(name), String(held ?? '')]] : [];
    });
}

const pairs = (what: string) =>
    z
        .preprocess(pairsFrom, z.array(z.tuple([z.string(), z.string()])))
        .default([])
        .describe(what);

export const httpOptions = z.object({
    method: z.enum(HTTP_METHODS).default('GET').describe('The HTTP method'),
    url: z.string().default('').describe('The address to send the request to'),
    params: pairs('Query parameters added to the address, as [name, value] pairs'),
    headers: pairs('Request headers, as [name, value] pairs'),
    body: z
        .string()
        .default('')
        .describe('The request body; form bodies take one name=value per line'),
    bodyType: z
        .enum(BODY_TYPES)
        .default('json')
        .describe('What the body is; it sets Content-Type unless a header does'),
    authType: z
        .enum(AUTH_TYPES)
        .default('none')
        .describe('How to sign in: none, a bearer token, or a user name and password'),
    authToken: z
        .string()
        .default('')
        .describe(
            'The bearer token, or user:password for basic. Never saved; hidden when shared unless you include it',
        ),
    sendVia: z
        .enum(SEND_VIA)
        .default('Server')
        .describe(
            'Server sends it from the DevTools server (public addresses only); This browser sends it directly, under CORS rules',
        ),
});

export type HttpOptions = z.infer<typeof httpOptions>;

export type HttpResult = Omit<NetResponse, 'timing'> & {
    via: (typeof SEND_VIA)[number];
    request: { method: string; url: string };
    timing: { total: number } & Partial<NetResponse['timing']>;
};

export const takesBody = (method: string) => method !== 'GET' && method !== 'HEAD';

export function formBody(body: string) {
    if (!body.includes('\n') && /^[^\s=&]+=[^\s]*$/.test(body.trim())) return body.trim();
    const form = new URLSearchParams();
    for (const line of body.split('\n').filter((one) => one.trim())) {
        const at = line.indexOf('=');
        form.append(
            (at < 0 ? line : line.slice(0, at)).trim(),
            at < 0 ? '' : line.slice(at + 1).replace(/\r$/, ''),
        );
    }
    return form.toString();
}

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export function buildRequest(options: HttpOptions, address = options.url.trim()) {
    const full = /^[a-z][a-z\d+.-]*:\/\//i.test(address)
        ? address
        : `${/^(?:localhost|127\.|\[)/i.test(address) ? 'http' : 'https'}://${address}`;
    let url: URL;
    try {
        url = new URL(full);
    } catch {
        throw new ToolError('Not a web address', `“${address.slice(0, 200)}” isn’t a full URL.`);
    }
    for (const [name, value] of options.params) if (name) url.searchParams.append(name, value);
    const headers = options.headers.filter(([name]) => name);
    const bad = headers.find(
        ([name, value]) => !/^[!#$%&'*+.^_`|~\w-]+$/.test(name) || /[\r\n\0]/.test(value),
    );
    if (bad)
        throw new ToolError(
            'A header isn’t valid',
            `“${bad[0].slice(0, 60)}”: names use letters, digits and hyphens, and values stay on one line.`,
        );
    const has = (name: string) => headers.some(([key]) => key.toLowerCase() === name);
    const body = takesBody(options.method) && options.body.trim() ? options.body : undefined;
    if (body !== undefined && options.bodyType === 'json')
        try {
            JSON.parse(body);
        } catch (error) {
            throw new ToolError(
                'The body isn’t valid JSON',
                `${error instanceof Error ? error.message : ''}. Fix it, or set Body type to Text to send it as it is.`,
            );
        }
    const token = options.authToken.trim();
    if (options.authType !== 'none' && token && !has('authorization'))
        headers.push([
            'Authorization',
            options.authType === 'basic' ? `Basic ${base64(token)}` : `Bearer ${token}`,
        ]);
    if (body !== undefined && !has('content-type'))
        headers.push(['Content-Type', CONTENT_TYPES[options.bodyType]]);
    return {
        method: options.method,
        url: url.href,
        headers,
        ...(body === undefined
            ? {}
            : { body: options.bodyType === 'form' ? formBody(body) : body }),
    };
}

const BROWSER_LIMIT = 2_000_000;
const BROWSER_TIMEOUT = 30_000;

async function sendFromBrowser(
    request: ReturnType<typeof buildRequest>,
    outer: AbortSignal,
): Promise<Omit<HttpResult, 'request' | 'via'>> {
    const started = performance.now();
    const limit = AbortSignal.timeout(BROWSER_TIMEOUT);
    let response: Response;
    let bytes: Uint8Array;
    try {
        response = await fetch(request.url, {
            method: request.method,
            headers: request.headers,
            body: request.body,
            credentials: 'omit',
            signal: AbortSignal.any([outer, limit]),
        });
        bytes = new Uint8Array(await response.arrayBuffer());
    } catch {
        if (limit.aborted)
            throw new ToolError('No answer in time', 'Nothing came back within 30 seconds.');
        const mixed = globalThis.location?.protocol === 'https:' && /^http:/.test(request.url);
        throw new ToolError(
            'The browser couldn’t read the answer',
            mixed
                ? 'A secure page can’t call plain http addresses. Send it via Server instead.'
                : 'The server is down, or it doesn’t allow other websites to call it (CORS). Send it via Server to get around CORS.',
        );
    }
    const type = response.headers.get('content-type') ?? '';
    const binary = bytes.subarray(0, 1000).includes(0);
    return {
        url: response.url || request.url,
        status: response.status,
        statusText: response.statusText,
        headers: [...response.headers],
        body: binary
            ? ''
            : new TextDecoder(/charset=utf-?16/i.test(type) ? 'utf-16' : 'utf-8').decode(
                  bytes.subarray(0, BROWSER_LIMIT),
              ),
        binary,
        size: bytes.length,
        truncated: bytes.length > BROWSER_LIMIT,
        redirects: response.redirected ? [{ status: 0, url: request.url }] : [],
        dropped: [],
        address: '',
        timing: { total: performance.now() - started },
    };
}

const SECRET_PARAM = /([?&])([^=&#\s]+)=([^&#\s]*)/g;

export const shownUrl = (url: string, mask = 'hidden') =>
    url
        .replace(/^([a-z][a-z\d+.-]*:\/\/)?[^/?#@\s]+@/i, '$1')
        .replace(SECRET_PARAM, (whole, mark: string, name: string) =>
            isSecretName(name) ? `${mark}${name}=${mask}` : whole,
        );

export const withoutSecretLines = (text: string) =>
    text
        .split('\n')
        .filter((line) => !isSecretName(splitPair(line)[0]))
        .join('\n');

export function withoutEchoes(result: HttpResult, options: HttpOptions): HttpResult {
    const token = options.authToken.trim();
    const secrets = [
        token,
        token && base64(token),
        ...[...options.headers, ...options.params, ...new URL(result.request.url).searchParams]
            .filter(([name]) => isSecretName(name))
            .map(([, value]) => value.replace(/^(?:bearer|basic)\s+/i, '')),
    ].filter((secret) => secret.length > 2);
    return {
        ...result,
        body: secrets.reduce((body, secret) => body.replaceAll(secret, '(hidden)'), result.body),
    };
}

export const statusLine = (result: HttpResult) =>
    `${result.status}${result.statusText ? ` ${result.statusText}` : ''}`;

export const prettyBody = (result: HttpResult) => {
    const type = headerOf(result.headers, 'content-type');
    if (/json/i.test(type) || /^\s*[[{]/.test(result.body))
        try {
            return JSON.stringify(JSON.parse(result.body), null, 2);
        } catch {
            return result.body;
        }
    return result.body;
};

export const httpClientTool = defineTool<typeof httpOptions, unknown, HttpResult>({
    id: 'http-client',
    description:
        'Send an HTTP request with parameters, headers, a body and sign-in, and get the status, headers, body and timing back.',
    input: 'none',
    output: 'json',
    options: httpOptions,
    run: async (input, options, { signal, stage }) => {
        const address = addressFrom(options.url, input, 'address');
        const request = buildRequest(options, address);
        stage?.(`Waiting for ${new URL(request.url).host}`);
        const direct = options.sendVia === 'This browser' && typeof window !== 'undefined';
        const answer = direct
            ? await sendFromBrowser(request, signal)
            : await callNet<'request'>({ kind: 'request', follow: true, ...request }, signal);
        return {
            ...answer,
            via: direct ? 'This browser' : 'Server',
            request: { method: request.method, url: request.url },
        };
    },
    summary: (result) => [statusLine(result), msText(result.timing.total), byteLabel(result.size)],
    downloads: ['Response body', 'Text', 'JSON'],
    emailText: (result) =>
        [
            `${result.request.method} ${shownUrl(result.request.url)}`,
            `${statusLine(result)} · ${msText(result.timing.total)} · ${byteLabel(result.size)}`,
            '',
            ...result.headers.map(
                ([name, value]) => `${name}: ${isSecretName(name) ? '(hidden)' : value}`,
            ),
            '',
            result.binary ? '(binary body)' : prettyBody(result),
            ...(result.truncated ? ['', '(cut at 2 MB)'] : []),
        ].join('\n'),
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'api-builder', slug: 'request' },
    examples: [],
});

const probe = buildRequest(
    httpOptions.parse({
        method: 'POST',
        url: 'a.dev/x?y=1',
        params: [['q', 'a b&c']],
        headers: 'X-A: 1:2',
        body: 'a=1 2\nb=é',
        bodyType: 'form',
        authType: 'basic',
        authToken: 'ada:pé',
    }),
);
console.assert(
    probe.url === 'https://a.dev/x?y=1&q=a+b%26c' &&
        probe.body === 'a=1+2&b=%C3%A9' &&
        JSON.stringify(probe.headers) ===
            '[["X-A","1:2"],["Authorization","Basic YWRhOnDDqQ=="],["Content-Type","application/x-www-form-urlencoded"]]',
    'a request is built from its parts',
);
console.assert(
    shownUrl('https://a.dev/?api_key=x&b=1') === 'https://a.dev/?api_key=hidden&b=1',
    'keys in an address are hidden',
);
console.assert(
    shownUrl('ada:pw@a.dev/x?token=1&b=2', '') === 'a.dev/x?token=&b=2' &&
        shownUrl('https://a.dev/@b') === 'https://a.dev/@b' &&
        withoutSecretLines('Accept: a\nAuthorization: Bearer x\nX-Api-Key: 1') === 'Accept: a' &&
        pairsFrom('[]').length === 0,
    'secrets are left out of what is kept',
);
