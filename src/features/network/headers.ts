/*
 * Raw HTTP headers, as pasted from DevTools, curl -i or a server log: what kind of message it is,
 * what each header does, and (for responses) which security headers are missing.
 */
import { cspIssues, parseCsp } from './csp';

export type HeaderGroup =
    | 'General'
    | 'Request'
    | 'Response'
    | 'Caching'
    | 'Content'
    | 'CORS'
    | 'Security'
    | 'Cookies'
    | 'Other';
export interface Header {
    name: string;
    value: string;
    line: number;
    group: HeaderGroup;
    about: string;
}
export interface ParsedHeaders {
    kind: 'request' | 'response' | 'headers';
    method?: string;
    path?: string;
    status?: number;
    reason?: string;
    version?: string;
    headers: Header[];
    /** Lines that aren't headers (shown so nothing is silently dropped). */
    skipped: number[];
}

const KNOWN: Record<string, [HeaderGroup, string]> = {
    host: ['Request', 'The server and port the request is for'],
    'user-agent': ['Request', 'The client software making the request'],
    accept: ['Content', 'Media types the client can read, in order of preference'],
    'accept-language': ['Content', 'Languages the client prefers'],
    'accept-encoding': ['Content', 'Compressions the client can undo (gzip, br…)'],
    referer: ['Request', 'The page the request came from'],
    origin: ['CORS', 'The site the request comes from (sent with cross-origin and POST requests)'],
    authorization: ['Security', 'Credentials for this request (Bearer token, Basic…)'],
    cookie: ['Cookies', 'Cookies the browser sends back to this site'],
    'if-none-match': ['Caching', 'Send the body only if its ETag changed'],
    'if-modified-since': ['Caching', 'Send the body only if it changed since this date'],
    'cache-control': ['Caching', 'Who may cache the response, and for how long'],
    pragma: ['Caching', 'HTTP/1.0 cache control (no-cache); replaced by Cache-Control'],
    expires: ['Caching', 'When the cached copy goes stale (Cache-Control max-age wins)'],
    etag: ['Caching', 'A version tag for the response, for conditional requests'],
    'last-modified': ['Caching', 'When the resource last changed'],
    age: ['Caching', 'Seconds the response has been in a cache'],
    vary: ['Caching', 'Request headers that change the response (caches keep one copy per value)'],
    'content-type': ['Content', 'The media type and charset of the body'],
    'content-length': ['Content', 'Size of the body in bytes'],
    'content-encoding': ['Content', 'Compression applied to the body'],
    'content-language': ['Content', 'Language of the content'],
    'content-disposition': ['Content', 'Show inline, or download as a file (and its name)'],
    'transfer-encoding': ['General', 'How the body is framed on the wire (chunked)'],
    connection: ['General', 'Keep the connection open, or close it after this message'],
    'keep-alive': ['General', 'How long to keep an idle connection open'],
    date: ['General', 'When the message was sent'],
    via: ['General', 'Proxies the message passed through'],
    server: ['Response', 'The server software (best kept vague)'],
    'x-powered-by': ['Response', 'The framework behind the server (reveals your stack; remove it)'],
    location: ['Response', 'Where to go next (redirects, created resources)'],
    'retry-after': ['Response', 'How long to wait before retrying'],
    'www-authenticate': ['Security', 'How to authenticate to get this resource'],
    allow: ['Response', 'Methods the resource supports'],
    'set-cookie': ['Cookies', 'A cookie for the browser to store'],
    'access-control-allow-origin': ['CORS', 'Which sites may read this response from the browser'],
    'access-control-allow-methods': ['CORS', 'Methods allowed in cross-origin requests'],
    'access-control-allow-headers': ['CORS', 'Request headers allowed in cross-origin requests'],
    'access-control-allow-credentials': [
        'CORS',
        'Whether cookies and auth may be sent cross-origin',
    ],
    'access-control-expose-headers': ['CORS', 'Response headers scripts on other sites may read'],
    'access-control-max-age': ['CORS', 'Seconds a preflight answer may be reused'],
    'access-control-request-method': ['CORS', 'Preflight: the method the real request will use'],
    'access-control-request-headers': ['CORS', 'Preflight: the headers the real request will send'],
    'strict-transport-security': ['Security', 'Always use HTTPS for this site (HSTS)'],
    'content-security-policy': [
        'Security',
        'Where scripts, styles and other content may come from',
    ],
    'content-security-policy-report-only': [
        'Security',
        'A CSP that only reports, without blocking',
    ],
    'x-content-type-options': ['Security', 'nosniff: don’t guess the content type'],
    'x-frame-options': ['Security', 'Whether other sites may put this page in a frame'],
    'referrer-policy': ['Security', 'How much of the address to send as Referer'],
    'permissions-policy': [
        'Security',
        'Which browser features (camera, location…) the page may use',
    ],
    'cross-origin-opener-policy': ['Security', 'Isolate this window from pages it opens'],
    'cross-origin-embedder-policy': [
        'Security',
        'Only load resources that opt in to being embedded',
    ],
    'cross-origin-resource-policy': ['Security', 'Which sites may load this resource'],
    'x-xss-protection': ['Security', 'An old XSS filter; modern browsers ignore it (use CSP)'],
    'x-forwarded-for': ['Request', 'The client address, as seen by proxies'],
    'x-forwarded-proto': ['Request', 'The protocol the client used (http or https)'],
    'x-requested-with': ['Request', 'Marks an AJAX request (XMLHttpRequest)'],
    'sec-fetch-site': ['Security', 'Same-origin, same-site or cross-site request'],
    'sec-fetch-mode': ['Security', 'How the request was made (navigate, cors, no-cors…)'],
    'sec-fetch-dest': ['Security', 'Where the response will be used (document, image, script…)'],
    'sec-ch-ua': ['Request', 'Client hint: browser brands and versions'],
    'sec-ch-ua-mobile': ['Request', 'Client hint: a mobile device?'],
    'sec-ch-ua-platform': ['Request', 'Client hint: operating system'],
    'upgrade-insecure-requests': ['Request', 'The client prefers HTTPS'],
    'alt-svc': ['General', 'Other protocols this server speaks (HTTP/3)'],
    link: ['General', 'Related resources (preload, canonical…)'],
};
/** How many headers have an explanation (shown on the page). */
export const KNOWN_COUNT = Object.keys(KNOWN).length;

/** Read pasted headers. The first line may be a request line, a status line, or a header. */
export function parseHeaders(text: string): ParsedHeaders {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const out: ParsedHeaders = { kind: 'headers', headers: [], skipped: [] };
    let i = 0;
    while (i < lines.length && !lines[i].trim()) i++;
    const first = lines[i]?.trim() ?? '';
    const request = /^([A-Z]+)\s+(\S+)\s+(HTTP\/[\d.]+)$/.exec(first);
    const status = /^(HTTP\/[\d.]+)\s+(\d{3})\s*(.*)$/.exec(first);
    if (request) {
        [, out.method, out.path, out.version] = request;
        out.kind = 'request';
        i++;
    } else if (status) {
        out.version = status[1];
        out.status = Number(status[2]);
        out.reason = status[3];
        out.kind = 'response';
        i++;
    }
    for (; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) {
            if (out.headers.length) break; // the body starts after the first blank line
            continue;
        }
        // A folded line (old style) continues the previous header
        if (/^[ \t]/.test(line) && out.headers.length) {
            out.headers[out.headers.length - 1].value += ` ${line.trim()}`;
            continue;
        }
        // HTTP/2 pseudo-headers from DevTools (:method: GET)
        const m = /^(:?[!#$%&'*+.^_`|~\w-]+):\s*(.*)$/.exec(line.trim());
        if (!m) {
            out.skipped.push(i + 1);
            continue;
        }
        const name = m[1];
        const value = m[2].trim();
        if (name === ':method') {
            out.method = value;
            out.kind = 'request';
        } else if (name === ':path') out.path = value;
        else if (name === ':status') {
            out.status = Number(value);
            out.kind = 'response';
        }
        const [group, about] = name.startsWith(':')
            ? (['General', 'HTTP/2 pseudo-header'] as const)
            : (KNOWN[name.toLowerCase()] ?? [
                  'Other',
                  name.toLowerCase().startsWith('x-') ? 'A custom (non-standard) header' : '',
              ]);
        out.headers.push({ name, value, line: i + 1, group, about });
    }
    if (out.kind === 'headers') {
        const names = new Set(out.headers.map((h) => h.name.toLowerCase()));
        if (
            ['set-cookie', 'server', 'etag', 'location', 'content-security-policy'].some((n) =>
                names.has(n),
            )
        )
            out.kind = 'response';
        else if (
            ['host', 'user-agent', 'accept', 'cookie', 'authorization'].some((n) => names.has(n))
        )
            out.kind = 'request';
    }
    return out;
}

export interface Finding {
    level: 'good' | 'warn' | 'bad';
    title: string;
    detail: string;
    /** A short name for a scorecard tile (HSTS, CSP…). */
    tile?: string;
    /** One word or the value: Missing, Weak, nosniff… */
    status?: string;
    /** What to paste into the server config: a # comment, then the header line. */
    fix?: string;
}

/** For a response: security headers present or missing, and cookie flags. */
export function auditResponse(headers: Header[], https = true): Finding[] {
    const get = (n: string) => headers.find((h) => h.name.toLowerCase() === n)?.value;
    const out: Finding[] = [];
    const check = (
        name: string,
        label: string,
        ok: (v: string) => boolean,
        why: string,
        fix: string,
        tile: string,
    ) => {
        const v = get(name);
        if (v === undefined)
            out.push({
                level: 'warn',
                title: `No ${label}`,
                detail: `${why} Add: ${fix}`,
                tile,
                status: 'Missing',
                fix: `# ${why}\n${label}: ${fix}`,
            });
        else if (!ok(v))
            out.push({
                level: 'warn',
                title: `${label} is weak`,
                detail: `${why} Try: ${fix}`,
                tile,
                status: 'Weak',
                fix: `# ${why}\n${label}: ${fix}`,
            });
        else out.push({ level: 'good', title: label, detail: v, tile, status: v });
    };
    if (https)
        check(
            'strict-transport-security',
            'Strict-Transport-Security',
            (v) => /max-age=(\d+)/.test(v) && Number(/max-age=(\d+)/.exec(v)![1]) >= 15_552_000,
            'Without it, a first visit over plain HTTP can be intercepted.',
            'max-age=31536000; includeSubDomains',
            'HSTS',
        );
    check(
        'content-security-policy',
        'Content-Security-Policy',
        // Weak when the CSP checker finds a hole in how scripts are limited
        (v) => !cspIssues(parseCsp(v)).some((f) => f.level === 'bad'),
        'It is the main defence against injected scripts.',
        "default-src 'self'",
        'CSP',
    );
    check(
        'x-content-type-options',
        'X-Content-Type-Options',
        (v) => /nosniff/i.test(v),
        'Browsers may guess a file is a script.',
        'nosniff',
        'No sniffing',
    );
    if (!/frame-ancestors/.test(get('content-security-policy') ?? ''))
        check(
            'x-frame-options',
            'X-Frame-Options',
            (v) => /deny|sameorigin/i.test(v),
            'Other sites could frame the page (clickjacking).',
            'DENY',
            'Framing',
        );
    check(
        'referrer-policy',
        'Referrer-Policy',
        (v) => !/unsafe-url|no-referrer-when-downgrade/i.test(v),
        'Full addresses (with tokens in them) may leak to other sites.',
        'strict-origin-when-cross-origin',
        'Referrer',
    );
    check(
        'permissions-policy',
        'Permissions-Policy',
        () => true,
        'The page and its frames may ask for the camera, microphone or location.',
        'camera=(), microphone=(), geolocation=()',
        'Permissions',
    );
    check(
        'cross-origin-opener-policy',
        'Cross-Origin-Opener-Policy',
        (v) => /same-origin/i.test(v),
        'Pages it opens (or that open it) keep a handle on its window.',
        'same-origin',
        'COOP',
    );
    check(
        'cross-origin-resource-policy',
        'Cross-Origin-Resource-Policy',
        (v) => /same-origin|same-site/i.test(v),
        'Other sites can embed this response (images, scripts) and read side effects.',
        'same-origin',
        'CORP',
    );
    // COEP breaks pages that embed cross-origin content without CORP, so it is only judged when set
    if (get('cross-origin-embedder-policy') !== undefined)
        check(
            'cross-origin-embedder-policy',
            'Cross-Origin-Embedder-Policy',
            (v) => /require-corp|credentialless/i.test(v),
            'With COOP, it gives the page cross-origin isolation.',
            'require-corp',
            'COEP',
        );
    if (get('x-powered-by'))
        out.push({
            level: 'warn',
            title: 'X-Powered-By reveals the stack',
            detail: `“${get('x-powered-by')}” tells attackers what to try. Remove the header.`,
            tile: 'Stack hidden',
            status: `Shows ${get('x-powered-by')}`,
            fix: `# Remove X-Powered-By: “${get('x-powered-by')}” tells attackers what to try`,
        });
    if (
        get('access-control-allow-origin') === '*' &&
        /true/i.test(get('access-control-allow-credentials') ?? '')
    )
        out.push({
            level: 'bad',
            title: 'CORS: * with credentials',
            detail: 'Browsers refuse this pair; name the allowed origin instead of *.',
            tile: 'CORS',
            status: '* with credentials',
            fix: '# Browsers refuse * with credentials: name the origin\nAccess-Control-Allow-Origin: https://your-site.example',
        });
    for (const h of headers.filter((x) => x.name.toLowerCase() === 'set-cookie')) {
        const name = h.value.split('=')[0];
        const missing = [
            !/;\s*secure/i.test(h.value) && 'Secure',
            !/;\s*httponly/i.test(h.value) && 'HttpOnly',
            !/;\s*samesite=/i.test(h.value) && 'SameSite',
        ].filter(Boolean);
        out.push(
            missing.length
                ? {
                      level: 'warn',
                      title: `Cookie “${name}” lacks ${missing.join(', ')}`,
                      detail: 'Secure keeps it off HTTP, HttpOnly away from scripts, SameSite out of cross-site requests.',
                      tile: `Cookie ${name}`,
                      status: `No ${missing.join(', ')}`,
                      fix: `# Secure keeps it off HTTP, HttpOnly away from scripts, SameSite out of cross-site requests\nSet-Cookie: ${h.value}${missing.map((m) => (m === 'SameSite' ? '; SameSite=Lax' : `; ${m}`)).join('')}`,
                  }
                : {
                      level: 'good',
                      title: `Cookie “${name}”`,
                      detail: 'Secure, HttpOnly and SameSite are set',
                      tile: `Cookie ${name}`,
                      status: 'Secure, HttpOnly, SameSite',
                  },
        );
    }
    return out.sort(
        (a, b) =>
            ['bad', 'warn', 'good'].indexOf(a.level) - ['bad', 'warn', 'good'].indexOf(b.level),
    );
}

/** A–F from the share of checks that pass; a hard failure caps it at D. */
export function grade(findings: Finding[]) {
    const pass = findings.filter((f) => f.level === 'good').length / findings.length;
    const letter =
        pass === 1 ? 'A' : pass >= 0.8 ? 'B' : pass >= 0.6 ? 'C' : pass >= 0.4 ? 'D' : 'F';
    return findings.some((f) => f.level === 'bad') && letter < 'D' ? 'D' : letter;
}

/** A fetched page's headers, explained and graded (the security headers check). */
export function securityCheck(raw: [string, string][], url: string) {
    const headers = parseHeaders(raw.map(([k, v]) => `${k}: ${v}`).join('\n')).headers;
    const findings = auditResponse(headers, url.startsWith('https:'));
    return { headers, findings, grade: grade(findings) };
}
