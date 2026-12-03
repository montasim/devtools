/*
 * RSS 2.0, RSS 1.0 (RDF) and Atom feeds, read without a DOM (page and REST API): the channel, its items,
 * how often it posts, and the problems readers trip over (missing dates, ids, links).
 */
import { htmlDecode } from '@/features/json/engine/encode/html-entities';
import { parseXml, type XmlElement, type XmlNode } from '@/features/json/engine/xml';

export interface FeedItem {
    title: string;
    link: string;
    date: Date | null;
    author: string;
    summary: string;
    categories: string[];
    id: string;
    /** An enclosure (podcast audio, image). */
    media?: { url: string; type: string };
}
export interface Feed {
    format: 'RSS 2.0' | 'RSS 1.0' | 'Atom';
    title: string;
    link: string;
    description: string;
    image: string;
    language: string;
    updated: Date | null;
    items: FeedItem[];
    problems: string[];
}

const textOf = (n: XmlNode): string =>
    n.type === 'element'
        ? n.children.map(textOf).join('')
        : n.type === 'text' || n.type === 'cdata'
          ? n.value
          : '';
const text = (el: XmlElement | null | undefined) => (el ? textOf(el).trim() : '');
const localName = (el: XmlElement) => el.name.slice(el.name.indexOf(':') + 1);
/** Children by local name, whatever the namespace (dc:date, media:content…). */
const kids = (el: XmlElement, name: string) =>
    el.children.filter((c): c is XmlElement => c.type === 'element' && localName(c) === name);
const kid = (el: XmlElement, name: string) => kids(el, name)[0] ?? null;
const attr = (el: XmlElement | null | undefined, name: string) =>
    el?.attrs.find((a) => a.name === name)?.value ?? null;
const date = (s: string) => {
    if (!s) return null;
    const d = new Date(s);
    return Number.isNaN(+d) ? null : d;
};
/** Plain text from an HTML summary: tags dropped, entities decoded (nothing is ever rendered). */
const plain = (html: string) =>
    htmlDecode(html.replace(/<[^>]*>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();

export function parseFeed(xml: string): Feed {
    const parsed = parseXml(xml.trim());
    if (!parsed.ok)
        throw new Error(
            parsed.empty
                ? 'The feed is empty'
                : `Not well-formed XML: ${parsed.error.message} (line ${parsed.error.line})`,
        );
    const root = parsed.doc.root;
    const problems: string[] = [];

    if (localName(root) === 'feed') {
        const items = kids(root, 'entry').map((e): FeedItem => {
            const link =
                kids(e, 'link')
                    .find((l) => (attr(l, 'rel') ?? 'alternate') === 'alternate')
                    ?.attrs.find((a) => a.name === 'href')?.value ?? '';
            return {
                title: plain(text(kid(e, 'title'))),
                link,
                date: date(text(kid(e, 'published')) || text(kid(e, 'updated'))),
                author: text(kid(kid(e, 'author') ?? e, 'name')),
                summary: plain(text(kid(e, 'summary')) || text(kid(e, 'content'))).slice(0, 280),
                categories: kids(e, 'category')
                    .map((c) => attr(c, 'term') ?? '')
                    .filter(Boolean),
                id: text(kid(e, 'id')),
            };
        });
        return finish({
            format: 'Atom',
            title: plain(text(kid(root, 'title'))),
            link:
                kids(root, 'link')
                    .find((l) => (attr(l, 'rel') ?? 'alternate') === 'alternate')
                    ?.attrs.find((a) => a.name === 'href')?.value ?? '',
            description: plain(text(kid(root, 'subtitle'))),
            image: text(kid(root, 'logo')) || text(kid(root, 'icon')),
            language: attr(root, 'xml:lang') ?? '',
            updated: date(text(kid(root, 'updated'))),
            items,
            problems,
        });
    }

    const channel =
        localName(root) === 'rss'
            ? kid(root, 'channel')
            : localName(root) === 'RDF'
              ? kid(root, 'channel')
              : null;
    if (!channel)
        throw new Error('This is XML, but not an RSS or Atom feed (no <rss>, <rdf:RDF> or <feed>)');
    const itemsParent = localName(root) === 'RDF' ? root : channel;
    const items = kids(itemsParent, 'item').map((e): FeedItem => {
        const enclosure = kid(e, 'enclosure');
        return {
            title: plain(text(kid(e, 'title'))),
            link: text(kid(e, 'link')),
            date: date(text(kid(e, 'pubDate')) || text(kid(e, 'date'))),
            author: text(kid(e, 'creator')) || text(kid(e, 'author')),
            summary: plain(text(kid(e, 'description')) || text(kid(e, 'encoded'))).slice(0, 280),
            categories: kids(e, 'category').map(text).filter(Boolean),
            id: text(kid(e, 'guid')) || attr(e, 'rdf:about') || '',
            ...(enclosure && {
                media: {
                    url: attr(enclosure, 'url') ?? '',
                    type: attr(enclosure, 'type') ?? '',
                },
            }),
        };
    });
    return finish({
        format: localName(root) === 'RDF' ? 'RSS 1.0' : 'RSS 2.0',
        title: plain(text(kid(channel, 'title'))),
        link: text(kid(channel, 'link')),
        description: plain(text(kid(channel, 'description'))),
        image: text(kid(kid(channel, 'image') ?? channel, 'url')),
        language: text(kid(channel, 'language')),
        updated: date(text(kid(channel, 'lastBuildDate')) || text(kid(channel, 'pubDate'))),
        items,
        problems,
    });
}

/** Items newest first, and the problems feed readers trip over. */
function finish(feed: Feed): Feed {
    const p = feed.problems;
    if (!feed.title) p.push('The feed has no title');
    if (!feed.link) p.push('The feed has no link to its website');
    if (!feed.items.length) p.push('The feed has no items');
    const noDate = feed.items.filter((i) => !i.date).length;
    if (noDate)
        p.push(
            `${noDate} item${noDate === 1 ? ' has' : 's have'} no date (or one that can’t be read)`,
        );
    const noLink = feed.items.filter((i) => !i.link).length;
    if (noLink) p.push(`${noLink} item${noLink === 1 ? ' has' : 's have'} no link`);
    const noId = feed.items.filter((i) => !i.id).length;
    if (noId)
        p.push(
            `${noId} item${noId === 1 ? ' has' : 's have'} no ${feed.format === 'Atom' ? 'id' : 'guid'}: readers may show it twice after an edit`,
        );
    const ids = feed.items.map((i) => i.id).filter(Boolean);
    if (new Set(ids).size < ids.length)
        p.push('Some items share an id: readers will treat them as one');
    feed.items.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
    return feed;
}

/** Posts a week and the median gap between posts, from the dated items. */
export function cadence(items: FeedItem[]): { perWeek: number; gapDays: number } | null {
    const dates = items
        .map((i) => i.date?.getTime())
        .filter((d): d is number => !!d)
        .sort((a, b) => b - a);
    if (dates.length < 2) return null;
    const gaps = dates
        .slice(1)
        .map((d, i) => (dates[i] - d) / 86_400_000)
        .sort((a, b) => a - b);
    // The median gap: one years-old item in the feed doesn't drag the pace down
    const gapDays = gaps[Math.floor(gaps.length / 2)];
    return { perWeek: gapDays > 0 ? 7 / gapDays : dates.length * 7, gapDays };
}

export interface FeedCheck {
    label: string;
    ok: boolean;
    detail: string;
}

/** What feed readers rely on, each passed or failed. */
export function feedChecks(feed: Feed): FeedCheck[] {
    const n = feed.items.length;
    const every = (label: string, has: (i: FeedItem) => boolean, why: string): FeedCheck => {
        const missing = feed.items.filter((i) => !has(i)).length;
        return {
            label,
            ok: n > 0 && !missing,
            detail: !n ? 'No items' : missing ? `${missing} of ${n} missing: ${why}` : `All ${n}`,
        };
    };
    const ids = feed.items.map((i) => i.id).filter(Boolean);
    const insecure = feed.items.filter((i) => /^http:\/\//i.test(i.link)).length;
    return [
        {
            label: 'Title',
            ok: !!feed.title,
            detail: feed.title || 'Readers show the address instead',
        },
        { label: 'Website link', ok: !!feed.link, detail: feed.link || 'Readers can’t link back' },
        {
            label: 'Description',
            ok: !!feed.description,
            detail: feed.description ? 'Present' : 'Shown when people subscribe',
        },
        {
            label: 'Logo',
            ok: !!feed.image,
            detail: feed.image ? 'Present' : 'Readers show a blank icon',
        },
        every('Dates', (i) => !!i.date, 'readers can’t sort them'),
        every('Links', (i) => !!i.link, 'nothing to open'),
        every(feed.format === 'Atom' ? 'Ids' : 'Guids', (i) => !!i.id, 'shown twice after an edit'),
        {
            label: 'Unique ids',
            ok: new Set(ids).size === ids.length,
            detail: new Set(ids).size === ids.length ? 'No repeats' : 'Repeated items are merged',
        },
        {
            label: 'HTTPS links',
            ok: !insecure,
            detail: insecure ? `${insecure} item links use http://` : 'All secure',
        },
    ];
}

/** Posts per day over the last `days` days up to the newest item (oldest first). */
export function activity(items: FeedItem[], days = 14): { day: Date; count: number }[] {
    const dated = items.map((i) => i.date).filter((d): d is Date => !!d);
    if (!dated.length) return [];
    const newest = new Date(Math.max(...dated.map((d) => d.getTime())));
    const end = new Date(newest.getFullYear(), newest.getMonth(), newest.getDate());
    return Array.from({ length: days }, (_, k) => {
        const day = new Date(end);
        day.setDate(end.getDate() - (days - 1 - k));
        const next = new Date(day);
        next.setDate(day.getDate() + 1);
        return { day, count: dated.filter((d) => d >= day && d < next).length };
    });
}
