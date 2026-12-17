import { DEV_BUILD_TOOLS } from '@/components/page-types/dev-build-tools';
import { listOf, type Get } from '@/lib/csv-table';
import { headerLines, snippet } from '@/lib/http-snippet';
import { lorem } from '@/lib/lorem';

export type BuildResult = { lines: string[]; summary: string };

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));
const typed = (get: Get, key: string, fallback: string) => text(get(key)).trim() || fallback;
const given = (get: Get, key: string, fallback: string) =>
    get(key) === undefined ? fallback : text(get(key)).trim();
const count = (value: number, one: string) => `${value} ${value === 1 ? one : `${one}s`}`;
const slug = (value: string) =>
    value
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
const base64url = (value: string) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(value)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

function withUrl(source: string, fallback: string) {
    for (const candidate of [source, `https://${source}`]) {
        try {
            return { url: new URL(candidate), note: '' };
        } catch {
            continue;
        }
    }
    return { url: new URL(fallback), note: ` · “${source}” isn’t a URL, the example is used` };
}

const HTTP_LANGUAGES: Record<string, string> = {
    'curl-generator': 'curl',
    'fetch-code-generator': 'fetch',
    'axios-code-generator': 'axios',
    'httpie-command-generator': 'httpie',
};

const GITIGNORE: Record<string, string[]> = {
    node: ['node_modules/', 'npm-debug.log*', '.env', '.env.*', 'dist/'],
    macos: ['.DS_Store', '.AppleDouble', '._*'],
    'vs code': ['.vscode/*', '!.vscode/extensions.json'],
    windows: ['Thumbs.db', 'Desktop.ini', '$RECYCLE.BIN/'],
    python: ['__pycache__/', '*.py[cod]', '.venv/', '.pytest_cache/'],
    jetbrains: ['.idea/', '*.iml'],
    go: ['/bin/', '*.test', 'vendor/'],
    rust: ['/target/', 'Cargo.lock'],
    java: ['*.class', 'target/', '*.jar'],
    linux: ['*~', '.directory'],
};

const ROWS = [
    { id: 1, name: 'Ada', city: 'Dhaka' },
    { id: 2, name: 'Lena', city: 'Berlin' },
    { id: 3, name: 'Kofi', city: 'Accra' },
];

function ident(name: string, dialect: string) {
    if (dialect === 'MySQL') return `\`${name}\``;
    if (dialect === 'SQL Server') return `[${name}]`;
    return `"${name}"`;
}

const sqlValue = (value: string | number) =>
    typeof value === 'number' ? String(value) : `'${value.replace(/'/g, "''")}'`;

const RUNS: Record<string, (get: Get) => BuildResult> = {
    'lorem-ipsum': (get) => {
        const unit = typed(get, 'unit', 'paragraphs');
        const format = typed(get, 'format', 'plain').toLowerCase();
        const amount = Math.max(1, Math.min(2000, Math.round(Number(get('count') ?? 3)) || 1));
        const lines = lorem({
            unit,
            count: amount,
            format,
            start: get('start') !== false,
            seed: Number(get('seed') ?? 0) || 0,
        });
        const words =
            lines
                .join(' ')
                .replace(/<[^>]+>/g, ' ')
                .match(/[A-Za-z]+/g)?.length ?? 0;
        return {
            lines,
            summary: `${count(words, 'word')} · ${format === 'plain' ? 'plain text' : format === 'html' ? 'HTML' : 'Markdown'}`,
        };
    },
    'query-string-builder': (get) => {
        const { url, note } = withUrl(
            typed(get, 'base', 'https://shop.example.com/search'),
            'https://shop.example.com/search',
        );
        const typedParams = text(get('params')).trim();
        const pairs = typedParams
            ? typedParams
                  .split(/\n|&/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line) => {
                      const [name = '', ...rest] = line.split(/=|:/);
                      return [name.trim(), rest.join('=').trim()] as [string, string];
                  })
            : ([
                  ['q', 'red shoes'],
                  ['size', '42'],
                  ['tag', 'sale'],
                  ['tag', 'new'],
              ] as [string, string][]);
        for (const [name, value] of pairs) if (name) url.searchParams.append(name, value);
        const out = url.toString().replace(/\+/g, '%20');
        return {
            lines: [out],
            summary: `${count(pairs.length, 'parameter')} · repeated keys kept${note}`,
        };
    },
    'utm-link-builder': (get) => {
        const { url, note } = withUrl(
            typed(get, 'url', 'https://example.com/pricing'),
            'https://example.com/pricing',
        );
        const fields: [string, string, string][] = [
            ['utm_source', 'source', 'newsletter'],
            ['utm_medium', 'medium', 'email'],
            ['utm_campaign', 'campaign', 'spring_sale'],
            ['utm_id', 'id', ''],
            ['utm_term', 'term', ''],
            ['utm_content', 'content', ''],
        ];
        let used = 0;
        for (const [name, key, fallback] of fields) {
            const value = typed(get, key, fallback);
            if (value) {
                url.searchParams.set(name, value);
                used += 1;
            }
        }
        return { lines: [url.toString()], summary: `${count(used, 'UTM parameter')} added${note}` };
    },
    ...Object.fromEntries(
        Object.entries(HTTP_LANGUAGES).map(([id, language]) => [
            id,
            (get: Get): BuildResult => {
                const method = typed(get, 'method', 'POST');
                const headers = text(get('headers')).trim()
                    ? headerLines(text(get('headers')))
                    : ([
                          ['Content-Type', 'application/json'],
                          ['Authorization', 'Bearer $TOKEN'],
                      ] as [string, string][]);
                const body =
                    get('body') !== undefined
                        ? text(get('body'))
                        : ['GET', 'HEAD'].includes(method)
                          ? ''
                          : '{"item":"A1","qty":2}';
                const request = {
                    method,
                    url: typed(get, 'url', 'https://api.example.com/v1/orders'),
                    headers,
                    body,
                };
                const sent = body.trim() && !['GET', 'HEAD'].includes(method);
                return {
                    lines: snippet(language, request),
                    summary: `${method} · ${count(headers.length, 'header')}${sent ? ' · with a body' : body.trim() ? ` · body not sent with ${method}` : ''}`,
                };
            },
        ]),
    ),
    'gitignore-generator': (get) => {
        const chosen = listOf(get('templates') ?? '["Node","macOS","VS Code"]');
        const known = chosen.filter((name) => GITIGNORE[name.toLowerCase()]);
        const unknown = chosen.filter((name) => !GITIGNORE[name.toLowerCase()]);
        return {
            lines: known.flatMap((name, index) => [
                ...(index ? [''] : []),
                `# ${name}`,
                ...(GITIGNORE[name.toLowerCase()] ?? []),
            ]),
            summary: `${count(known.length, 'template')}${unknown.length ? ` · no template for ${unknown.join(', ')}` : ''}`,
        };
    },
    'conventional-commit': (get) => {
        const type = typed(get, 'type', 'feat');
        const scope = given(get, 'scope', 'auth');
        const description = typed(get, 'description', 'sign in with a passkey');
        const body = given(get, 'body', 'Adds WebAuthn sign-in next to the password form.');
        const breaking = given(get, 'breaking', 'the /login endpoint now expects JSON.');
        const footer = given(get, 'footer', 'Refs: #482');
        const header = `${type}${scope ? `(${scope})` : ''}${breaking ? '!' : ''}: ${description}`;
        return {
            lines: [
                header,
                ...(body ? ['', body] : []),
                ...(breaking || footer ? [''] : []),
                ...(breaking ? [`BREAKING CHANGE: ${breaking}`] : []),
                ...(footer ? [footer] : []),
            ],
            summary: `Header ${header.length} characters${header.length > 72 ? ' · over 72, shorten it' : ''}`,
        };
    },
    'git-branch-name-generator': (get) => {
        const type = typed(get, 'type', 'feature');
        const ticket = typed(get, 'ticket-id', 'PROJ-482').replace(/\s+/g, '-');
        const name = [ticket, slug(typed(get, 'title', 'Sign in with a passkey'))]
            .filter(Boolean)
            .join('-');
        const out = type === 'none' ? name : `${type}/${name}`;
        return { lines: [out], summary: `${out.length} characters` };
    },
    'sql-insert-generator': (get) => {
        const dialect = typed(get, 'dialect', 'PostgreSQL');
        const table = typed(get, 'table', 'items');
        const create = text(get('create')) === 'Yes';
        const batch = Math.max(1, Math.round(Number(get('batch') ?? 100)) || 100);
        const columns = Object.keys(ROWS[0] ?? {});
        const groups = Array.from({ length: Math.ceil(ROWS.length / batch) }, (_, index) =>
            ROWS.slice(index * batch, index * batch + batch),
        );
        const textType = dialect === 'SQL Server' ? 'NVARCHAR(255)' : 'TEXT';
        return {
            lines: [
                ...(create
                    ? [
                          `CREATE TABLE ${ident(table, dialect)} (`,
                          `  ${ident('id', dialect)} INTEGER,`,
                          `  ${ident('name', dialect)} ${textType},`,
                          `  ${ident('city', dialect)} ${textType}`,
                          ');',
                          '',
                      ]
                    : []),
                ...groups.flatMap((rows) => [
                    `INSERT INTO ${ident(table, dialect)} (${columns.map((column) => ident(column, dialect)).join(', ')}) VALUES`,
                    ...rows.map(
                        (row, index) =>
                            `  (${sqlValue(row.id)}, ${sqlValue(row.name)}, ${sqlValue(row.city)})${index === rows.length - 1 ? ';' : ','}`,
                    ),
                ]),
            ],
            summary: `${ROWS.length} rows read as ${text(get('source')) || 'CSV'} · ${count(groups.length, 'statement')} of up to ${batch} rows`,
        };
    },
    'sql-in-clause-generator': (get) => {
        const dialect = typed(get, 'dialect', 'PostgreSQL');
        const type = typed(get, 'type', 'Text');
        const unique = text(get('unique')) !== 'No';
        const source = typed(get, 'source', 'Lines');
        const values = ['1042', '1043', 'A7', '1043', '1050'];
        const kept = unique ? [...new Set(values)] : values;
        const numeric = (value: string) => /^-?\d+(\.\d+)?$/.test(value);
        const used = type === 'Number' ? kept.filter(numeric) : kept;
        const shown = used.map((value) =>
            type === 'Text' || (type === 'Auto' && !numeric(value)) ? sqlValue(value) : value,
        );
        const notes = [
            `${count(used.length, 'value')} from ${source.toLowerCase()}`,
            unique && kept.length < values.length
                ? `${values.length - kept.length} duplicate dropped`
                : '',
            used.length < kept.length ? `${kept.length - used.length} not a number, left out` : '',
        ].filter(Boolean);
        return {
            lines: [`WHERE ${ident('id', dialect)} IN (${shown.join(', ')})`],
            summary: notes.join(' · '),
        };
    },
    'jwt-generator': (get) => {
        const alg = typed(get, 'alg', 'HS256');
        const ttl = Math.round(Number(get('ttl') ?? 3600)) || 0;
        const iat = 1767225600;
        let payload: Record<string, unknown> = { sub: '1234', name: 'Ada' };
        let extra: Record<string, unknown> = {};
        const problems: string[] = [];
        try {
            if (text(get('payload')).trim())
                payload = JSON.parse(text(get('payload'))) as Record<string, unknown>;
        } catch {
            problems.push('payload isn’t valid JSON, the sample is used');
        }
        try {
            if (text(get('header')).trim())
                extra = JSON.parse(text(get('header'))) as Record<string, unknown>;
        } catch {
            problems.push('extra header isn’t valid JSON');
        }
        const header = { alg, typ: 'JWT', ...extra };
        const claims = { ...payload, iat, ...(ttl > 0 ? { exp: iat + ttl } : {}) };
        const key = text(get('key'));
        return {
            lines: [
                `${base64url(JSON.stringify(header))}.`,
                `${base64url(JSON.stringify(claims))}.`,
                key
                    ? '•••••••• signature hidden until you copy it'
                    : '(unsigned: add a key to sign)',
            ],
            summary: [
                alg,
                ttl > 0 ? `expires ${ttl.toLocaleString('en-GB')} s after issue` : 'no expiry',
                key
                    ? alg.startsWith('HS')
                        ? 'signed with your secret'
                        : 'signed with your private key'
                    : 'no key yet',
                ...problems,
            ].join(' · '),
        };
    },
    'html-head-generator': (get) => {
        const title = typed(get, 'title', 'Pricing · Example');
        const description = typed(get, 'description', 'Plans for teams of every size.');
        const robots = typed(get, 'robots', 'default');
        const canonical = typed(get, 'canonical-url', 'https://example.com/pricing');
        const favicon = typed(get, 'favicon-url', '/favicon.svg');
        const image = typed(get, 'social-image-url', 'https://example.com/og/pricing.png');
        const alt = typed(get, 'social-image-alt-text', '');
        const social = get('social') === true;
        const esc = (value: string) =>
            value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        const lines = [
            '<meta charset="utf-8" />',
            '<meta name="viewport" content="width=device-width, initial-scale=1" />',
            `<title>${esc(title)}</title>`,
            `<meta name="description" content="${esc(description)}" />`,
            ...(robots === 'default' ? [] : [`<meta name="robots" content="${robots}" />`]),
            `<link rel="canonical" href="${esc(canonical)}" />`,
            `<link rel="icon" href="${esc(favicon)}" />`,
            `<meta property="og:title" content="${esc(title)}" />`,
            `<meta property="og:description" content="${esc(description)}" />`,
            `<meta property="og:image" content="${esc(image)}" />`,
            ...(alt ? [`<meta property="og:image:alt" content="${esc(alt)}" />`] : []),
            ...(social
                ? [
                      '<meta name="twitter:card" content="summary_large_image" />',
                      `<meta name="twitter:title" content="${esc(title)}" />`,
                      `<meta name="twitter:image" content="${esc(image)}" />`,
                  ]
                : []),
        ];
        return {
            lines,
            summary: `${count(lines.length, 'tag')} · title ${title.length} characters${title.length > 60 ? ', may be cut in results' : ''}`,
        };
    },
};

export function buildResult(id: string, get: Get): BuildResult | undefined {
    const run = RUNS[id];
    if (run) return run(get);
    const lines = DEV_BUILD_TOOLS[id];
    return lines ? { lines, summary: '' } : undefined;
}

const get = (values: Record<string, unknown>) => (key: string) => values[key];
console.assert(
    buildResult(
        'git-branch-name-generator',
        get({ type: 'fix', 'ticket-id': 'A-1', title: 'Fix the bug!' }),
    )?.lines[0] === 'fix/A-1-fix-the-bug',
    'branch name',
);
console.assert(
    buildResult('sql-insert-generator', get({ batch: 2 }))?.lines.filter((line) =>
        line.startsWith('INSERT'),
    ).length === 2,
    'insert batches',
);
console.assert(
    buildResult('sql-in-clause-generator', get({ type: 'Number' }))?.lines[0] ===
        'WHERE "id" IN (1042, 1043, 1050)',
    'in clause numbers',
);
console.assert(
    !buildResult('jwt-generator', get({ key: 'secret' }))
        ?.lines.join('')
        .includes('secret'),
    'jwt never shows the key',
);
