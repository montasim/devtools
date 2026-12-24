export type RobotsRule = { line: number; allow: boolean; path: string };
export type RobotsGroup = { line: number; agents: string[]; rules: RobotsRule[] };
export type RobotsLine = {
    line: number;
    text: string;
    kind: 'agent' | 'rule' | 'sitemap' | 'other';
};

export function parseRobots(source: string) {
    const lines: RobotsLine[] = [];
    const groups: RobotsGroup[] = [];
    const sitemaps: string[] = [];
    let open = false;
    source
        .replace(/^\ufeff/, '')
        .split(/\r\n|\r|\n/)
        .forEach((raw, index) => {
            const line = index + 1;
            const text = raw.replace(/#.*$/, '').trim();
            if (!text) return;
            const at = text.indexOf(':');
            const key = text.slice(0, at).trim().toLowerCase();
            const value = text.slice(at + 1).trim();
            const last = groups[groups.length - 1];
            if (at > 0 && key === 'user-agent') {
                if (open && last) last.agents.push(value.toLowerCase());
                else groups.push({ line, agents: [value.toLowerCase()], rules: [] });
                open = true;
                lines.push({ line, text, kind: 'agent' });
            } else if (at > 0 && (key === 'allow' || key === 'disallow')) {
                open = false;
                if (value && last) last.rules.push({ line, allow: key === 'allow', path: value });
                lines.push({ line, text, kind: last ? 'rule' : 'other' });
            } else if (at > 0 && key === 'sitemap') {
                sitemaps.push(value);
                lines.push({ line, text, kind: 'sitemap' });
            } else lines.push({ line, text, kind: 'other' });
        });
    return { lines, groups, sitemaps };
}

const encoded = (path: string) => {
    try {
        return encodeURI(path)
            .replace(/%25(?=[0-9a-f]{2})/gi, '%')
            .replace(/%[0-9a-f]{2}/gi, (code) => {
                const char = String.fromCharCode(parseInt(code.slice(1), 16));
                return /[A-Za-z0-9._~-]/.test(char) ? char : code.toUpperCase();
            });
    } catch {
        return path;
    }
};

function matches(pattern: string, path: string) {
    const anchored = pattern.endsWith('$');
    const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*');
    const [first = ''] = parts;
    if (!path.startsWith(first)) return false;
    let at = first.length;
    if (parts.length === 1) return !anchored || at === path.length;
    const last = parts.pop() ?? '';
    for (const part of parts.slice(1)) {
        const found = path.indexOf(part, at);
        if (found < 0) return false;
        at = found + part.length;
    }
    return anchored
        ? path.length - last.length >= at && path.endsWith(last)
        : path.indexOf(last, at) >= 0;
}

export function robotsVerdict(groups: RobotsGroup[], path: string, crawler: string) {
    const name = crawler.toLowerCase();
    const own = groups.filter((group) => name !== '*' && group.agents.includes(name));
    const used = own.length ? own : groups.filter((group) => group.agents.includes('*'));
    const target = encoded(path);
    const rule =
        path === '/robots.txt'
            ? undefined
            : used
                  .flatMap((group) => group.rules)
                  .filter((entry) => matches(encoded(entry.path), target))
                  .sort(
                      (a, b) =>
                          encoded(b.path).length - encoded(a.path).length ||
                          Number(b.allow) - Number(a.allow),
                  )[0];
    return { allowed: rule?.allow ?? true, rule, used, byName: own.length > 0 };
}

const { groups } = parseRobots(
    'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /*?session=\nDisallow: /*.pdf$\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: a\nDisallow: /p\nAllow: /p\nDisallow:',
);
const allowed = (path: string, crawler = '*') => robotsVerdict(groups, path, crawler).allowed;
console.assert(
    !allowed('/admin/x') &&
        allowed('/admin') &&
        !allowed('/a?session=1') &&
        !allowed('/x/y.pdf') &&
        allowed('/x/y.pdf?a') &&
        !allowed('/', 'gptbot') &&
        !allowed('/', 'CCBot') &&
        allowed('/p/1', 'A') &&
        allowed('/x', 'Googlebot'),
    'the longest rule wins, Allow wins a tie, and a named group replaces *',
);
console.assert(
    matches('/a*b*c', '/a1b2c3') && !matches('/a*b$', '/abx') && !matches('/aa*a$', '/aa'),
    'wildcards never overlap',
);
