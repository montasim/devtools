/*
 * Server work for the SSL/TLS, WHOIS (RDAP), link preview and robots/sitemap tools. Every
 * connection goes to a public address only: TLS connects to an address resolved and checked here,
 * and everything over HTTP goes through guardedFetch (timeouts, 1 MB cap, redirects re-checked).
 */
import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';

import { readRdap, type RdapInfo } from './rdap';
import { readSitemap, type SitemapFile, type SitemapUrl } from './sitemap';
import { BlockedError, guardedFetch, isBlockedAddress } from './safe-fetch.server';

/** example.com from example.com, https://example.com/x or example.com:8443 (lower case, no dot at the end). */
export const hostOf = (input: string) =>
    input
        .trim()
        .replace(/^[a-z]+:\/\//i, '')
        .replace(/[/?#].*$/, '')
        .replace(/:\d+$/, '')
        .replace(/\.$/, '')
        .toLowerCase();

/** The host in ASCII (bücher.de → xn--bcher-kva.de); throws when it isn't a host name. */
function asciiHost(host: string) {
    try {
        return new URL(`http://${host}`).hostname;
    } catch {
        throw new Error('That isn’t a domain name, like example.com');
    }
}

/** One public address for the host: private, loopback and reserved ones are refused. */
async function publicAddress(host: string): Promise<string> {
    if (net.isIP(host)) {
        if (isBlockedAddress(host))
            throw new BlockedError(`${host} is a private or reserved address`);
        return host;
    }
    if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host))
        throw new BlockedError(`${host} is not a public address`);
    const list = await dns.lookup(host, { all: true });
    if (!list.length || list.some((a) => isBlockedAddress(a.address)))
        throw new BlockedError(`${host} points to a private or reserved address`);
    return list[0].address;
}

// ---------- TLS ----------

export const TLS_VERSIONS = ['TLSv1', 'TLSv1.1', 'TLSv1.2', 'TLSv1.3'] as const;

function handshake(
    address: string,
    host: string,
    port: number,
    extra: tls.ConnectionOptions,
    timeout: number,
): Promise<tls.TLSSocket> {
    return new Promise((resolve, reject) => {
        const socket = tls.connect({
            host: address,
            port,
            // SNI can't carry an IP address
            ...(!net.isIP(host) && { servername: host }),
            rejectUnauthorized: false,
            ...extra,
        });
        const timer = setTimeout(
            () =>
                socket.destroy(
                    new Error(`No answer on port ${port} within ${timeout / 1000} seconds`),
                ),
            timeout,
        );
        socket.once('secureConnect', () => {
            clearTimeout(timer);
            resolve(socket);
        });
        socket.once('error', (e) => {
            clearTimeout(timer);
            reject(e);
        });
    });
}

const pem = (raw: Buffer) =>
    `-----BEGIN CERTIFICATE-----\n${raw
        .toString('base64')
        .match(/.{1,64}/g)!
        .join('\n')}\n-----END CERTIFICATE-----`;

export interface TlsResult {
    host: string;
    port: number;
    address: string;
    time: number;
    /** The chain checks out against the trusted roots. */
    trusted: boolean;
    trustError: string;
    /** The certificate is for this host name. */
    hostnameMatch: boolean;
    hostnameError: string;
    protocol: string;
    cipher: string;
    /** Days until the server's certificate expires (negative once expired). */
    daysLeft: number;
    validTo: string;
    /** Which versions the server accepts. */
    versions: Record<(typeof TLS_VERSIONS)[number], boolean>;
    /** PEM, the server's certificate first. */
    chain: string[];
    /** The names the server's certificate covers. */
    names: string[];
}

/** Connect with SNI, read the chain, and try each TLS version on its own. */
export async function checkTlsHost(input: string, port: number): Promise<TlsResult> {
    const host = asciiHost(hostOf(input));
    const address = await publicAddress(host);
    const start = performance.now();
    const socket = await handshake(address, host, port, {}, 8000);
    const leaf = socket.getPeerCertificate(true);
    const protocol = socket.getProtocol() ?? '';
    const cipher = socket.getCipher();
    const trusted = socket.authorized;
    const trustError = socket.authorizationError ? String(socket.authorizationError) : '';
    socket.end();
    const time = Math.round(performance.now() - start);
    if (!leaf?.raw) throw new Error('The server sent no certificate');

    const chain: string[] = [];
    const seen = new Set<string>();
    for (
        let c: tls.DetailedPeerCertificate | undefined = leaf;
        c?.raw && !seen.has(c.fingerprint256);
        c = c.issuerCertificate
    ) {
        seen.add(c.fingerprint256);
        chain.push(pem(c.raw));
    }
    const mismatch = tls.checkServerIdentity(host, leaf);
    const versions = Object.fromEntries(
        await Promise.all(
            TLS_VERSIONS.map(async (v) => {
                try {
                    const s = await handshake(
                        address,
                        host,
                        port,
                        // Old versions need OpenSSL's lowest security level to even be tried
                        {
                            minVersion: v,
                            maxVersion: v,
                            ...(v < 'TLSv1.2' && { ciphers: 'DEFAULT:@SECLEVEL=0' }),
                        },
                        4000,
                    );
                    s.end();
                    return [v, true];
                } catch {
                    return [v, false];
                }
            }),
        ),
    ) as TlsResult['versions'];
    const validTo = new Date(leaf.valid_to).toISOString();
    return {
        host,
        port,
        address,
        time,
        trusted,
        trustError,
        hostnameMatch: !mismatch,
        hostnameError: mismatch?.message ?? '',
        protocol,
        cipher: cipher?.standardName || cipher?.name || '',
        daysLeft: Math.floor((Date.parse(validTo) - Date.now()) / 86_400_000),
        validTo,
        versions,
        chain,
        names: (leaf.subjectaltname ?? '')
            .split(', ')
            .map((n) => n.replace(/^(DNS|IP Address):/, ''))
            .filter(Boolean),
    };
}

// ---------- RDAP ----------

let bootstrap: { at: number; services: [string[], string[]][] } | null = null;

/** The RDAP server for a top-level domain, from IANA's list (kept for a day). */
async function rdapServer(tld: string): Promise<string | undefined> {
    if (!bootstrap || Date.now() - bootstrap.at > 86_400_000) {
        const r = await guardedFetch({
            method: 'GET',
            url: 'https://data.iana.org/rdap/dns.json',
            headers: [['accept', 'application/json']],
        });
        if (r.status !== 200) throw new Error('The list of RDAP servers (IANA) couldn’t be read');
        bootstrap = { at: Date.now(), services: JSON.parse(r.body).services };
    }
    return bootstrap.services.find(([tlds]) => tlds.includes(tld))?.[1][0];
}

export type RdapResult =
    | { status: 'found'; domain: string; server: string; info: RdapInfo; raw: string }
    | { status: 'not-found' | 'no-rdap'; domain: string; server: string };

/**
 * A domain's registration over RDAP. A subdomain (www.example.com) is looked up as its parent when
 * the registry doesn't know it. shortcut: the registry's answer only — thin registries (.com) also
 * point to the registrar's own RDAP with contact details, which isn't followed.
 */
export async function lookupRdapDomain(input: string): Promise<RdapResult> {
    const host = asciiHost(hostOf(input));
    if (net.isIP(host)) throw new Error('RDAP here looks up domain names, not IP addresses');
    const labels = host.split('.');
    if (labels.length < 2) throw new Error('Give a whole domain, like example.com');
    const tld = labels[labels.length - 1];
    const server = await rdapServer(tld);
    if (!server) return { status: 'no-rdap', domain: host, server: '' };
    const base = server.endsWith('/') ? server : `${server}/`;
    for (let i = 0; i <= labels.length - 2 && i < 3; i++) {
        const domain = labels.slice(i).join('.');
        const r = await guardedFetch({
            method: 'GET',
            url: `${base}domain/${domain}`,
            headers: [['accept', 'application/rdap+json, application/json']],
        });
        if (r.status === 404) continue;
        if (r.status !== 200)
            throw new Error(
                `The registry’s RDAP server answered ${r.status} ${r.statusText}`.trim(),
            );
        let json: unknown;
        try {
            json = JSON.parse(r.body);
        } catch {
            throw new Error('The registry’s RDAP server sent something that isn’t JSON');
        }
        return {
            status: 'found',
            domain,
            server: base,
            info: readRdap(json),
            raw: JSON.stringify(json, null, 2),
        };
    }
    return { status: 'not-found', domain: host, server: base };
}

// ---------- Pages (link preview, robots.txt) ----------

const PAGE_BYTES = 512 * 1024;

export interface FetchedPage {
    url: string;
    status: number;
    type: string;
    body: string;
    time: number;
    redirects: { status: number; url: string }[];
}

/** A page's text (the first 512 KB), after redirects. */
export async function fetchText(url: string, accept: string): Promise<FetchedPage> {
    const r = await guardedFetch({
        method: 'GET',
        url,
        headers: [
            ['accept', accept],
            ['user-agent', 'Mozilla/5.0 (compatible; DevToolsLinkPreview/1.0)'],
        ],
    });
    return {
        url: r.url,
        status: r.status,
        type: r.headers.find(([k]) => k === 'content-type')?.[1] ?? '',
        body: r.body.slice(0, PAGE_BYTES),
        time: r.time,
        redirects: r.redirects,
    };
}

/** A page's response headers, after redirects (https:// assumed when no scheme is given). */
export async function fetchResponseHeaders(input: string) {
    const url = /^[a-z]+:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`;
    const r = await guardedFetch({
        method: 'GET',
        url,
        headers: [
            ['accept', 'text/html,application/xhtml+xml,*/*'],
            ['user-agent', 'Mozilla/5.0 (compatible; DevToolsHeaderCheck/1.0)'],
        ],
    });
    return {
        url: r.url,
        status: r.status,
        time: r.time,
        redirects: r.redirects,
        headers: r.headers,
    };
}

export interface ImageProbe {
    url: string;
    status: number;
    type: string;
    /** From content-length, or bytes read (up to 1 MB). */
    bytes: number;
    error?: string;
}

/** Is the preview image there, and what is it? HEAD first, GET when HEAD isn't answered. */
export async function probeImage(url: string): Promise<ImageProbe> {
    try {
        let r = await guardedFetch({ method: 'HEAD', url, headers: [['accept', 'image/*']] });
        if (r.status >= 400)
            r = await guardedFetch({ method: 'GET', url, headers: [['accept', 'image/*']] });
        const length = Number(r.headers.find(([k]) => k === 'content-length')?.[1]);
        return {
            url: r.url,
            status: r.status,
            type: (r.headers.find(([k]) => k === 'content-type')?.[1] ?? '').split(';')[0],
            bytes: Number.isFinite(length) && length > 0 ? length : r.size,
        };
    } catch (e) {
        return { url, status: 0, type: '', bytes: 0, error: (e as Error).message };
    }
}

// ---------- Sitemaps ----------

const MAX_FILES = 25;

export interface SitemapCrawl {
    url: string;
    files: SitemapFile[];
    urls: SitemapUrl[];
    /** More sitemaps were listed than were read. */
    skipped: number;
}

/** Read a sitemap and, for an index, the sitemaps it lists (one level down, up to 25 files). */
export async function crawlSitemap(start: string): Promise<SitemapCrawl> {
    const files: SitemapFile[] = [];
    const urls: SitemapUrl[] = [];
    const queue: { url: string; depth: number }[] = [{ url: start, depth: 0 }];
    let skipped = 0;
    while (queue.length) {
        const { url, depth } = queue.shift()!;
        if (files.length >= MAX_FILES) {
            skipped++;
            continue;
        }
        try {
            const r = await guardedFetch({
                method: 'GET',
                url,
                headers: [['accept', 'application/xml, text/xml, */*']],
            });
            const file = readSitemap(r.body, url, r.status, r.truncated, r.size);
            files.push(file.file);
            urls.push(...file.urls);
            for (const s of file.sitemaps)
                if (depth < 1) queue.push({ url: s, depth: depth + 1 });
                else skipped++;
        } catch (e) {
            if (files.length === 0) throw e;
            files.push({
                url,
                status: 0,
                kind: 'error',
                count: 0,
                bytes: 0,
                truncated: false,
                error: (e as Error).message,
            });
        }
    }
    return { url: start, files, urls, skipped };
}
