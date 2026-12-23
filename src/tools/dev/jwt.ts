import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';
import { base64urlOf, bytesOf, readBase64, textTool, utf8Text } from '@/tools/dev/text-tool';

const ALGORITHMS = [
    'HS256',
    'HS384',
    'HS512',
    'RS256',
    'RS384',
    'RS512',
    'PS256',
    'PS384',
    'PS512',
    'ES256',
    'ES384',
    'ES512',
    'EdDSA',
] as const;
type Algorithm = (typeof ALGORITHMS)[number];
type Json = Record<string, unknown>;

const CURVES: Record<string, string> = { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' };

function algorithmOf(alg: string) {
    const hash = `SHA-${alg.slice(2)}`;
    if (alg === 'EdDSA') return { make: { name: 'Ed25519' }, use: { name: 'Ed25519' } };
    if (alg.startsWith('HS')) return { make: { name: 'HMAC', hash }, use: { name: 'HMAC' } };
    if (alg.startsWith('RS'))
        return {
            make: { name: 'RSASSA-PKCS1-v1_5', hash },
            use: { name: 'RSASSA-PKCS1-v1_5' },
        };
    if (alg.startsWith('PS'))
        return {
            make: { name: 'RSA-PSS', hash },
            use: { name: 'RSA-PSS', saltLength: Number(alg.slice(2)) / 8 },
        };
    return {
        make: { name: 'ECDSA', namedCurve: CURVES[alg] ?? 'P-256' },
        use: { name: 'ECDSA', hash },
    };
}

const plain = (bytes: Uint8Array) => new Uint8Array(bytes);

async function importKey(alg: string, text: string, use: 'sign' | 'verify', kid?: unknown) {
    const { make } = algorithmOf(alg);
    const key = text.trim();
    const wrong = () =>
        new ToolError(
            'Can’t read the key',
            use === 'sign'
                ? `${alg} signs with a private key: a PEM block that starts “BEGIN PRIVATE KEY” (PKCS #8), or a private JWK.`
                : `${alg} is checked with a public key: a PEM block that starts “BEGIN PUBLIC KEY”, a JWK or a JWKS.`,
        );
    if (alg.startsWith('HS')) {
        if (/-----BEGIN/.test(key))
            throw new ToolError(
                'That is a key pair file',
                `${alg} uses a shared secret, not a PEM key.`,
            );
        return crypto.subtle.importKey('raw', plain(bytesOf(text)), make, false, [use]);
    }
    try {
        if (key.startsWith('{')) {
            const parsed = JSON.parse(key) as Json & { keys?: Json[] };
            const jwk = parsed.keys
                ? (parsed.keys.find((item) => item.kid === kid) ?? parsed.keys[0])
                : parsed;
            const bare = Object.fromEntries(
                Object.entries(jwk ?? {}).filter(
                    ([name]) => !['alg', 'use', 'key_ops'].includes(name),
                ),
            );
            return await crypto.subtle.importKey('jwk', bare as JsonWebKey, make, false, [use]);
        }
        const block = key.match(/-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END/);
        const label = use === 'sign' ? 'PRIVATE KEY' : 'PUBLIC KEY';
        if (block?.[1] !== label) throw wrong();
        return await crypto.subtle.importKey(
            use === 'sign' ? 'pkcs8' : 'spki',
            plain(readBase64(block[2] ?? '')),
            make,
            false,
            [use],
        );
    } catch (error) {
        throw error instanceof ToolError ? error : wrong();
    }
}

export function readToken(source: string) {
    const token = source
        .trim()
        .replace(/^(authorization:\s*)?bearer\s+/i, '')
        .replace(/\s+/g, '');
    const parts = token.split('.');
    if (parts.length === 5)
        throw new ToolError(
            'Encrypted token',
            'This is a JWE (five parts). Its content can only be read with the decryption key.',
        );
    if (parts.length !== 3)
        throw new ToolError(
            'Not a JWT',
            `A token has three parts separated by dots; this has ${parts.length}.`,
        );
    const read = (part: string, name: string) => {
        try {
            const value = JSON.parse(utf8Text(readBase64(part))) as unknown;
            if (typeof value !== 'object' || value === null || Array.isArray(value))
                throw new Error('object');
            return value as Json;
        } catch {
            throw new ToolError('Not a JWT', `The ${name} isn’t Base64URL-encoded JSON.`);
        }
    };
    const [head = '', body = '', signature = ''] = parts;
    return {
        header: read(head, 'header'),
        payload: read(body, 'payload'),
        signature,
        signed: `${head}.${body}`,
    };
}

const CLAIMS: Record<string, string> = { iat: 'Issued', nbf: 'Not before', exp: 'Expires' };

const dateOf = (seconds: number) => {
    const date = new Date(seconds * 1000);
    return Number.isNaN(date.getTime())
        ? 'not a date'
        : date
              .toISOString()
              .replace('T', ' ')
              .replace(/\.\d+Z$/, ' UTC');
};

const statusOf = (payload: Json, now: number) =>
    typeof payload.exp === 'number' && now >= payload.exp
        ? 'Expired'
        : typeof payload.nbf === 'number' && now < payload.nbf
          ? 'Not valid yet'
          : typeof payload.exp === 'number'
            ? 'Not expired'
            : 'No expiry';

async function verified(token: ReturnType<typeof readToken>, key: string) {
    const alg = String(token.header.alg);
    if (alg === 'none') return 'Not signed (alg is none): never trust it';
    if (!(ALGORITHMS as readonly string[]).includes(alg)) return `${alg} can’t be checked here`;
    if (!key) return 'Not checked: add the secret or public key';
    const imported = await importKey(alg, key, 'verify', token.header.kid);
    const signature = token.signature ? readBase64(token.signature) : new Uint8Array();
    return (await crypto.subtle.verify(
        algorithmOf(alg).use,
        imported,
        plain(signature),
        plain(bytesOf(token.signed)),
    ))
        ? 'Valid: signed with this key'
        : 'Invalid: this key didn’t sign it, or it was changed';
}

export const jwtDecoder = textTool({
    id: 'jwt-decoder',
    description:
        'Decode a JSON Web Token’s header and claims, show its dates, and verify the signature with a secret or public key.',
    options: {
        key: z
            .string()
            .default('')
            .describe('The HMAC secret, or a PEM public key, JWK or JWKS, to check the signature'),
        now: z
            .number()
            .optional()
            .describe('The time to check expiry at, in Unix seconds; now when left out'),
    },
    run: async (text, options) => {
        const token = readToken(text);
        const now = options.now ?? Math.floor(Date.now() / 1000);
        const dates = Object.entries(CLAIMS).flatMap(([name, label]) => {
            const value = token.payload[name];
            return typeof value === 'number' ? [`${label.padEnd(10)}  ${dateOf(value)}`] : [];
        });
        return [
            'Header',
            JSON.stringify(token.header, null, 2),
            '',
            'Payload',
            JSON.stringify(token.payload, null, 2),
            '',
            ...dates,
            `${'Status'.padEnd(10)}  ${statusOf(token.payload, now)}`,
            `${'Signature'.padEnd(10)}  ${await verified(token, options.key)}`,
        ].join('\n');
    },
    summary: (result, _options, input) => [
        String(readToken(input).header.alg ?? 'No algorithm'),
        result.match(/^Status\s+(.+)$/m)?.[1] ?? '',
        `Signature ${(result.match(/^Signature\s+([^:(]+)/m)?.[1] ?? '').trim().toLowerCase()}`,
    ],
    varies: true,
    api: ['jwt', 'decode'],
    examples: [
        [
            'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
            { key: 'your-256-bit-secret', now: 1516242622 },
            'Header\n{\n  "alg": "HS256",\n  "typ": "JWT"\n}\n\nPayload\n{\n  "sub": "1234567890",\n  "name": "John Doe",\n  "iat": 1516239022\n}\n\nIssued      2018-01-18 01:30:22 UTC\nStatus      No expiry\nSignature   Valid: signed with this key',
        ],
    ],
});

const spanOf = (seconds: number) => {
    const size = Math.abs(Math.round(seconds));
    const parts = (
        [
            [86_400, 'd'],
            [3600, 'h'],
            [60, 'min'],
            [1, 's'],
        ] as const
    ).reduce<{ left: number; text: string[] }>(
        ({ left, text }, [unit, name]) => ({
            left: left % unit,
            text: left >= unit ? [...text, `${Math.floor(left / unit)} ${name}`] : text,
        }),
        { left: size, text: [] },
    ).text;
    return parts.slice(0, 2).join(' ') || '0 s';
};

const MEANINGS: Record<string, string> = {
    iss: 'Issuer',
    sub: 'Subject',
    aud: 'Audience',
    jti: 'Token ID',
    azp: 'Used by',
    client_id: 'Client',
    scope: 'Scopes',
    scp: 'Scopes',
    roles: 'Roles',
    email: 'Email',
    name: 'Name',
};

const PRIVATE = /pass(?:word|wd)?|secret|private_?key|api_?key|card_?number|ssn|\bcvv\b/i;

function tokenChecks({ header, payload, signature }: ReturnType<typeof readToken>, now: number) {
    const { exp, iat, nbf } = payload;
    const secrets = Object.keys(payload).filter((name) => PRIVATE.test(name));
    return [
        String(header.alg).toLowerCase() === 'none'
            ? 'alg is none: anyone can write this token'
            : '',
        !signature && String(header.alg).toLowerCase() !== 'none' ? 'The signature is missing' : '',
        exp === undefined ? 'It never expires' : '',
        exp !== undefined && typeof exp !== 'number' ? 'exp isn’t a number, so it is ignored' : '',
        typeof exp === 'number' && exp > 1e11
            ? 'exp looks like milliseconds; it should be in seconds'
            : typeof exp === 'number' && typeof iat === 'number' && exp - iat > 86_400 * 30
              ? 'It lasts more than 30 days'
              : '',
        typeof iat === 'number' && iat > now + 60 ? 'It was issued in the future' : '',
        typeof nbf === 'number' && typeof exp === 'number' && nbf >= exp
            ? 'It expires before it starts'
            : '',
        payload.iss === undefined ? 'No issuer (iss), so you can’t tell who made it' : '',
        payload.aud === undefined ? 'No audience (aud), so another service might accept it' : '',
        secrets.length ? `Anyone holding it can read ${secrets.join(', ')}` : '',
    ].filter(Boolean);
}

export const tokenInspector = textTool({
    id: 'token-inspector',
    description:
        'Check a JSON Web Token: whether it has expired, who issued it, who it is for, how long it lasts, and what makes it risky.',
    options: {
        now: z
            .number()
            .optional()
            .describe('The time to check at, in Unix seconds; now when left out'),
    },
    run: (text, options) => {
        const token = readToken(text);
        const { header, payload } = token;
        const now = options.now ?? Math.floor(Date.now() / 1000);
        const line = (label: string, value: unknown) =>
            `${label.padEnd(12)}  ${typeof value === 'string' ? value : Array.isArray(value) && value.every((item) => typeof item === 'string') ? value.join(', ') : JSON.stringify(value)}`;
        const { exp, iat } = payload;
        const known = new Set([...Object.keys(MEANINGS), ...Object.keys(CLAIMS)]);
        const others = Object.entries(payload).filter(([name]) => !known.has(name));
        const checks = tokenChecks(token, now);
        return [
            line('Status', statusOf(payload, now)),
            ...(typeof exp === 'number'
                ? [
                      line(
                          now >= exp ? 'Expired' : 'Time left',
                          `${spanOf(exp - now)}${now >= exp ? ' ago' : ''}`,
                      ),
                  ]
                : []),
            ...(typeof exp === 'number' && typeof iat === 'number' && exp >= iat
                ? [line('Lifetime', spanOf(exp - iat))]
                : []),
            line('Algorithm', header.alg ?? 'Not given'),
            ...(header.kid === undefined ? [] : [line('Key ID', header.kid)]),
            '',
            'Claims',
            ...Object.entries(MEANINGS).flatMap(([name, label]) =>
                payload[name] === undefined ? [] : [line(label, payload[name])],
            ),
            ...Object.entries(CLAIMS).flatMap(([name, label]) =>
                typeof payload[name] === 'number' ? [line(label, dateOf(payload[name]))] : [],
            ),
            ...others.map(([name, value]) => line(name, value)),
            '',
            checks.length ? 'Look out for' : 'Nothing risky found',
            ...checks.map((check) => `• ${check}`),
            '',
            'The signature isn’t checked here.',
        ].join('\n');
    },
    summary: (result) => [
        result.match(/^Status\s+(.+)$/m)?.[1] ?? '',
        countOf(result.match(/^• /gm)?.length ?? 0, 'warning'),
    ],
    varies: true,
    api: ['jwt', 'inspect'],
    examples: [
        [
            'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
            { now: 1516242622 },
            'Status        No expiry\nAlgorithm     HS256\n\nClaims\nSubject       1234567890\nName          John Doe\nIssued        2018-01-18 01:30:22 UTC\n\nLook out for\n• It never expires\n• No issuer (iss), so you can’t tell who made it\n• No audience (aud), so another service might accept it\n\nThe signature isn’t checked here.',
        ],
    ],
});

function jsonObject(text: string, name: string) {
    if (!text.trim()) return {};
    try {
        const value = JSON.parse(text) as unknown;
        if (typeof value === 'object' && value !== null && !Array.isArray(value))
            return value as Json;
    } catch (error) {
        throw new ToolError(
            `${name} isn’t valid JSON`,
            error instanceof Error ? error.message : 'Check the brackets and quotes.',
        );
    }
    throw new ToolError(`${name} isn’t a JSON object`, 'Write it as { "name": "value" }.');
}

const generatorOptions = z.object({
    alg: z.enum(ALGORITHMS).default('HS256').describe('The signing algorithm'),
    payload: z.string().default('').describe('The claims, as a JSON object'),
    key: z
        .string()
        .default('')
        .describe('The secret for HS algorithms; a PKCS #8 PEM or private JWK for the others'),
    header: z.string().default('{}').describe('Extra header fields, as a JSON object'),
    ttl: z
        .number()
        .int()
        .min(0)
        .max(315360000)
        .default(3600)
        .describe('Seconds until it expires; 0 adds no dates'),
    time: z.number().optional().describe('The issue time in Unix seconds; now when left out'),
});

export const jwtGenerator = defineTool<typeof generatorOptions, unknown, string>({
    id: 'jwt-generator',
    description:
        'Sign a JSON Web Token with HS256, RS256, PS256, ES256, EdDSA and their longer variants.',
    input: 'none',
    output: 'text',
    options: generatorOptions,
    run: async (_input, options) => {
        const payload = jsonObject(options.payload, 'Payload');
        const extra = jsonObject(options.header, 'Extra header');
        if (!options.key)
            throw new ToolError(
                'Add a key to sign with',
                options.alg.startsWith('HS')
                    ? 'Type the secret in Secret or private key.'
                    : 'Paste the PKCS #8 private key or private JWK in Secret or private key.',
            );
        const now = options.time ?? Math.floor(Date.now() / 1000);
        const header = { typ: 'JWT', ...extra, alg: options.alg as Algorithm };
        const claims = options.ttl ? { iat: now, exp: now + options.ttl, ...payload } : payload;
        const signed = [header, claims]
            .map((part) => base64urlOf(bytesOf(JSON.stringify(part))))
            .join('.');
        const key = await importKey(options.alg, options.key, 'sign');
        const signature = await crypto.subtle.sign(
            algorithmOf(options.alg).use,
            key,
            plain(bytesOf(signed)),
        );
        return `${signed}.${base64urlOf(new Uint8Array(signature))}`;
    },
    summary: (_result, options) => [
        `Signed with ${options.alg}`,
        options.ttl ? `Expires in ${options.ttl.toLocaleString('en')} s` : 'No expiry added',
    ],
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'secret',
    runsIn: 'page',
    varies: true,
    api: { group: 'jwt', slug: 'sign' },
    examples: [
        {
            input: null,
            options: {
                payload: '{"sub":"1234567890","name":"John Doe","iat":1516239022}',
                key: 'your-256-bit-secret',
                header: '{}',
                ttl: 0,
                time: 0,
            },
            result: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.wrJ__8Q_6BcB2ug9370TBuK5JoAjErqsQtYf7aLcFBk',
        },
    ],
});
