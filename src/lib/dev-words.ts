import TEMPLATES from '@/data/gitignore-templates.json' with { type: 'json' };
import { labelOf, type WordSetting, type WordValue } from '@/lib/settings-from-words';
import { unitWords } from '@/lib/unit-words';

const URL_TEXT =
    /(?:https?|wss?):\/\/[^\s"'<>]+|(?<![\w@.-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s"'<>]*)?(?![\w@-])/gi;
const EMAIL = /[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}/gi;
const IPV4 = /(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?(?![\d.])/g;
const IPV6 = /(?<![\w:.])(?=[\da-f:.]*:[\da-f:.]*:)[\da-f:.]+(?:\/\d{1,3})?(?![\w:])/gi;
const VERSION = /(?<![\w.])v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?(?![\w])/g;
const CRON_PART =
    '(?:[*?\\d][\\d*?,/-]*|(?:mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z,/-]*)';
const CRON = new RegExp(
    `(?<!\\S)(?:@(?:hourly|daily|midnight|weekly|monthly|yearly|annually)|${CRON_PART}(?:\\s+${CRON_PART}){4})(?!\\S)`,
    'i',
);
const JSON_BODY = /\{[\s\S]*\}|\[[\s\S]*\]/;
const ZONE = /(?<!\S)(?:UTC|[A-Z][A-Za-z]+\/[A-Z][\w+-]+(?:\/[A-Z]\w+)?)(?![\w/])/;

type Pick = (ask: string) => Record<string, WordValue | undefined>;

const tidy = (text: string | undefined) => text?.replace(/[.,;:!?)\]]+$/, '');
const first = (ask: string, pattern: RegExp) =>
    tidy(ask.match(new RegExp(pattern.source, pattern.flags.replace('g', '')))?.[0]);
const urlsIn = (ask: string) => (ask.match(URL_TEXT) ?? []).map((url) => tidy(url) ?? url);
const web = (url: string | undefined) => (url && !/^\w+:\/\//.test(url) ? `https://${url}` : url);
const hostIn = (ask: string) =>
    urlsIn(ask)[0]
        ?.replace(/^\w+:\/\//, '')
        .replace(/[/?#:].*$/, '');
const quoted = (ask: string) =>
    ask
        .match(/"([^"]+)"|“([^”]+)”|'([^']+)'/)
        ?.slice(1)
        .find(Boolean);
const after = (ask: string, words: string) =>
    ask
        .match(
            new RegExp(
                `(?<![\\p{L}])(?:${words})\\s*(?:=|:|\\bis\\b)?\\s*(?:"([^"]+)"|([^\\s,;"]+))`,
                'iu',
            ),
        )
        ?.slice(1)
        .find(Boolean);

const request: Pick = (ask) => ({
    url: web(urlsIn(ask)[0]),
    body: ask.match(JSON_BODY)?.[0],
    headers: ask.match(/\bheaders?\s+([\w-]+:\s*[^\n,]+)/i)?.[1]?.trim(),
});
const address =
    (key: string, pattern: RegExp): Pick =>
    (ask) => ({ [key]: first(ask, pattern) });
const page =
    (key: string): Pick =>
    (ask) => ({ [key]: web(urlsIn(ask)[0]) });
const host =
    (key: string): Pick =>
    (ask) => ({ [key]: hostIn(ask) });
const people: Pick = (ask) => ({
    emails: ask.match(EMAIL)?.map(tidy).join('\n') ?? hostIn(ask),
});

const FILLER =
    /(?<![\p{L}\p{N}])(?:what(?:['’]?s)?|which|how|is|are|does|do|did|the|an?|of|for|to|in|on|with|mean(?:s|ing)?|show|list|find|search|look\s*up|give|tell|me|i|please|explain|about|and|can|you|https?|status|codes?|headers?|mime|types?|content|media|ascii|table|unicode|characters?|regex(?:es)?|regular|expressions?|patterns?|git|commands?|reference|files?|match(?:es|ing)?|table)(?![\p{L}\p{N}])/giu;
const lookup: Pick = (ask) => ({
    query:
        quoted(ask) ??
        (ask.replace(FILLER, ' ').replace(/[?!,]/g, ' ').replace(/\s+/g, ' ').trim() || undefined),
});

const character: Pick = (ask) => {
    const single = ask.match(/(?:\b(?:for|of|is)\s+)?(?<!\S)(?:"(.)"|'(.)'|([^\sa]))\s*\??$/u);
    const one = single?.slice(1).find(Boolean);
    return one ? { query: one } : lookup(ask);
};

const BASE_NAMES: Record<string, string> = {
    binary: 'binary',
    octal: 'octal',
    decimal: 'decimal',
    hex: 'hex',
    hexadecimal: 'hex',
};
const PREFIXES: Record<string, string> = { '0x': 'hex', '0b': 'binary', '0o': 'octal' };

const CONVERTERS = [
    'unit-converter',
    'length-converter',
    'weight-converter',
    'temperature-converter',
    'speed-converter',
    'area-converter',
    'volume-converter',
    'bytes-converter',
];

const JSON_PATH = /(?<![\w$])\$(?:\.{1,2}[\w*-]+|\.{0,2}\[[^\]]+\])*(?!\w)/;
const ON_IT = /\s+(?:on|from|for|in|to|against)\s+(?:this|the|my|it|these)\b.*$/i;
const JQ_WORD =
    /\b(?:jq|filter)\s+((?:keys|length|map|to_entries|from_entries|type|add|sort|sort_by|group_by|unique|flatten|select|values|first|last|min|max)\b.*)$/;
const SAID = `(?:'([^']+)'|‘([^’]+)’|\`([^\`]+)\`|([^\\s'‘\`,;]+))`;
const FIND = new RegExp(
    `\\bfind\\s+(?:all\\s+|every\\s+)?${SAID}(?:\\s*,?\\s*(?:and\\s+)?(?:then\\s+)?replace\\s+(?:it\\s+|them\\s+)?(?:with|by)\\s+${SAID})?`,
    'i',
);

const jqFilter: Pick = (ask) => ({
    filter: (
        ask
            .match(/'([^']+)'|`([^`]+)`/)
            ?.slice(1)
            .find(Boolean) ??
        ask.match(/(?:^|\s)(\.(?=[\w[\s"|]|$)[\s\S]*)$/)?.[1] ??
        ask.match(JQ_WORD)?.[1]
    )
        ?.replace(ON_IT, '')
        .trim(),
});

const regexIn: Pick = (ask) => {
    const slashed = ask.match(/(?<!\S)\/(.+)\/([gimsuvy]*)(?!\S)/);
    if (slashed) return { pattern: slashed[1], flags: slashed[2] || undefined };
    const told = ask.match(
        /\b(?:regex|regexp|pattern|expression|for|match(?:es|ing)?|with)\s+(\S*[\\[\](){}+*?^$|]\S*)/i,
    );
    return {
        pattern:
            ask
                .match(/'([^']+)'|`([^`]+)`/)
                ?.slice(1)
                .find(Boolean) ?? told?.[1],
    };
};

const findWords: Pick = (ask) => {
    const parts = ask.match(FIND)?.slice(1) ?? [];
    const pattern = parts.slice(0, 4).find(Boolean);
    return /^(?:and|&|this|it)$/i.test(pattern ?? '')
        ? {}
        : { pattern, replace: parts.slice(4).find(Boolean) };
};

const PICKS: Record<string, { need: string[]; pick: Pick }> = {
    'jsonpath-tester': { need: [], pick: (ask) => ({ path: ask.match(JSON_PATH)?.[0] }) },
    'jq-playground': { need: [], pick: jqFilter },
    'regex-tester': { need: [], pick: regexIn },
    'find-and-replace': { need: [], pick: findWords },
    'webhook-signature-checker': {
        need: [],
        pick: (ask) => ({
            action: /\bsign(?:\s|$)|\b(?:create|make|generate)\b/i.test(ask) ? 'Sign' : 'Check',
        }),
    },
    ...Object.fromEntries(
        CONVERTERS.map((id) => [id, { need: [], pick: (ask: string) => unitWords(id, ask) }]),
    ),
    'curl-generator': { need: ['url'], pick: request },
    'fetch-code-generator': { need: ['url'], pick: request },
    'axios-code-generator': { need: ['url'], pick: request },
    'httpie-command-generator': { need: ['url'], pick: request },
    'http-client': {
        need: ['url'],
        pick: (ask) => ({ url: request(ask).url, body: request(ask).body }),
    },
    'websocket-tester': { need: ['url'], pick: address('url', URL_TEXT) },
    'cors-checker': {
        need: ['url'],
        pick: (ask) => {
            const from = ask.match(/\b(?:from|origin)\s+(\S+)/i)?.[1];
            const origin = from && urlsIn(from).length ? web(tidy(from)) : undefined;
            return { url: web(urlsIn(ask).find((url) => web(url) !== origin)), origin };
        },
    },
    'dns-lookup': { need: ['domain'], pick: host('domain') },
    'whois-lookup': { need: ['domain'], pick: host('domain') },
    'ssl-tls-checker': { need: ['host'], pick: host('host') },
    'link-preview': { need: ['page'], pick: page('page') },
    'rss-feed-viewer': { need: ['feed'], pick: page('feed') },
    'robots-txt-checker': { need: ['site'], pick: page('site') },
    'temp-email-checker': { need: ['emails'], pick: people },
    'free-email-checker': { need: ['emails'], pick: people },
    'ip-tools': {
        need: ['ip'],
        pick: (ask) => ({ ip: first(ask, IPV4) ?? first(ask, IPV6) }),
    },
    'ip-address-converter': {
        need: ['address'],
        pick: (ask) => ({
            address: first(ask, IPV4) ?? ask.match(/\b0x[\da-f]{1,8}\b|\b\d{4,10}\b/i)?.[0],
        }),
    },
    'subnet-calculator': { need: ['cidr'], pick: address('cidr', IPV4) },
    'subnet-splitter': {
        need: ['network'],
        pick: (ask) => {
            const network = first(ask, IPV4);
            const prefix = ask.replace(network ?? '', '').match(/\/(\d{1,2})\b/)?.[1];
            return { network, prefix: prefix === undefined ? undefined : Number(prefix) };
        },
    },
    'ip-range-to-cidr': {
        need: ['range'],
        pick: (ask) => {
            const [from, to] = ask.match(IPV4) ?? [];
            return { range: from && to ? `${from} - ${to}` : undefined };
        },
    },
    'ipv6-calculator': { need: ['address'], pick: address('address', IPV6) },
    'cron-expression-helper': {
        need: ['expression'],
        pick: (ask) => ({
            expression: ask.match(CRON)?.[0],
            zone: ask.match(ZONE)?.[0],
        }),
    },
    'timestamp-converter': {
        need: ['value'],
        pick: (ask) => ({
            value:
                ask.match(
                    /(?<![\w.-])\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?\s?(?:Z|[+-]\d\d:?\d\d)?)?/,
                )?.[0] ?? ask.match(/(?<![\w.])-?\d{1,19}(?:\.\d+)?(?![\w.]*\d)/)?.[0],
            zone: ask.match(ZONE)?.[0],
        }),
    },
    'unix-timestamp': {
        need: [],
        pick: (ask) => ({
            value: ask.match(/(?<![\w.-])-?\d{9,19}(?![\w.]*\d)/)?.[0],
            zone: ask.match(ZONE)?.[0],
        }),
    },
    'semver-calculator': {
        need: ['version'],
        pick: (ask) => {
            const range = ask.match(/(?:[\^~]|[<>]=?)\s*\d[\w.-]*/)?.[0];
            const [version, compare] = ask.replace(range ?? '', ' ').match(VERSION) ?? [];
            return { version, compare: tidy(compare), range: range ?? '' };
        },
    },
    'chmod-calculator': {
        need: ['octal', 'symbolic'],
        pick: (ask) => ({
            octal: ask.match(/(?<![\w.])[0-7]{3,4}(?![\w.])/)?.[0],
            symbolic: ask.match(/(?<!\S)[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-](?!\S)/)?.[0],
        }),
    },
    'number-base-converter': {
        need: ['value'],
        pick: (ask) => {
            const value = ask.match(
                /(?<![\w.])(?:0[xbo])?-?(?=[\da-f]*\d|[a-f]{2,}\b)[\da-f]+(?![\w.])/i,
            )?.[0];
            const source = ask.match(
                /\b(?:from\s+)(binary|octal|decimal|hex(?:adecimal)?)\b|\b(binary|octal|decimal|hex(?:adecimal)?)\s+(?:number\s+|value\s+)?(?:0[xbo])?-?[\da-f]*\d/i,
            );
            const named = (source?.[1] ?? source?.[2])?.toLowerCase();
            const prefix = value?.slice(0, 2).toLowerCase() ?? '';
            return {
                value,
                readAs:
                    BASE_NAMES[named ?? ''] ??
                    PREFIXES[prefix] ??
                    (value && /[a-f]/i.test(value) ? 'hex' : 'decimal'),
            };
        },
    },
    'utm-link-builder': {
        need: ['url'],
        pick: (ask) => ({
            url: web(urlsIn(ask)[0]),
            source: after(ask, 'source'),
            medium: after(ask, 'medium'),
            campaign: after(ask, 'campaign'),
            term: after(ask, 'term'),
            content: after(ask, 'content'),
        }),
    },
    'query-string-builder': {
        need: ['params'],
        pick: (ask) => {
            const base = ask.match(/https?:\/\/[^\s?]+/)?.[0];
            const rest = ask.replace(base ?? '', ' ');
            return {
                base,
                params: rest
                    .match(/[\w.[\]-]+=(?:"[^"]*"|[^\s,&]+)/g)
                    ?.map((pair) => pair.replace(/="([^"]*)"$/, '=$1'))
                    .join('\n'),
            };
        },
    },
    'gitignore-generator': {
        need: ['templates'],
        pick: (ask) => {
            const found = Object.keys(TEMPLATES).filter((name) =>
                new RegExp(
                    `(?<![\\p{L}\\p{N}.])${name.replace(/\.js$/, '').replace(/[.*+?^${'$'}{}()|[\]\\]/g, '\\$&')}(?:\\.js)?(?![\\p{L}\\p{N}])`,
                    name === 'Go' ? 'u' : 'iu',
                ).test(ask),
            );
            return { templates: found.join(', ') || undefined };
        },
    },
    'conventional-commit': {
        need: ['description'],
        pick: (ask) => ({
            description: quoted(ask) ?? ask.match(/:\s*(.+)$/s)?.[1]?.trim(),
            scope: after(ask, 'scope'),
        }),
    },
    'git-branch-name-generator': {
        need: ['title'],
        pick: (message) => {
            const ticket = message.match(/\b[A-Z][A-Z\d]+-\d+\b/)?.[0];
            const ask = message.replace(ticket ?? '', '').replace(/ {2,}/g, ' ');
            return {
                title:
                    quoted(ask) ??
                    ask.match(/:\s*(.+)$/s)?.[1]?.trim() ??
                    ask.match(/\b(?:for|called|about)\s+(.+)$/s)?.[1]?.trim(),
                'ticket-id': ticket,
            };
        },
    },
    'html-head-generator': {
        need: ['title'],
        pick: (ask) => ({
            title: quoted(ask) ?? ask.match(/\b(?:titled|called)\s+(.+)$/)?.[1]?.trim(),
            'canonical-url': urlsIn(ask)[0] && web(urlsIn(ask)[0]),
        }),
    },
    'nano-id-generator': {
        need: [],
        pick: (ask) => {
            const count = ask.match(/\b(\d+)\s+(?:new\s+|random\s+)?(?:nano\s*-?)?ids?\b/i)?.[1];
            const size =
                ask.match(/\b(\d+)[\s-]*(?:characters?|chars?|long)\b/i)?.[1] ??
                ask.match(/\b(?:length|size)\s*(?:of\s*|=\s*)?(\d+)/i)?.[1];
            return { count: count && Number(count), size: size && Number(size) } as Record<
                string,
                number | undefined
            >;
        },
    },
    'http-status-codes': { need: [], pick: lookup },
    'http-headers-reference': { need: [], pick: lookup },
    'mime-type-lookup': { need: [], pick: lookup },
    'content-types': { need: [], pick: lookup },
    'git-command-reference': { need: [], pick: lookup },
    'ascii-table': { need: [], pick: character },
    'unicode-lookup': { need: [], pick: character },
    'regex-patterns': { need: [], pick: lookup },
};

export function devWords(toolId: string, ask: string): WordSetting[] {
    return Object.entries(PICKS[toolId]?.pick(ask) ?? {}).flatMap(([key, value]) =>
        value === undefined
            ? []
            : [
                  {
                      key,
                      label: labelOf(toolId, key),
                      words: String(value),
                      value,
                      shown: String(value),
                  },
              ],
    );
}

export const lacksWords = (toolId: string, values: Record<string, WordValue>) => {
    const need = PICKS[toolId]?.need ?? [];
    return need.length > 0 && !need.some((key) => values[key]);
};

const SQL =
    /\b(?:select|insert\s+into|update|delete\s+from|create\s+(?:table|view|index)|alter|with)\s[\s\S]+/i;
const MARKUP = /<[!?a-z][\s\S]*>/i;
const OF = /\b(?:of|for|text|word|string|phrase|message)\s+(\S[\s\S]*)$/i;

const PASTED: Record<string, RegExp> = {
    'jwt-decoder': /\beyJ[\w-]+\.[\w-]+\.[\w-]*/,
    'token-inspector': /\beyJ[\w-]+\.[\w-]+\.[\w-]*/,
    'curl-converter': /(?<!\S)curl\s+[\s\S]+/,
    'docker-run-to-compose': /(?<!\S)docker\s+(?:container\s+)?run\s+[\s\S]+/,
    'user-agent-inspector': /\bMozilla\/\d[\s\S]+/,
    'sql-formatter': SQL,
    'sql-minifier': SQL,
    'sql-checker': SQL,
    'linked-test-data': SQL,
    'xml-formatter': MARKUP,
    'xml-validator': MARKUP,
    'html-formatter': MARKUP,
    'html-minifier': MARKUP,
    'css-formatter': /[@.#*:\w[][^{}]*\{[\s\S]*\}/,
    'css-minifier': /[@.#*:\w[][^{}]*\{[\s\S]*\}/,
    'graphql-formatter':
        /\b(?:query|mutation|subscription|fragment|type|schema)\b[\s\S]*\{[\s\S]*\}|\{[\s\S]*\}/,
    'url-parser': URL_TEXT,
    'url-cleaner': URL_TEXT,
    'utm-cleaner': URL_TEXT,
    'query-string-parser': /\S*\?\S+|\S+=\S+/,
    'github-url-parser': /(?:https?:\/\/)?(?:www\.)?github\.com\/\S+|git@github\.com:\S+/i,
    'base64-decoder': /(?<!\S)(?=[A-Za-z\d+/_-]*[A-Z\d+/=_])[A-Za-z\d+/_-]{4,}={0,2}$/,
    'hex-decoder': /(?<!\S)(?:(?:0x|\\x)?[\da-f]{2}[\s:,]*)+$/i,
    'url-decoder': /\S*%[\da-f]{2}\S*/i,
    'url-encoder': /https?:\/\/[\s\S]+/,
    'html-decoder': /\S*&(?:#x?[\da-f]+|\w+);[\s\S]*/i,
    'morse-code-translator': /[.\-·−]{1,6}(?:[\s/]+[.\-·−]{1,6})+\s*$/,
};
const PLAIN = new Set([
    'base64-encoder',
    'url-encoder',
    'html-encoder',
    'hash-generator',
    'hex-encoder',
    'text-to-binary',
    'text-to-ascii',
    'text-to-octal',
    'text-to-code-points',
    'unicode-escape-converter',
    'base32',
    'rot13',
    'morse-code-translator',
    'regex-escape',
]);

export function devText(toolId: string, message: string) {
    const pasted = PASTED[toolId];
    const found = pasted && message.match(new RegExp(pasted.source, pasted.flags.replace('g', '')));
    if (found) return found[0].trim();
    return PLAIN.has(toolId) ? (message.match(OF)?.[1]?.trim() ?? '') : '';
}

const STARTS = ['jwt-decoder', 'curl-converter', 'docker-run-to-compose', 'user-agent-inspector'];

const SPLITS_NETWORK = /\b(?:split|divide)\b.*(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}\/\d/i;

export const pastedTool = (message: string) =>
    SPLITS_NETWORK.test(message)
        ? 'subnet-splitter'
        : STARTS.find((id) => message.trim().search(PASTED[id] ?? /$^/) === 0);

const read = (id: string, ask: string) =>
    Object.fromEntries(devWords(id, ask).map((row) => [row.key, row.value]));

console.assert(
    read('cron-expression-helper', 'explain cron 0 9 * * 1-5 in Asia/Dhaka').expression ===
        '0 9 * * 1-5' &&
        read('subnet-splitter', 'split 10.0.0.0/24 into /26').prefix === 26 &&
        read('dns-lookup', 'dns records of https://example.com/a?').domain === 'example.com' &&
        read('number-base-converter', '255 in binary').readAs === 'decimal' &&
        read('number-base-converter', 'convert hex ff to decimal').value === 'ff' &&
        read('ipv6-calculator', 'expand 2001:db8::1/64').address === '2001:db8::1/64' &&
        read('nano-id-generator', 'generate 3 nano ids').count === 3 &&
        read('http-status-codes', 'what does status 404 mean?').query === '404',
    'the address, schedule or number in a message fills the tool',
);
console.assert(
    read('jq-playground', 'run jq .items[] | .name on this').filter === '.items[] | .name' &&
        read('jq-playground', 'jq playground').filter === undefined &&
        read('jsonpath-tester', 'run $.items[*].name on this').path === '$.items[*].name' &&
        read('jsonpath-tester', 'it costs $5').path === undefined &&
        read('regex-tester', 'regex tester /\\d+/gi').pattern === '\\d+' &&
        read('find-and-replace', 'find cat and replace with dog').replace === 'dog' &&
        read('find-and-replace', 'find and replace').pattern === undefined,
    'a filter, path or pattern in a message fills the tool',
);
console.assert(
    devText('sql-formatter', 'format sql select 1') === 'select 1' &&
        devText('hash-generator', 'sha256 of hello world') === 'hello world' &&
        pastedTool("curl -X POST 'https://a.io'") === 'curl-converter' &&
        pastedTool('split 10.0.0.0/24 into /26') === 'subnet-splitter' &&
        pastedTool('split this pdf') === undefined &&
        pastedTool('what is curl https') === undefined,
    'text pasted after a request is found without a colon',
);
