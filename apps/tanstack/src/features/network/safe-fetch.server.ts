/*
 * Requests this server makes for the Web & network tools (API builder, cURL test, CORS, RSS).
 *
 * Every connection is checked where it is made: the host's addresses are resolved and any private,
 * loopback, link-local or reserved one is refused (so a public name pointing inward is refused too,
 * and the check can't be raced by re-resolving). Redirects are followed by hand and checked again.
 * Responses are cut at 1 MB and requests at 10 seconds.
 */
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const BLOCKED = new net.BlockList();
for (const [address, prefix] of [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],
    ['192.88.99.0', 24],
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],
    ['198.51.100.0', 24],
    ['203.0.113.0', 24],
    ['224.0.0.0', 4],
    ['240.0.0.0', 4],
] as const)
    BLOCKED.addSubnet(address, prefix, 'ipv4');
for (const [address, prefix] of [
    ['::', 128],
    ['::1', 128],
    ['64:ff9b::', 96],
    ['100::', 64],
    ['2001:db8::', 32],
    ['fc00::', 7],
    ['fe80::', 10],
    ['ff00::', 8],
] as const)
    BLOCKED.addSubnet(address, prefix, 'ipv6');

/** Whether an address is somewhere this server must not reach. */
export function isBlockedAddress(address: string): boolean {
    const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
    if (v4) return BLOCKED.check(v4, 'ipv4');
    const family = net.isIP(address);
    if (!family) return true;
    return BLOCKED.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

export class BlockedError extends Error {}

/** dns.lookup, refusing any answer that points somewhere private. Used at connect time. */
const guardedLookup: net.LookupFunction = (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
        if (err) return callback(err, '', 4);
        const list = addresses as dns.LookupAddress[];
        if (!list.length || list.some((a) => isBlockedAddress(a.address)))
            return callback(
                new BlockedError(`${hostname} points to a private or reserved address`),
                '',
                4,
            );
        if ((options as { all?: boolean }).all)
            return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
        callback(null, list[0].address, list[0].family);
    });
};

export interface GuardedRequest {
    method: string;
    url: string;
    headers?: [string, string][];
    body?: string;
}
export interface GuardedResponse {
    status: number;
    statusText: string;
    headers: [string, string][];
    body: string;
    /** Bytes received (before the cut). */
    size: number;
    truncated: boolean;
    /** Milliseconds, first byte sent to last byte read. */
    time: number;
    /** Where it ended up, and the hops on the way. */
    url: string;
    redirects: { status: number; url: string }[];
}

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 10_000;
/** Headers the server sets itself (or that only make sense between two machines). */
const DROP = new Set([
    'host',
    'connection',
    'content-length',
    'transfer-encoding',
    'keep-alive',
    'upgrade',
    'proxy-authorization',
    'te',
    'trailer',
]);

/** An address users may ask the server to fetch: http(s), no credentials in it, not an IP that's private. */
export function checkUrl(raw: string): URL {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        throw new Error('That isn’t a full web address (start it with https://)');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:')
        throw new Error('Only http:// and https:// addresses can be fetched');
    if (url.username || url.password)
        throw new Error('Addresses with user:password@ are not fetched');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(host) && isBlockedAddress(host))
        throw new BlockedError(`${host} is a private or reserved address`);
    if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host))
        throw new BlockedError(`${host} is not a public address`);
    return url;
}

function once(
    req: GuardedRequest,
    url: URL,
): Promise<{
    status: number;
    statusText: string;
    headers: [string, string][];
    body: Buffer;
    size: number;
    truncated: boolean;
}> {
    return new Promise((resolve, reject) => {
        const headers: Record<string, string> = {
            'user-agent': 'Mozilla/5.0 (compatible; DevTools request runner)',
            accept: '*/*',
            'accept-encoding': 'gzip, deflate, br',
        };
        for (const [k, v] of req.headers ?? [])
            if (k && !DROP.has(k.toLowerCase())) headers[k.toLowerCase()] = v;
        const body =
            req.body && !['GET', 'HEAD'].includes(req.method) ? Buffer.from(req.body) : null;
        if (body) headers['content-length'] = String(body.length);
        const lib = url.protocol === 'https:' ? https : http;
        const r = lib.request(
            url,
            { method: req.method, headers, lookup: guardedLookup, timeout: TIMEOUT_MS },
            (res) => {
                const enc = String(res.headers['content-encoding'] ?? '').toLowerCase();
                const stream =
                    enc === 'gzip'
                        ? res.pipe(zlib.createGunzip())
                        : enc === 'deflate'
                          ? res.pipe(zlib.createInflate())
                          : enc === 'br'
                            ? res.pipe(zlib.createBrotliDecompress())
                            : res;
                const chunks: Buffer[] = [];
                let size = 0;
                let truncated = false;
                stream.on('data', (c: Buffer) => {
                    size += c.length;
                    if (size > MAX_BYTES) {
                        truncated = true;
                        res.destroy();
                        return;
                    }
                    chunks.push(c);
                });
                const done = () =>
                    resolve({
                        status: res.statusCode ?? 0,
                        statusText: res.statusMessage ?? '',
                        headers: Object.entries(res.headers).map(([k, v]) => [
                            k,
                            Array.isArray(v) ? v.join(', ') : String(v ?? ''),
                        ]),
                        body: Buffer.concat(chunks),
                        size,
                        truncated,
                    });
                stream.on('end', done);
                stream.on('close', done);
                stream.on('error', (e) => (truncated ? done() : reject(e)));
            },
        );
        r.on('timeout', () => r.destroy(new Error('No answer within 10 seconds')));
        r.on('error', reject);
        if (body) r.write(body);
        r.end();
    });
}

/** Make the request (following up to 5 redirects, each checked again). */
export async function guardedFetch(req: GuardedRequest): Promise<GuardedResponse> {
    const start = performance.now();
    let url = checkUrl(req.url);
    let current = req;
    const redirects: { status: number; url: string }[] = [];
    for (let hop = 0; ; hop++) {
        const res = await once(current, url);
        const location = res.headers.find(([k]) => k === 'location')?.[1];
        if (location && [301, 302, 303, 307, 308].includes(res.status) && hop < 5) {
            redirects.push({ status: res.status, url: url.href });
            url = checkUrl(new URL(location, url).href);
            // As browsers do: 303 (and 301/302 after a POST) continue as GET without a body
            const asGet =
                res.status === 303 ||
                ([301, 302].includes(res.status) && current.method === 'POST');
            current = asGet ? { ...current, method: 'GET', body: undefined } : current;
            continue;
        }
        const type = res.headers.find(([k]) => k === 'content-type')?.[1] ?? '';
        const binary =
            /^(image|audio|video|font)\/|octet-stream|zip|pdf/i.test(type) && !/svg/i.test(type);
        return {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers,
            body: binary
                ? `(${type || 'binary'} · ${res.size} bytes, not shown)`
                : res.body.toString('utf8'),
            size: res.size,
            truncated: res.truncated,
            time: Math.round(performance.now() - start),
            url: url.href,
            redirects,
        };
    }
}

/** A message for the page: blocked, DNS, timeout or connection trouble, in plain words. */
export function fetchErrorMessage(e: unknown): string {
    if (e instanceof BlockedError)
        return `Not fetched: ${e.message}. Only public addresses can be reached.`;
    const err = e as NodeJS.ErrnoException;
    if (err.code === 'ENOTFOUND') return 'That host name doesn’t exist (DNS found nothing)';
    if (err.code === 'ECONNREFUSED') return 'The server refused the connection';
    if (err.code === 'ECONNRESET') return 'The server closed the connection';
    if (err.code === 'CERT_HAS_EXPIRED' || /certificate/i.test(err.message ?? ''))
        return `TLS problem: ${err.message}`;
    return err.message || 'The request failed';
}
