import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { fetchPage, headerOf, type NetResponse } from '@/tools/dev-net/caller';
import {
    addressFrom,
    msText,
    NET_DOWNLOADS,
    reportSummary,
    reportText,
    urlFrom,
    type NetReport,
} from '@/tools/dev-net/report';

const corsOptions = z.object({
    url: z.string().default('').describe('The address a page wants to call'),
    origin: z
        .string()
        .default('')
        .describe('The origin of the page that calls it, such as https://app.example.com'),
    method: z
        .enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'])
        .default('GET')
        .describe('The method the page uses'),
    headers: z
        .string()
        .default('')
        .describe('Names of the headers the page sends, separated by commas or lines'),
    credentials: z.boolean().default(false).describe('The page sends cookies or other credentials'),
});

type CorsQuestion = {
    origin: string;
    method: string;
    headers: string[];
    credentials: boolean;
};

const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SIMPLE_HEADERS = ['accept', 'accept-language', 'content-language'];
const SIMPLE_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];

function headerNames(text: string) {
    const names = text
        .split(/[,\n]/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const [name = '', ...value] = part.split(':');
            return { name: name.trim().toLowerCase(), value: value.join(':').trim().toLowerCase() };
        });
    const bad = names.find(({ name }) => !/^[!#$%&'*+.^_`|~\w-]+$/.test(name));
    if (bad)
        throw new ToolError(
            'Not a header name',
            `“${bad.name.slice(0, 60)}” can’t be a header. List names such as Authorization, X-Api-Key.`,
        );
    return [
        ...new Set(
            names
                .filter(
                    ({ name, value }) =>
                        !SIMPLE_HEADERS.includes(name) &&
                        !(
                            name === 'content-type' &&
                            SIMPLE_TYPES.includes(value.split(';')[0]?.trim() ?? '')
                        ),
                )
                .map(({ name }) => name),
        ),
    ].sort();
}

const listOf = (value: string) =>
    value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);

type Answer = { status: number; headers: NetResponse['headers']; time: number };
type Check = { label: string; ok: boolean; detail: string; fix?: [string, string] };

const okStatus = (status: number) => status >= 200 && status < 300;

function originChecks(answer: Answer, ask: CorsQuestion, on: string): Check[] {
    const allow = headerOf(answer.headers, 'access-control-allow-origin');
    const star = allow === '*';
    const ok = star ? !ask.credentials : allow === ask.origin;
    const several = answer.headers.filter(
        ([name]) => name.toLowerCase() === 'access-control-allow-origin',
    ).length;
    return [
        {
            label: `Origin (${on})`,
            ok,
            detail: !allow
                ? 'No Access-Control-Allow-Origin in the answer'
                : several > 1 || allow.includes(',')
                  ? `Sent more than once: ${allow}. Browsers accept one value`
                  : star && ask.credentials
                    ? '* doesn’t count when credentials are sent'
                    : `Access-Control-Allow-Origin: ${allow}`,
            ...(ok ? {} : { fix: ['Access-Control-Allow-Origin', ask.origin] }),
        },
        ...(ask.credentials
            ? [
                  {
                      label: `Credentials (${on})`,
                      ok: headerOf(answer.headers, 'access-control-allow-credentials') === 'true',
                      detail: `Access-Control-Allow-Credentials: ${headerOf(answer.headers, 'access-control-allow-credentials') || 'not sent'}`,
                      ...(headerOf(answer.headers, 'access-control-allow-credentials') === 'true'
                          ? {}
                          : {
                                fix: ['Access-Control-Allow-Credentials', 'true'] as [
                                    string,
                                    string,
                                ],
                            }),
                  },
              ]
            : []),
    ];
}

export function preflightChecks(answer: Answer, ask: CorsQuestion): Check[] {
    const methods = listOf(headerOf(answer.headers, 'access-control-allow-methods'));
    const allowed = listOf(headerOf(answer.headers, 'access-control-allow-headers')).map((name) =>
        name.toLowerCase(),
    );
    const methodOk =
        SIMPLE_METHODS.includes(ask.method) ||
        methods.includes(ask.method) ||
        (methods.includes('*') && !ask.credentials);
    const missing = ask.headers.filter(
        (name) =>
            !allowed.includes(name) &&
            !(allowed.includes('*') && !ask.credentials && name !== 'authorization'),
    );
    return [
        {
            label: 'Preflight answered',
            ok: okStatus(answer.status),
            detail: `OPTIONS returned ${answer.status} in ${msText(answer.time)}`,
            ...(okStatus(answer.status) ? {} : { fix: ['OPTIONS', 'answer with 204'] }),
        },
        ...originChecks(answer, ask, 'preflight'),
        {
            label: 'Method',
            ok: methodOk,
            detail: methods.length
                ? `Access-Control-Allow-Methods: ${methods.join(', ')}`
                : methodOk
                  ? `${ask.method} is always allowed`
                  : 'No Access-Control-Allow-Methods in the answer',
            ...(methodOk ? {} : { fix: ['Access-Control-Allow-Methods', `add ${ask.method}`] }),
        },
        ...(ask.headers.length
            ? [
                  {
                      label: 'Headers',
                      ok: !missing.length,
                      detail: missing.length
                          ? `Not allowed: ${missing.join(', ')}`
                          : `Allowed: ${ask.headers.join(', ')}`,
                      ...(missing.length
                          ? {
                                fix: [
                                    'Access-Control-Allow-Headers',
                                    `add ${missing.join(', ')}`,
                                ] as [string, string],
                            }
                          : {}),
                  },
              ]
            : []),
    ];
}

type CorsData = CorsQuestion & {
    url: string;
    allowed: boolean;
    preflighted: boolean;
    checks: Check[];
};

export const corsTool = defineTool<typeof corsOptions, unknown, NetReport<CorsData>>({
    id: 'cors-checker',
    description:
        'Ask an address the way a browser would (preflight, then request) and say whether a page on your origin may read the answer, and what to fix.',
    input: 'none',
    output: 'json',
    options: corsOptions,
    run: async (input, options, { signal, stage }) => {
        const url = urlFrom(addressFrom(options.url, input, 'address to call'));
        if (!options.origin.trim())
            throw new ToolError(
                'No origin',
                'Type the origin of the page that makes the call, such as https://app.example.com.',
            );
        const origin = urlFrom(
            /^(?:localhost|127\.)/i.test(options.origin.trim())
                ? `http://${options.origin.trim()}`
                : options.origin.trim(),
        ).origin;
        const ask: CorsQuestion = {
            origin,
            method: options.method,
            headers: headerNames(options.headers),
            credentials: options.credentials,
        };
        const same = url.origin === origin;
        const preflighted = !SIMPLE_METHODS.includes(ask.method) || ask.headers.length > 0;
        const readsOnly = ask.method === 'GET' || ask.method === 'HEAD';
        const answerOf = (page: NetResponse): Answer => ({
            status: page.status,
            headers: page.headers,
            time: page.timing.total,
        });
        const checks: Check[] = [];
        if (preflighted || !readsOnly) {
            stage?.('Sending the preflight');
            const answer = answerOf(
                await fetchPage(url.href, signal, {
                    method: 'OPTIONS',
                    follow: false,
                    headers: [
                        ['Origin', origin],
                        ['Access-Control-Request-Method', ask.method],
                        ...(ask.headers.length
                            ? [
                                  ['Access-Control-Request-Headers', ask.headers.join(',')] as [
                                      string,
                                      string,
                                  ],
                              ]
                            : []),
                    ],
                }),
            );
            checks.push(
                ...(preflighted
                    ? preflightChecks(answer, ask)
                    : originChecks(answer, ask, 'asked with OPTIONS')),
            );
        }
        if (readsOnly) {
            stage?.(`Sending the ${ask.method}`);
            checks.push(
                ...originChecks(
                    answerOf(
                        await fetchPage(url.href, signal, {
                            method: ask.method,
                            headers: [['Origin', origin]],
                        }),
                    ),
                    ask,
                    ask.method,
                ),
            );
        }
        const failed = checks.filter((check) => !check.ok);
        const fixes = failed.flatMap((check) => (check.fix ? [check.fix] : []));
        const unique = fixes.filter(
            ([name], at) => fixes.findIndex(([other]) => other === name) === at,
        );
        const allowed = same || !failed.length;
        return {
            tone: allowed ? 'success' : 'danger',
            verdict: allowed ? 'Allowed' : `Blocked · ${countOf(unique.length, 'problem')}`,
            note: same
                ? `${origin} is the same origin, so CORS doesn’t apply`
                : `${ask.method} ${url.host}${url.pathname} from ${origin}`,
            columns: ['Check', 'Result', 'Why'],
            rows: [
                ...(preflighted
                    ? []
                    : [
                          [
                              'Preflight',
                              'Not needed',
                              `A ${ask.method} with simple headers goes straight through`,
                          ],
                      ]),
                ...checks.map((check) => [check.label, check.ok ? '✓' : '✗', check.detail]),
                ...(readsOnly
                    ? []
                    : [
                          [
                              `${ask.method} itself`,
                              'Not sent',
                              'It could change data, so only OPTIONS was sent. Its own answer needs Access-Control-Allow-Origin too',
                          ],
                      ]),
            ],
            factsTitle: 'Fix on the server',
            facts: same || !unique.length ? [['Server', 'No changes needed']] : unique,
            data: { ...ask, url: url.href, allowed, preflighted, checks },
        };
    },
    summary: reportSummary,
    downloads: NET_DOWNLOADS,
    emailText: reportText,
    effects: 'network',
    runsIn: 'page',
    varies: true,
    api: { group: 'cors', slug: 'check' },
    examples: [],
});

const failing = (headers: [string, string][], ask: Partial<CorsQuestion>) =>
    preflightChecks(
        { status: 204, headers, time: 1 },
        { origin: 'https://a.dev', method: 'PUT', headers: [], credentials: false, ...ask },
    )
        .filter((check) => !check.ok)
        .map((check) => check.label)
        .join();
const star: [string, string][] = ['Origin', 'Methods', 'Headers'].map((name) => [
    `access-control-allow-${name}`,
    '*',
]);
console.assert(
    failing(star, { headers: ['x-a'] }) === '' &&
        failing(star, { headers: ['authorization'] }) === 'Headers' &&
        failing(star, { credentials: true }) ===
            'Origin (preflight),Credentials (preflight),Method',
    '* never covers Authorization or requests with credentials',
);
