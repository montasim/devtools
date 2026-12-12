import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';

import { rateLimit } from '@/server/rate-limit';

import { newInboxId } from './inbox';

/*
 * Server work for the Web & network tools. Fetches go through guardedFetch (public addresses
 * only); each function is rate-limited per visitor.
 */

const visitor = () => getRequest().headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
function limit(name: string, perMinute: number) {
    if (!rateLimit(`${visitor()}:${name}`, { limit: perMinute, windowMs: 60_000 }).success)
        throw new Error('Too many requests for now — try again in a minute.');
}

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

const requestInput = z.object({
    method: z.enum(METHODS),
    url: z.string().min(1).max(4096),
    headers: z.array(z.tuple([z.string().max(256), z.string().max(8192)])).max(60),
    body: z.string().max(1_000_000).optional(),
});

/** Send one request from this server (no CORS in the way), and return what came back. */
export const sendRequest = createServerFn({ method: 'POST' })
    .validator(requestInput)
    .handler(async ({ data }) => {
        limit('send-request', 60);
        const { guardedFetch, fetchErrorMessage } = await import('./safe-fetch.server');
        try {
            return { ok: true as const, response: await guardedFetch(data) };
        } catch (e) {
            return { ok: false as const, error: fetchErrorMessage(e) };
        }
    });

/**
 * CORS as a browser would see it: the preflight (OPTIONS with Origin and the method and headers
 * to ask for), then a GET with Origin. Sent from the server, so the answer's headers can be read.
 */
export const checkCors = createServerFn({ method: 'POST' })
    .validator(
        z.object({
            url: z.string().min(1).max(4096),
            origin: z.string().min(1).max(512),
            method: z.enum(METHODS),
            headers: z.string().max(512),
            credentials: z.boolean(),
        }),
    )
    .handler(async ({ data }) => {
        limit('cors', 30);
        const { guardedFetch, fetchErrorMessage } = await import('./safe-fetch.server');
        const run = async (method: string, extra: [string, string][]) => {
            try {
                const r = await guardedFetch({
                    method,
                    url: data.url,
                    headers: [['origin', data.origin], ...extra],
                });
                return {
                    ok: true as const,
                    status: r.status,
                    statusText: r.statusText,
                    headers: r.headers,
                    time: r.time,
                };
            } catch (e) {
                return { ok: false as const, error: fetchErrorMessage(e) };
            }
        };
        const preflight = await run('OPTIONS', [
            ['access-control-request-method', data.method],
            ...(data.headers.trim()
                ? ([['access-control-request-headers', data.headers.trim().toLowerCase()]] as [
                      string,
                      string,
                  ][])
                : []),
        ]);
        const actual = await run(data.method === 'HEAD' ? 'HEAD' : 'GET', []);
        return { preflight, actual };
    });

export const DNS_TYPES = [
    'A',
    'AAAA',
    'CNAME',
    'MX',
    'TXT',
    'NS',
    'SOA',
    'CAA',
    'SRV',
    'PTR',
] as const;
export type DnsType = (typeof DNS_TYPES)[number];
export interface DnsRecord {
    value: string;
    ttl?: number;
    priority?: number;
    /** SOA timers, CAA flags, SRV weight and port… */
    extra?: [string, string][];
}

/** Ask public resolvers (Cloudflare, then Google) for each record type. */
export const lookupDns = createServerFn({ method: 'POST' })
    .validator(
        z.object({
            name: z
                .string()
                .min(1)
                .max(253)
                .regex(/^[a-z0-9._:-]+$/i, 'Use a domain name or an IP address'),
            types: z.array(z.enum(DNS_TYPES)).min(1).max(10),
        }),
    )
    .handler(async ({ data }) => {
        limit('dns', 60);
        const { Resolver } = await import('node:dns/promises');
        const { isIP } = await import('node:net');
        const resolver = new Resolver({ timeout: 4000, tries: 2 });
        resolver.setServers(['1.1.1.1', '8.8.8.8']);
        const name = data.name.trim().replace(/\.$/, '');
        const ask = async (type: DnsType): Promise<DnsRecord[]> => {
            switch (type) {
                case 'A':
                    return (await resolver.resolve4(name, { ttl: true })).map((r) => ({
                        value: r.address,
                        ttl: r.ttl,
                    }));
                case 'AAAA':
                    return (await resolver.resolve6(name, { ttl: true })).map((r) => ({
                        value: r.address,
                        ttl: r.ttl,
                    }));
                case 'CNAME':
                    return (await resolver.resolveCname(name)).map((value) => ({ value }));
                case 'NS':
                    return (await resolver.resolveNs(name)).map((value) => ({ value }));
                case 'MX':
                    return (await resolver.resolveMx(name))
                        .sort((a, b) => a.priority - b.priority)
                        .map((r) => ({ value: r.exchange, priority: r.priority }));
                case 'TXT':
                    return (await resolver.resolveTxt(name)).map((parts) => ({
                        value: parts.join(''),
                    }));
                case 'SOA': {
                    const s = await resolver.resolveSoa(name);
                    return [
                        {
                            value: s.nsname,
                            extra: [
                                ['Admin', s.hostmaster],
                                ['Serial', String(s.serial)],
                                ['Refresh', `${s.refresh}s`],
                                ['Retry', `${s.retry}s`],
                                ['Expire', `${s.expire}s`],
                                ['Min TTL', `${s.minttl}s`],
                            ],
                        },
                    ];
                }
                case 'CAA':
                    return (await resolver.resolveCaa(name)).map((r) => {
                        // Node adds `type: 'CAA'` to each record: skip it with `critical`
                        const [tag, value] = Object.entries(r).find(
                            ([k]) => k !== 'critical' && k !== 'type',
                        ) ?? ['', ''];
                        return {
                            value: `${tag} "${String(value)}"`,
                            extra: [['Critical', String(r.critical)]],
                        };
                    });
                case 'SRV':
                    return (await resolver.resolveSrv(name)).map((r) => ({
                        value: `${r.name}:${r.port}`,
                        priority: r.priority,
                        extra: [['Weight', String(r.weight)]],
                    }));
                case 'PTR':
                    return isIP(name)
                        ? (await resolver.reverse(name)).map((value) => ({ value }))
                        : (await resolver.resolvePtr(name)).map((value) => ({ value }));
            }
        };
        const start = performance.now();
        const results = await Promise.all(
            data.types.map(async (type) => {
                try {
                    return { type, records: await ask(type), error: '' };
                } catch (e) {
                    const code = (e as NodeJS.ErrnoException).code;
                    // No records of this type is an answer, not a failure
                    if (code === 'ENODATA' || code === 'ENOTFOUND' || code === 'ENONAME')
                        return {
                            type,
                            records: [] as DnsRecord[],
                            error: code === 'ENODATA' ? '' : 'NXDOMAIN',
                        };
                    return {
                        type,
                        records: [] as DnsRecord[],
                        error: code === 'ETIMEOUT' ? 'Timed out' : (code ?? 'Failed'),
                    };
                }
            }),
        );
        return {
            name,
            time: Math.round(performance.now() - start),
            resolver: '1.1.1.1 · 8.8.8.8',
            exists: !results.every((r) => r.error === 'NXDOMAIN'),
            results,
        };
    });

/** The address this visit came from (as the first proxy saw it). */
export const myAddress = createServerFn({ method: 'GET' }).handler(async () => {
    const h = getRequest().headers;
    const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '';
    return { ip: ip.replace(/^::ffff:/, '') };
});

/** A new webhook inbox: its id and the address to send to (nothing is kept until a request arrives). */
export const newInbox = createServerFn({ method: 'POST' }).handler(async () => {
    const id = newInboxId();
    return { id, url: `${new URL(getRequest().url).origin}/api/webhook/${id}` };
});

const inboxInput = z.object({ id: z.string().regex(/^[a-z0-9]{16}$/) });

export const readInbox = createServerFn({ method: 'POST' })
    .validator(inboxInput)
    .handler(async ({ data }) => {
        limit('inbox-read', 120);
        const { inbox } = await import('./webhook-store.server');
        return inbox(data.id);
    });

export const emptyInbox = createServerFn({ method: 'POST' })
    .validator(inboxInput)
    .handler(async ({ data }) => {
        const { clearInbox } = await import('./webhook-store.server');
        clearInbox(data.id);
        return { ok: true };
    });

// ---------- SSL/TLS, WHOIS (RDAP), link preview, robots.txt and sitemaps ----------

const hostInput = z.string().trim().min(1).max(253);
const urlInput = z.string().trim().min(1).max(4096);

/** Throw the guard's plain-words message (blocked, DNS, timeout…) instead of the raw error. */
async function plainly<T>(work: () => Promise<T>): Promise<T> {
    const { fetchErrorMessage } = await import('./safe-fetch.server');
    try {
        return await work();
    } catch (e) {
        throw new Error(fetchErrorMessage(e));
    }
}

/** A host's certificate chain, trust, hostname match, protocol and cipher, and the TLS versions it accepts. */
export const checkTls = createServerFn({ method: 'POST' })
    .validator(z.object({ host: hostInput, port: z.number().int().min(1).max(65535).default(443) }))
    .handler(async ({ data }) => {
        limit('tls', 20);
        const { checkTlsHost } = await import('./lookups.server');
        return plainly(() => checkTlsHost(data.host, data.port));
    });

/** A domain's registration from its registry's RDAP server. */
export const lookupWhois = createServerFn({ method: 'POST' })
    .validator(z.object({ domain: hostInput }))
    .handler(async ({ data }) => {
        limit('whois', 20);
        const { lookupRdapDomain } = await import('./lookups.server');
        return plainly(() => lookupRdapDomain(data.domain));
    });

/** A page's link-preview tags, and whether its preview image is there. */
export const previewLink = createServerFn({ method: 'POST' })
    .validator(z.object({ url: urlInput }))
    .handler(async ({ data }) => {
        limit('og', 30);
        const { fetchText, probeImage } = await import('./lookups.server');
        const { readMeta } = await import('./og');
        return plainly(async () => {
            const page = await fetchText(data.url, 'text/html,application/xhtml+xml');
            if (page.status >= 400) throw new Error(`The page answered ${page.status}`);
            if (page.type && !/html|xml/i.test(page.type))
                throw new Error(`That address is ${page.type.split(';')[0]}, not a web page`);
            const meta = readMeta(page.body, page.url);
            const image = meta.image ? await probeImage(meta.image) : null;
            return { status: page.status, time: page.time, redirects: page.redirects, meta, image };
        });
    });

/** A page's response headers (the body is not kept), for the security headers check. */
export const fetchHeaders = createServerFn({ method: 'POST' })
    .validator(z.object({ url: urlInput }))
    .handler(async ({ data }) => {
        limit('security-headers', 20);
        const { fetchResponseHeaders } = await import('./lookups.server');
        return plainly(() => fetchResponseHeaders(data.url));
    });

/** A site's robots.txt (from its origin), as text with the status it came with. */
export const fetchRobots = createServerFn({ method: 'POST' })
    .validator(z.object({ url: urlInput }))
    .handler(async ({ data }) => {
        limit('robots', 30);
        const { fetchText } = await import('./lookups.server');
        return plainly(async () => {
            const raw = /^[a-z]+:\/\//i.test(data.url) ? data.url : `https://${data.url}`;
            const origin = new URL(raw).origin;
            const r = await fetchText(`${origin}/robots.txt`, 'text/plain,*/*');
            return { url: r.url, status: r.status, text: r.status < 400 ? r.body : '' };
        });
    });

/** A sitemap and, for an index, the sitemaps it lists. */
export const checkSitemap = createServerFn({ method: 'POST' })
    .validator(z.object({ url: urlInput }))
    .handler(async ({ data }) => {
        limit('sitemap', 10);
        const { crawlSitemap } = await import('./lookups.server');
        const { sitemapIssues } = await import('./sitemap');
        return plainly(async () => {
            const crawl = await crawlSitemap(data.url);
            return { ...crawl, issues: sitemapIssues(data.url, crawl.files, crawl.urls) };
        });
    });

/**
 * Where a link goes, for the URL shortener's preview: the page's title and its site, read from
 * the page (public addresses only, through guardedFetch, the first 1 MB).
 */
export const previewDestination = createServerFn({ method: 'POST' })
    .validator(z.object({ url: z.string().min(1).max(2048) }))
    .handler(async ({ data }) => {
        limit('preview-destination', 30);
        const { guardedFetch } = await import('./safe-fetch.server');
        try {
            const r = await guardedFetch({
                method: 'GET',
                url: data.url,
                headers: [['accept', 'text/html']],
            });
            const site = new URL(r.url).hostname.replace(/^www\./, '');
            return { ok: true as const, title: pageTitle(r.body), site, status: r.status };
        } catch {
            return { ok: false as const };
        }
    });

/** The <title> of an HTML page, tidied (entities, spaces), at most 200 characters; '' if none. */
export function pageTitle(html: string): string {
    const raw = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
    const named: Record<string, string> = {
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
        nbsp: ' ',
    };
    return raw
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
            if (e[0] !== '#') return named[e.toLowerCase()] ?? m;
            const hex = e[1] === 'x' || e[1] === 'X';
            const cp = parseInt(e.slice(hex ? 2 : 1), hex ? 16 : 10);
            return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
        })
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200);
}
