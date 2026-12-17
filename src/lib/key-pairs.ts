import { base64 } from '@/lib/sec-gen';

type Value = string | number | boolean | undefined;
type Values = Record<string, Value>;

export type KeyPair = { lines: string[]; label: string; detail: string };

const s = (v: Value) => String(v ?? '');
const bytes = (buffer: ArrayBuffer | Uint8Array) => [
    ...(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)),
];
const wrap = (text: string) => text.match(/.{1,64}/g) ?? [];
const pem = (label: string, der: ArrayBuffer) => [
    `-----BEGIN ${label}-----`,
    ...wrap(base64(bytes(der))),
    `-----END ${label}-----`,
];

const ALGORITHMS: Record<
    string,
    { params: AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams; name: string }
> = {
    ed25519: { params: { name: 'Ed25519' }, name: 'Ed25519' },
    'ecdsa-p256': { params: { name: 'ECDSA', namedCurve: 'P-256' }, name: 'ECDSA P-256' },
};
const rsa = (bits: number): RsaHashedKeyGenParams => ({
    name: 'RSASSA-PKCS1-v1_5',
    modulusLength: bits,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: 'SHA-256',
});

const sshString = (data: number[]) => [
    (data.length >>> 24) & 255,
    (data.length >>> 16) & 255,
    (data.length >>> 8) & 255,
    data.length & 255,
    ...data,
];
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));
const mpint = (data: number[]) => {
    const trimmed = data.slice(data.findIndex((b) => b !== 0));
    return sshString((trimmed[0] ?? 0) & 0x80 ? [0, ...trimmed] : trimmed);
};
const fromUrl64 = (text: string) =>
    bytes(
        Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
    );

export function sshPublicKey(type: 'ssh-ed25519' | 'ssh-rsa', parts: number[][], comment: string) {
    const blob = [
        ...sshString(ascii(type)),
        ...parts.flatMap((part) => (type === 'ssh-rsa' ? mpint(part) : sshString(part))),
    ];
    return `${type} ${base64(blob)}${comment ? ` ${comment}` : ''}`;
}

async function pair(params: AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams) {
    const usages: KeyUsage[] = ['sign', 'verify'];
    return (await crypto.subtle.generateKey(params, true, usages)) as CryptoKeyPair;
}

export type KeyMaterial = { spki: number[]; ssh?: ['ssh-ed25519' | 'ssh-rsa', number[][]] };

export function keyChoice(id: string, v: Values) {
    if (id === 'key-pair-generator') return s(v.algorithm) || 'ed25519';
    if (id === 'ssh-key-generator') return s(v.type) || 'ed25519';
    if (id === 'rsa-key-generator') return `rsa-${s(v.size) || '2048'}`;
    return '';
}

export async function makeKeyMaterial(choice: string): Promise<KeyMaterial | undefined> {
    const bits = /rsa-(\d+)/.exec(choice)?.[1];
    const params = bits ? rsa(+bits) : ALGORITHMS[choice]?.params;
    if (!params) return undefined;
    const keys = await pair(params);
    const spki = bytes(await crypto.subtle.exportKey('spki', keys.publicKey));
    if (bits) {
        const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
        return { spki, ssh: ['ssh-rsa', [fromUrl64(jwk.e ?? ''), fromUrl64(jwk.n ?? '')]] };
    }
    if (choice === 'ed25519')
        return {
            spki,
            ssh: ['ssh-ed25519', [bytes(await crypto.subtle.exportKey('raw', keys.publicKey))]],
        };
    return { spki };
}

export function formatKeyPair(id: string, v: Values, material?: KeyMaterial): KeyPair {
    const der = material ? new Uint8Array(material.spki).buffer : undefined;
    const spkiPem = der ? pem('PUBLIC KEY', der) : [];
    if (id === 'ssh-key-generator') {
        const type = keyChoice(id, v);
        const comment = s(v.comment).trim();
        const format = s(v.format) || 'openssh';
        return {
            lines:
                format === 'pkcs8'
                    ? spkiPem
                    : material?.ssh
                      ? [sshPublicKey(material.ssh[0], material.ssh[1], comment)]
                      : [],
            label: 'SSH key pair',
            detail: `${type} · ${format === 'pkcs8' ? 'PKCS #8 PEM' : 'OpenSSH format'}${comment ? ` · comment ${comment}` : ' · no comment'}`,
        };
    }
    if (id === 'rsa-key-generator') {
        const format = s(v.format) || 'pem';
        return {
            lines: format === 'pem' ? spkiPem : material ? wrap(base64(material.spki)) : [],
            label: 'RSA key pair',
            detail: `${s(v.size) || '2048'} bits · ${format === 'pem' ? 'PEM' : 'DER as Base64'}`,
        };
    }
    const choice = keyChoice(id, v);
    const name = ALGORITHMS[choice]?.name ?? choice.replace('rsa-', 'RSA ');
    return {
        lines: spkiPem,
        label: `${name} key pair`,
        detail: `${name} · PEM (SPKI and PKCS #8)`,
    };
}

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
    const mac = bytes(await crypto.subtle.sign('HMAC', key, message));
    const offset = (mac[mac.length - 1] ?? 0) & 15;
    const code =
        (((mac[offset] ?? 0) & 0x7f) << 24) |
        ((mac[offset + 1] ?? 0) << 16) |
        ((mac[offset + 2] ?? 0) << 8) |
        (mac[offset + 3] ?? 0);
    return String(code % 10 ** digits).padStart(digits, '0');
}

console.assert(base32Bytes('GEZDGNBV')?.join(',') === '49,50,51,52,53', 'base32 decodes 12345');
console.assert(
    sshPublicKey('ssh-ed25519', [[1, 2]], 'me').startsWith(
        'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAAgEC',
    ),
    'ssh blob',
);
if (typeof crypto !== 'undefined' && crypto.subtle)
    void totp(base32Bytes('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ') ?? [], 59_000, 8, 30, 'SHA1').then(
        (code) => console.assert(code === '94287082', 'RFC 6238 test vector'),
    );
