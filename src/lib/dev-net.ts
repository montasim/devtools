import type { DevNetTool } from '@/components/page-types/dev-net-tools';
import type { Get } from '@/lib/csv-table';

const text = (get: Get, key: string, fallback: string) => {
    const value = get(key);
    const typed = value === undefined || value === null ? '' : String(value).trim();
    return typed || fallback;
};

const plural = (count: number, one: string, many = `${one}s`) =>
    `${count} ${count === 1 ? one : many}`;

function parseUrl(value: string) {
    try {
        return new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    } catch {
        return undefined;
    }
}

const invalid = (base: DevNetTool, verdict: string, note: string): DevNetTool => ({
    ...base,
    tone: 'danger',
    verdict,
    note,
    rows: [],
    summary: [],
});

const isDomain = (value: string) => /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value);

function wsTest(base: DevNetTool, get: Get): DevNetTool {
    const url = text(get, 'url', 'wss://echo.example.com');
    if (!/^wss?:\/\/[^\s/]+/i.test(url))
        return invalid(base, 'Not a WebSocket URL', `${url} · start it with ws:// or wss://`);
    const draft = text(get, 'draft', '');
    const rows = draft ? [...base.rows, ['Not sent', '↑ ready to send', draft]] : base.rows;
    return {
        ...base,
        note: `${url} · ${plural(base.rows.length, 'message')}`,
        rows,
        summary: [
            ['Status', 'Open'],
            ['Encryption', url.toLowerCase().startsWith('wss') ? 'TLS (wss)' : 'None (ws)'],
            ['Round trip', '44 ms'],
            ['Messages', draft ? '2 sent · 2 received · 1 waiting' : '2 sent · 2 received'],
        ],
    };
}

const ALLOWED_ORIGIN = 'https://app.example.com';
const ALLOWED_METHODS = ['GET', 'HEAD', 'POST'];
const ALLOWED_HEADERS = ['content-type'];
const SIMPLE_HEADERS = ['accept', 'accept-language', 'content-language'];

function corsCheck(base: DevNetTool, get: Get): DevNetTool {
    const target = parseUrl(text(get, 'url', 'https://api.example.com/v1/orders'));
    const origin = text(get, 'origin', ALLOWED_ORIGIN).replace(/\/$/, '');
    if (!target) return invalid(base, 'Not a URL', 'Type the API address to check');
    const method = text(get, 'method', 'GET').toUpperCase();
    const headers = text(get, 'headers', '')
        .split(/[,\n]/)
        .map((header) => header.split(':')[0]?.trim() ?? '')
        .filter(Boolean);
    const credentials = get('credentials') === true;
    const custom = headers.filter((header) => !SIMPLE_HEADERS.includes(header.toLowerCase()));
    const preflight = !ALLOWED_METHODS.slice(0, 3).includes(method) || custom.length > 0;
    const originOk = origin === ALLOWED_ORIGIN;
    const methodOk = ALLOWED_METHODS.includes(method);
    const missing = custom.filter((header) => !ALLOWED_HEADERS.includes(header.toLowerCase()));
    const rows = [
        preflight
            ? ['Preflight answered', '✓ 204', `OPTIONS ${target.pathname} returned in 61 ms`]
            : ['Preflight', '— not needed', `${method} with simple headers goes straight through`],
        originOk
            ? ['Origin allowed', '✓', `Access-Control-Allow-Origin: ${origin}`]
            : ['Origin allowed', '✗', `${origin} isn’t ${ALLOWED_ORIGIN}`],
        methodOk
            ? ['Method allowed', '✓', `${method} is in Access-Control-Allow-Methods`]
            : ['Method allowed', '✗', `${method} is missing from Allow-Methods`],
        missing.length
            ? ['Headers allowed', '✗', `${missing.join(', ')} missing from Allow-Headers`]
            : ['Headers allowed', '✓', custom.length ? custom.join(', ') : 'No custom headers'],
        credentials
            ? ['Credentials', '✗', 'Allow-Credentials is not true']
            : ['Credentials', '— not sent', 'Cookies and auth stay out of the request'],
    ];
    const fixes: [string, string][] = [
        ...(originOk ? [] : [['Allow-Origin', origin] as [string, string]]),
        ...(methodOk ? [] : [['Allow-Methods', `add ${method}`] as [string, string]]),
        ...(missing.length
            ? [['Allow-Headers', `add ${missing.join(', ')}`] as [string, string]]
            : []),
        ...(credentials ? [['Allow-Credentials', 'true'] as [string, string]] : []),
    ];
    const problems = fixes.length;
    return {
        ...base,
        tone: problems ? 'warning' : 'success',
        verdict: problems ? `Blocked · ${plural(problems, 'problem')}` : 'Allowed',
        note: `${method} ${target.host}${target.pathname} from ${origin}`,
        rows,
        summary: problems ? fixes : [['Server', 'No changes needed']],
    };
}

function dnsLookup(base: DevNetTool, get: Get): DevNetTool {
    const domain = text(get, 'domain', 'example.com').toLowerCase().replace(/\.$/, '');
    if (!isDomain(domain))
        return invalid(
            base,
            'Not a domain name',
            `“${domain}” · use letters, digits, dots and hyphens`,
        );
    const type = text(get, 'type', 'All common');
    const all = [
        ...base.rows.map(([kind = '', , value = '', ttl = '']) => [
            kind,
            domain,
            kind === 'MX' ? `10 mail.${domain}` : value,
            ttl,
        ]),
        ['SOA', domain, `a.iana-servers.net. hostmaster.${domain}. 2026121601`, '3600'],
    ];
    const rows = type === 'All common' ? all : all.filter(([kind]) => kind === type);
    return {
        ...base,
        tone: rows.length ? 'success' : 'neutral',
        verdict: rows.length ? plural(rows.length, 'record') : `No ${type} records`,
        note: `${domain} · ${type === 'All common' ? 'all common types' : type} · resolver 1.1.1.1`,
        rows,
    };
}

const V4_RANGES: [string, number, string, boolean][] = [
    ['0.0.0.0', 8, 'This network', false],
    ['10.0.0.0', 8, 'Private (RFC 1918)', false],
    ['100.64.0.0', 10, 'Carrier-grade NAT', false],
    ['127.0.0.0', 8, 'Loopback', false],
    ['169.254.0.0', 16, 'Link-local', false],
    ['172.16.0.0', 12, 'Private (RFC 1918)', false],
    ['192.0.2.0', 24, 'Documentation (TEST-NET-1)', false],
    ['192.168.0.0', 16, 'Private (RFC 1918)', false],
    ['198.51.100.0', 24, 'Documentation (TEST-NET-2)', false],
    ['203.0.113.0', 24, 'Documentation (TEST-NET-3)', false],
    ['224.0.0.0', 4, 'Multicast', false],
    ['240.0.0.0', 4, 'Reserved', false],
];

const v4Number = (ip: string) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
const v4Text = (value: number) =>
    [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');

function expandV6(ip: string) {
    if (!/^[0-9a-f:]+$/i.test(ip) || (ip.match(/::/g) ?? []).length > 1) return undefined;
    const [head = '', tail] = ip.split('::');
    const left = head ? head.split(':') : [];
    const right = tail ? tail.split(':') : [];
    const fill = tail === undefined ? 0 : 8 - left.length - right.length;
    const groups = [...left, ...Array<string>(Math.max(0, fill)).fill('0'), ...right];
    if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group)))
        return undefined;
    return groups.map((group) => group.toLowerCase().padStart(4, '0'));
}

function ipAnalyze(base: DevNetTool, get: Get): DevNetTool {
    const ip = text(get, 'ip', '203.0.113.42');
    const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
    if (v4 && v4.slice(1).every((part) => Number(part) <= 255)) {
        const value = v4Number(ip);
        const range = V4_RANGES.find(
            ([start, prefix]) =>
                Math.floor(value / 2 ** (32 - prefix)) ===
                Math.floor(v4Number(start) / 2 ** (32 - prefix)),
        );
        const network = Math.floor(value / 256) * 256;
        const hex = value.toString(16).padStart(8, '0');
        return {
            ...base,
            tone: range ? 'neutral' : 'success',
            verdict: range ? range[2] : 'Public address',
            note: `${ip} · IPv4`,
            rows: [
                ['Version', 'IPv4'],
                ['Range', range ? `${range[0]}/${range[1]} · ${range[2]}` : 'Public internet'],
                ['Public', range ? 'No' : 'Yes'],
                [
                    'Binary',
                    ip
                        .split('.')
                        .map((part) => Number(part).toString(2).padStart(8, '0'))
                        .join('.'),
                ],
                ['Integer', String(value)],
                ['IPv6 mapped', `::ffff:${hex.slice(0, 4)}:${hex.slice(4)}`],
                ['Reverse', `${ip.split('.').reverse().join('.')}.in-addr.arpa`],
            ],
            summary: [
                ['Network (/24)', v4Text(network)],
                ['Broadcast', v4Text(network + 255)],
                ['Hosts', '254'],
            ],
        };
    }
    const groups = expandV6(ip);
    if (!groups) return invalid(base, 'Not an IP address', `“${ip}” isn’t IPv4 or IPv6`);
    const full = groups.join(':');
    const first = parseInt(groups[0] ?? '0', 16);
    const kind =
        full === '0000:0000:0000:0000:0000:0000:0000:0001'
            ? 'Loopback'
            : full.startsWith('2001:0db8')
              ? 'Documentation (2001:db8::/32)'
              : first >= 0xfe80 && first <= 0xfebf
                ? 'Link-local'
                : first >= 0xfc00 && first <= 0xfdff
                  ? 'Unique local'
                  : first >= 0xff00
                    ? 'Multicast'
                    : undefined;
    return {
        ...base,
        tone: kind ? 'neutral' : 'success',
        verdict: kind ?? 'Public address',
        note: `${ip} · IPv6`,
        rows: [
            ['Version', 'IPv6'],
            ['Range', kind ?? 'Global unicast'],
            ['Public', kind ? 'No' : 'Yes'],
            ['Expanded', full],
            ['Reverse', `${groups.join('').split('').reverse().join('.')}.ip6.arpa`],
        ],
        summary: [
            ['Network (/64)', `${groups.slice(0, 4).join(':')}::`],
            ['Interface ID', groups.slice(4).join(':')],
        ],
    };
}

function stunCheck(base: DevNetTool, get: Get): DevNetTool {
    const url = text(get, 'url', 'stun:stun.example.com:3478');
    const parsed = /^(stuns?|turns?):([^:?\s]+)(?::(\d+))?(?:\?transport=(udp|tcp))?$/i.exec(url);
    if (!parsed)
        return invalid(base, 'Not a STUN or TURN URL', 'Use stun:host:port or turn:host:port');
    const scheme = (parsed[1] ?? 'stun').toLowerCase();
    const protocol = scheme.endsWith('s') ? 'TLS' : (parsed[4] ?? 'udp').toUpperCase();
    const turn = scheme.startsWith('turn');
    const port = parsed[3] ?? (scheme.endsWith('s') ? '5349' : '3478');
    const rows = base.rows.map(([kind = '', address = '', , time = '']) => [
        kind,
        address,
        protocol,
        time,
    ]);
    return {
        ...base,
        note: `${scheme}:${parsed[2]}:${port} · ${plural(rows.length, 'candidate')}`,
        rows,
        summary: [
            ['Public address', '198.51.100.17'],
            ['NAT', 'Port-restricted cone'],
            ['TURN relay', turn ? 'Needs a username and credential' : 'Not tested · STUN only'],
        ],
    };
}

function rssAnalyze(base: DevNetTool, get: Get): DevNetTool {
    const feed = parseUrl(text(get, 'feed', 'https://example.com/feed.xml'));
    if (!feed) return invalid(base, 'Not a feed URL', 'Type the address of an RSS or Atom feed');
    const atom = /atom/i.test(feed.pathname);
    return {
        ...base,
        verdict: `Valid ${atom ? 'Atom 1.0' : 'RSS 2.0'}`,
        note: `${feed.host}${feed.pathname} · 12 items · updated 2 h ago`,
        rows: base.rows.map(([date = '', title = '', link = '']) => [
            date,
            title,
            `${feed.origin}${link}`,
        ]),
        summary: base.summary.filter(([label]) => label !== 'Format'),
    };
}

function sslCheck(base: DevNetTool, get: Get): DevNetTool {
    const host = text(get, 'host', 'example.com').toLowerCase();
    const port = Math.round(Number(get('port') ?? 443)) || 443;
    if (!isDomain(host))
        return invalid(
            base,
            'Not a host name',
            `“${host}:${port}” · use letters, digits, dots and hyphens`,
        );
    if (port === 80)
        return invalid(base, 'No TLS on port 80', `${host}:80 is plain HTTP · try 443`);
    return {
        ...base,
        note: `${host}:${port} · TLS 1.3`,
        rows: base.rows.map(([check = '', result = '']) => [
            check,
            check === 'Certificate'
                ? `CN=${host} · DigiCert Global G2`
                : check === 'Names'
                  ? `${host}, www.${host}`
                  : check === 'HSTS' && port !== 443
                    ? 'Not sent on this port'
                    : result,
        ]),
    };
}

function whoisLookup(base: DevNetTool, get: Get): DevNetTool {
    const domain = text(get, 'domain', 'example.com').toLowerCase();
    if (!isDomain(domain))
        return invalid(
            base,
            'Not a domain name',
            `“${domain}” · use letters, digits, dots and hyphens`,
        );
    const tld = domain.slice(domain.lastIndexOf('.'));
    return {
        ...base,
        note: `${domain} · from the ${tld} registry over RDAP`,
        rows: [['Domain', domain], ['TLD', tld], ...base.rows],
    };
}

function ogPreview(base: DevNetTool, get: Get): DevNetTool {
    const page = parseUrl(text(get, 'page', 'https://example.com/blog/launch'));
    if (!page) return invalid(base, 'Not a URL', 'Type the address of the page to preview');
    return {
        ...base,
        note: `${page.host}${page.pathname} · 14 tags found`,
        rows: base.rows.map(([tag = '', value = '']) => [
            tag,
            tag === 'og:url'
                ? page.href
                : tag === 'og:image'
                  ? `${page.origin}/og/launch.png · 1200 × 630`
                  : value,
        ]),
    };
}

const ROBOTS: { line: number; text: string; agents?: string[]; rule?: [boolean, string] }[] = [
    { line: 1, text: 'User-agent: *', agents: ['*'] },
    { line: 2, text: 'Allow: /', rule: [true, '/'] },
    { line: 4, text: 'Disallow: /admin/', rule: [false, '/admin/'] },
    { line: 5, text: 'Disallow: /*?session=', rule: [false, '/*?session='] },
    { line: 7, text: 'User-agent: GPTBot', agents: ['GPTBot'] },
    { line: 8, text: 'User-agent: CCBot', agents: ['CCBot'] },
    { line: 9, text: 'Disallow: /', rule: [false, '/'] },
];

const robotsPattern = (path: string) =>
    new RegExp(
        `^${path
            .split('*')
            .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
            .join('.*')
            .replace(/\\\$$/, '$')}`,
    );

export function robotsVerdict(path: string, crawler: string) {
    const groups: { agents: string[]; rules: typeof ROBOTS }[] = [];
    for (const entry of ROBOTS) {
        const last = groups[groups.length - 1];
        if (entry.agents && (!last || last.rules.length))
            groups.push({ agents: [...entry.agents], rules: [] });
        else if (entry.agents && last) last.agents.push(...entry.agents);
        else last?.rules.push(entry);
    }
    const group =
        groups.find((candidate) => candidate.agents.includes(crawler)) ??
        groups.find((candidate) => candidate.agents.includes('*'));
    const match = (group?.rules ?? [])
        .filter((entry) => entry.rule && robotsPattern(entry.rule[1]).test(path))
        .sort(
            (a, b) =>
                (b.rule?.[1].length ?? 0) - (a.rule?.[1].length ?? 0) ||
                Number(b.rule?.[0]) - Number(a.rule?.[0]),
        )[0];
    return { group, match, allowed: match?.rule?.[0] ?? true };
}

function robotsCheck(base: DevNetTool, get: Get): DevNetTool {
    const site = parseUrl(text(get, 'site', 'https://example.com'));
    if (!site) return invalid(base, 'Not a site URL', 'Type the site’s address');
    const typed = text(get, 'url-or-path', '/admin/');
    const asUrl = /^[a-z]+:\/\//i.test(typed) ? parseUrl(typed) : undefined;
    const path = asUrl
        ? `${asUrl.pathname}${asUrl.search}`
        : typed.startsWith('/')
          ? typed
          : `/${typed}`;
    const crawler = text(get, 'crawler', '*');
    const { group, match, allowed } = robotsVerdict(path, crawler);
    const headers = new Set(
        ROBOTS.filter((entry) => entry.agents && group?.agents.includes(entry.agents[0] ?? '')).map(
            (entry) => entry.line,
        ),
    );
    return {
        ...base,
        tone: allowed ? 'success' : 'danger',
        verdict: allowed ? 'Allowed' : 'Blocked',
        note: `${path} for ${crawler}${match ? ` · rule on line ${match.line}` : ' · no rule matches'}`,
        rows: [
            ...ROBOTS.map((entry) => [
                String(entry.line),
                entry.text,
                entry === match ? '✓ matches' : headers.has(entry.line) ? '✓ group' : 'Not used',
            ]),
            ['11', `Sitemap: ${site.origin}/sitemap.xml`, 'Not a rule'],
        ],
    };
}

const DISPOSABLE = new Set([
    'mailinator.com',
    '10minutemail.com',
    '10minutemail.net',
    'guerrillamail.com',
    'yopmail.com',
    'tempmail.com',
    'temp-mail.org',
    'trashmail.com',
    'sharklasers.com',
    'getnada.com',
    'dispostable.com',
    'maildrop.cc',
]);

const FREE: Record<string, string> = {
    'gmail.com': 'Gmail',
    'googlemail.com': 'Gmail',
    'outlook.com': 'Outlook',
    'hotmail.com': 'Outlook',
    'live.com': 'Outlook',
    'yahoo.com': 'Yahoo',
    'icloud.com': 'iCloud',
    'me.com': 'iCloud',
    'aol.com': 'AOL',
    'proton.me': 'Proton',
    'protonmail.com': 'Proton',
    'gmx.de': 'GMX',
    'gmx.net': 'GMX',
    'mail.ru': 'Mail.ru',
    'yandex.ru': 'Yandex',
    'zoho.com': 'Zoho',
};

function emailCheck(base: DevNetTool, get: Get, free: boolean): DevNetTool {
    const fallback = base.rows.map(([address]) => address).join('\n');
    const addresses = text(get, 'emails', fallback)
        .split(/[\s,;]+/)
        .filter(Boolean);
    const rows = addresses.map((address) => {
        const domain = /^[^@\s]+@([^@\s]+\.[^@\s]+)$/.exec(address)?.[1]?.toLowerCase();
        if (!domain) return [address, '—', 'Not an address'];
        if (free) {
            const provider = FREE[domain];
            return [address, provider ?? domain, provider ? 'Free' : 'Work or own domain'];
        }
        return [address, domain, DISPOSABLE.has(domain) ? 'Disposable' : 'OK'];
    });
    const flagged = rows.filter(([, , result]) => result === (free ? 'Free' : 'Disposable')).length;
    const broken = rows.filter(([, , result]) => result === 'Not an address').length;
    return {
        ...base,
        tone: flagged ? (free ? 'neutral' : 'warning') : 'success',
        verdict: `${flagged} of ${rows.length} ${free ? 'free providers' : 'disposable'}`,
        rows,
        summary: [
            ['Checked', String(rows.length)],
            [free ? 'Free providers' : 'Disposable', String(flagged)],
            ...(free
                ? [['Own domains', String(rows.length - flagged - broken)] as [string, string]]
                : []),
            ...(broken ? [['Not addresses', String(broken)] as [string, string]] : []),
        ],
    };
}

const SHORT_EXPIRY: Record<string, { days: number; label: string }> = {
    '1d': { days: 1, label: 'Expires in 1 day' },
    '7d': { days: 7, label: 'Expires in 7 days' },
    '30d': { days: 30, label: 'Expires in 30 days' },
    never: { days: 0, label: 'Never expires' },
};

export function urlShorten(base: DevNetTool, get: Get): DevNetTool {
    const expiry = SHORT_EXPIRY[text(get, 'expiry', '30d')] ?? SHORT_EXPIRY['30d'];
    const audience = text(get, 'works-for', 'Anyone with the link');
    const date = expiry.days
        ? new Date(Date.UTC(2026, 11, 16 + expiry.days)).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
          })
        : 'Never';
    return {
        ...base,
        note: expiry.label,
        rows: base.rows.map(([short = '', target = '']) => [short, target, date]),
        summary: [
            ['Works for', audience],
            ['Clicks', '0'],
        ],
    };
}

const RUNS: Record<string, (base: DevNetTool, get: Get) => DevNetTool> = {
    'url-shortener': urlShorten,
    'websocket-tester': wsTest,
    'cors-checker': corsCheck,
    'dns-lookup': dnsLookup,
    'ip-tools': ipAnalyze,
    'stun-turn-tester': stunCheck,
    'rss-feed-viewer': rssAnalyze,
    'ssl-tls-checker': sslCheck,
    'whois-lookup': whoisLookup,
    'link-preview': ogPreview,
    'robots-txt-checker': robotsCheck,
    'temp-email-checker': (base, get) => emailCheck(base, get, false),
    'free-email-checker': (base, get) => emailCheck(base, get, true),
};

export function netTool(id: string, base: DevNetTool, get: Get) {
    return RUNS[id]?.(base, get) ?? base;
}

const none = () => undefined;
console.assert(
    urlShorten({ rows: [['a', 'b', '']] } as DevNetTool, (key) =>
        key === 'expiry' ? '7d' : undefined,
    ).rows[0]?.[2] === '23 Dec 2026',
    'seven days from 16 Dec',
);
console.assert(robotsVerdict('/admin/users', '*').allowed === false, 'admin is blocked');
console.assert(robotsVerdict('/blog', '*').allowed === true, 'blog is allowed');
console.assert(robotsVerdict('/blog', 'GPTBot').allowed === false, 'GPTBot is blocked everywhere');
console.assert(
    robotsVerdict('/a?session=1', 'Googlebot').match?.line === 5,
    'wildcard rule matches',
);
console.assert(
    expandV6('2001:db8::1')?.join(':') === '2001:0db8:0000:0000:0000:0000:0000:0001',
    'v6 expands',
);
const sample: DevNetTool = {
    action: '',
    tone: 'neutral',
    verdict: '',
    note: '',
    columns: [],
    rows: [],
    summaryTitle: '',
    summary: [],
};
console.assert(ipAnalyze(sample, none).rows[4]?.[1] === '3405803818', 'ip integer');
console.assert(
    ipAnalyze(sample, (key) => (key === 'ip' ? '8.8.8.8' : undefined)).verdict === 'Public address',
    'public ip',
);
console.assert(corsCheck(sample, none).verdict === 'Allowed', 'default request passes');
console.assert(
    corsCheck(sample, (key) => (key === 'headers' ? 'Authorization' : undefined))
        .summary[0]?.[0] === 'Allow-Headers',
    'custom header needs Allow-Headers',
);
