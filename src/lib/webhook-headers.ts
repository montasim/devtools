export type WebhookProvider = 'Stripe' | 'GitHub' | 'Slack' | 'Shopify' | 'Standard Webhooks';
export type WebhookPart = 'signature' | 'time' | 'id';

const TOOL = 'webhook-signature-checker';

export const WEBHOOK_HEADERS: Record<string, [WebhookProvider, WebhookPart]> = {
    'stripe-signature': ['Stripe', 'signature'],
    'x-hub-signature-256': ['GitHub', 'signature'],
    'x-hub-signature': ['GitHub', 'signature'],
    'x-slack-signature': ['Slack', 'signature'],
    'x-slack-request-timestamp': ['Slack', 'time'],
    'x-shopify-hmac-sha256': ['Shopify', 'signature'],
    'webhook-signature': ['Standard Webhooks', 'signature'],
    'webhook-timestamp': ['Standard Webhooks', 'time'],
    'webhook-id': ['Standard Webhooks', 'id'],
    'svix-signature': ['Standard Webhooks', 'signature'],
    'svix-timestamp': ['Standard Webhooks', 'time'],
    'svix-id': ['Standard Webhooks', 'id'],
};

export const SIGNATURE_SHAPES: [RegExp, WebhookProvider | undefined][] = [
    [/^t=\d+,/, 'Stripe'],
    [/^sha(?:1|256)=/i, 'GitHub'],
    [/^v0=/, 'Slack'],
    [/^v\d+a?,/, 'Standard Webhooks'],
    [/^[A-Za-z0-9+/]{43}=$/, 'Shopify'],
    [/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i, undefined],
];

const CURL_HEADER =
    /(?:^|\s)(?:-H|--header)[\s=]*(?:'([^']*)'|\^"((?:[^^]|\^[^"])*)\^"|"((?:\\.|[^"\\])*)")/g;
const OBJECT_ENTRY = /(['"]?)([\w-]+)\1\s*:\s*(['"`])(.*?)\3/g;

const entriesOf = (value: unknown): [string, string][] =>
    Object.entries((value ?? {}) as Record<string, unknown>).map(([name, one]) => [
        name,
        String(one),
    ]);

const fromObject = (source: string): [string, string][] => {
    if (!source.trim().startsWith('{')) return [];
    try {
        const read = JSON.parse(source) as Record<string, unknown>;
        return entriesOf(typeof read.headers === 'object' && read.headers ? read.headers : read);
    } catch {
        return [...source.matchAll(OBJECT_ENTRY)].map(([, , name = '', , value = '']) => [
            name,
            value,
        ]);
    }
};

const fromLine = (line: string): [string, string][] => {
    const quoted = [...line.matchAll(CURL_HEADER)].map(
        ([, single, caret, double = '']) =>
            single ?? caret?.replace(/\^(.)/g, '$1') ?? double.replace(/\\(.)/g, '$1'),
    );
    return (quoted.length ? quoted : [line.replace(/^[\s<>*]*(?:-H\s*)?\^?['"]?/, '')]).flatMap(
        (text) => {
            const at = text.indexOf(':');
            const value = text.slice(at + 1).trim();
            const isListed = /^['"]/.test(value);
            const plain = value
                .replace(isListed ? /['"]?,?\s*$/ : /\^?['"]?\s*[\\^`]?$/, '')
                .replace(/^['"]/, '');
            return at > 0
                ? [[text.slice(0, at).trim().replace(/['"]$/, ''), quoted.length ? value : plain]]
                : [];
        },
    );
};

export function webhookHeaders(source: string): [string, string][] {
    const entries = fromObject(source);
    return entries.length ? entries : source.split('\n').flatMap(fromLine);
}

const isBareSignature = (text: string) => SIGNATURE_SHAPES.some(([shape]) => shape.test(text));

export function bareSignature(source: string) {
    const text = source.trim();
    return !text.includes('\n') && isBareSignature(text) ? text : undefined;
}

export const signatureHeaders = (source: string) =>
    bareSignature(source) ??
    webhookHeaders(source)
        .filter(([name]) => name.toLowerCase() in WEBHOOK_HEADERS)
        .map(([name, value]) => `${name}: ${value}`)
        .join('\n');

export const otherHeaders = (toolId: string, values: Record<string, unknown>) =>
    toolId === TOOL && typeof values.headers === 'string' && !bareSignature(values.headers)
        ? webhookHeaders(values.headers).filter(
              ([name]) => !(name.toLowerCase() in WEBHOOK_HEADERS),
          )
        : [];

export const withoutOtherHeaders = <T extends Record<string, unknown>>(
    toolId: string,
    values: T,
) =>
    toolId === TOOL && typeof values.headers === 'string'
        ? { ...values, headers: signatureHeaders(values.headers) }
        : values;

export const withTypedHeaders = <T extends Record<string, unknown>>(
    toolId: string,
    stored: T,
    typed: T | undefined,
) =>
    typed && withoutOtherHeaders(toolId, typed).headers === stored.headers
        ? { ...stored, headers: typed.headers }
        : stored;

console.assert(
    signatureHeaders(
        "-H 'Authorization: Bearer x' -H 'Stripe-Signature: t=1,v1=a' \\\nCookie: a=b\nwebhook-id: m ^",
    ) === 'Stripe-Signature: t=1,v1=a\nwebhook-id: m' &&
        signatureHeaders('{"x-hub-signature-256":"sha256=ab","cookie":"c"}') ===
            'x-hub-signature-256: sha256=ab' &&
        signatureHeaders('Bearer abc') === '',
    'only the signature headers are kept, however they were copied',
);
