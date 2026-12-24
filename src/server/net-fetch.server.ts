import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import type { LookupFunction } from 'node:net';
import type { Readable } from 'node:stream';
import zlib from 'node:zlib';

import { ipKind, isPublicIp, parseIp } from '@/lib/ip';
import { webPortAllowed } from '@/lib/net-ports';
import { isSecretName } from '@/lib/secret-headers';
import { ToolError } from '@/tools/define';
import type { NetResponse, NetTiming, Pair, RequestJob } from '@/tools/dev-net/caller';

export const NET_TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 5;
const MAX_RESPONSE = 2_000_000;
const AGENT = 'Mozilla/5.0 (compatible; WebToolkit/1.0)';

const NOT_SENT = new Set([
    'connection',
    'content-length',
    'expect',
    'host',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'proxy-connection',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade',
]);

type Address = { address: string; family: number };

const stopped = () =>
    new ToolError(
        'No answer in time',
        `Nothing came back within ${NET_TIMEOUT_MS / 1000} seconds. The server may be slow, down or blocking requests.`,
    );

const untilAborted = <Value>(work: Promise<Value>, signal: AbortSignal) =>
    new Promise<Value>((resolve, reject) => {
        const stop = () => reject(stopped());
        if (signal.aborted) return stop();
        signal.addEventListener('abort', stop, { once: true });
        work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
    });

export async function publicAddresses(host: string, signal: AbortSignal): Promise<Address[]> {
    let found: Address[];
    try {
        found = await untilAborted(lookup(host, { all: true }), signal);
    } catch (error) {
        if (error instanceof ToolError) throw error;
        throw new ToolError(
            `Can’t find ${host}`,
            'The name has no address in DNS. Check the spelling.',
        );
    }
    const refused = found.find(({ address }) => !isPublicIp(address));
    if (refused || !found.length) {
        const ip = parseIp(refused?.address ?? '');
        const kind = ip ? ipKind(ip).name.toLowerCase() : 'not public';
        throw new ToolError(
            'Only public addresses can be reached',
            `${host}${!refused || refused.address === host ? '' : ` points to ${refused.address}, which`} isn’t public (${kind}). The DevTools server doesn’t connect to local, private or reserved addresses.`,
        );
    }
    return found;
}

export const pinnedLookup =
    (addresses: Address[]): LookupFunction =>
    (_host, options, done) => {
        const [first] = addresses;
        if (options.all) done(null, addresses);
        else done(null, first?.address ?? '', first?.family ?? 4);
    };

const REASONS: Record<string, [string, string]> = {
    ECONNREFUSED: ['Connection refused', 'Nothing is listening on that port.'],
    ECONNRESET: ['The server closed the connection', 'It hung up before sending an answer.'],
    EHOSTUNREACH: ['Can’t reach the server', 'There is no route to its address.'],
    ENETUNREACH: ['Can’t reach the server', 'There is no route to its address.'],
    ETIMEDOUT: ['No answer in time', 'The server didn’t accept the connection.'],
    CERT_HAS_EXPIRED: ['The certificate has expired', 'HTTPS can’t be trusted here.'],
    DEPTH_ZERO_SELF_SIGNED_CERT: ['The certificate is self-signed', 'No authority vouches for it.'],
    SELF_SIGNED_CERT_IN_CHAIN: [
        'The certificate isn’t trusted',
        'Its chain ends in a self-signed certificate.',
    ],
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: [
        'The certificate chain is incomplete',
        'The server doesn’t send the intermediate certificate.',
    ],
    ERR_TLS_CERT_ALTNAME_INVALID: [
        'The certificate is for another name',
        'It doesn’t list this host.',
    ],
    EPROTO: ['Secure connection failed', 'The server didn’t answer with TLS on that port.'],
    ERR_SSL_WRONG_VERSION_NUMBER: [
        'Secure connection failed',
        'The server didn’t answer with TLS on that port.',
    ],
    HPE_INVALID_CONSTANT: ['Not an HTTP server', 'The answer isn’t HTTP.'],
    HPE_HEADER_OVERFLOW: ['Headers too large', 'The server sent more than 16 KB of headers.'],
};

export function netProblem(error: unknown, host: string) {
    if (error instanceof ToolError) return error;
    const known = error as { code?: string; name?: string; message?: string };
    const reason = REASONS[known.code ?? ''];
    if (reason) return new ToolError(reason[0], `${host}: ${reason[1]}`);
    if (known.name === 'AbortError' || known.name === 'TimeoutError') return stopped();
    return new ToolError(
        'The connection failed',
        `${host}: ${known.code ?? 'the server closed it or sent something unreadable'}.`,
    );
}

const TEXT_TYPE = /^text\/|json|xml|javascript|ecmascript|x-www-form-urlencoded|yaml|graphql|svg/i;

function decoded(bytes: Buffer, type: string) {
    const charset = /charset="?([\w-]+)/i.exec(type)?.[1] ?? 'utf-8';
    try {
        return new TextDecoder(charset).decode(bytes);
    } catch {
        return new TextDecoder().decode(bytes);
    }
}

const isBinary = (bytes: Buffer, type: string) =>
    type ? !TEXT_TYPE.test(type) && bytes.subarray(0, 1000).includes(0) : bytes.includes(0);

const DECODERS: Record<string, () => zlib.Gunzip | zlib.BrotliDecompress> = {
    gzip: () => zlib.createGunzip(),
    'x-gzip': () => zlib.createGunzip(),
    deflate: () => zlib.createInflate(),
    br: () => zlib.createBrotliDecompress(),
};

function readCapped(message: http.IncomingMessage) {
    const encoding = String(message.headers['content-encoding'] ?? '').toLowerCase();
    const decoder = DECODERS[encoding]?.();
    const stream: Readable = decoder ? message.pipe(decoder) : message;
    return new Promise<{ bytes: Buffer; truncated: boolean }>((resolve, reject) => {
        const parts: Buffer[] = [];
        let size = 0;
        const finish = (truncated: boolean) =>
            resolve({ bytes: Buffer.concat(parts).subarray(0, MAX_RESPONSE), truncated });
        stream.on('data', (part: Buffer) => {
            parts.push(part);
            size += part.length;
            if (size <= MAX_RESPONSE) return;
            finish(true);
            message.destroy();
            decoder?.destroy();
        });
        stream.on('end', () => finish(false));
        stream.on('error', (error) =>
            decoder?.bytesWritten === 0
                ? finish(false)
                : decoder && (error as { code?: string }).code?.startsWith('Z_')
                  ? reject(
                        new ToolError(
                            'Can’t unpack the answer',
                            `The server says it is ${encoding}, but it isn’t valid ${encoding}.`,
                        ),
                    )
                  : reject(error),
        );
        message.on('error', reject);
    });
}

const pairsOf = (raw: string[]) =>
    Array.from({ length: raw.length / 2 }, (_, at): Pair => [
        raw[at * 2] ?? '',
        raw[at * 2 + 1] ?? '',
    ]);

type Hop = {
    url: URL;
    method: string;
    headers: Pair[];
    body?: string;
};

function headersFor(hop: Hop) {
    const given = hop.headers.filter(([name]) => !NOT_SENT.has(name.toLowerCase()));
    const has = (name: string) => given.some(([key]) => key.toLowerCase() === name);
    const headers: Record<string, string | string[]> = {
        ...(has('user-agent') ? {} : { 'User-Agent': AGENT }),
        ...(has('accept') ? {} : { Accept: '*/*' }),
        ...(has('accept-encoding') ? {} : { 'Accept-Encoding': 'gzip, deflate, br' }),
        ...(hop.body === undefined
            ? {}
            : { 'Content-Length': String(Buffer.byteLength(hop.body)) }),
    };
    for (const [name, value] of given) {
        const before = headers[name];
        headers[name] = before === undefined ? value : [before, value].flat();
    }
    return headers;
}

function checkedUrl(text: string, base?: URL) {
    let url: URL;
    try {
        url = new URL(text, base);
    } catch {
        throw new ToolError('Not a web address', `“${text.slice(0, 200)}” isn’t a full URL.`);
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:')
        throw new ToolError('Only http and https', `${url.protocol} addresses can’t be opened.`);
    if (url.username || url.password)
        throw new ToolError(
            'Sign-in details in the address',
            'Take the user name and password out of the URL and send them as Basic auth.',
        );
    const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80));
    if (!webPortAllowed(port))
        throw new ToolError(
            `Port ${port} is blocked`,
            'It belongs to a service that isn’t a website, such as mail or a database.',
        );
    return url;
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

async function send(hop: Hop, signal: AbortSignal) {
    const started = performance.now();
    const host = hop.url.hostname.replace(/^\[|\]$/g, '');
    const addresses = await publicAddresses(host, signal);
    const timing: NetTiming = {
        dns: performance.now() - started,
        connect: 0,
        tls: 0,
        wait: 0,
        download: 0,
        total: 0,
    };
    const secure = hop.url.protocol === 'https:';
    let mark = performance.now();
    const lap = () => {
        const now = performance.now();
        const spent = now - mark;
        mark = now;
        return spent;
    };
    let address = addresses[0]?.address ?? '';
    const message = await new Promise<http.IncomingMessage>((resolve, reject) => {
        let request: http.ClientRequest;
        try {
            request = (secure ? https : http).request(hop.url, {
                method: hop.method,
                headers: headersFor(hop),
                lookup: pinnedLookup(addresses),
                agent: false,
                signal,
            });
        } catch {
            return reject(
                new ToolError(
                    'A header can’t be sent',
                    'Header names use letters, digits and hyphens; values can’t hold line breaks or characters outside Latin-1.',
                ),
            );
        }
        request.on('socket', (socket) => {
            socket.on('connect', () => {
                timing.connect = lap();
                address = socket.remoteAddress ?? address;
            });
            socket.on('secureConnect', () => {
                timing.tls = lap();
            });
        });
        request.on('response', resolve);
        request.on('upgrade', (_message, socket) => {
            socket.destroy();
            reject(new ToolError('Not a page', 'The server switched to another protocol.'));
        });
        request.on('error', reject);
        request.end(hop.body);
    });
    timing.wait = lap();
    return { message, timing, address, lap, started };
}

const reasonOf = (error: unknown, signal: AbortSignal, host: string) =>
    signal.aborted ? stopped() : netProblem(error, host);

export async function safeRequest(job: RequestJob, outer?: AbortSignal): Promise<NetResponse> {
    const limit = AbortSignal.timeout(NET_TIMEOUT_MS);
    const signal = outer ? AbortSignal.any([outer, limit]) : limit;
    const began = performance.now();
    const redirects: NetResponse['redirects'] = [];
    let hop: Hop = {
        url: checkedUrl(job.url),
        method: job.method,
        headers: job.headers,
        body: job.body,
    };
    for (;;) {
        const { url } = hop;
        try {
            const { message, timing, address, lap } = await send(hop, signal);
            const status = message.statusCode ?? 0;
            const target = message.headers.location;
            if (job.follow && REDIRECTS.has(status) && target) {
                message.destroy();
                if (redirects.length >= MAX_REDIRECTS)
                    throw new ToolError(
                        'Too many redirects',
                        `The address kept redirecting after ${MAX_REDIRECTS} steps. Last stop: ${url.href}`,
                    );
                redirects.push({ status, url: url.href });
                const next = checkedUrl(target, url);
                const toGet =
                    (status === 303 && hop.method !== 'HEAD') ||
                    ((status === 301 || status === 302) && hop.method === 'POST');
                const headers =
                    next.origin === url.origin
                        ? hop.headers
                        : hop.headers.filter(([name]) => !isSecretName(name));
                hop = {
                    url: next,
                    method: toGet ? 'GET' : hop.method,
                    headers: toGet ? headers.filter(([name]) => !/^content-/i.test(name)) : headers,
                    ...(toGet ? {} : { body: hop.body }),
                };
                continue;
            }
            const { bytes, truncated } = await readCapped(message);
            timing.download = lap();
            timing.total = performance.now() - began;
            const type = String(message.headers['content-type'] ?? '');
            const binary = isBinary(bytes, type);
            return {
                url: url.href,
                status,
                statusText: message.statusMessage ?? '',
                headers: pairsOf(message.rawHeaders),
                body: job.base64 ? bytes.toString('base64') : binary ? '' : decoded(bytes, type),
                binary,
                size: bytes.length,
                truncated,
                redirects,
                dropped: job.headers
                    .map(([name]) => name)
                    .filter((name) => NOT_SENT.has(name.toLowerCase())),
                address,
                timing,
            };
        } catch (error) {
            throw reasonOf(error, signal, url.host);
        }
    }
}
