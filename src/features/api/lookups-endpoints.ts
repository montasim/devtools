import { z } from 'zod';

import type { TaskResult } from '@/features/json/tasks/run-task';
import { metaChecks } from '@/features/network/og';
import {
    parseRobots,
    type RobotsFile,
    robotsStatusMeaning,
    testRobots,
} from '@/features/network/robots';
import { expiryWords, trustWords } from '@/features/network/tls';

import type { Endpoint, Ran } from './endpoint';

/**
 * The REST API of the SSL/TLS, WHOIS, link preview and robots.txt & sitemap tools. Each runs the
 * page's own server function (public addresses only, same rate limits) or, for robots.txt rules,
 * the page's own engine.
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

// ---------- SSL/TLS ----------

export const SSL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'ssl-check',
        summary: 'Check',
        description:
            'Connect to a host as a browser would (with SNI) and report its certificate chain, days to expiry, trust, hostname match, protocol and cipher, and which TLS versions (1.0 to 1.3) it accepts.',
        input: 'text',
        inputAbout: 'A domain (a pasted URL works)',
        options: z.object({
            port: z
                .number()
                .int()
                .min(1)
                .max(65535)
                .default(443)
                .describe('The port to connect to'),
        }),
        run: async (o, input) => {
            const { checkTls } = await net();
            const { decodeCertificate } = await import('@legacy/cert-decoder/utils/cert-parser');
            const r = await checkTls({ data: { host: input, port: o.port as number } });
            const chain = await Promise.all(
                r.chain.map(async (pem) => {
                    const c = await decodeCertificate(pem);
                    const name = (f: typeof c.subject) =>
                        f.find((x) => x.label === 'CN')?.value ||
                        f.find((x) => x.label === 'O')?.value ||
                        '';
                    return {
                        subject: name(c.subject),
                        issuer: name(c.issuer),
                        notBefore: c.notBefore,
                        notAfter: c.notAfter,
                        sha256: c.fingerprintSHA256,
                        pem,
                    };
                }),
            );
            const data = {
                host: r.host,
                port: r.port,
                address: r.address,
                daysLeft: r.daysLeft,
                validTo: r.validTo,
                expiry: expiryWords(r.daysLeft),
                trusted: r.trusted,
                trustError: r.trustError,
                trustMessage: trustWords(r.trustError),
                hostnameMatch: r.hostnameMatch,
                hostnameError: r.hostnameError,
                names: r.names,
                protocol: r.protocol,
                cipher: r.cipher,
                versions: r.versions,
                chain,
            };
            return carrying(json(data), 'ssl-report.json', data, 'application/json');
        },
        shape: asData,
        raws: {
            pem: {
                mime: 'application/x-pem-file',
                build: (r) =>
                    dataOf<{ chain: { pem: string }[] }>(r)
                        .chain.map((c) => c.pem)
                        .join('\n'),
            },
        },
        example: {
            body: { input: 'example.com' },
            result: {
                host: 'example.com',
                port: 443,
                address: '93.184.215.14',
                daysLeft: 74,
                validTo: '2027-02-15T23:59:59.000Z',
                expiry: 'Expires in 74 days',
                trusted: true,
                trustError: '',
                trustMessage: '',
                hostnameMatch: true,
                hostnameError: '',
                names: ['*.example.com', 'example.com'],
                protocol: 'TLSv1.3',
                cipher: 'TLS_AES_256_GCM_SHA384',
                versions: { TLSv1: false, 'TLSv1.1': false, 'TLSv1.2': true, 'TLSv1.3': true },
                chain: [
                    {
                        subject: '*.example.com',
                        issuer: 'DigiCert Global G3 TLS ECC SHA384 2020 CA1',
                        notBefore: '2026-01-15 00:00:00 UTC',
                        notAfter: '2027-02-15 23:59:59 UTC',
                        sha256: '45:4d:…',
                        pem: '-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----',
                    },
                ],
            },
            varies: true,
            live: true,
        },
    },
];

// ---------- WHOIS (RDAP) ----------

export const WHOIS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'lookup',
        task: 'whois-lookup',
        summary: 'Lookup',
        description:
            'A domain’s registration from its registry over RDAP: registrar, created, updated and expiry dates, status codes in words, name servers and DNSSEC. status is found, not-found (not registered) or no-rdap (the registry has no RDAP).',
        input: 'text',
        inputAbout: 'A domain (a pasted URL works; www. is looked up as the domain when needed)',
        options: z.object({}).strict(),
        run: async (_o, input) => {
            const { lookupWhois } = await net();
            const r = await lookupWhois({ data: { domain: input } });
            const { raw, ...data } = r.status === 'found' ? r : { ...r, raw: '' };
            return {
                ...carrying(json(data), 'whois.json', data, 'application/json'),
                raw,
            } as TaskResult & {
                data: object;
                raw: string;
            };
        },
        shape: asData,
        raws: {
            rdap: {
                mime: 'application/rdap+json',
                build: (r) => (r.result as TaskResult & { raw: string }).raw,
            },
        },
        example: {
            body: { input: 'github.com' },
            result: {
                status: 'found',
                domain: 'github.com',
                server: 'https://rdap.verisign.com/com/v1/',
                info: {
                    domain: 'github.com',
                    registrar: {
                        name: 'MarkMonitor Inc.',
                        ianaId: '292',
                        url: 'http://www.markmonitor.com',
                        abuse: 'abusecomplaints@markmonitor.com',
                    },
                    created: '2007-10-09T18:20:50Z',
                    updated: '2026-09-07T09:22:52Z',
                    expires: '2028-10-09T18:20:50Z',
                    status: [
                        {
                            code: 'client transfer prohibited',
                            meaning:
                                'The registrar locked it against transfers to another registrar.',
                        },
                    ],
                    nameservers: ['dns1.p08.nsone.net', 'ns-1283.awsdns-32.org'],
                    dnssec: false,
                },
            },
            varies: true,
            live: true,
        },
    },
];

// ---------- Link preview ----------

export const OG_ENDPOINTS: Endpoint[] = [
    {
        slug: 'preview',
        task: 'og-preview',
        summary: 'Preview',
        description:
            'Read a page’s link-preview tags (og:*, twitter:*, title, description, canonical, icons), check that its preview image is there, and list what’s missing or too long.',
        input: 'text',
        inputAbout: 'The page’s address (http or https)',
        options: z.object({}).strict(),
        run: async (_o, input) => {
            const { previewLink } = await net();
            const r = await previewLink({ data: { url: input.trim() } });
            const data = { ...r, checks: metaChecks(r.meta, r.image ?? undefined) };
            return carrying(json(data), 'link-preview.json', data, 'application/json');
        },
        shape: asData,
        example: {
            body: { input: 'https://github.com' },
            result: {
                status: 200,
                time: 310,
                redirects: [],
                meta: {
                    url: 'https://github.com/',
                    title: 'GitHub · Build and ship software on a single, collaborative platform',
                    description: 'Join the world’s most widely adopted developer platform…',
                    siteName: 'GitHub',
                    image: 'https://github.githubassets.com/assets/home-campaign.png',
                    imageAlt: '',
                    canonical: 'https://github.com/',
                    card: 'summary_large_image',
                    icons: ['https://github.githubassets.com/favicons/favicon.svg'],
                    tags: [{ key: 'og:title', value: 'GitHub · Build and ship software…' }],
                },
                image: {
                    url: 'https://github.githubassets.com/assets/home-campaign.png',
                    status: 200,
                    type: 'image/png',
                    bytes: 168000,
                },
                checks: [
                    {
                        level: 'warn',
                        label: 'Title',
                        message: '68 characters: previews cut it after about 60.',
                    },
                ],
            },
            varies: true,
            live: true,
        },
    },
];

// ---------- robots.txt & sitemaps ----------

const robotsOptions = z.object({
    url: z.string().max(4096).default('/').describe('The URL or path to test'),
    userAgent: z
        .string()
        .max(512)
        .default('*')
        .describe('The crawler: a product token (Googlebot) or a whole user agent string'),
});

const verdictOf = (file: RobotsFile, o: Record<string, unknown>) => {
    const v = testRobots(file, o.userAgent as string, o.url as string);
    return {
        allowed: v.allowed,
        path: v.path,
        agent: v.agent,
        rule: v.rule,
        groups: file.groups,
        sitemaps: file.sitemaps,
        problems: file.problems,
    };
};

export const ROBOTS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'robots-check',
        summary: 'Test robots.txt',
        description:
            'May this crawler fetch this URL? Google’s rules (RFC 9309): the groups for the most specific user agent apply (else *), * and $ in paths, the longest matching rule wins and Allow wins a tie. Also lists the groups, Sitemap lines and lines crawlers skip.',
        input: 'text',
        // An empty robots.txt is a real answer: everything may be crawled
        optionalInput: true,
        inputAbout: 'robots.txt text',
        options: robotsOptions,
        run: (o, input) => {
            const data = verdictOf(parseRobots(input), o);
            return carrying(
                `${data.allowed ? 'allowed' : 'blocked'}${data.rule ? ` by line ${data.rule.line}` : ''}`,
                'robots-test.txt',
                data,
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'User-agent: *\nDisallow: /private\nAllow: /private/docs\n\nSitemap: https://example.com/sitemap.xml',
                options: { url: '/private/docs/a', userAgent: 'Googlebot' },
            },
            result: {
                allowed: true,
                path: '/private/docs/a',
                agent: 'googlebot',
                rule: { allow: true, path: '/private/docs', line: 3 },
                groups: [
                    {
                        agents: ['*'],
                        rules: [
                            { allow: false, path: '/private', line: 2 },
                            { allow: true, path: '/private/docs', line: 3 },
                        ],
                        line: 1,
                    },
                ],
                sitemaps: ['https://example.com/sitemap.xml'],
                problems: [],
            },
        },
    },
    {
        slug: 'fetch',
        task: 'robots-check',
        summary: 'Fetch and test',
        description:
            'Fetch a site’s /robots.txt and test a URL against it, as Test robots.txt does. A 4xx answer means “no rules” to crawlers; a 5xx answer means “crawl nothing”: statusMeaning says so.',
        input: 'text',
        inputAbout: 'The site (example.com or any address on it)',
        options: robotsOptions,
        run: async (o, input) => {
            const { fetchRobots } = await net();
            const r = await fetchRobots({ data: { url: input.trim() } });
            const data = {
                robotsUrl: r.url,
                status: r.status,
                statusMeaning: robotsStatusMeaning(r.status),
                ...verdictOf(parseRobots(r.text), o),
                text: r.text,
            };
            return carrying(r.text, 'robots.txt', data);
        },
        shape: asData,
        example: {
            body: { input: 'example.com', options: { url: '/', userAgent: 'Googlebot' } },
            result: {
                robotsUrl: 'https://example.com/robots.txt',
                status: 200,
                statusMeaning: '',
                allowed: true,
                path: '/',
                agent: 'googlebot',
                rule: null,
                groups: [],
                sitemaps: [],
                problems: [],
                text: '',
            },
            varies: true,
            live: true,
        },
    },
    {
        slug: 'sitemap',
        task: 'sitemap-check',
        summary: 'Check a sitemap',
        description:
            'Fetch a sitemap and, for a sitemap index, the sitemaps it lists (one level down, up to 25 files). Lists every URL with lastmod, and flags duplicates, URLs that aren’t absolute or are on another host, bad dates, and files over 50,000 URLs.',
        input: 'text',
        inputAbout: 'The sitemap’s address (http or https)',
        options: z.object({}).strict(),
        run: async (_o, input) => {
            const { checkSitemap } = await net();
            const r = await checkSitemap({ data: { url: input.trim() } });
            const data = { ...r, urlCount: r.urls.length };
            return carrying(r.urls.map((u) => u.loc).join('\n'), 'sitemap-urls.txt', data);
        },
        shape: asData,
        example: {
            body: { input: 'https://www.sitemaps.org/sitemap.xml' },
            result: {
                url: 'https://www.sitemaps.org/sitemap.xml',
                files: [
                    {
                        url: 'https://www.sitemaps.org/sitemap.xml',
                        status: 200,
                        kind: 'urlset',
                        count: 84,
                        bytes: 8622,
                        truncated: false,
                    },
                ],
                urls: [
                    {
                        loc: 'https://www.sitemaps.org/',
                        lastmod: '2016-11-21',
                        changefreq: '',
                        priority: '',
                        from: 'https://www.sitemaps.org/sitemap.xml',
                    },
                ],
                skipped: 0,
                issues: [],
                urlCount: 84,
            },
            varies: true,
            live: true,
        },
    },
];
