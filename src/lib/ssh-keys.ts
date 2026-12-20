import { base64Of, randomBytes } from '@/lib/secure-random';

export const KEY_TYPES = ['ed25519', 'ecdsa-p256', 'rsa-2048', 'rsa-3072', 'rsa-4096'] as const;
export type KeyType = (typeof KEY_TYPES)[number];

export type KeyMaterial = {
    type: KeyType;
    blob: Uint8Array;
    secret: Uint8Array[];
    pkcs8: Uint8Array;
    spki: Uint8Array;
    publicJwk: JsonWebKey;
    privateJwk: JsonWebKey;
    fingerprint: string;
};

const encoder = new TextEncoder();

const concat = (parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
        out.set(part, at);
        at += part.length;
    }
    return out;
};

const u32 = (value: number) => {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value);
    return bytes;
};

const sshString = (data: Uint8Array | string) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    return concat([u32(bytes.length), bytes]);
};

const mpint = (data: Uint8Array) => {
    let start = 0;
    while (start < data.length - 1 && data[start] === 0) start++;
    const trimmed = data.subarray(start);
    return sshString((trimmed[0] ?? 0) & 0x80 ? concat([new Uint8Array(1), trimmed]) : trimmed);
};

const fromBase64Url = (text = '') =>
    Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const pemOf = (label: string, bytes: Uint8Array, width = 64) =>
    `-----BEGIN ${label}-----\n${(base64Of(bytes).match(new RegExp(`.{1,${width}}`, 'g')) ?? []).join('\n')}\n-----END ${label}-----\n`;

export const sshName = (type: KeyType) =>
    type === 'ed25519' ? 'ssh-ed25519' : type === 'ecdsa-p256' ? 'ecdsa-sha2-nistp256' : 'ssh-rsa';

export const keyName = (type: KeyType) =>
    type === 'ed25519' ? 'Ed25519' : type === 'ecdsa-p256' ? 'ECDSA P-256' : `RSA ${type.slice(4)}`;

function paramsOf(type: KeyType): AlgorithmIdentifier | RsaHashedKeyGenParams | EcKeyGenParams {
    if (type === 'ed25519') return { name: 'Ed25519' };
    if (type === 'ecdsa-p256') return { name: 'ECDSA', namedCurve: 'P-256' };
    return {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: Number(type.slice(4)),
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
    };
}

export async function makeKey(type: KeyType): Promise<KeyMaterial> {
    let pair: CryptoKeyPair;
    try {
        pair = (await crypto.subtle.generateKey(paramsOf(type), true, [
            'sign',
            'verify',
        ])) as CryptoKeyPair;
    } catch {
        throw new Error(
            type === 'ed25519'
                ? 'This browser can’t make Ed25519 keys. Update it, or pick ECDSA or RSA.'
                : `This browser can’t make ${keyName(type)} keys.`,
        );
    }
    const [pkcs8, spki, publicJwk, privateJwk] = await Promise.all([
        crypto.subtle.exportKey('pkcs8', pair.privateKey),
        crypto.subtle.exportKey('spki', pair.publicKey),
        crypto.subtle.exportKey('jwk', pair.publicKey),
        crypto.subtle.exportKey('jwk', pair.privateKey),
    ]);
    const pkcs8Bytes = new Uint8Array(pkcs8);
    let blob: Uint8Array;
    let secret: Uint8Array[];
    if (type === 'ed25519') {
        const publicBytes = fromBase64Url(publicJwk.x);
        const seed = fromBase64Url(privateJwk.d);
        blob = concat([sshString('ssh-ed25519'), sshString(publicBytes)]);
        secret = [sshString(publicBytes), sshString(concat([seed, publicBytes]))];
    } else if (type === 'ecdsa-p256') {
        const point = concat([
            new Uint8Array([4]),
            fromBase64Url(publicJwk.x),
            fromBase64Url(publicJwk.y),
        ]);
        const fields = [sshString('nistp256'), sshString(point)];
        blob = concat([sshString(sshName(type)), ...fields]);
        secret = [...fields, mpint(fromBase64Url(privateJwk.d))];
    } else {
        const [n, e, d, p, q, qi] = [
            privateJwk.n,
            privateJwk.e,
            privateJwk.d,
            privateJwk.p,
            privateJwk.q,
            privateJwk.qi,
        ].map(fromBase64Url) as [
            Uint8Array,
            Uint8Array,
            Uint8Array,
            Uint8Array,
            Uint8Array,
            Uint8Array,
        ];
        blob = concat([sshString('ssh-rsa'), mpint(e), mpint(n)]);
        secret = [mpint(n), mpint(e), mpint(d), mpint(qi), mpint(p), mpint(q)];
    }
    const digest = new Uint8Array(
        await crypto.subtle.digest('SHA-256', blob as Uint8Array<ArrayBuffer>),
    );
    return {
        type,
        blob,
        secret,
        pkcs8: pkcs8Bytes,
        spki: new Uint8Array(spki),
        publicJwk,
        privateJwk,
        fingerprint: `SHA256:${base64Of(digest).replace(/=+$/, '')}`,
    };
}

export const sshPublicLine = (key: KeyMaterial, comment: string) =>
    `${sshName(key.type)} ${base64Of(key.blob)}${comment.trim() ? ` ${comment.trim()}` : ''}`;

export function sshPrivateKey(key: KeyMaterial, comment: string) {
    const check = randomBytes(4);
    const body = concat([
        check,
        check,
        sshString(sshName(key.type)),
        ...key.secret,
        sshString(comment.trim()),
    ]);
    const padding = Uint8Array.from({ length: (8 - (body.length % 8)) % 8 }, (_, at) => at + 1);
    const file = concat([
        encoder.encode('openssh-key-v1\0'),
        sshString('none'),
        sshString('none'),
        sshString(''),
        u32(1),
        sshString(key.blob),
        sshString(concat([body, padding])),
    ]);
    return pemOf('OPENSSH PRIVATE KEY', file, 70);
}

export async function spkiFingerprint(key: KeyMaterial) {
    const digest = new Uint8Array(
        await crypto.subtle.digest('SHA-256', key.spki as Uint8Array<ArrayBuffer>),
    );
    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join(':');
}

console.assert(
    pemOf('X', new Uint8Array(100), 64)
        .split('\n')
        .map((line) => line.length)
        .join() === '17,64,64,8,15,0' &&
        mpint(new Uint8Array([0, 0, 0x80])).join() === '0,0,0,2,0,128' &&
        mpint(new Uint8Array([0, 0x7f])).join() === '0,0,0,1,127',
    'PEM wraps at 64 and mpints drop leading zeros but keep the sign byte',
);
