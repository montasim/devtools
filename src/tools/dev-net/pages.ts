import { z } from 'zod';

import { imageSize } from '@/lib/file-details';
import { headTags, parseXml, decodeEntities, type XmlNode } from '@/lib/markup';
import { parseRobots, robotsVerdict } from '@/lib/robots';
import { byteLabel } from '@/lib/text-counts';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { fetchPage, headerOf, type NetResponse } from '@/tools/dev-net/caller';
import {
    addressFrom,
    dayText,
    msText,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    urlFrom,
    type NetReport,
} from '@/tools/dev-net/report';

const plain = (html: string) =>
    decodeEntities(html.replace(/<[^<>]*>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();

const resolved = (address: string, base: string) => {
    try {
        return address ? new URL(address, base).href : '';
    } catch {
        return address;
    }
};

function mustLoad(page: NetResponse) {
    if (page.status >= 400)
        throw new ToolError(
            `The server answered ${page.status}${page.statusText ? ` ${page.statusText}` : ''}`,
            `${page.url} didn’t open. Check the address; some sites also refuse automatic visits.`,
        );
    return page;
}

type FeedItem = {
    title: string;
    link: string;
    date: string;
    id: string;
    full: boolean;
    image: boolean;
};

export type Feed = {
    format: string;
    title: string;
    link: string;
    description: string;
    language: string;
    items: FeedItem[];
};

const local = (node: XmlNode) => node.name.toLowerCase();
const kid = (node: XmlNode | undefined, ...names: string[]) =>
    names.map((name) => node?.children.find((child) => local(child) === name)).find(Boolean);
const textOf = (node: XmlNode | undefined, ...names: string[]) =>
    kid(node, ...names)?.text.trim() ?? '';

const atomLink = (node: XmlNode) =>
    (
        node.children.find(
            (child) =>
                local(child) === 'link' && [undefined, 'alternate'].includes(child.attrs.rel),
        ) ?? kid(node, 'link')
    )?.attrs.href ?? '';

const hasImage = (node: XmlNode) =>
    node.children.some(
        (child) =>
            local(child).startsWith('media:') ||
            local(child) === 'itunes:image' ||
            (['enclosure', 'link'].includes(local(child)) &&
                child.attrs.type?.startsWith('image/')) ||
            (['content:encoded', 'description', 'content', 'summary'].includes(local(child)) &&
                /<img\b/i.test(child.text)),
    );

export function readFeed(source: string, base: string): Feed {
    const root = parseXml(source);
    const kind = local(root);
    const atom = kind === 'feed';
    const rdf = kind === 'rdf:rdf';
    if (!atom && !rdf && kind !== 'rss')
        throw new Error(`The document is <${root.name}>, not <rss>, <feed> or <rdf:RDF>`);
    const channel = atom ? root : kid(root, 'channel');
    if (!channel) throw new Error('The feed has no <channel>');
    const nodes = (rdf ? root : channel).children.filter(
        (child) => local(child) === (atom ? 'entry' : 'item'),
    );
    return {
        format: atom ? 'Atom 1.0' : rdf ? 'RSS 1.0' : `RSS ${root.attrs.version ?? '2.0'}`,
        title: plain(textOf(channel, 'title')),
        link: resolved(atom ? atomLink(channel) : textOf(channel, 'link'), base),
        description: plain(textOf(channel, 'description', 'subtitle')),
        language: root.attrs['xml:lang'] ?? textOf(channel, 'language', 'dc:language'),
        items: nodes.map((node) => {
            const guid = kid(node, 'guid');
            return {
                title: plain(textOf(node, 'title')),
                link: resolved(
                    atom
                        ? atomLink(node)
                        : textOf(node, 'link') ||
                              (guid && guid.attrs.ispermalink !== 'false' ? guid.text.trim() : ''),
                    base,
                ),
                date: textOf(node, 'pubdate', 'published', 'dc:date', 'updated', 'date'),
                id: guid?.text.trim() ?? node.attrs['rdf:about'] ?? textOf(node, 'id'),
                full: Boolean(textOf(node, 'content:encoded', 'content')),
                image: hasImage(node),
            };
        }),
    };
}

const feedOptions = z.object({
    feed: z
        .string()
        .default('')
        .describe('The address of an RSS or Atom feed, or of a page that links to one'),
});

const FEED_TYPE = /^application\/(?:rss|atom)\+xml/i;

export const feedTool = defineTool<
    typeof feedOptions,
    unknown,
    NetReport<Feed & { url: string; problems: string[] }>
>({
    id: 'rss-feed-viewer',
    description:
        'Fetch an RSS 2.0, RSS 1.0 or Atom feed by address and list its items newest first, with dates, links and what is missing.',
    input: 'none',
    output: 'json',
    options: feedOptions,
    run: async (input, options, { signal, stage }) => {
        const url = urlFrom(addressFrom(options.feed, input, 'feed address'));
        stage?.(`Fetching ${url.host}`);
        let page = mustLoad(await fetchPage(url.href, signal));
        const isHtml = (one: NetResponse) =>
            /html/i.test(headerOf(one.headers, 'content-type')) ||
            /^\s*<(?:!doctype html|html)\b/i.test(one.body);
        if (isHtml(page) && !/<(?:rss|feed|rdf:RDF)\b/i.test(page.body.slice(0, 2000))) {
            const linked = headTags(page.body).links.find(
                (link) => FEED_TYPE.test(link.type ?? '') && link.href,
            );
            if (!linked?.href)
                throw new ToolError(
                    'This is a web page, not a feed',
                    'The page doesn’t link to a feed either. Look for an RSS link on the site, or try /feed or /rss.xml.',
                );
            stage?.('Opening the feed this page links to');
            page = mustLoad(await fetchPage(resolved(linked.href, page.url), signal));
        }
        if (page.truncated)
            throw new ToolError('Feed too large', 'Feeds up to 2 MB can be read here.');
        let feed: Feed;
        try {
            feed = readFeed(page.body, page.url);
        } catch (error) {
            throw new ToolError(
                'This feed can’t be read',
                `${error instanceof Error ? error.message : 'It isn’t valid XML'}. Feed readers may refuse it too.`,
            );
        }
        const time = (item: FeedItem) => Date.parse(item.date) || 0;
        const items = [...feed.items].sort((a, b) => time(b) - time(a));
        const count = (missing: (item: FeedItem) => boolean) => items.filter(missing).length;
        const problems = [
            [count((item) => !item.title), 'without a title'],
            [count((item) => !item.link), 'without a link'],
            [count((item) => !time(item)), 'without a readable date'],
            [count((item) => !item.id), 'without an id'],
        ].flatMap(([total, what]) => (total ? [`${countOf(Number(total), 'item')} ${what}`] : []));
        if (!feed.title) problems.unshift('The feed has no title');
        const newest = items[0] && time(items[0]);
        const full = count((item) => item.full);
        return {
            tone: problems.length ? 'warning' : 'success',
            verdict: problems.length
                ? `${feed.format} · ${countOf(problems.length, 'problem')}`
                : `Valid ${feed.format}`,
            note: `${feed.title || new URL(page.url).host} · ${countOf(items.length, 'item')}`,
            columns: ['Published', 'Title', 'Link'],
            rows: items.map((item) => [
                time(item) ? dayText(time(item)) : 'No date',
                item.title || 'No title',
                item.link || 'No link',
            ]),
            factsTitle: 'Feed',
            facts: [
                ['Format', feed.format],
                ['Newest item', newest ? dayText(newest) : 'Not dated'],
                ['Language', feed.language || 'Not given'],
                [
                    'Full text',
                    full === items.length && full
                        ? 'Yes'
                        : full
                          ? `${full} of ${items.length}`
                          : 'No',
                ],
                ['Images', `${count((item) => item.image)} of ${items.length} items`],
                ...problems.map((problem): [string, string] => ['Problem', problem]),
                ['Address', page.url],
            ],
            data: { ...feed, items, url: page.url, problems },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'rss', slug: 'url' },
    examples: [],
});

const previewOptions = z.object({
    page: z.string().default('').describe('The address of the page to read the share tags of'),
});

const PICTURE_TYPE = /^image\/(?:png|jpeg|gif|webp)/i;
const PICTURE_LIMIT = 1_000_000;

export type SharePreview = {
    url: string;
    title: string;
    description: string;
    site: string;
    image: string;
    imageAlt: string;
    card: string;
    canonical: string;
    tags: [string, string][];
    imageStatus: string;
    width?: number;
    height?: number;
    picture?: string;
    missing: string[];
};

async function lookAtImage(url: string, signal: AbortSignal) {
    try {
        const image = await fetchPage(url, signal, { base64: true });
        const type = headerOf(image.headers, 'content-type');
        if (image.status !== 200) return { status: `Doesn’t load (${image.status})` };
        if (!type.startsWith('image/')) return { status: `Not an image (${type || 'no type'})` };
        const head = Uint8Array.from(atob(image.body.slice(0, 262_144)), (char) =>
            char.charCodeAt(0),
        );
        const size = imageSize(head);
        return {
            status: `Loads · ${image.truncated ? 'over 2 MB' : byteLabel(image.size)}`,
            ...size,
            ...(PICTURE_TYPE.test(type) && !image.truncated && image.size <= PICTURE_LIMIT
                ? { picture: `data:${type.split(';')[0]};base64,${image.body}` }
                : {}),
        };
    } catch (error) {
        if (signal.aborted) throw error;
        return { status: 'Doesn’t load' };
    }
}

export const linkPreviewTool = defineTool<typeof previewOptions, unknown, NetReport<SharePreview>>({
    id: 'link-preview',
    description:
        'Read a page’s Open Graph and Twitter tags as a link preview would, check that its image loads, and list what is missing or too long.',
    input: 'none',
    output: 'json',
    options: previewOptions,
    run: async (input, options, { signal, stage }) => {
        const asked = urlFrom(addressFrom(options.page, input, 'page address'));
        stage?.(`Fetching ${asked.host}`);
        const page = mustLoad(await fetchPage(asked.href, signal));
        if (!/html/i.test(headerOf(page.headers, 'content-type') || 'html'))
            throw new ToolError(
                'Not a web page',
                `${page.url} is ${headerOf(page.headers, 'content-type')}, which has no share tags.`,
            );
        const head = headTags(page.body);
        const tags = head.meta.flatMap((meta): [string, string][] => {
            const name = (meta.property ?? meta.name ?? '').toLowerCase();
            return /^(?:og|twitter|article|fb):/.test(name) || name === 'description'
                ? [[name, meta.content ?? '']]
                : [];
        });
        const tag = (...names: string[]) =>
            names
                .map((name) => tags.find(([key, value]) => key === name && value)?.[1])
                .find(Boolean) ?? '';
        const canonical = head.links.find((link) => link.rel?.toLowerCase() === 'canonical')?.href;
        const image = resolved(
            tag(
                'og:image',
                'og:image:url',
                'og:image:secure_url',
                'twitter:image',
                'twitter:image:src',
            ),
            page.url,
        );
        if (image) stage?.('Checking the preview image');
        const looked = image
            ? /^https?:/.test(image)
                ? await lookAtImage(image, signal)
                : { status: 'Not a web address' }
            : { status: 'None' };
        const title = tag('og:title', 'twitter:title') || head.title;
        const description = tag('og:description', 'twitter:description', 'description');
        const need = [
            'og:title',
            'og:description',
            'og:image',
            'og:url',
            'og:type',
            'twitter:card',
        ];
        const missing = [
            ...need.filter((name) => !tag(name)),
            ...(image && !tag('og:image:alt', 'twitter:image:alt') ? ['og:image:alt'] : []),
        ];
        const size: { width?: number; height?: number } = 'width' in looked ? looked : {};
        const width = size.width ?? (Number(tag('og:image:width')) || undefined);
        const height = size.height ?? (Number(tag('og:image:height')) || undefined);
        const broken = Boolean(image) && !looked.status.startsWith('Loads');
        const length = (text: string, most: number) =>
            text
                ? `${countOf([...text].length, 'character')}${[...text].length > most ? ` · over ${most}, gets cut` : ''}`
                : 'Missing';
        return {
            tone: !title || broken ? 'danger' : missing.length ? 'warning' : 'success',
            verdict: broken
                ? 'The image doesn’t load'
                : missing.length
                  ? `${countOf(missing.length, 'tag')} missing`
                  : 'Every tag is there',
            note: `${new URL(page.url).host}${new URL(page.url).pathname} · ${countOf(tags.length, 'tag')} found · ${msText(page.timing.total)}`,
            columns: ['Tag', 'Value'],
            rows: [
                ...(head.title ? [['title', head.title]] : []),
                ...(canonical ? [['canonical', resolved(canonical, page.url)]] : []),
                ...tags.map(([name, value]) => [name, value || '(empty)']),
                ...missing.map((name) => [name, '']),
            ],
            factsTitle: 'Preview checks',
            facts: [
                [
                    'Image size',
                    width && height
                        ? `${width} × ${height}${width < 1200 || height < 600 ? ' · 1200 × 630 is best' : ''}`
                        : image
                          ? 'Unknown'
                          : 'No image',
                ],
                ['Image', looked.status],
                ['Title length', length(title, 60)],
                ['Description', length(description, 160)],
            ],
            data: {
                url: page.url,
                title,
                description,
                site: tag('og:site_name') || new URL(page.url).host,
                image,
                imageAlt: tag('og:image:alt', 'twitter:image:alt'),
                card: tag('twitter:card'),
                canonical: canonical ? resolved(canonical, page.url) : '',
                tags,
                imageStatus: looked.status,
                ...(width && height ? { width, height } : {}),
                ...('picture' in looked && looked.picture ? { picture: looked.picture } : {}),
                missing,
            },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'og', slug: 'preview' },
    examples: [],
});

const robotsOptions = z.object({
    site: z.string().default('').describe('The site to check, such as https://example.com'),
    'url-or-path': z
        .string()
        .default('/')
        .describe('The path or full URL to test, such as /admin/'),
    crawler: z
        .enum(['*', 'Googlebot', 'Bingbot', 'GPTBot', 'CCBot'])
        .default('*')
        .describe('The crawler to test as; * is any crawler without rules of its own'),
});

type RobotsData = {
    site: string;
    status: number;
    allowed: boolean;
    path: string;
    crawler: string;
    line?: number;
    rule?: string;
    sitemaps: string[];
};

async function sitemapFacts(
    url: string,
    blocked: (path: string) => boolean,
    signal: AbortSignal,
): Promise<[string, string][]> {
    try {
        const page = await fetchPage(url, signal);
        if (page.status !== 200) return [['Sitemap', `Doesn’t load (${page.status})`]];
        if (page.binary) return [['Sitemap', 'Compressed, not read here']];
        const locs = [...page.body.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+)/gi)].map(
            ([, address = '']) => decodeEntities(address.trim()),
        );
        const index = /<sitemapindex\b/i.test(page.body);
        const dates = [...page.body.matchAll(/<lastmod>\s*([^<]+)/gi)]
            .map(([, date = '']) => Date.parse(date.trim()))
            .filter((date) => !Number.isNaN(date));
        const paths = locs.flatMap((address) =>
            URL.canParse(address) ? [new URL(address).pathname + new URL(address).search] : [],
        );
        const more = page.truncated ? ' in the first 2 MB' : '';
        return [
            [index ? 'Sitemaps listed' : 'URLs', `${locs.length.toLocaleString('en-US')}${more}`],
            [
                'Last modified',
                dates.length ? dayText(dates.reduce((a, b) => Math.max(a, b))) : 'Not given',
            ],
            ...(index
                ? []
                : ([
                      ['Blocked by robots', paths.filter(blocked).length.toLocaleString('en-US')],
                  ] as [string, string][])),
        ];
    } catch (error) {
        if (signal.aborted) throw error;
        return [['Sitemap', 'Doesn’t load']];
    }
}

export const robotsTool = defineTool<typeof robotsOptions, unknown, NetReport<RobotsData>>({
    id: 'robots-txt-checker',
    description:
        'Whether a crawler may fetch a path under a site’s robots.txt (RFC 9309: the longest matching rule wins), and what its sitemap holds.',
    input: 'none',
    output: 'json',
    options: robotsOptions,
    run: async (input, options, { signal, stage }) => {
        const typed = options['url-or-path'].trim() || '/';
        const full = /^https?:\/\//i.test(typed) ? urlFrom(typed) : undefined;
        const site = urlFrom(options.site.trim() || full?.href || addressFrom('', input, 'site'));
        if (full && full.origin !== site.origin)
            throw new ToolError(
                'That URL is on another site',
                `robots.txt only covers its own origin. ${full.origin} isn’t ${site.origin}.`,
            );
        const tested = full ?? new URL(typed.startsWith('/') ? typed : `/${typed}`, site.origin);
        const path = `${tested.pathname}${tested.search}`;
        stage?.(`Fetching ${site.host}/robots.txt`);
        const page = await fetchPage(`${site.origin}/robots.txt`, signal);
        const closed = page.status >= 500 || page.status === 429;
        const none = page.status >= 400 && !closed;
        const html = /^\s*<(?:!doctype|html)/i.test(page.body);
        const { lines, groups, sitemaps } = parseRobots(
            page.status === 200 && !html ? page.body : '',
        );
        const { allowed, rule, used, byName } = robotsVerdict(groups, path, options.crawler);
        const ok = allowed && !closed;
        const usedLines = new Set(
            used.flatMap((group) => [group.line, ...group.rules.map((entry) => entry.line)]),
        );
        const [first] = sitemaps;
        if (first) stage?.('Reading the sitemap');
        const facts = first
            ? await sitemapFacts(
                  resolved(first, site.origin),
                  (one) => !robotsVerdict(groups, one, options.crawler).allowed,
                  signal,
              )
            : [];
        const why = closed
            ? `robots.txt answered ${page.status}, so crawlers stay away`
            : none
              ? `no robots.txt (${page.status}), so everything is allowed`
              : html
                ? 'robots.txt is a web page, so it has no rules'
                : rule
                  ? `rule on line ${rule.line}`
                  : 'no rule matches';
        return {
            tone: ok ? 'success' : 'danger',
            verdict: ok ? 'Allowed' : 'Blocked',
            note: `${path} for ${options.crawler === '*' ? 'any crawler' : options.crawler} · ${why}`,
            columns: ['Line', 'Rule', 'Applies'],
            rows: lines.map((entry) => [
                String(entry.line),
                entry.text,
                entry.line === rule?.line
                    ? '✓ decides'
                    : entry.kind === 'sitemap'
                      ? 'Sitemap'
                      : entry.kind === 'other'
                        ? 'Not a rule'
                        : usedLines.has(entry.line)
                          ? 'Read'
                          : entry.kind === 'agent' &&
                              used.some((group) =>
                                  group.agents.includes(
                                      entry.text
                                          .slice(entry.text.indexOf(':') + 1)
                                          .trim()
                                          .toLowerCase(),
                                  ),
                              )
                            ? 'Read'
                            : 'Not used',
            ]),
            factsTitle: 'Sitemap',
            facts: [
                ['Listed', first ?? 'None'],
                ...facts,
                ...(sitemaps.length > 1
                    ? ([['More sitemaps', String(sitemaps.length - 1)]] as [string, string][])
                    : []),
                [
                    'Rules used',
                    byName
                        ? `Written for ${options.crawler}`
                        : used.length
                          ? 'For any crawler'
                          : 'None',
                ],
            ],
            data: {
                site: site.origin,
                status: page.status,
                allowed: ok,
                path,
                crawler: options.crawler,
                ...(rule
                    ? {
                          line: rule.line,
                          rule: `${rule.allow ? 'Allow' : 'Disallow'}: ${rule.path}`,
                      }
                    : {}),
                sitemaps,
            },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'robots', slug: 'fetch' },
    examples: [],
});

const rss = readFeed(
    '<rss version="2.0"><channel><title>R</title><link>/</link><item><title>A &amp;amp; B</title><guid>https://x.dev/1</guid><pubDate>Tue, 01 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>',
    'https://x.dev/feed',
);
console.assert(
    rss.items[0]?.title === 'A & B' && rss.items[0].link === 'https://x.dev/1',
    'an RSS item without a link uses its permalink id',
);
const atom = readFeed(
    '<feed xmlns="a"><title>T</title><entry><title>E</title><link rel="self" href="/s"/><link href="/e"/><updated>2026-01-02T00:00:00Z</updated></entry></feed>',
    'https://x.dev/feed',
);
console.assert(atom.items[0]?.link === 'https://x.dev/e', 'an Atom entry uses its alternate link');
