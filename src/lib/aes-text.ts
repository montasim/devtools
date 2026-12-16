export const AES_ROUNDS = 600000;
export const OPENSSL_ROUNDS = 10000;

export const CIPHER_NAMES: Record<string, string> = {
    gcm: 'AES-256-GCM',
    cbc: 'AES-256-CBC',
    ctr: 'AES-256-CTR',
    openssl: 'OpenSSL AES-256-CBC',
};

const MODES = ['gcm', 'cbc', 'ctr'];
const SALTED = 'Salted__';
const encoder = new TextEncoder();

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) =>
    Uint8Array.from(atob(text.replace(/\s+/g, '')), (char) => char.charCodeAt(0));
const join = (...parts: Uint8Array[]) => {
    const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
        all.set(part, at);
        at += part.length;
    }
    return all;
};

async function derive(
    password: string,
    salt: Uint8Array<ArrayBuffer>,
    rounds: number,
    bytes: number,
) {
    const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
        'deriveBits',
    ]);
    return new Uint8Array(
        await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
            base,
            bytes * 8,
        ),
    );
}

const algorithm = (mode: string, iv: Uint8Array<ArrayBuffer>) =>
    mode === 'gcm'
        ? { name: 'AES-GCM', iv }
        : mode === 'ctr'
          ? { name: 'AES-CTR', counter: iv, length: 64 }
          : { name: 'AES-CBC', iv };

const keyOf = (raw: Uint8Array<ArrayBuffer>, mode: string, use: KeyUsage) =>
    crypto.subtle.importKey(
        'raw',
        raw,
        mode === 'gcm' ? 'AES-GCM' : mode === 'ctr' ? 'AES-CTR' : 'AES-CBC',
        false,
        [use],
    );

export function sealedLength(plain: string, cipher: string) {
    const size = encoder.encode(plain).length;
    if (cipher === 'openssl') return 16 + (Math.floor(size / 16) + 1) * 16;
    if (cipher === 'cbc') return 1 + 16 + 16 + (Math.floor(size / 16) + 1) * 16;
    if (cipher === 'ctr') return 1 + 16 + 16 + size;
    return 1 + 16 + 12 + size + 16;
}

export function sealedCipher(sealed: string) {
    try {
        const bytes = fromBase64(sealed);
        if (String.fromCharCode(...bytes.slice(0, 8)) === SALTED) return 'openssl';
        return MODES[(bytes[0] ?? 0) - 1];
    } catch {
        return undefined;
    }
}

export async function encryptText(plain: string, password: string, cipher: string) {
    if (cipher === 'openssl') {
        const salt = crypto.getRandomValues(new Uint8Array(8));
        const derived = await derive(password, salt, OPENSSL_ROUNDS, 48);
        const iv = derived.slice(32);
        const key = await keyOf(derived.slice(0, 32), 'cbc', 'encrypt');
        const sealed = await crypto.subtle.encrypt(
            algorithm('cbc', iv),
            key,
            encoder.encode(plain),
        );
        return toBase64(join(encoder.encode(SALTED), salt, new Uint8Array(sealed)));
    }
    const mode = MODES.includes(cipher) ? cipher : 'gcm';
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(mode === 'gcm' ? 12 : 16));
    const key = await keyOf(await derive(password, salt, AES_ROUNDS, 32), mode, 'encrypt');
    const sealed = await crypto.subtle.encrypt(algorithm(mode, iv), key, encoder.encode(plain));
    return toBase64(
        join(new Uint8Array([MODES.indexOf(mode) + 1]), salt, iv, new Uint8Array(sealed)),
    );
}

export async function decryptText(sealed: string, password: string) {
    const bytes = fromBase64(sealed);
    const cipher = sealedCipher(sealed);
    if (!cipher) throw new Error('Not text encrypted by this tool');
    if (cipher === 'openssl') {
        const derived = await derive(password, bytes.slice(8, 16), OPENSSL_ROUNDS, 48);
        const key = await keyOf(derived.slice(0, 32), 'cbc', 'decrypt');
        const plain = await crypto.subtle.decrypt(
            algorithm('cbc', derived.slice(32)),
            key,
            bytes.slice(16),
        );
        return new TextDecoder().decode(plain);
    }
    const ivSize = cipher === 'gcm' ? 12 : 16;
    const salt = bytes.slice(1, 17);
    const iv = bytes.slice(17, 17 + ivSize);
    const key = await keyOf(await derive(password, salt, AES_ROUNDS, 32), cipher, 'decrypt');
    const plain = await crypto.subtle.decrypt(algorithm(cipher, iv), key, bytes.slice(17 + ivSize));
    return new TextDecoder('utf-8', { fatal: true }).decode(plain);
}

console.assert(sealedLength('abc', 'gcm') === 48, 'gcm length is header, salt, iv, text and tag');
console.assert(
    sealedCipher(toBase64(encoder.encode('Salted__12345678'))) === 'openssl',
    'openssl header',
);
console.assert(sealedCipher(toBase64(new Uint8Array([2, 0]))) === 'cbc', 'mode byte');
