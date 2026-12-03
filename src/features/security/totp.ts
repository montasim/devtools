/*
 * TOTP (RFC 6238) and HOTP (RFC 4226) with Web Crypto HMAC: the codes authenticator apps show.
 * The page and the REST API share it.
 */

export const TOTP_ALGS = [
    { value: 'SHA1', label: 'SHA-1' },
    { value: 'SHA256', label: 'SHA-256' },
    { value: 'SHA512', label: 'SHA-512' },
] as const;
export type TotpAlg = (typeof TOTP_ALGS)[number]['value'];
const HASH: Record<TotpAlg, string> = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' };

export const TOTP_DIGITS = [6, 8] as const;
export const TOTP_PERIODS = [30, 60] as const;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Base32 (RFC 4648) to bytes; spaces, dashes, padding and case are ignored. */
export function base32Decode(text: string): Uint8Array<ArrayBuffer> {
    const clean = text
        .replace(/[\s-]+/g, '')
        .replace(/=+$/, '')
        .toUpperCase();
    if (!clean) throw new Error('Enter the secret.');
    const bad = clean.match(/[^A-Z2-7]/);
    if (bad) throw new Error(`“${bad[0]}” isn’t a base32 letter: secrets use A–Z and 2–7.`);
    const out: number[] = [];
    let bits = 0;
    let value = 0;
    for (const c of clean) {
        value = (value << 5) | ALPHABET.indexOf(c);
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return Uint8Array.from(out);
}

export function base32Encode(bytes: Uint8Array): string {
    let out = '';
    let bits = 0;
    let value = 0;
    for (const b of bytes) {
        value = (value << 8) | b;
        bits += 8;
        while (bits >= 5) {
            out += ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
    return out;
}

export const secretError = (text: string) => {
    if (!text.trim()) return '';
    try {
        const bytes = base32Decode(text);
        return bytes.length < 10
            ? 'Too short: a secret has at least 16 base32 letters (80 bits).'
            : '';
    } catch (e) {
        return (e as Error).message;
    }
};

/** A new random secret: 20 bytes (160 bits), as authenticator apps expect. */
export const newSecret = (bytes = 20) =>
    base32Encode(crypto.getRandomValues(new Uint8Array(bytes)));

/** The secret grouped in fours, easier to type by hand. */
export const groupSecret = (s: string) => s.replace(/(.{4})(?=.)/g, '$1 ');

/** HOTP: the code for one counter value. */
export async function hotp(
    key: Uint8Array<ArrayBuffer>,
    counter: number,
    digits = 6,
    alg: TotpAlg = 'SHA1',
) {
    const msg = new Uint8Array(8);
    new DataView(msg.buffer).setBigUint64(0, BigInt(counter));
    const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: HASH[alg] }, false, [
        'sign',
    ]);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
    const at = mac[mac.length - 1] & 0x0f;
    const bin = ((mac[at] & 0x7f) << 24) | (mac[at + 1] << 16) | (mac[at + 2] << 8) | mac[at + 3];
    return String(bin % 10 ** digits).padStart(digits, '0');
}

export interface TotpOptions {
    digits: number;
    period: number;
    algorithm: TotpAlg;
}

export interface TotpCodes {
    code: string;
    previous: string;
    next: string;
    /** Seconds until the code changes. */
    remaining: number;
    counter: number;
}

/** The code at `time` (Unix seconds), with the one before and after. */
export async function totpCodes(secret: string, time: number, o: TotpOptions): Promise<TotpCodes> {
    const key = base32Decode(secret);
    const counter = Math.floor(time / o.period);
    const [previous, code, next] = await Promise.all(
        [counter - 1, counter, counter + 1].map((c) => hotp(key, c, o.digits, o.algorithm)),
    );
    return { code, previous, next, remaining: o.period - (Math.floor(time) % o.period), counter };
}

/** The otpauth:// address a QR code carries, for authenticator apps. */
export function otpauthUri(o: TotpOptions & { secret: string; issuer: string; account: string }) {
    const label = encodeURIComponent(o.issuer ? `${o.issuer}:${o.account}` : o.account);
    const q = new URLSearchParams({ secret: o.secret.replace(/\s+/g, '') });
    if (o.issuer) q.set('issuer', o.issuer);
    // Defaults are left out: some apps ignore or mishandle them
    if (o.algorithm !== 'SHA1') q.set('algorithm', o.algorithm);
    if (o.digits !== 6) q.set('digits', String(o.digits));
    if (o.period !== 30) q.set('period', String(o.period));
    return `otpauth://totp/${label}?${q.toString()}`;
}
