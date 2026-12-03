/*
 * Sitemaps (sitemaps.org): read a <urlset> or a <sitemapindex> with the XML engine, and find what
 * search engines would complain about. Pure: the server crawls, the page and the API read.
 */
import { parseXml, type XmlElement, type XmlNode } from '@/features/json/engine/xml';

export interface SitemapUrl {
    loc: string;
    lastmod: string;
    changefreq: string;
    priority: string;
    /** The sitemap file it came from. */
    from: string;
}

export interface SitemapFile {
    url: string;
    status: number;
    kind: 'urlset' | 'index' | 'error';
    /** URLs (urlset) or sitemaps (index) it lists. */
    count: number;
    bytes: number;
    /** Cut at 1 MB: the rest wasn't read. */
    truncated: boolean;
    error?: string;
}

const local = (name: string) => name.replace(/^.*:/, '');
const kids = (el: XmlElement, name: string) =>
    el.children.filter((c): c is XmlElement => c.type === 'element' && local(c.name) === name);
const text = (el: XmlElement | undefined): string =>
    el
        ? el.children
              .map((c: XmlNode) =>
                  c.type === 'text' || c.type === 'cdata'
                      ? c.value
                      : c.type === 'element'
                        ? text(c)
                        : '',
              )
              .join('')
              .trim()
        : '';

/** One sitemap file: its URLs, or the sitemaps it lists. */
export function readSitemap(
    body: string,
    url: string,
    status = 200,
    truncated = false,
    bytes = body.length,
): { file: SitemapFile; urls: SitemapUrl[]; sitemaps: string[] } {
    const fail = (error: string) => ({
        file: { url, status, kind: 'error' as const, count: 0, bytes, truncated, error },
        urls: [],
        sitemaps: [],
    });
    if (status >= 400) return fail(`The server answered ${status}`);
    if (truncated)
        return fail('Over 1 MB: only the first megabyte was read, so it couldn’t be parsed whole.');
    const parsed = parseXml(body);
    if (!parsed.ok)
        return fail(
            parsed.empty
                ? 'The file is empty'
                : `Not valid XML: ${parsed.error.message} (line ${parsed.error.line})`,
        );
    const root = parsed.doc.root;
    const kind = local(root.name);
    if (kind === 'sitemapindex') {
        const sitemaps = kids(root, 'sitemap')
            .map((s) => text(kids(s, 'loc')[0]))
            .filter(Boolean);
        return {
            file: { url, status, kind: 'index', count: sitemaps.length, bytes, truncated },
            urls: [],
            sitemaps,
        };
    }
    if (kind !== 'urlset')
        return fail(
            `The root element is <${root.name}>: a sitemap starts with <urlset> or <sitemapindex>.`,
        );
    const urls = kids(root, 'url').map((u) => ({
        loc: text(kids(u, 'loc')[0]),
        lastmod: text(kids(u, 'lastmod')[0]),
        changefreq: text(kids(u, 'changefreq')[0]),
        priority: text(kids(u, 'priority')[0]),
        from: url,
    }));
    return {
        file: { url, status, kind: 'urlset', count: urls.length, bytes, truncated },
        urls,
        sitemaps: [],
    };
}

export interface SitemapIssue {
    kind: 'duplicate' | 'relative' | 'other-host' | 'too-many' | 'too-big' | 'bad-date' | 'no-loc';
    message: string;
    /** The URL or sitemap it is about. */
    at: string;
}

const W3C_DATE = /^\d{4}(-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/;

/** Duplicates, URLs that aren't absolute or are on another host, bad lastmod dates, size limits. */
export function sitemapIssues(
    start: string,
    files: SitemapFile[],
    urls: SitemapUrl[],
): SitemapIssue[] {
    const out: SitemapIssue[] = [];
    let host = '';
    try {
        host = new URL(start).host;
    } catch {
        /* the start address was checked by the caller */
    }
    for (const f of files) {
        if (f.count > 50_000)
            out.push({
                kind: 'too-many',
                at: f.url,
                message: `${f.count.toLocaleString('en')} entries: a sitemap may hold 50,000 at most. Split it.`,
            });
        if (f.bytes > 50 * 1024 * 1024)
            out.push({
                kind: 'too-big',
                at: f.url,
                message: 'Over 50 MB uncompressed: the limit for one sitemap. Split it.',
            });
    }
    const seen = new Set<string>();
    for (const u of urls) {
        if (!u.loc) {
            out.push({ kind: 'no-loc', at: u.from, message: 'A <url> without a <loc>.' });
            continue;
        }
        if (seen.has(u.loc))
            out.push({ kind: 'duplicate', at: u.loc, message: 'Listed more than once.' });
        seen.add(u.loc);
        let abs: URL | null = null;
        try {
            abs = new URL(u.loc);
        } catch {
            out.push({
                kind: 'relative',
                at: u.loc,
                message: 'Not a full address: sitemap URLs start with https://.',
            });
        }
        if (abs && host && abs.host !== host)
            out.push({
                kind: 'other-host',
                at: u.loc,
                message: `On ${abs.host}, not ${host}: search engines ignore URLs on another host.`,
            });
        if (u.lastmod && !W3C_DATE.test(u.lastmod))
            out.push({
                kind: 'bad-date',
                at: u.loc,
                message: `lastmod “${u.lastmod}” isn’t a W3C date, like 2026-12-03.`,
            });
    }
    return out;
}
