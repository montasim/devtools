/*
 * Link previews: read a page's <title>, <meta> (og:*, twitter:*, description), canonical link and
 * icons without a DOM (works on the server), and list what's missing or too long. Pure.
 */

export interface MetaTag {
    /** og:title, twitter:card, description… */
    key: string;
    value: string;
}

export interface PageMeta {
    url: string;
    title: string;
    description: string;
    siteName: string;
    image: string;
    imageAlt: string;
    canonical: string;
    card: string;
    icons: string[];
    tags: MetaTag[];
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
    s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e: string) =>
        e[0] === '#'
            ? String.fromCodePoint(
                  parseInt(
                      e.slice(e[1] === 'x' || e[1] === 'X' ? 2 : 1),
                      e[1] === 'x' || e[1] === 'X' ? 16 : 10,
                  ),
              )
            : (ENT[e.toLowerCase()] ?? m),
    );

/** The attributes of one tag, names in lower case. */
function attrs(tag: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g))
        out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5] ?? '').trim();
    return out;
}

const absolute = (href: string, base: string) => {
    if (!href) return '';
    try {
        return new URL(href, base).href;
    } catch {
        return href;
    }
};

/** Everything a link preview is made from. Relative image and icon links are made absolute. */
export function readMeta(html: string, url: string): PageMeta {
    // Only the head matters (and keeps big pages quick)
    const end = html.search(/<\/head\s*>/i);
    const head = end >= 0 ? html.slice(0, end) : html;
    const tags: MetaTag[] = [];
    for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
        const a = attrs(m[0]);
        const key = (a.property || a.name || a.itemprop || '').toLowerCase();
        if (key && a.content !== undefined) tags.push({ key, value: a.content });
    }
    const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
    const get = (...keys: string[]) =>
        keys.map((k) => tags.find((t) => t.key === k)?.value).find((v) => v) ?? '';
    const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
    const rels = (r: string) =>
        links.filter((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes(r));
    return {
        url,
        title: get('og:title', 'twitter:title') || title,
        description: get('og:description', 'twitter:description', 'description'),
        siteName: get('og:site_name'),
        image: absolute(
            get(
                'og:image',
                'og:image:url',
                'og:image:secure_url',
                'twitter:image',
                'twitter:image:src',
            ),
            url,
        ),
        imageAlt: get('og:image:alt', 'twitter:image:alt'),
        canonical: absolute(rels('canonical')[0]?.href ?? '', url),
        card: get('twitter:card'),
        icons: [...rels('icon'), ...rels('apple-touch-icon')]
            .map((l) => absolute(l.href ?? '', url))
            .filter(Boolean),
        tags:
            title && !tags.some((t) => t.key === 'title')
                ? [{ key: 'title', value: title }, ...tags]
                : tags,
    };
}

export interface MetaCheck {
    level: 'good' | 'warn' | 'bad';
    label: string;
    message: string;
}

/** What's there, what's missing, what's too long. `image` is what the image request found. */
export function metaChecks(
    m: PageMeta,
    image?: { status: number; type: string; bytes: number; error?: string },
): MetaCheck[] {
    const has = (k: string) => m.tags.some((t) => t.key === k && t.value);
    const out: MetaCheck[] = [];
    const len = (label: string, value: string, max: number, missing: string) =>
        out.push(
            !value
                ? { level: 'bad', label, message: missing }
                : value.length > max
                  ? {
                        level: 'warn',
                        label,
                        message: `${value.length} characters: previews cut it after about ${max}.`,
                    }
                  : { level: 'good', label, message: `${value.length} characters.` },
        );
    len('Title', m.title, 60, 'No og:title or <title>: previews show the bare address.');
    if (m.title && !has('og:title'))
        out.push({
            level: 'warn',
            label: 'og:title',
            message: 'Missing: the <title> is used instead.',
        });
    len('Description', m.description, 160, 'No og:description or meta description.');
    if (!m.image)
        out.push({
            level: 'bad',
            label: 'Image',
            message: 'No og:image: previews show no picture, or a small one.',
        });
    else if (image?.error)
        out.push({ level: 'bad', label: 'Image', message: `Couldn’t be fetched: ${image.error}` });
    else if (image && image.status >= 400)
        out.push({ level: 'bad', label: 'Image', message: `The image answers ${image.status}.` });
    else if (image && image.type && !image.type.startsWith('image/'))
        out.push({
            level: 'bad',
            label: 'Image',
            message: `Served as ${image.type}, not as an image.`,
        });
    else if (image && image.bytes > 5 * 1024 * 1024)
        out.push({
            level: 'warn',
            label: 'Image',
            message: `${(image.bytes / 1048576).toFixed(1)} MB: some apps skip images over 5 MB.`,
        });
    else
        out.push({
            level: 'good',
            label: 'Image',
            message: image ? `${image.type || 'Image'}, reachable.` : 'Set.',
        });
    if (m.image && !m.imageAlt)
        out.push({
            level: 'warn',
            label: 'Image alt',
            message: 'No og:image:alt: screen readers get no description of the picture.',
        });
    out.push(
        has('og:url')
            ? { level: 'good', label: 'og:url', message: 'Set.' }
            : {
                  level: 'warn',
                  label: 'og:url',
                  message:
                      'Missing: shares of this page with extra ?parameters count as different links.',
              },
    );
    out.push(
        has('og:type')
            ? {
                  level: 'good',
                  label: 'og:type',
                  message: m.tags.find((t) => t.key === 'og:type')!.value,
              }
            : { level: 'warn', label: 'og:type', message: 'Missing: “website” is assumed.' },
    );
    out.push(
        m.card
            ? { level: 'good', label: 'twitter:card', message: m.card }
            : {
                  level: 'warn',
                  label: 'twitter:card',
                  message: 'Missing: X shows a small card (summary) at best.',
              },
    );
    out.push(
        m.canonical
            ? { level: 'good', label: 'Canonical', message: m.canonical }
            : { level: 'warn', label: 'Canonical', message: 'No <link rel="canonical">.' },
    );
    return out;
}
