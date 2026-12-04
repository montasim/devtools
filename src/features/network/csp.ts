/**
 * Content-Security-Policy: read one into directives, check it for the usual holes, and write one
 * back out (as the header, a meta tag, or nginx / Apache config).
 */
import type { Finding } from './headers';

export type Directives = [name: string, sources: string[]][];

/** The directives the builder offers, in order, with what each covers. */
export const CSP_DIRECTIVES: { name: string; about: string; flag?: boolean }[] = [
    { name: 'default-src', about: 'The fallback for every -src directive left out' },
    { name: 'script-src', about: 'Scripts' },
    { name: 'style-src', about: 'Stylesheets and inline styles' },
    { name: 'img-src', about: 'Images' },
    { name: 'font-src', about: 'Fonts' },
    { name: 'connect-src', about: 'fetch, XHR, WebSocket and EventSource' },
    { name: 'media-src', about: 'Audio and video' },
    { name: 'frame-src', about: 'Pages in iframes on this page' },
    { name: 'worker-src', about: 'Web and service workers' },
    { name: 'object-src', about: "<object> and <embed>: set it to 'none'" },
    { name: 'base-uri', about: 'Where <base href> may point (no fallback)' },
    { name: 'form-action', about: 'Where forms may send to (no fallback)' },
    { name: 'frame-ancestors', about: 'Who may show this page in a frame (no fallback)' },
    { name: 'upgrade-insecure-requests', about: 'Load http:// addresses as https://', flag: true },
];

const OTHER_KNOWN = new Set([
    'child-src',
    'manifest-src',
    'prefetch-src',
    'script-src-elem',
    'script-src-attr',
    'style-src-elem',
    'style-src-attr',
    'sandbox',
    'report-uri',
    'report-to',
    'require-trusted-types-for',
    'trusted-types',
    'block-all-mixed-content',
    'plugin-types',
]);
const KNOWN = new Set([...CSP_DIRECTIVES.map((d) => d.name), ...OTHER_KNOWN]);
/** Directives that don't fall back to default-src. */
const NO_FALLBACK = new Set(['base-uri', 'form-action', 'frame-ancestors', 'sandbox']);

/** Suggested sources for a directive's quick-add chips. */
export function suggestions(name: string): string[] {
    if (name === 'object-src') return ["'none'"];
    if (['frame-ancestors', 'base-uri', 'form-action'].includes(name)) return ["'self'", "'none'"];
    if (['img-src', 'font-src', 'media-src'].includes(name)) return ["'self'", 'data:', 'https:'];
    return ["'self'", "'none'"];
}

export function parseCsp(text: string): Directives {
    const out: Directives = [];
    const body = text.replace(/^\s*content-security-policy(-report-only)?\s*:/i, '');
    for (const part of body.split(';')) {
        const [name, ...sources] = part.trim().split(/\s+/).filter(Boolean);
        if (!name) continue;
        const key = name.toLowerCase();
        // A repeated directive is ignored by browsers: only the first counts
        if (out.some(([n]) => n === key)) continue;
        out.push([key, sources]);
    }
    return out;
}

export const buildCsp = (d: Directives) => d.map(([n, s]) => [n, ...s].join(' ')).join('; ');

/** Where to put the policy: the header line, a meta tag, nginx and Apache. */
export function cspSnippets(policy: string) {
    const q = policy.replace(/"/g, '\\"');
    return [
        { label: 'HTTP header', text: `Content-Security-Policy: ${policy}` },
        {
            label: 'HTML <meta>',
            text: `<meta http-equiv="Content-Security-Policy" content="${policy.replace(/"/g, '&quot;')}">`,
            note: 'A meta tag ignores frame-ancestors, report-uri and sandbox: send the header for those.',
        },
        { label: 'nginx', text: `add_header Content-Security-Policy "${q}" always;` },
        { label: 'Apache', text: `Header always set Content-Security-Policy "${q}"` },
    ];
}

const BARE =
    /^(self|none|unsafe-inline|unsafe-eval|strict-dynamic|unsafe-hashes|wasm-unsafe-eval|report-sample)$/i;

/** The directive that fixes a missing-directive finding. */
const ADD: Record<string, string> = {
    'No default-src': "default-src 'self';",
    "No object-src 'none'": "object-src 'none';",
    'No base-uri': "base-uri 'self';",
    'No frame-ancestors': "frame-ancestors 'none';",
    'Scripts from anywhere': "script-src 'self';",
};

/** What is weak or wrong in a policy, then what is right, as findings. */
export function cspIssues(d: Directives): Finding[] {
    const out: Finding[] = [];
    const get = (n: string) => d.find(([x]) => x === n)?.[1];
    const effective = (n: string) =>
        get(n) ?? (NO_FALLBACK.has(n) ? undefined : get('default-src'));
    const bad = (title: string, detail: string, tile: string) =>
        out.push({ level: 'bad', title, detail, tile, status: title });
    const warn = (title: string, detail: string, tile: string) =>
        out.push({ level: 'warn', title, detail, tile, status: title });
    const good = (title: string, detail: string, tile: string, status: string) =>
        out.push({ level: 'good', title, detail, tile, status });

    for (const [name, sources] of d) {
        if (!KNOWN.has(name))
            warn(`Unknown directive ${name}`, 'Browsers ignore it: check the spelling.', name);
        const unquoted = sources.filter((s) => BARE.test(s));
        if (unquoted.length)
            bad(
                `${name}: ${unquoted[0]} needs quotes`,
                `Without quotes, ${unquoted[0]} is read as a host name. Write '${unquoted[0]}'.`,
                name,
            );
        if (sources.includes("'none'") && sources.length > 1)
            warn(
                `${name}: 'none' with other sources`,
                "'none' only works alone; with other sources it is ignored.",
                name,
            );
    }
    if (!get('default-src'))
        warn(
            'No default-src',
            "Every kind of resource you don’t list is allowed from anywhere. Start with default-src 'self'.",
            'default-src',
        );

    const scripts = effective('script-src');
    if (!scripts)
        bad(
            'Scripts from anywhere',
            'Neither script-src nor default-src is set, so any script may run.',
            'Scripts',
        );
    else {
        const hashed = scripts.some((s) => /^'(nonce|sha256|sha384|sha512)-/.test(s));
        if (scripts.includes("'unsafe-inline'") && !hashed)
            bad(
                "'unsafe-inline' scripts",
                'Injected <script> tags and onclick=… run, which is what a CSP is meant to stop. Use nonces or hashes instead.',
                'Scripts',
            );
        if (scripts.includes("'unsafe-eval'"))
            warn(
                "'unsafe-eval' scripts",
                'eval() and new Function() can run strings as code.',
                'Eval',
            );
        const wide = scripts.filter((s) => ['*', 'https:', 'http:', 'data:', 'blob:'].includes(s));
        if (wide.length)
            bad(
                `Scripts from ${wide.join(' ')}`,
                `${wide.join(' and ')} lets scripts load from any site (or from text), so an attacker can host theirs.`,
                'Scripts',
            );
        if (!out.some((f) => f.tile === 'Scripts' && f.level === 'bad'))
            good(
                'Scripts are limited',
                'Scripts run only from the sources listed.',
                'Scripts',
                scripts.join(' '),
            );
    }

    const objects = effective('object-src');
    if (objects?.length === 1 && objects[0] === "'none'")
        good("object-src 'none'", 'Plugins (<object>, <embed>) can’t load.', 'Plugins', "'none'");
    else
        warn(
            "No object-src 'none'",
            "Plugins (<object>, <embed>) can load content that runs scripts. Add object-src 'none'.",
            'Plugins',
        );
    if (get('base-uri'))
        good(
            'base-uri set',
            'A <base> tag can’t point relative links elsewhere.',
            'Base URI',
            get('base-uri')!.join(' '),
        );
    else
        warn(
            'No base-uri',
            "An injected <base href> can send relative script addresses to another site. Add base-uri 'self' (it has no fallback).",
            'Base URI',
        );
    if (get('frame-ancestors'))
        good(
            'frame-ancestors set',
            'Only the listed sites may frame this page.',
            'Framing',
            get('frame-ancestors')!.join(' '),
        );
    else
        warn(
            'No frame-ancestors',
            "Other sites can show this page in a frame (clickjacking). Add frame-ancestors 'none' or 'self'.",
            'Framing',
        );
    // Each problem gets the lines that fix it: why as a comment, then the directive to add
    for (const f of out)
        if (f.level !== 'good') f.fix = `# ${f.detail}${ADD[f.title] ? `\n${ADD[f.title]}` : ''}`;
    return out.sort(
        (a, b) =>
            ['bad', 'warn', 'good'].indexOf(a.level) - ['bad', 'warn', 'good'].indexOf(b.level),
    );
}
