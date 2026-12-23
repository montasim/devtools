import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { shellWords } from '@/tools/dev/shell';
import { readBase64, textTool } from '@/tools/dev/text-tool';
import { writeYaml, type YamlValue } from '@/tools/dev/yaml';

const table = (rows: [string, string][]) => {
    const width = Math.max(0, ...rows.map(([name]) => name.length));
    return rows.map(([name, value]) => `${name.padEnd(width)}  ${value}`.trimEnd()).join('\n');
};

const BROWSERS: [string, RegExp][] = [
    ['Edge', /\b(?:Edg|EdgA|EdgiOS|Edge)\/([\d.]+)/],
    ['Opera', /\b(?:OPR|OPiOS|OPT)\/([\d.]+)/],
    ['Samsung Internet', /\bSamsungBrowser\/([\d.]+)/],
    ['Vivaldi', /\bVivaldi\/([\d.]+)/],
    ['Yandex Browser', /\bYaBrowser\/([\d.]+)/],
    ['UC Browser', /\bUCBrowser\/([\d.]+)/],
    ['DuckDuckGo', /\b(?:DuckDuckGo|Ddg)\/([\d.]+)/],
    ['Firefox', /\b(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome (headless)', /\bHeadlessChrome\/([\d.]+)/],
    ['Chrome', /\b(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari', /\bVersion\/([\d.]+).*\bSafari\//],
    ['Internet Explorer', /\b(?:MSIE |Trident\/.*rv:)([\d.]+)/],
];
const BOT =
    /\b([\w-]*(?:bot|crawler|spider|slurp|facebookexternalhit|WhatsApp|Lighthouse|ia_archiver|GPTBot|ChatGPT-User|preview)[\w-]*)(?:\/([\d.]+))?/i;
const CLIENT =
    /^(curl|Wget|python-requests|python-urllib|PostmanRuntime|insomnia|axios|node-fetch|okhttp|Go-http-client|Java|HTTPie|libwww-perl|aiohttp|undici|node)\/?([\d.]*)/i;
const WINDOWS: Record<string, string> = {
    '10.0': 'Windows 10 or 11',
    '6.3': 'Windows 8.1',
    '6.2': 'Windows 8',
    '6.1': 'Windows 7',
    '6.0': 'Windows Vista',
    '5.1': 'Windows XP',
};

function systemOf(agent: string): [string, string] {
    const windows = /Windows NT ([\d.]+)/.exec(agent)?.[1];
    if (windows)
        return [
            WINDOWS[windows] ?? `Windows NT ${windows}`,
            windows === '10.0' ? 'Windows 11 also says 10.0, so the two can’t be told apart' : '',
        ];
    const ios = /(?:iPhone|iPad|iPod).*? OS ([\d_]+)/.exec(agent)?.[1];
    if (ios) return [`${/iPad/.test(agent) ? 'iPadOS' : 'iOS'} ${ios.replace(/_/g, '.')}`, ''];
    const android = /Android ?([\d.]*)/.exec(agent);
    if (android)
        return [
            `Android ${android[1] ?? ''}`.trim(),
            /Android 10; K\)/.test(agent)
                ? 'Chrome always says Android 10; K, whatever the phone'
                : '',
        ];
    const mac = /Mac OS X ([\d_.]+)/.exec(agent)?.[1];
    if (mac)
        return [
            `macOS ${mac.replace(/_/g, '.')}`,
            /^10[._]15[._]7$/.test(mac)
                ? 'browsers stopped at 10.15.7, so newer versions look the same'
                : '',
        ];
    if (/CrOS/.test(agent)) return ['ChromeOS', ''];
    if (/Linux|X11/.test(agent)) return ['Linux', ''];
    return ['Unknown', ''];
}

export const userAgentInspector = textTool({
    id: 'user-agent-inspector',
    description:
        'The browser, engine, system and device a user agent string names, and what in it can’t be trusted.',
    run: (text) => {
        const agent = text.trim().replace(/^user-agent:\s*/i, '');
        const bot = BOT.exec(agent);
        const client = CLIENT.exec(agent);
        const browser = BROWSERS.map(
            ([name, pattern]) => [name, pattern.exec(agent)?.[1]] as const,
        ).find(([, version]) => version);
        if (!bot && !client && !browser && !/^Mozilla\//.test(agent))
            throw new ToolError(
                'Not a user agent we know',
                'Paste the whole User-Agent string, such as one starting “Mozilla/5.0”.',
            );
        const [system, note] = systemOf(agent);
        const engine = /iPhone|iPad|iPod/.test(agent)
            ? 'WebKit'
            : /Gecko\/\d/.test(agent)
              ? 'Gecko'
              : /Trident/.test(agent)
                ? 'Trident'
                : /Edge\/\d/.test(agent)
                  ? 'EdgeHTML'
                  : /Chrome\//.test(agent)
                    ? 'Blink'
                    : /AppleWebKit/.test(agent)
                      ? 'WebKit'
                      : '';
        const device = bot
            ? 'Bot'
            : client
              ? 'Program, not a browser'
              : /iPad|Tablet|Android(?!.*Mobile)/.test(agent)
                ? 'Tablet'
                : /Mobi|iPhone|iPod/.test(agent)
                  ? 'Phone'
                  : 'Computer';
        const model = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?\)/.exec(agent)?.[1];
        const named = bot ?? client;
        return table(
            (
                [
                    [
                        named ? 'Name' : 'Browser',
                        named
                            ? `${named[1]} ${named[2] ?? ''}`.trim()
                            : (browser ?? ['Unknown']).join(' '),
                    ],
                    ['Engine', engine],
                    ['System', system],
                    ['Device', device],
                    ['Model', model && model !== 'K' && !/^rv:/.test(model) ? model : ''],
                    [
                        'Processor',
                        /\b(x86_64|Win64|WOW64|x64|aarch64|arm64|armv\w+|i686)\b/.exec(
                            agent,
                        )?.[1] ?? '',
                    ],
                    ['Note', note],
                ] as [string, string][]
            ).filter(([, value]) => value),
        );
    },
    summary: (result) => [
        result.match(/^(?:Browser|Name)\s+(.+)$/m)?.[1] ?? '',
        result.match(/^System\s+(.+)$/m)?.[1] ?? '',
        'Anyone can send any user agent',
    ],
    api: ['user-agent', 'analyze'],
    examples: [
        [
            'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
            {},
            'Browser    Firefox 128.0\nEngine     Gecko\nSystem     Linux\nDevice     Computer\nProcessor  x86_64',
        ],
    ],
});

type EnvLine = { name: string; value: string; line: number; spaced: boolean };

export function readEnv(source: string) {
    const rows = source.replace(/^\ufeff/, '').split(/\r?\n/);
    const found: EnvLine[] = [];
    for (let index = 0; index < rows.length; index += 1) {
        const line = index + 1;
        const row = rows[index] ?? '';
        if (!row.trim() || row.trim().startsWith('#')) continue;
        const match = /^\s*(?:export\s+)?([A-Za-z_][\w.-]*)(\s*)=(\s*)(.*)$/.exec(row);
        if (!match)
            throw new ToolError(
                `Can’t read line ${line}`,
                row.includes('=')
                    ? 'A name has letters, digits and _, and can’t start with a digit.'
                    : 'A line needs NAME=value; this one has no “=”.',
            );
        const [, name = '', before = '', after = '', raw = ''] = match;
        let value = raw;
        const quote = /^["'`]/.exec(raw)?.[0];
        if (quote) {
            const closes = (text: string) =>
                [
                    ...text.matchAll(new RegExp(`${quote === '"' ? '\\\\.|' : ''}${quote}`, 'g')),
                ].find((part) => part[0] === quote)?.index;
            let body = raw.slice(1);
            while (closes(body) === undefined && index < rows.length - 1) {
                index += 1;
                body += `\n${rows[index]}`;
            }
            const end = closes(body);
            if (end === undefined)
                throw new ToolError(`Can’t read line ${line}`, `The ${quote} never closes.`);
            value = body.slice(0, end);
            if (quote === '"') value = value.replace(/\\n/g, '\n').replace(/\\(["\\$])/g, '$1');
        } else value = raw.replace(/\s+#.*$/, '').trim();
        found.push({ name, value, line, spaced: Boolean(before || after) });
    }
    return found;
}

const SECRET_NAME =
    /(SECRET|TOKEN|PASSWORD|PASSWD|PWD|PRIVATE|CREDENTIAL|API_?KEY|AUTH|DSN|_KEY$)/i;

export const envFiles = textTool({
    id: 'env-files',
    description:
        'Check a .env file: every name, duplicates, empty values and missing references, with secrets hidden.',
    options: {
        output: z
            .enum(['Check', '.env.example', 'JSON'])
            .default('Check')
            .describe('A report, a copy without values, or the names and values as JSON'),
        'include-the-values': z
            .boolean()
            .default(false)
            .describe('Show the values in the report, secrets too'),
    },
    run: (text, options) => {
        const entries = readEnv(text);
        if (!entries.length)
            throw new ToolError('No settings found', 'Every line is empty or a comment.');
        const names = [...new Set(entries.map((entry) => entry.name))];
        const last = new Map(entries.map((entry) => [entry.name, entry]));
        if (options.output === 'JSON')
            return JSON.stringify(
                Object.fromEntries(names.map((name) => [name, last.get(name)?.value ?? ''])),
                null,
                2,
            );
        if (options.output === '.env.example') return names.map((name) => `${name}=`).join('\n');
        let warnings = 0;
        const rows = names.map((name): [string, string] => {
            const own = entries.filter((entry) => entry.name === name);
            const value = last.get(name)?.value ?? '';
            const missing = [...value.matchAll(/(?<!\\)\$\{([A-Za-z_]\w*)\}/g)]
                .map(([, wanted = '']) => wanted)
                .filter((wanted) => !last.has(wanted));
            const notes = [
                own.length > 1
                    ? `set ${own.length} times (lines ${own.map((entry) => entry.line).join(', ')}); the last one wins`
                    : '',
                value ? '' : 'no value',
                own.some((entry) => entry.spaced)
                    ? 'spaces around “=”: some loaders reject them'
                    : '',
                missing.length ? `uses ${missing.join(', ')}, not set in this file` : '',
            ].filter(Boolean);
            warnings += notes.length;
            const secret = SECRET_NAME.test(name) || /:\/\/[^/\s]*:[^/\s]*@/.test(value);
            const kind = !value
                ? ''
                : options['include-the-values']
                  ? value.replace(/\n/g, '\\n')
                  : secret
                    ? 'secret, value hidden'
                    : /^https?:\/\//.test(value)
                      ? 'URL'
                      : /^(true|false)$/i.test(value)
                        ? 'true or false'
                        : /^-?\d+(\.\d+)?$/.test(value)
                          ? 'number'
                          : 'text';
            return [
                `${notes.length ? '⚠' : '✓'} ${name}`,
                [kind, ...notes].filter(Boolean).join(' · '),
            ];
        });
        return `${table(rows)}\n\n${countOf(names.length, 'name')} · ${countOf(warnings, 'warning')}`;
    },
    summary: (result, options) => [
        options.output === 'Check'
            ? (result.split('\n').at(-1) ?? '')
            : countOf(result.split('\n').length, 'line'),
        'Read on this device',
    ],
    downloads: ['Text'],
    api: ['env', 'check'],
    examples: [
        [
            'PORT=3000\nPORT=8080\nAPI_KEY=abc\nDEBUG=',
            {},
            '⚠ PORT     number · set 2 times (lines 1, 2); the last one wins\n✓ API_KEY  secret, value hidden\n⚠ DEBUG    no value\n\n3 names · 2 warnings',
        ],
    ],
});

const ABOUT: Record<string, string> = {
    'content-type': 'The media type and character set of the body',
    'content-length': 'Size of the body in bytes',
    'content-encoding': 'How the body is compressed',
    'cache-control': 'How long, and by whom, it may be cached',
    etag: 'Version tag used to check if a copy is still fresh',
    'last-modified': 'When it last changed',
    vary: 'Request headers that change the answer',
    'set-cookie': 'Stores a cookie in the browser',
    cookie: 'Cookies sent by the browser',
    location: 'Where a redirect goes',
    server: 'The server software',
    date: 'When the answer was made',
    expires: 'When a cached copy goes stale',
    age: 'Seconds it has been in a shared cache',
    host: 'The site the request is for',
    'user-agent': 'The program that sent the request',
    accept: 'Media types the client can read',
    'accept-encoding': 'Compression the client can read',
    'accept-language': 'Languages the reader prefers',
    authorization: 'Credentials for the request',
    referer: 'The page the request came from',
    origin: 'The site that started the request',
    'strict-transport-security': 'Browsers must use HTTPS for this site',
    'content-security-policy': 'What the page may load and run',
    'x-content-type-options': 'Stops browsers from guessing the type',
    'x-frame-options': 'Whether other sites may frame the page',
    'referrer-policy': 'How much of the address is sent to other sites',
    'permissions-policy': 'Which browser features the page may use',
    'access-control-allow-origin': 'Sites allowed to read the answer',
    'access-control-allow-methods': 'Methods other sites may use',
    'access-control-allow-headers': 'Headers other sites may send',
    'access-control-allow-credentials': 'Whether other sites may send cookies',
    connection: 'Whether the connection stays open',
    'transfer-encoding': 'How the body is split up for sending',
    'x-powered-by': 'The framework used: better not sent',
    'retry-after': 'When to try again',
    'www-authenticate': 'How to sign in',
    link: 'Related resources, such as preloads',
    'alt-svc': 'Other protocols the site offers, such as HTTP/3',
};

export function unfoldHeaders(source: string) {
    const rows: { name: string; value: string; line: number }[] = [];
    let start = '';
    const lines = source.replace(/^\s*\n/, '').split(/\r?\n/);
    for (const [index, raw] of lines.entries()) {
        const row = raw.replace(/^[<>] ?/, '');
        const last = rows.at(-1);
        if (!row.trim()) {
            if (rows.length) break;
            continue;
        }
        if (/^[ \t]/.test(row) && last) last.value = `${last.value} ${row.trim()}`.trim();
        else if (
            !rows.length &&
            !start &&
            /^(HTTP\/[\d.]+\s+\d{3}|[A-Z]+\s+\S+\s+HTTP\/[\d.]+)/.test(row)
        )
            start = row.trim();
        else {
            const match = /^(:?[!#$%&'*+.^_`|~\w-]+)\s*:(.*)$/.exec(row.trim());
            if (!match)
                throw new ToolError(
                    `Can’t read line ${index + 1}`,
                    'A header needs “name: value”.',
                );
            rows.push({ name: match[1] ?? '', value: (match[2] ?? '').trim(), line: index + 1 });
        }
    }
    return { start, rows };
}

const SECURITY: [string, string][] = [
    ['strict-transport-security', 'Strict-Transport-Security: max-age=31536000; includeSubDomains'],
    ['content-security-policy', "Content-Security-Policy: default-src 'self'"],
    ['x-content-type-options', 'X-Content-Type-Options: nosniff'],
    ['referrer-policy', 'Referrer-Policy: strict-origin-when-cross-origin'],
];

const hidden = (name: string, value: string) =>
    /^(authorization|proxy-authorization)$/.test(name)
        ? value.replace(/^(\S+)\s+.+$/, '$1 ••••')
        : /^cookie$/.test(name)
          ? value.replace(/=[^;]*/g, '=••••')
          : name === 'set-cookie'
            ? value.replace(/^([^=;]+)=[^;]*/, '$1=••••')
            : value;

export const httpHeaders = textTool({
    id: 'http-headers',
    description:
        'Read raw request or response headers, explain each one and list missing security headers; cookies and credentials are hidden.',
    options: {
        output: z.enum(['Report', 'JSON']).default('Report').describe('A report, or JSON'),
    },
    run: (text, options) => {
        const { start, rows } = unfoldHeaders(text);
        if (!rows.length)
            throw new ToolError('No headers found', 'Paste lines like “name: value”.');
        const status = /^HTTP\/[\d.]+\s+(\d{3})/.exec(start)?.[1];
        if (options.output === 'JSON') {
            const headers: Record<string, string | string[]> = {};
            for (const { name, value } of rows) {
                const key = name.toLowerCase();
                const shown = hidden(key, value);
                const old = Object.hasOwn(headers, key) ? headers[key] : undefined;
                headers[key] = old === undefined ? shown : [old, shown].flat();
            }
            return JSON.stringify(
                { ...(status ? { status: Number(status) } : {}), headers },
                null,
                2,
            );
        }
        const names = new Set(rows.map((row) => row.name.toLowerCase()));
        const response =
            Boolean(status) || ['set-cookie', 'server', 'etag'].some((name) => names.has(name));
        const csp = rows.find((row) => /^content-security-policy$/i.test(row.name))?.value ?? '';
        const missing = SECURITY.filter(([name]) => !names.has(name)).map(([, line]) => line);
        if (!names.has('x-frame-options') && !csp.includes('frame-ancestors'))
            missing.push('X-Frame-Options: DENY');
        return [
            ...(start ? [start, ''] : []),
            ...rows.flatMap((row) => {
                const key = row.name.toLowerCase();
                const about = ABOUT[key];
                const repeated =
                    key !== 'set-cookie' &&
                    rows.filter((other) => other.name.toLowerCase() === key).length > 1;
                return [
                    `${row.name}: ${hidden(key, row.value)}`,
                    ...(about ? [`  ${about}${repeated ? ' (sent more than once)' : ''}`] : []),
                ];
            }),
            ...(response
                ? missing.length
                    ? ['', 'Missing security headers, with a value to start from', ...missing]
                    : ['', 'The usual security headers are all set']
                : []),
        ].join('\n');
    },
    summary: (_result, _options, input) => {
        const { start, rows } = unfoldHeaders(input);
        const status = /\s(\d{3})/.exec(start)?.[1];
        return [countOf(rows.length, 'header'), ...(status ? [`Status ${status}`] : [])];
    },
    downloads: ['Text', 'JSON'],
    api: ['http-headers', 'parse'],
    examples: [
        [
            'Host: example.com\nAuthorization: Bearer abc',
            {},
            'Host: example.com\n  The site the request is for\nAuthorization: Bearer ••••\n  Credentials for the request',
        ],
    ],
});

const RUN_VALUES: Record<string, string> = {
    '--name': 'container_name',
    '-h': 'hostname',
    '--hostname': 'hostname',
    '--restart': 'restart',
    '-w': 'working_dir',
    '--workdir': 'working_dir',
    '-u': 'user',
    '--user': 'user',
    '--entrypoint': 'entrypoint',
    '--platform': 'platform',
    '-m': 'mem_limit',
    '--memory': 'mem_limit',
    '--cpus': 'cpus',
    '--shm-size': 'shm_size',
    '--pid': 'pid',
    '--ipc': 'ipc',
    '--stop-signal': 'stop_signal',
    '--runtime': 'runtime',
    '--mac-address': 'mac_address',
    '--pull': 'pull_policy',
};
const RUN_LISTS: Record<string, string> = {
    '-p': 'ports',
    '--publish': 'ports',
    '-v': 'volumes',
    '--volume': 'volumes',
    '--env-file': 'env_file',
    '--expose': 'expose',
    '--cap-add': 'cap_add',
    '--cap-drop': 'cap_drop',
    '--device': 'devices',
    '--dns': 'dns',
    '--add-host': 'extra_hosts',
    '--tmpfs': 'tmpfs',
    '--security-opt': 'security_opt',
    '--link': 'links',
};
const RUN_MAPS: Record<string, string> = {
    '-e': 'environment',
    '--env': 'environment',
    '-l': 'labels',
    '--label': 'labels',
    '--sysctl': 'sysctls',
};
const RUN_SWITCHES: Record<string, string> = {
    '--privileged': 'privileged',
    '--read-only': 'read_only',
    '--init': 'init',
    '-t': 'tty',
    '--tty': 'tty',
    '-i': 'stdin_open',
    '--interactive': 'stdin_open',
};

export const dockerRunToCompose = textTool({
    id: 'docker-run-to-compose',
    description:
        'Turn a docker run command into a Compose file service; options with no equivalent are named.',
    run: (text) => {
        const words = shellWords(text);
        if (words[0] === 'sudo') words.shift();
        if (!/^(docker|podman)$/.test(words[0] ?? ''))
            throw new ToolError(
                'Not a docker run command',
                'The command must start with “docker run”.',
            );
        if (words[1] === 'container') words.splice(1, 1);
        if (!/^(run|create)$/.test(words[1] ?? ''))
            throw new ToolError(
                'Not a docker run command',
                'The command must start with “docker run”.',
            );
        const service: Record<string, YamlValue> = {};
        const notes: string[] = [];
        const networks: string[] = [];
        const list = (key: string, value: string) => {
            const held = service[key];
            service[key] = [...(Array.isArray(held) ? held : []), value];
        };
        const map = (key: string, value: string) => {
            const at = value.indexOf('=');
            const held = (service[key] ?? {}) as Record<string, YamlValue>;
            held[at < 0 ? value : value.slice(0, at)] = at < 0 ? null : value.slice(at + 1);
            service[key] = held;
        };
        let index = 2;
        for (; index < words.length; index += 1) {
            const word = words[index] ?? '';
            if (!word.startsWith('-') || word === '-') break;
            const parts = word.startsWith('--') ? word.split(/=(.*)/s) : [word];
            let flag = parts[0] ?? '';
            let inline: string | undefined = parts[1];
            if (!word.startsWith('--') && word.length > 2) {
                const letters = word.slice(1);
                const stop = [...letters].findIndex((letter) => !'ditP'.includes(letter));
                for (const letter of stop < 0 ? letters : letters.slice(0, stop)) {
                    const key = RUN_SWITCHES[`-${letter}`];
                    if (key) service[key] = true;
                }
                if (stop < 0) continue;
                flag = `-${letters[stop]}`;
                inline = letters.slice(stop + 1).replace(/^=/, '') || undefined;
            }
            const next = () => {
                if (inline !== undefined) return inline;
                index += 1;
                const value = words[index];
                if (value === undefined)
                    throw new ToolError('Value missing', `${flag} needs a value after it.`);
                return value;
            };
            const own = (table_: Record<string, string>) =>
                Object.hasOwn(table_, flag) ? table_[flag] : undefined;
            const single = own(RUN_VALUES);
            const many = own(RUN_LISTS);
            const pairs = own(RUN_MAPS);
            const lone = own(RUN_SWITCHES);
            if (single) service[single] = next();
            else if (many) list(many, next());
            else if (pairs) map(pairs, next());
            else if (lone) service[lone] = inline !== 'false';
            else if (flag === '--network' || flag === '--net') {
                const name = next();
                if (/^(host|none|bridge|container:.*)$/.test(name)) service.network_mode = name;
                else networks.push(name);
            } else if (flag === '--gpus') {
                const wanted = next();
                service.deploy = {
                    resources: {
                        reservations: {
                            devices: [
                                {
                                    driver: 'nvidia',
                                    count: /^\d+$/.test(wanted) ? Number(wanted) : 'all',
                                    capabilities: ['gpu'],
                                },
                            ],
                        },
                    },
                };
            } else if (flag === '--ulimit') {
                const [limit = '', amount = ''] = next().split('=');
                const [soft, hard] = amount.split(':').map(Number);
                service.ulimits = {
                    ...((service.ulimits ?? {}) as object),
                    [limit]: hard === undefined ? (soft ?? 0) : { soft: soft ?? 0, hard },
                };
            } else if (flag === '--health-cmd') {
                service.healthcheck = {
                    ...((service.healthcheck ?? {}) as object),
                    test: ['CMD-SHELL', next()],
                };
            } else if (/^--health-(interval|timeout|retries|start-period)$/.test(flag)) {
                const key = flag.slice(9).replace('-', '_');
                const value = next();
                service.healthcheck = {
                    ...((service.healthcheck ?? {}) as object),
                    [key]: key === 'retries' ? Number(value) : value,
                };
            } else if (flag === '--log-driver')
                service.logging = { ...((service.logging ?? {}) as object), driver: next() };
            else if (flag === '--log-opt') {
                const logging = (service.logging ?? {}) as Record<string, YamlValue>;
                const [key = '', value = ''] = next().split(/=(.*)/s);
                service.logging = {
                    ...logging,
                    options: { ...((logging.options ?? {}) as object), [key]: value },
                };
            } else if (flag === '--mount') {
                const fields = Object.fromEntries(
                    next()
                        .split(',')
                        .map((field) => field.split(/=(.*)/s).slice(0, 2)),
                ) as Record<string, string | undefined>;
                const held = service.volumes;
                const source = fields.source ?? fields.src;
                service.volumes = [
                    ...(Array.isArray(held) ? held : []),
                    {
                        type: fields.type ?? 'volume',
                        ...(source ? { source } : {}),
                        target: fields.target ?? fields.dst ?? fields.destination ?? '',
                        ...('readonly' in fields || 'ro' in fields ? { read_only: true } : {}),
                    },
                ];
            } else if (flag === '--rm' || flag === '-d' || flag === '--detach' || flag === '-P')
                notes.push(
                    flag === '--rm'
                        ? '--rm: use docker compose run --rm'
                        : flag === '-P'
                          ? '-P: list the ports instead'
                          : `${flag}: use docker compose up -d`,
                );
            else {
                const value = inline ?? (words[index + 1]?.startsWith('-') ? '' : next());
                notes.push(`${flag}${value ? ` ${value}` : ''}: no direct equivalent, left out`);
            }
        }
        const image = words[index];
        if (!image) throw new ToolError('No image', 'The command doesn’t name an image to run.');
        const command = words.slice(index + 1);
        const bare = image.split('/').at(-1)?.split(/[:@]/)[0] ?? 'app';
        const name = String(service.container_name ?? bare)
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-');
        const volumes = Array.isArray(service.volumes) ? service.volumes : [];
        const named = volumes
            .map((volume) =>
                typeof volume === 'string'
                    ? volume.includes(':')
                        ? (volume.split(':')[0] ?? '')
                        : ''
                    : volume !== null && typeof volume === 'object' && !Array.isArray(volume)
                      ? volume.type === 'volume'
                          ? String(volume.source ?? '')
                          : ''
                      : '',
            )
            .filter((source) => /^[A-Za-z0-9][\w.-]+$/.test(source));
        if (Array.isArray(service.ports))
            service.ports = service.ports.map((port) => `\u0000${String(port)}`);
        const file: Record<string, YamlValue> = {
            services: {
                [name]: {
                    image,
                    ...service,
                    ...(networks.length ? { networks } : {}),
                    ...(command.length ? { command } : {}),
                },
            },
            ...(networks.length
                ? {
                      networks: Object.fromEntries(
                          networks.map((item) => [item, { external: true }]),
                      ),
                  }
                : {}),
            ...(named.length
                ? { volumes: Object.fromEntries(named.map((item) => [item, {}])) }
                : {}),
        };
        const yaml = writeYaml(file).replace(/"\\u0000([^"]*)"/g, '"$1"');
        return [...notes.map((note) => `# ${note}`), yaml].join('\n');
    },
    summary: (result) => {
        const notes = result.split('\n').filter((line) => line.startsWith('# ')).length;
        return ['1 service', notes ? countOf(notes, 'note') : 'Every option converted'];
    },
    downloads: ['YAML'],
    api: ['docker', 'run-to-compose'],
    examples: [
        [
            'docker run --name web -p 8080:80 -e NODE_ENV=production -v ./data:/app/data --restart unless-stopped nginx:1.27',
            {},
            'services:\n  web:\n    image: nginx:1.27\n    container_name: web\n    ports:\n      - "8080:80"\n    environment:\n      NODE_ENV: production\n    volumes:\n      - ./data:/app/data\n    restart: unless-stopped',
        ],
    ],
});

const words = (text: string) =>
    text.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=(\s+(?==\?))?/gi, (whole, charset, kind, body) => {
        try {
            const bytes =
                String(kind).toLowerCase() === 'b'
                    ? readBase64(String(body))
                    : Uint8Array.from(
                          String(body)
                              .replace(/_/g, ' ')
                              .replace(/=([0-9a-f]{2})/gi, (_, pair: string) =>
                                  String.fromCharCode(parseInt(pair, 16)),
                              ),
                          (char) => char.charCodeAt(0),
                      );
            return new TextDecoder(String(charset)).decode(bytes);
        } catch {
            return whole as string;
        }
    });

const spanText = (seconds: number) =>
    seconds < 0
        ? `${seconds} s (clocks differ)`
        : seconds < 120
          ? `${seconds} s`
          : seconds < 7200
            ? `${Math.round(seconds / 60)} min`
            : `${(seconds / 3600).toFixed(1)} h`;

export const emailHeaderAnalyzer = textTool({
    id: 'email-header-analyzer',
    description:
        'Read raw email headers: who sent it, SPF, DKIM and DMARC results, and each server it passed with the delay.',
    run: (text) => {
        const { rows } = unfoldHeaders(text);
        const all = (name: string) =>
            rows.filter((row) => row.name.toLowerCase() === name).map((row) => row.value);
        const first = (name: string) => words(all(name)[0] ?? '');
        const received = all('received');
        if (!received.length && !first('from'))
            throw new ToolError(
                'No email headers found',
                'Paste the raw headers, starting at “Received:” or “From:”.',
            );
        const results = all('authentication-results').join('; ');
        const check = (name: string) => {
            const found = new RegExp(`\\b${name}=(\\w+)([^;]*)`, 'i').exec(results);
            const domain = /(?:header\.d|header\.i|smtp\.mailfrom|header\.from)=@?([^\s;]+)/i.exec(
                found?.[2] ?? '',
            )?.[1];
            const spf = name === 'spf' ? /^\s*(\w+)/.exec(first('received-spf'))?.[1] : undefined;
            const value = found?.[1]?.toLowerCase() ?? spf?.toLowerCase();
            return value ? [value, domain].filter(Boolean).join(' · ') : 'not in these headers';
        };
        const hops = received.toReversed().map((value) => ({
            from: /\bfrom\s+(\S+)/i.exec(value)?.[1] ?? '',
            by: /\bby\s+(\S+)/i.exec(value)?.[1]?.replace(/;$/, '') ?? '',
            time:
                Date.parse((value.split(';').at(-1) ?? '').replace(/\([^)]*\)/g, '').trim()) / 1000,
        }));
        const times = hops.map((hop) => hop.time).filter((time) => !Number.isNaN(time));
        const total = times.length > 1 ? (times.at(-1) ?? 0) - (times[0] ?? 0) : undefined;
        const address = (value: string) =>
            (/<([^>]+)>/.exec(value)?.[1] ?? value).trim().split('@').at(-1)?.toLowerCase() ?? '';
        const reply = first('reply-to');
        const returned = first('return-path');
        const from = first('from');
        const warnings = [
            reply && address(reply) !== address(from)
                ? `Replies go to another domain: ${address(reply)}`
                : '',
            returned && returned !== '<>' && address(returned) !== address(from)
                ? `Bounces go to another domain: ${address(returned)}`
                : '',
        ].filter(Boolean);
        const facts: [string, string][] = [
            ['From', from],
            ['To', first('to')],
            ['Subject', first('subject')],
            ['Date', first('date')],
            ['Reply to', reply],
            ['Return path', returned],
            ['Message ID', first('message-id')],
        ];
        return [
            table([
                ...facts.filter(([, value]) => value),
                ['SPF', check('spf')],
                ['DKIM', check('dkim')],
                ['DMARC', check('dmarc')],
            ]),
            ...(warnings.length ? ['', ...warnings.map((note) => `⚠ ${note}`)] : []),
            ...(hops.length
                ? [
                      '',
                      `${countOf(hops.length, 'server')}${total === undefined ? '' : `, ${spanText(total)} in total`}`,
                      ...hops.map((hop, index) => {
                          const last = hops[index - 1]?.time;
                          const delay =
                              last === undefined || Number.isNaN(last) || Number.isNaN(hop.time)
                                  ? ''
                                  : `  +${spanText(hop.time - last)}`;
                          return `${index + 1}  ${[hop.from, hop.by].filter(Boolean).join(' → ')}${delay}`;
                      }),
                  ]
                : []),
        ].join('\n');
    },
    summary: (result) => [
        ...['SPF', 'DKIM', 'DMARC'].map(
            (name) =>
                `${name} ${(new RegExp(`^${name}\\s+(.+)$`, 'm').exec(result)?.[1] ?? '').split(' · ')[0]}`,
        ),
        'As the receiving server reported',
    ],
    downloads: ['Text'],
    api: ['email-headers', 'analyze'],
    examples: [
        [
            'Received: from mail.example.org by mx.example.com; Tue, 15 Dec 2026 09:12:03 +0000\nReceived: from laptop by mail.example.org; Tue, 15 Dec 2026 09:11:58 +0000\nAuthentication-Results: mx.example.com; spf=pass; dkim=pass header.d=example.org; dmarc=pass\nFrom: Ada <ada@example.org>\nSubject: Invoice',
            {},
            'From     Ada <ada@example.org>\nSubject  Invoice\nSPF      pass\nDKIM     pass · example.org\nDMARC    pass\n\n2 servers, 5 s in total\n1  laptop → mail.example.org\n2  mail.example.org → mx.example.com  +5 s',
        ],
    ],
});
