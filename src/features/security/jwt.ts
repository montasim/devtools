/*
 * JWT: decode, verify and sign JSON Web Tokens with Web Crypto (browser and server alike).
 * HS* take a shared secret; RS*, PS* and ES* a PEM key, a JWK or a JWKS. The page and the REST API
 * share it.
 */

export const JWT_ALGS = [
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
export type JwtAlg = (typeof JWT_ALGS)[number];
export const isJwtAlg = (v: unknown): v is JwtAlg => JWT_ALGS.includes(v as JwtAlg);
export const isHmac = (alg: string) => alg.startsWith('HS');

type Json = Record<string, unknown>;

// ---------- base64url ----------

const utf8 = new TextEncoder();
export function b64url(bytes: Uint8Array | string): string {
    const b = typeof bytes === 'string' ? utf8.encode(bytes) : bytes;
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(text: string): Uint8Array<ArrayBuffer> {
    if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('not base64url');
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const b64urlText = (text: string) =>
    new TextDecoder('utf-8', { fatal: true }).decode(fromB64url(text));

// ---------- Decode ----------

export interface DecodedJwt {
    header: Json;
    payload: Json;
    signature: string;
    /** header.payload: what the signature covers. */
    signed: string;
}

export function decodeJwt(token: string): DecodedJwt {
    const parts = token
        .trim()
        .replace(/^Bearer\s+/i, '')
        .split('.');
    if (parts.length !== 3)
        throw new Error(
            parts.length === 5
                ? 'This is an encrypted token (JWE, 5 parts): it can’t be read without the key.'
                : 'A JWT has three parts separated by dots: header.payload.signature',
        );
    const part = (text: string, name: string) => {
        let value: unknown;
        try {
            value = JSON.parse(b64urlText(text));
        } catch {
            throw new Error(`The ${name} isn’t base64url-encoded JSON.`);
        }
        if (!value || typeof value !== 'object' || Array.isArray(value))
            throw new Error(`The ${name} must be a JSON object.`);
        return value as Json;
    };
    const header = part(parts[0], 'header');
    const payload = part(parts[1], 'payload');
    if (parts[2] && !/^[A-Za-z0-9_-]+$/.test(parts[2]))
        throw new Error('The signature isn’t base64url.');
    return { header, payload, signature: parts[2], signed: `${parts[0]}.${parts[1]}` };
}

export const jwtError = (token: string) => {
    if (!token.trim()) return '';
    try {
        decodeJwt(token);
        return '';
    } catch (e) {
        return (e as Error).message;
    }
};

// ---------- Time claims ----------

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
];
/** "in 3 hours", "2 days ago". */
export function relative(seconds: number) {
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    const [unit, size] = UNITS.find(([, s]) => Math.abs(seconds) >= s) ?? UNITS[5];
    return rtf.format(Math.round(seconds / size), unit);
}

export interface TimeClaim {
    claim: 'exp' | 'nbf' | 'iat';
    name: string;
    seconds: number;
    date: string;
    relative: string;
}

/** exp, nbf and iat as dates, relative to `now` (Unix seconds). */
export function timeClaims(payload: Json, now = Math.floor(Date.now() / 1000)): TimeClaim[] {
    const names = { iat: 'Issued', nbf: 'Not before', exp: 'Expires' } as const;
    return (['iat', 'nbf', 'exp'] as const)
        .filter((c) => typeof payload[c] === 'number' && Number.isFinite(payload[c]))
        .map((claim) => {
            const seconds = payload[claim] as number;
            return {
                claim,
                name: names[claim],
                seconds,
                date: new Date(seconds * 1000).toISOString().replace('.000Z', 'Z'),
                relative: relative(seconds - now),
            };
        });
}

/** Expired, not yet valid, or fine. */
export function jwtStatus(payload: Json, now = Math.floor(Date.now() / 1000)) {
    if (typeof payload.exp === 'number' && payload.exp <= now) return 'expired' as const;
    if (typeof payload.nbf === 'number' && payload.nbf > now) return 'not-yet-valid' as const;
    return 'active' as const;
}

/** What to look out for in a token, in words. */
export function jwtWarnings(d: DecodedJwt, now = Math.floor(Date.now() / 1000)) {
    const out: string[] = [];
    const alg = String(d.header.alg ?? '');
    if (alg.toLowerCase() === 'none' || !d.signature)
        out.push('Unsigned (alg “none”): anyone can change this token. Never accept it.');
    else if (!isJwtAlg(alg)) out.push(`Unknown algorithm “${alg}”.`);
    const status = jwtStatus(d.payload, now);
    if (status === 'expired') out.push('Expired.');
    if (status === 'not-yet-valid') out.push('Not valid yet (nbf is in the future).');
    if (d.payload.exp === undefined) out.push('No expiry (exp): it is valid forever once signed.');
    return out;
}

// ---------- Keys ----------

const HASH = { '256': 'SHA-256', '384': 'SHA-384', '512': 'SHA-512' } as const;
const CURVE = { '256': 'P-256', '384': 'P-384', '512': 'P-521' } as const;

function algParams(alg: JwtAlg) {
    if (alg === 'EdDSA') return { importAs: { name: 'Ed25519' }, use: { name: 'Ed25519' } };
    const bits = alg.slice(2) as keyof typeof HASH;
    const hash = HASH[bits];
    switch (alg.slice(0, 2)) {
        case 'HS':
            return { importAs: { name: 'HMAC', hash }, use: { name: 'HMAC' } };
        case 'RS':
            return {
                importAs: { name: 'RSASSA-PKCS1-v1_5', hash },
                use: { name: 'RSASSA-PKCS1-v1_5' },
            };
        case 'PS':
            return {
                importAs: { name: 'RSA-PSS', hash },
                use: { name: 'RSA-PSS', saltLength: Number(bits) / 8 },
            };
        default:
            return {
                importAs: { name: 'ECDSA', namedCurve: CURVE[bits] },
                use: { name: 'ECDSA', hash },
            };
    }
}

function pemBody(pem: string, kinds: string[]) {
    const m = pem.match(/-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/);
    if (!m) return null;
    if (!kinds.includes(m[1]))
        throw new Error(
            m[1] === 'RSA PRIVATE KEY' || m[1] === 'RSA PUBLIC KEY' || m[1] === 'EC PRIVATE KEY'
                ? `“${m[1]}” (PKCS#1 / SEC1) isn’t supported: convert it to PKCS#8 / SPKI (BEGIN ${kinds[0]}).`
                : `Expected a “${kinds[0]}” PEM, got “${m[1]}”.`,
        );
    const s = atob(m[2].replace(/\s+/g, ''));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** The key to check a token with: a secret (HS*), or a PEM public key, JWK or JWKS. */
async function verifyKey(alg: JwtAlg, key: string, kid?: unknown): Promise<CryptoKey> {
    const { importAs } = algParams(alg);
    if (isHmac(alg))
        return crypto.subtle.importKey('raw', utf8.encode(key), importAs, false, ['verify']);
    const text = key.trim();
    if (text.startsWith('{')) {
        let json: Json;
        try {
            json = JSON.parse(text);
        } catch {
            throw new Error('The key looks like JSON but isn’t valid JSON.');
        }
        const keys = Array.isArray(json.keys) ? (json.keys as Json[]) : [json];
        const kty = alg === 'EdDSA' ? 'OKP' : alg.startsWith('ES') ? 'EC' : 'RSA';
        const jwk =
            keys.find((k) => kid !== undefined && k.kid === kid) ?? keys.find((k) => k.kty === kty);
        if (!jwk) throw new Error(`No ${kty} key${kid ? ` with kid “${kid}”` : ''} in the JWKS.`);
        const { d: _private, ...pub } = jwk;
        return crypto.subtle.importKey(
            'jwk',
            { ...pub, alg: undefined, key_ops: undefined } as JsonWebKey,
            importAs,
            false,
            ['verify'],
        );
    }
    const der = pemBody(text, ['PUBLIC KEY']);
    if (!der) throw new Error('Paste a PEM public key (BEGIN PUBLIC KEY), a JWK or a JWKS.');
    return crypto.subtle.importKey('spki', der, importAs, false, ['verify']);
}

async function signKey(alg: JwtAlg, key: string): Promise<CryptoKey> {
    const { importAs } = algParams(alg);
    if (isHmac(alg))
        return crypto.subtle.importKey('raw', utf8.encode(key), importAs, false, ['sign']);
    const text = key.trim();
    if (text.startsWith('{')) {
        let jwk: Json;
        try {
            jwk = JSON.parse(text);
        } catch {
            throw new Error('The key looks like JSON but isn’t valid JSON.');
        }
        if (!jwk.d)
            throw new Error('This JWK has no private part (d): signing needs the private key.');
        return crypto.subtle.importKey(
            'jwk',
            { ...jwk, alg: undefined, key_ops: undefined } as JsonWebKey,
            importAs,
            false,
            ['sign'],
        );
    }
    const der = pemBody(text, ['PRIVATE KEY']);
    if (!der) throw new Error('Paste a PEM private key (BEGIN PRIVATE KEY) or a private JWK.');
    return crypto.subtle.importKey('pkcs8', der, importAs, false, ['sign']);
}

const failed = (e: unknown, what: string) =>
    new Error(
        e instanceof Error &&
            !/^(DataError|NotSupportedError|SyntaxError)?$/.test(e.name) &&
            e.message
            ? e.message
            : `That ${what} doesn’t fit this algorithm.`,
    );

// ---------- Verify and sign ----------

export interface Verdict {
    valid: boolean;
    alg: string;
    reason: string;
}

export async function verifyJwt(token: string, key: string): Promise<Verdict> {
    const d = decodeJwt(token);
    const alg = String(d.header.alg ?? '');
    if (!isJwtAlg(alg))
        return {
            valid: false,
            alg,
            reason:
                alg.toLowerCase() === 'none'
                    ? 'Unsigned tokens (alg “none”) are never valid.'
                    : `Unknown algorithm “${alg}”.`,
        };
    if (!key.trim())
        throw new Error(isHmac(alg) ? 'Enter the secret.' : 'Enter the public key, JWK or JWKS.');
    let k: CryptoKey;
    try {
        k = await verifyKey(alg, key, d.header.kid);
    } catch (e) {
        throw failed(e, 'key');
    }
    const ok = await crypto.subtle.verify(
        algParams(alg).use,
        k,
        fromB64url(d.signature),
        utf8.encode(d.signed),
    );
    return {
        valid: ok,
        alg,
        reason: ok
            ? 'The signature matches: the token was signed with this key and not changed since.'
            : 'The signature doesn’t match: wrong key, or the token was changed.',
    };
}

export async function signJwt(header: Json, payload: Json, alg: JwtAlg, key: string) {
    if (!key.trim()) throw new Error(isHmac(alg) ? 'Enter the secret.' : 'Enter the private key.');
    let k: CryptoKey;
    try {
        k = await signKey(alg, key);
    } catch (e) {
        throw failed(e, 'key');
    }
    const signed = `${b64url(JSON.stringify({ ...header, alg, typ: header.typ ?? 'JWT' }))}.${b64url(JSON.stringify(payload))}`;
    const sig = new Uint8Array(
        await crypto.subtle.sign(algParams(alg).use, k, utf8.encode(signed)),
    );
    return `${signed}.${b64url(sig)}`;
}

/** A JSON object typed in the Sign editors, or why it isn't one. */
export function jsonObject(text: string, name: string): Json {
    let v: unknown;
    try {
        v = JSON.parse(text);
    } catch (e) {
        throw new Error(`The ${name} isn’t valid JSON: ${(e as Error).message}`);
    }
    if (!v || typeof v !== 'object' || Array.isArray(v))
        throw new Error(`The ${name} must be a JSON object.`);
    return v as Json;
}
