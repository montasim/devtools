export type AesMode = 'gcm' | 'cbc' | 'ctr';
export type AesFormat = AesMode | 'openssl';
export const AES_FORMATS: AesFormat[] = ['gcm', 'cbc', 'ctr', 'openssl'];
export const AES_FORMAT_NAMES: Record<AesFormat, string> = {
    gcm: 'AES-GCM',
    cbc: 'AES-CBC',
    ctr: 'AES-CTR',
    openssl: 'OpenSSL (AES-256-CBC)',
};
const VERSION = 1;
const SIGNED = 2;
const TAG = 32;
const ITERATIONS = 600000;
const OPENSSL_ITERATIONS = 10000;
const MODES: AesMode[] = ['gcm', 'cbc', 'ctr'];
const WEB_NAME = { gcm: 'AES-GCM', cbc: 'AES-CBC', ctr: 'AES-CTR' } as const;
const SALTED = [0x53, 0x61, 0x6c, 0x74, 0x65, 0x64, 0x5f, 0x5f];
export const WRONG = 'Wrong password or damaged text';
const subtle = () => globalThis.crypto.subtle;
const random = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
function toBase64(b: Uint8Array): string {
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000)
        s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
}
function fromBase64(text: string): Uint8Array<ArrayBuffer> {
    const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!clean || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean))
        throw new Error('This isn’t encrypted text: it should be base64');
    try {
        return Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
    } catch {
        throw new Error('This isn’t encrypted text: it should be base64');
    }
}
export function parseKey(text: string): Uint8Array {
    const t = text.trim();
    let bytes: Uint8Array | null = null;
    if (/^[0-9a-f]+$/i.test(t) && t.length % 2 === 0)
        bytes = Uint8Array.from(t.match(/../g) ?? [], (h) => parseInt(h, 16));
    else
        try {
            bytes = fromBase64(t);
        } catch {
            bytes = null;
        }
    if (!bytes || ![16, 24, 32].includes(bytes.length))
        throw new Error(
            'A key is 16, 24 or 32 bytes: 32, 48 or 64 hex characters, or the same in base64',
        );
    return bytes;
}
const concat = (...parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
        out.set(p, at);
        at += p.length;
    }
    return out;
};
async function pbkdf2(password: string, salt: Uint8Array, iterations: number, bits: number) {
    const base = await subtle().importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
    );
    return new Uint8Array(
        await subtle().deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: salt as Uint8Array<ArrayBuffer>, iterations },
            base,
            bits,
        ),
    );
}
const aesKey = (raw: Uint8Array, mode: AesMode) =>
    subtle().importKey('raw', raw as Uint8Array<ArrayBuffer>, WEB_NAME[mode], false, [
        'encrypt',
        'decrypt',
    ]);
const params = (mode: AesMode, iv: Uint8Array) =>
    mode === 'ctr'
        ? { name: 'AES-CTR', counter: iv as Uint8Array<ArrayBuffer>, length: 64 }
        : { name: WEB_NAME[mode], iv: iv as Uint8Array<ArrayBuffer> };
async function tagOf(raw: Uint8Array, data: Uint8Array) {
    const material = await subtle().digest('SHA-256', concat(raw, new TextEncoder().encode('mac')));
    const key = await subtle().importKey(
        'raw',
        material,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    return new Uint8Array(await subtle().sign('HMAC', key, data as Uint8Array<ArrayBuffer>));
}
const sameBytes = (a: Uint8Array, b: Uint8Array) =>
    a.length === b.length && a.reduce((diff, value, at) => diff | (value ^ (b[at] ?? 0)), 0) === 0;
const wrap64 = (s: string) => s.match(/.{1,64}/g)?.join('\n') ?? '';
export interface EncryptOptions {
    format: AesFormat;
    useKey?: boolean;
}
export async function encryptText(text: string, secret: string, o: EncryptOptions) {
    if (!secret) throw new Error(o.useKey ? 'Enter the key' : 'Enter a password');
    const plain = new TextEncoder().encode(text);
    if (o.format === 'openssl') {
        if (o.useKey) throw new Error('OpenSSL format works with a password, not a raw key');
        const salt = random(8);
        const kiv = await pbkdf2(secret, salt, OPENSSL_ITERATIONS, 384);
        const key = await aesKey(kiv.subarray(0, 32), 'cbc');
        const ct = await subtle().encrypt(params('cbc', kiv.subarray(32)), key, plain);
        return wrap64(toBase64(concat(Uint8Array.from(SALTED), salt, new Uint8Array(ct))));
    }
    const mode = o.format;
    const salt = o.useKey ? new Uint8Array(0) : random(16);
    const raw = o.useKey ? parseKey(secret) : await pbkdf2(secret, salt, ITERATIONS, 256);
    const iv = random(mode === 'gcm' ? 12 : 16);
    if (mode === 'ctr') iv.fill(0, 8);
    const ct = await subtle().encrypt(params(mode, iv), await aesKey(raw, mode), plain);
    const head = Uint8Array.of(
        mode === 'ctr' ? SIGNED : VERSION,
        MODES.indexOf(mode),
        o.useKey ? 1 : 0,
    );
    const body = concat(head, salt, iv, new Uint8Array(ct));
    return toBase64(mode === 'ctr' ? concat(body, await tagOf(raw, body)) : body);
}
export interface Decrypted {
    text: string;
    format: AesFormat;
    usedKey: boolean;
}
export function inspectCipher(input: string): {
    format: AesFormat;
    usedKey: boolean;
} {
    const b = fromBase64(input);
    if (b.length >= 16 && SALTED.every((v, i) => b[i] === v))
        return { format: 'openssl', usedKey: false };
    if ((b[0] !== VERSION && b[0] !== SIGNED) || (b[1] ?? 9) > 2 || (b[2] ?? 9) > 1)
        throw new Error(
            'This isn’t text this tool encrypted, nor OpenSSL’s “Salted__” format: check it was copied whole',
        );
    return { format: MODES[b[1] ?? 0] ?? 'gcm', usedKey: b[2] === 1 };
}
const utf8 = (bytes: ArrayBuffer) => {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        throw new Error(WRONG);
    }
};
export async function decryptText(input: string, secret: string): Promise<Decrypted> {
    const { format, usedKey } = inspectCipher(input);
    if (!secret) throw new Error(usedKey ? 'Enter the key' : 'Enter the password');
    const whole = fromBase64(input);
    const signed = whole[0] === SIGNED;
    const b = signed ? whole.subarray(0, -TAG) : whole;
    if (format === 'openssl') {
        const kiv = await pbkdf2(secret, b.subarray(8, 16), OPENSSL_ITERATIONS, 384);
        const key = await aesKey(kiv.subarray(0, 32), 'cbc');
        try {
            const pt = await subtle().decrypt(params('cbc', kiv.subarray(32)), key, b.subarray(16));
            return { text: utf8(pt), format, usedKey };
        } catch {
            throw new Error(WRONG);
        }
    }
    const mode = format as AesMode;
    const saltEnd = 3 + (usedKey ? 0 : 16);
    const ivEnd = saltEnd + (mode === 'gcm' ? 12 : 16);
    if (b.length <= ivEnd) throw new Error('This text is cut short: check it was copied whole');
    let raw: Uint8Array;
    if (usedKey) {
        try {
            raw = parseKey(secret);
        } catch (e) {
            throw new Error(
                `This text was encrypted with a key, not a password. ${e instanceof Error ? e.message : ''}`,
            );
        }
    } else raw = await pbkdf2(secret, b.subarray(3, saltEnd), ITERATIONS, 256);
    if (signed && !sameBytes(await tagOf(raw, b), whole.subarray(-TAG)))
        throw new Error(usedKey ? 'Wrong key or damaged text' : WRONG);
    let pt: ArrayBuffer;
    try {
        pt = await subtle().decrypt(
            params(mode, b.subarray(saltEnd, ivEnd)),
            await aesKey(raw, mode),
            b.subarray(ivEnd),
        );
    } catch {
        throw new Error(usedKey ? 'Wrong key or damaged text' : WRONG);
    }
    return { text: utf8(pt), format, usedKey };
}

export const WRONG_FILE = 'Wrong password or damaged file';

const BASE64_FILE = /^[A-Za-z0-9+/=\s_-]+$/;

export async function encryptBytes(plain: Uint8Array, secret: string, o: EncryptOptions) {
    if (!secret) throw new Error(o.useKey ? 'Enter the key' : 'Enter a password');
    if (o.format === 'openssl') {
        if (o.useKey) throw new Error('OpenSSL format works with a password, not a raw key');
        const salt = random(8);
        const kiv = await pbkdf2(secret, salt, OPENSSL_ITERATIONS, 384);
        const key = await aesKey(kiv.subarray(0, 32), 'cbc');
        const ct = await subtle().encrypt(
            params('cbc', kiv.subarray(32)),
            key,
            plain as Uint8Array<ArrayBuffer>,
        );
        return concat(Uint8Array.from(SALTED), salt, new Uint8Array(ct));
    }
    const mode = o.format;
    const salt = o.useKey ? new Uint8Array(0) : random(16);
    const raw = o.useKey ? parseKey(secret) : await pbkdf2(secret, salt, ITERATIONS, 256);
    const iv = random(mode === 'gcm' ? 12 : 16);
    if (mode === 'ctr') iv.fill(0, 8);
    const ct = await subtle().encrypt(
        params(mode, iv),
        await aesKey(raw, mode),
        plain as Uint8Array<ArrayBuffer>,
    );
    const head = Uint8Array.of(
        mode === 'ctr' ? SIGNED : VERSION,
        MODES.indexOf(mode),
        o.useKey ? 1 : 0,
    );
    const body = concat(head, salt, iv, new Uint8Array(ct));
    return mode === 'ctr' ? concat(body, await tagOf(raw, body)) : body;
}

export function bytesCipher(data: Uint8Array): {
    bytes: Uint8Array;
    format: AesFormat;
    usedKey: boolean;
    text: boolean;
} {
    if (data.length >= 16 && SALTED.every((v, i) => data[i] === v))
        return { bytes: data, format: 'openssl', usedKey: false, text: false };
    if ((data[0] === VERSION || data[0] === SIGNED) && (data[1] ?? 9) <= 2 && (data[2] ?? 9) <= 1)
        return {
            bytes: data,
            format: MODES[data[1] ?? 0] ?? 'gcm',
            usedKey: data[2] === 1,
            text: false,
        };
    const text = new TextDecoder().decode(data.subarray(0, 4096));
    if (data.length < 64 * 1024 * 1024 && BASE64_FILE.test(text.trim() || '!')) {
        const decoded = fromBase64(new TextDecoder().decode(data));
        return { ...bytesCipher(decoded), text: true };
    }
    throw new Error(
        'This file wasn’t encrypted with this tool, Encrypt text or OpenSSL (enc -aes-256-cbc -pbkdf2)',
    );
}

export async function decryptBytes(data: Uint8Array, secret: string) {
    const { bytes: whole, format, usedKey } = bytesCipher(data);
    if (!secret) throw new Error(usedKey ? 'Enter the key' : 'Enter the password');
    const signed = whole[0] === SIGNED && format !== 'openssl';
    const b = signed ? whole.subarray(0, -TAG) : whole;
    if (format === 'openssl') {
        if (b.length < 32 || (b.length - 16) % 16)
            throw new Error('This file is cut short or damaged');
        const kiv = await pbkdf2(secret, b.subarray(8, 16), OPENSSL_ITERATIONS, 384);
        const key = await aesKey(kiv.subarray(0, 32), 'cbc');
        try {
            const pt = await subtle().decrypt(params('cbc', kiv.subarray(32)), key, b.slice(16));
            return { bytes: new Uint8Array(pt), format, usedKey };
        } catch {
            throw new Error(WRONG_FILE);
        }
    }
    const mode = format as AesMode;
    const saltEnd = 3 + (usedKey ? 0 : 16);
    const ivEnd = saltEnd + (mode === 'gcm' ? 12 : 16);
    if (b.length <= ivEnd) throw new Error('This file is cut short or damaged');
    let raw: Uint8Array;
    if (usedKey) raw = parseKey(secret);
    else raw = await pbkdf2(secret, b.subarray(3, saltEnd), ITERATIONS, 256);
    if (signed && !sameBytes(await tagOf(raw, b), whole.subarray(-TAG)))
        throw new Error(usedKey ? 'Wrong key or damaged file' : WRONG_FILE);
    try {
        const pt = await subtle().decrypt(
            params(mode, b.subarray(saltEnd, ivEnd)),
            await aesKey(raw, mode),
            b.slice(ivEnd),
        );
        return { bytes: new Uint8Array(pt), format, usedKey };
    } catch {
        throw new Error(usedKey ? 'Wrong key or damaged file' : WRONG_FILE);
    }
}
