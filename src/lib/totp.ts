const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Bytes(secret: string) {
    const clean = secret.toUpperCase().replace(/[\s=-]/g, '');
    if (!clean || [...clean].some((c) => !BASE32.includes(c))) return undefined;
    const bits = [...clean].map((c) => BASE32.indexOf(c).toString(2).padStart(5, '0')).join('');
    return Array.from({ length: Math.floor(bits.length / 8) }, (_, i) =>
        parseInt(bits.slice(i * 8, i * 8 + 8), 2),
    );
}

export async function totp(
    secret: number[],
    at: number,
    digits: number,
    period: number,
    algorithm: string,
) {
    const counter = Math.floor(at / 1000 / period);
    const message = new Uint8Array(8);
    for (let i = 0; i < 8; i++) message[7 - i] = Math.floor(counter / 2 ** (8 * i)) % 256;
    const hash = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }[algorithm] ?? 'SHA-1';
    const key = await crypto.subtle.importKey(
        'raw',
        new Uint8Array(secret),
        { name: 'HMAC', hash },
        false,
        ['sign'],
    );
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
    const offset = (mac[mac.length - 1] ?? 0) & 15;
    const code =
        (((mac[offset] ?? 0) & 0x7f) << 24) |
        ((mac[offset + 1] ?? 0) << 16) |
        ((mac[offset + 2] ?? 0) << 8) |
        (mac[offset + 3] ?? 0);
    return String(code % 10 ** digits).padStart(digits, '0');
}

console.assert(base32Bytes('GEZDGNBV')?.join(',') === '49,50,51,52,53', 'base32 decodes 12345');
if (typeof crypto !== 'undefined' && crypto.subtle)
    void totp(base32Bytes('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ') ?? [], 59_000, 8, 30, 'SHA1').then(
        (code) => console.assert(code === '94287082', 'RFC 6238 test vector'),
    );
