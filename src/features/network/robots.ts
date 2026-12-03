/*
 * robots.txt as Google reads it (RFC 9309): groups by user agent, `*` and `$` in paths, the longest
 * matching rule wins and Allow wins a tie. Pure: the page and the REST API run this.
 */

export interface RobotsRule {
    allow: boolean;
    path: string;
    line: number;
}
export interface RobotsGroup {
    agents: string[];
    rules: RobotsRule[];
    line: number;
}
export interface RobotsFile {
    groups: RobotsGroup[];
    sitemaps: string[];
    /** Lines that aren't understood, or rules outside any group. */
    problems: { line: number; message: string }[];
}

const KNOWN = new Set([
    'crawl-delay',
    'host',
    'noindex',
    'clean-param',
    'request-rate',
    'visit-time',
]);

/** Read robots.txt into groups. Never throws: odd lines become problems. */
export function parseRobots(text: string): RobotsFile {
    const groups: RobotsGroup[] = [];
    const sitemaps: string[] = [];
    const problems: RobotsFile['problems'] = [];
    let current: RobotsGroup | null = null;
    let lastWasAgent = false;
    text.replace(/^﻿/, '')
        .split(/\r\n?|\n/)
        .forEach((raw, i) => {
            const line = i + 1;
            const t = raw.replace(/#.*$/, '').trim();
            if (!t) return;
            const colon = t.indexOf(':');
            if (colon < 0) {
                problems.push({
                    line,
                    message: `“${t.slice(0, 40)}” has no colon: lines are “Field: value”.`,
                });
                return;
            }
            const field = t.slice(0, colon).trim().toLowerCase();
            const value = t.slice(colon + 1).trim();
            if (field === 'user-agent') {
                if (!current || !lastWasAgent) {
                    current = { agents: [], rules: [], line };
                    groups.push(current);
                }
                current.agents.push(value.toLowerCase());
                lastWasAgent = true;
                return;
            }
            lastWasAgent = false;
            if (field === 'allow' || field === 'disallow') {
                if (!current) {
                    problems.push({
                        line,
                        message: `${field === 'allow' ? 'Allow' : 'Disallow'} before any User-agent: crawlers ignore it.`,
                    });
                    return;
                }
                // An empty Disallow allows everything: it matches nothing
                if (value) current.rules.push({ allow: field === 'allow', path: value, line });
                return;
            }
            if (field === 'sitemap') {
                sitemaps.push(value);
                return;
            }
            if (!KNOWN.has(field))
                problems.push({
                    line,
                    message: `“${t.slice(0, colon)}” isn’t a robots.txt field: crawlers skip this line.`,
                });
        });
    return { groups, sitemaps, problems };
}

/** The product token crawlers match on: “Googlebot” from “Mozilla/5.0 (compatible; Googlebot/2.1…)”. */
export function agentToken(agent: string): string {
    const a = agent.trim();
    const known =
        /(googlebot[-\w]*|bingbot|duckduckbot|baiduspider|yandex\w*|applebot|gptbot|claudebot|ccbot|facebookexternalhit|twitterbot|slurp)/i.exec(
            a,
        );
    if (known && /mozilla|compatible/i.test(a)) return known[1].toLowerCase();
    return (a.split(/[\s/]/)[0] ?? '').toLowerCase();
}

/** Does a rule path match a URL path? `*` is any run of characters, a final `$` the end. */
function matches(pattern: string, path: string): boolean {
    const anchored = pattern.endsWith('$');
    const body = anchored ? pattern.slice(0, -1) : pattern;
    const re = body
        .split('*')
        .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*');
    return new RegExp(`^${re}${anchored ? '$' : ''}`).test(path);
}

/** Percent-encode what browsers would (so /café and /caf%C3%A9 compare alike). */
const normal = (p: string) => {
    try {
        return encodeURI(decodeURI(p));
    } catch {
        return p;
    }
};

export interface RobotsVerdict {
    allowed: boolean;
    /** The rule that decided it (none: nothing matched, so it's allowed). */
    rule: RobotsRule | null;
    /** The groups that applied (all those naming the agent, else the * groups). */
    groups: RobotsGroup[];
    agent: string;
    path: string;
}

/** May this user agent fetch this URL (or path)? */
export function testRobots(file: RobotsFile, userAgent: string, url: string): RobotsVerdict {
    const agent = agentToken(userAgent) || '*';
    let path = url.trim() || '/';
    try {
        const u = new URL(path, 'http://x');
        path = u.pathname + u.search;
    } catch {
        /* keep it as typed */
    }
    path = normal(path);
    // The most specific agent wins: groups naming it (merged); else the * groups
    const named = file.groups.filter((g) => g.agents.some((a) => a !== '*' && agent.startsWith(a)));
    const longest = Math.max(
        0,
        ...named.flatMap((g) => g.agents.filter((a) => agent.startsWith(a)).map((a) => a.length)),
    );
    const groups = named.length
        ? named.filter((g) => g.agents.some((a) => a.length === longest && agent.startsWith(a)))
        : file.groups.filter((g) => g.agents.includes('*'));
    let best: RobotsRule | null = null;
    if (path !== '/robots.txt')
        for (const g of groups)
            for (const r of g.rules) {
                if (!matches(normal(r.path), path)) continue;
                const len = r.path.length;
                if (
                    !best ||
                    len > best.path.length ||
                    (len === best.path.length && r.allow && !best.allow)
                )
                    best = r;
            }
    return { allowed: !best || best.allow, rule: best, groups, agent, path };
}

/** What crawlers do when robots.txt can't be read (RFC 9309 §2.3.1). */
export function robotsStatusMeaning(status: number): string {
    if (status >= 200 && status < 300) return '';
    if (status >= 400 && status < 500)
        return `robots.txt answered ${status}: crawlers treat that as “no rules”, so everything may be crawled.`;
    return `robots.txt answered ${status || 'nothing'}: crawlers treat a server error as “crawl nothing” until it answers again.`;
}
