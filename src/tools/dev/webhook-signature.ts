import { z } from 'zod';

import { hexOf, type HashName } from '@/lib/hashes';
import { SHELLS, snippet } from '@/lib/http-snippet';
import { countOf } from '@/lib/text-tools';
import {
    bareSignature,
    SIGNATURE_SHAPES,
    WEBHOOK_HEADERS,
    webhookHeaders,
    type WebhookPart as Part,
    type WebhookProvider as Provider,
} from '@/lib/webhook-headers';
import { defineTool, ToolError } from '@/tools/define';
import { hmac } from '@/tools/dev/hash';
import { base64Of, bytesOf, readBase64 } from '@/tools/dev/text-tool';

const PROVIDERS = [
    'Stripe',
    'GitHub',
    'Slack',
    'Shopify',
    'Standard Webhooks',
] as const satisfies readonly Provider[];
type Signed = { time?: string; id?: string };
type Found = Signed & { provider: Provider; hash: HashName; signatures: string[] };

const AUTO = 'From the headers';
const FIVE_MINUTES = 300;
const FORM = /^[^\s=&]+=[^\s&]*(?:&[^\s=&]+=[^\s&]*)*$/;

const SIGNATURE_HEADER: Record<Provider, string> = {
    Stripe: 'Stripe-Signature',
    GitHub: 'X-Hub-Signature-256',
    Slack: 'X-Slack-Signature',
    Shopify: 'X-Shopify-Hmac-Sha256',
    'Standard Webhooks': 'webhook-signature',
};
const TIME_HEADER: Partial<Record<Provider, string>> = {
    Stripe: 't=…',
    Slack: 'X-Slack-Request-Timestamp',
    'Standard Webhooks': 'webhook-timestamp',
};

function readHeaders(source: string, chosen: string): Found {
    const values: Partial<Record<Part, string>> = {};
    let provider = PROVIDERS.find((one) => one === chosen);
    for (const [name, value] of webhookHeaders(source)) {
        const key = name.toLowerCase();
        const known = WEBHOOK_HEADERS[key];
        if (!known || (provider && provider !== known[0])) continue;
        provider = known[0];
        if (key === 'x-hub-signature' && values.signature) continue;
        values[known[1]] = value;
    }
    const bare = bareSignature(source);
    if (!values.signature && bare) {
        provider ??= SIGNATURE_SHAPES.find(([shape]) => shape.test(bare))?.[1];
        values.signature = bare;
    }
    if (!provider)
        throw new ToolError(
            'Whose signature is it?',
            'None of these headers is one this tool knows. Pick the sender in Provider.',
        );
    if (!values.signature)
        throw new ToolError(
            'No signature found',
            `Paste the ${SIGNATURE_HEADER[provider]} header in Request headers.`,
        );
    const { signature, time, id } = values;
    const found = { provider, hash: 'SHA-256' as HashName, time, id };
    if (provider === 'Stripe') {
        const parts = signature.split(',').map((part) => part.trim().split('='));
        const all = (name: string) =>
            parts.filter(([key]) => key === name).map((part) => part.slice(1).join('='));
        return {
            ...found,
            time: all('t')[0],
            signatures: all('v1').length ? all('v1') : [signature],
        };
    }
    if (provider === 'Standard Webhooks') {
        const signatures = signature
            .split(/\s+/)
            .filter((part) => part && !/^v(?!1,)\d+a?,/.test(part))
            .map((part) => part.replace(/^v1,/, ''));
        if (!signatures.length)
            throw new ToolError(
                'This is a public-key signature',
                'It starts with v1a or v2a, which needs the sender’s public key. Only v1 signatures, made with a shared secret, can be checked here.',
            );
        return { ...found, signatures };
    }
    return {
        ...found,
        hash: /^sha1=/i.test(signature) ? 'SHA-1' : 'SHA-256',
        signatures: [signature.replace(/^(?:sha1|sha256|v0)=/i, '')],
    };
}

const startOf = (provider: Provider, { time = '', id = '' }: Signed) =>
    provider === 'Stripe'
        ? `${time}.`
        : provider === 'Slack'
          ? `v0:${time}:`
          : provider === 'Standard Webhooks'
            ? `${id}.${time}.`
            : '';

const decoded = (secret: string) => {
    try {
        return readBase64(secret.trim().replace(/^whsec_/, ''));
    } catch {
        return undefined;
    }
};

function keyOf(provider: Provider, secret: string) {
    if (provider !== 'Standard Webhooks') return bytesOf(secret);
    const key = decoded(secret);
    if (!key)
        throw new ToolError(
            'Not a Standard Webhooks secret',
            'It is Base64, usually after whsec_. Copy the whole secret again.',
        );
    return key;
}

const inBase64 = (provider: Provider) => provider === 'Shopify' || provider === 'Standard Webhooks';

function signatureOf(
    { provider, hash = 'SHA-256', ...signed }: Signed & { provider: Provider; hash?: HashName },
    key: Uint8Array,
    body: string,
) {
    const made = hmac(hash, key, bytesOf(startOf(provider, signed) + body));
    return inBase64(provider) ? base64Of(made) : hexOf(made);
}

const parsed = (body: string): unknown => {
    try {
        return JSON.parse(body);
    } catch {
        return undefined;
    }
};

function otherBodies(body: string): [string, string][] {
    const json = parsed(body);
    const isJson = typeof json === 'object' && json !== null;
    const lines = body.replace(/\r\n/g, '\n');
    return [
        [body.replace(/[\r\n]+$/, ''), 'It matches without the line break at the end of the body'],
        [`${body}\n`, 'It matches with a line break at the end of the body'],
        [lines, 'It matches with plain line breaks (LF) in the body'],
        [lines.replace(/\n/g, '\r\n'), 'It matches with Windows line breaks (CRLF) in the body'],
        [body.trim(), 'It matches without the space around the body'],
        ...(isJson
            ? ([
                  [
                      JSON.stringify(json),
                      'It matches the JSON without spaces: this body was printed again after it was read',
                  ],
                  [
                      JSON.stringify(json, null, 2),
                      'It matches the JSON with an indent of 2: this body was printed again after it was read',
                  ],
              ] as [string, string][])
            : []),
    ];
}

function causeOf(found: Found, secret: string, body: string, isSame: (made: string) => boolean) {
    const { provider } = found;
    const works = (key: Uint8Array, text: string) => isSame(signatureOf(found, key, text));
    const trimmed = secret.trim();
    if (trimmed !== secret && works(keyOf(provider, trimmed), body))
        return 'It matches without the space around the secret';
    const other = provider === 'Standard Webhooks' ? bytesOf(trimmed) : decoded(secret);
    if (other && works(other, body))
        return provider === 'Standard Webhooks'
            ? 'It matches with the secret used as plain text: the sender didn’t decode its Base64'
            : 'It matches with the secret decoded from Base64: the sender may follow Standard Webhooks';
    const key = keyOf(provider, secret);
    return otherBodies(body).find(([text]) => text !== body && works(key, text))?.[1];
}

const timeText = (time: string) => {
    const at = new Date(Number(time) * 1000);
    return Number.isNaN(at.getTime())
        ? time
        : `${at.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
};

const ageNote = (time: string) => {
    const age = Date.now() / 1000 - Number(time);
    if (Math.abs(age) <= FIVE_MINUTES) return [];
    return age > 0
        ? ['⚠ Signed more than 5 minutes ago: a live endpoint would refuse it']
        : ['⚠ Signed in the future: check the clock of the sender'];
};

function check(body: string, secret: string, headers: string, chosen: string) {
    if (!headers.trim())
        throw new ToolError(
            'Headers needed',
            'Paste the signature header, or all the headers of the request, in Request headers.',
        );
    const found = readHeaders(headers, chosen);
    const { provider, hash, signatures, time = '' } = found;
    const timeHeader = TIME_HEADER[provider];
    if (timeHeader && !/^\d+$/.test(time))
        throw new ToolError(
            'The time is missing',
            `${provider} signs the time too. Add ${timeHeader} to Request headers.`,
        );
    if (provider === 'Standard Webhooks' && !found.id)
        throw new ToolError(
            'The message ID is missing',
            'Add the webhook-id header to Request headers.',
        );
    const isSame = (made: string) =>
        signatures.some((one) =>
            inBase64(provider) ? one === made : one.toLowerCase() === made.toLowerCase(),
        );
    const made = signatureOf(found, keyOf(provider, secret), body);
    const matches = isSame(made);
    const cause = matches ? undefined : causeOf(found, secret, body, isSame);
    const rows: [string, string][] = [
        ['Provider', provider],
        ['Algorithm', `HMAC-${hash}`],
        ...(timeHeader ? ([['Time', timeText(time)]] as [string, string][]) : []),
        ['Signed text', `${startOf(provider, found)}{body}`],
        ['Body', countOf(bytesOf(body).length, 'byte')],
        ['Expected', made],
        ...signatures.map((one): [string, string] => ['Received', one]),
    ];
    return [
        matches ? '✓ The signature matches' : '✗ The signature doesn’t match',
        ...(cause ? [`⚠ ${cause}`] : []),
        ...(timeHeader ? ageNote(time) : []),
        '',
        ...rows.map(([name, value]) => `${name.padEnd(13)}${value}`),
        ...(matches || cause
            ? []
            : [
                  '',
                  'What to check',
                  '• The body must be the exact bytes received, before any JSON parsing',
                  '• Each endpoint has its own secret, and test mode has another one',
                  '• The headers must come from this same request',
              ]),
    ].join('\n');
}

type SignSettings = { time: string; id: string; url: string; shell: (typeof SHELLS)[number] };

function sign(body: string, secret: string, chosen: string, settings: SignSettings) {
    const provider = PROVIDERS.find((one) => one === chosen);
    if (!provider)
        throw new ToolError('Pick a sender', 'Choose in Provider whose signature to make.');
    const given = settings.time.trim();
    if (given && !/^\d{1,12}$/.test(given))
        throw new ToolError(
            'Not a Unix time',
            'Write Signed at in seconds, like 1700000000, or leave it empty for now.',
        );
    const time = given || String(Math.floor(Date.now() / 1000));
    const id = settings.id.trim() || 'msg_test';
    const made = signatureOf({ provider, time, id }, keyOf(provider, secret), body);
    const name = SIGNATURE_HEADER[provider];
    const signed: Record<Provider, [string, string][]> = {
        Stripe: [[name, `t=${time},v1=${made}`]],
        GitHub: [[name, `sha256=${made}`]],
        Slack: [
            ['X-Slack-Request-Timestamp', time],
            [name, `v0=${made}`],
        ],
        Shopify: [[name, made]],
        'Standard Webhooks': [
            ['webhook-id', id],
            ['webhook-timestamp', time],
            [name, `v1,${made}`],
        ],
    };
    const headers = signed[provider];
    const type =
        parsed(body) !== undefined
            ? 'application/json'
            : FORM.test(body)
              ? 'application/x-www-form-urlencoded'
              : 'text/plain';
    const url = settings.url.trim() || 'https://example.com/webhook';
    return [
        ...(settings.shell === 'cmd' && body.includes('\r')
            ? ['⚠ cmd can’t send Windows line breaks: pick PowerShell in Shell', '']
            : []),
        ...headers.map(([key, value]) => `${key}: ${value}`),
        '',
        ...snippet(
            'curl',
            { method: 'POST', url, headers: [['Content-Type', type], ...headers], body },
            { shell: settings.shell },
        ),
    ].join('\n');
}

const options = z.object({
    action: z
        .enum(['Check', 'Sign'])
        .default('Check')
        .describe('Check a signature you received, or sign a test request'),
    provider: z
        .enum([AUTO, ...PROVIDERS])
        .default(AUTO)
        .describe('Who sends the webhook; each one signs in its own way'),
    secret: z.string().max(4000).default('').describe('The signing secret of the endpoint'),
    headers: z
        .string()
        .max(20_000)
        .default('')
        .describe('For Check: the signature header, or all headers of the request, one per line'),
    url: z.string().max(4000).default('').describe('For Sign: the address the cURL command calls'),
    time: z
        .string()
        .max(20)
        .default('')
        .describe('For Sign: the time to sign, in Unix seconds; empty means now'),
    id: z.string().max(200).default('').describe('For Sign with Standard Webhooks: the message ID'),
    shell: z.enum(SHELLS).default('bash').describe('For Sign: the shell the command is for'),
});

export const webhookSignatureChecker = defineTool<typeof options, string, string>({
    id: 'webhook-signature-checker',
    description:
        'Check the signature of a webhook from Stripe, GitHub, Slack, Shopify or a Standard Webhooks (Svix) sender, with the likely cause when it doesn’t match, or sign a test request and get its headers and a cURL command.',
    input: 'text',
    output: 'text',
    options,
    run: (body, { action, provider, secret, headers, ...settings }) => {
        if (!secret)
            throw new ToolError('Secret needed', 'Type the signing secret of the endpoint.');
        return action === 'Sign'
            ? sign(body, secret, provider, settings)
            : check(body, secret, headers, provider);
    },
    summary: (result, _options, input) => [
        result.startsWith('✓') ? 'Match' : result.startsWith('✗') ? 'No match' : 'Signed',
        `${countOf(bytesOf(input).length, 'byte')} read as UTF-8`,
    ],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'webhook-signature', slug: 'check' },
    examples: [
        {
            input: 'Hello, World!',
            options: {
                secret: "It's a Secret to Everybody",
                headers:
                    'X-Hub-Signature-256: sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
            },
            result: [
                '✓ The signature matches',
                '',
                'Provider     GitHub',
                'Algorithm    HMAC-SHA-256',
                'Signed text  {body}',
                'Body         13 bytes',
                'Expected     757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
                'Received     757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
            ].join('\n'),
        },
    ],
});
