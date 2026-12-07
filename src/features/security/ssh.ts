/**
 * SSH key pairs with Web Crypto (the browser's, or Node's on the server), written out by hand in
 * OpenSSH's formats: the public key line (`ssh-ed25519 AAAA… comment`), the private key file
 * (`openssh-key-v1`, unencrypted) and PKCS#8 PEM. The fingerprint is `ssh-keygen -l`'s SHA256 one.
 */

export type SshType = 'ed25519' | 'rsa-3072' | 'rsa-4096' | 'ecdsa-p256';
export const SSH_TYPES: { value: SshType; label: string }[] = [
    { value: 'ed25519', label: 'Ed25519 (recommended)' },
    { value: 'rsa-3072', label: 'RSA 3072' },
    { value: 'rsa-4096', label: 'RSA 4096' },
];
export const KEY_PAIR_TYPES = [
    ...SSH_TYPES,
    { value: 'ecdsa-p256', label: 'ECDSA P-256' },
] as const satisfies readonly { value: SshType; label: string }[];

/** The key material, so the comment and private key format can change without a new key. */
export interface SshKey {
    type: SshType;
    /** The public key blob (what the `.pub` line holds in base64). */
    blob: Uint8Array;
    /** The private key's fields, in openssh-key-v1 order after the key type. */
    secret: Uint8Array[];
    pkcs8: Uint8Array;
    spki: Uint8Array;
    publicJwk: JsonWebKey;
    privateJwk: JsonWebKey;
    /** The two equal check numbers at the start of the private section. */
    check: number;
    /** `SHA256:…`, as ssh-keygen -l shows it. */
    fingerprint: string;
}

const te = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

const concat = (parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
        out.set(p, at);
        at += p.length;
    }
    return out;
};
const u32 = (n: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n);
    return b;
};
/** An SSH "string": its length, then its bytes. */
const str = (b: Uint8Array | string) => {
    const bytes = typeof b === 'string' ? te.encode(b) : b;
    return concat([u32(bytes.length), bytes]);
};
/** An SSH "mpint": a positive big-endian number, with a 0 byte in front if its top bit is set. */
const mpint = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    const n = b.subarray(i);
    return str(n[0] & 0x80 ? concat([new Uint8Array(1), n]) : n);
};

const toBase64 = (b: Uint8Array) => {
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000)
        s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
};
const fromBase64Url = (s: string) =>
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pem = (label: string, b: Uint8Array, width: number) =>
    `-----BEGIN ${label}-----\n${toBase64(b)
        .match(new RegExp(`.{1,${width}}`, 'g'))!
        .join('\n')}\n-----END ${label}-----\n`;

const algName = (t: SshType) =>
    t === 'ed25519' ? 'ssh-ed25519' : t === 'ecdsa-p256' ? 'ecdsa-sha2-nistp256' : 'ssh-rsa';

/** Whether this browser makes Ed25519 keys (current Chrome, Firefox and Safari do). */
export async function ed25519Supported() {
    try {
        await subtle().generateKey({ name: 'Ed25519' }, false, ['sign']);
        return true;
    } catch {
        return false;
    }
}

export async function generateSshKey(type: SshType): Promise<SshKey> {
    let blob: Uint8Array;
    let secret: Uint8Array[];
    let pair: CryptoKeyPair;
    if (type === 'ed25519') {
        try {
            pair = (await subtle().generateKey({ name: 'Ed25519' }, true, [
                'sign',
                'verify',
            ])) as CryptoKeyPair;
        } catch {
            throw new Error(
                'This browser can’t make Ed25519 keys. Update it, or pick RSA 3072 or 4096.',
            );
        }
    } else if (type === 'ecdsa-p256') {
        pair = await subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
            'sign',
            'verify',
        ]);
    } else {
        pair = await subtle().generateKey(
            {
                name: 'RSASSA-PKCS1-v1_5',
                modulusLength: type === 'rsa-4096' ? 4096 : 3072,
                publicExponent: new Uint8Array([1, 0, 1]),
                hash: 'SHA-256',
            },
            true,
            ['sign', 'verify'],
        );
    }
    const [pkcs8Bytes, spki, publicJwk, privateJwk] = await Promise.all([
        subtle().exportKey('pkcs8', pair.privateKey),
        subtle().exportKey('spki', pair.publicKey),
        subtle().exportKey('jwk', pair.publicKey),
        subtle().exportKey('jwk', pair.privateKey),
    ]);
    const pkcs8 = new Uint8Array(pkcs8Bytes);
    if (type === 'ed25519') {
        const pub = fromBase64Url(publicJwk.x!);
        // An Ed25519 PKCS#8 key ends with its 32-byte seed; OpenSSH keeps seed + public key
        const seed = pkcs8.subarray(pkcs8.length - 32);
        blob = concat([str('ssh-ed25519'), str(pub)]);
        secret = [str(pub), str(concat([seed, pub]))];
    } else if (type === 'ecdsa-p256') {
        const point = new Uint8Array(await subtle().exportKey('raw', pair.publicKey));
        const fields = [str('nistp256'), str(point)];
        blob = concat([str(algName(type)), ...fields]);
        secret = [...fields, mpint(fromBase64Url(privateJwk.d!))];
    } else {
        const jwk = privateJwk;
        const [n, e, d, p, q, qi] = [jwk.n, jwk.e, jwk.d, jwk.p, jwk.q, jwk.qi].map((v) =>
            fromBase64Url(v!),
        );
        blob = concat([str('ssh-rsa'), mpint(e), mpint(n)]);
        secret = [mpint(n), mpint(e), mpint(d), mpint(qi), mpint(p), mpint(q)];
    }
    const digest = new Uint8Array(
        await subtle().digest('SHA-256', blob as Uint8Array<ArrayBuffer>),
    );
    return {
        type,
        blob,
        secret,
        pkcs8,
        spki: new Uint8Array(spki),
        publicJwk,
        privateJwk,
        check: globalThis.crypto.getRandomValues(new Uint32Array(1))[0],
        fingerprint: `SHA256:${toBase64(digest).replace(/=+$/, '')}`,
    };
}

/** The `.pub` line: `ssh-ed25519 AAAA… comment`. */
export const publicLine = (k: SshKey, comment: string) =>
    `${algName(k.type)} ${toBase64(k.blob)}${comment.trim() ? ` ${comment.trim()}` : ''}`;

/** The private key file as ssh-keygen writes it without a passphrase (openssh-key-v1). */
export function openSshPrivate(k: SshKey, comment: string) {
    const body = concat([
        u32(k.check),
        u32(k.check),
        str(algName(k.type)),
        ...k.secret,
        str(comment.trim()),
    ]);
    // Padded with 1, 2, 3… to the cipher's block size (8 for "none")
    const pad = Uint8Array.from({ length: (8 - (body.length % 8)) % 8 }, (_, i) => i + 1);
    const file = concat([
        te.encode('openssh-key-v1\0'),
        str('none'),
        str('none'),
        str(''),
        u32(1),
        str(k.blob),
        str(concat([body, pad])),
    ]);
    return pem('OPENSSH PRIVATE KEY', file, 70);
}

/** The private key as PKCS#8 PEM (BEGIN PRIVATE KEY), for tools other than OpenSSH. */
export const pkcs8Pem = (k: SshKey) => pem('PRIVATE KEY', k.pkcs8, 64);
export const spkiPem = (k: SshKey) => pem('PUBLIC KEY', k.spki, 64);

export const typeLabel = (t: SshType) =>
    KEY_PAIR_TYPES.find((x) => x.value === t)!.label.replace(' (recommended)', '');
