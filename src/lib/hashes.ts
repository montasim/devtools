export const HASH_NAMES = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
export type HashName = (typeof HASH_NAMES)[number];

export type Hasher = { update: (bytes: Uint8Array) => void; digest: () => Uint8Array };

type Core = {
    block: number;
    words: Int32Array;
    compress: (view: DataView, at: number) => void;
    lengthBytes: number;
    littleEndian: boolean;
    out: () => Uint8Array;
};

function hasher(core: Core): Hasher {
    const buffer = new Uint8Array(core.block);
    const bufferView = new DataView(buffer.buffer);
    let filled = 0;
    let total = 0;
    const update = (bytes: Uint8Array) => {
        total += bytes.length;
        let at = 0;
        if (filled) {
            const take = Math.min(core.block - filled, bytes.length);
            buffer.set(bytes.subarray(0, take), filled);
            filled += take;
            at = take;
            if (filled < core.block) return;
            core.compress(bufferView, 0);
            filled = 0;
        }
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        for (; at + core.block <= bytes.length; at += core.block) core.compress(view, at);
        buffer.set(bytes.subarray(at), 0);
        filled = bytes.length - at;
    };
    const digest = () => {
        const bits = total * 8;
        const padLength =
            (filled + 1 + core.lengthBytes <= core.block ? core.block : core.block * 2) - filled;
        const pad = new Uint8Array(padLength);
        pad[0] = 0x80;
        const view = new DataView(pad.buffer);
        const end = padLength - 8;
        const high = Math.floor(bits / 2 ** 32);
        const low = bits >>> 0;
        if (core.littleEndian) {
            view.setUint32(end, low, true);
            view.setUint32(end + 4, high, true);
        } else {
            view.setUint32(end, high, false);
            view.setUint32(end + 4, low, false);
        }
        update(pad);
        return core.out();
    };
    return { update, digest };
}

const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9,
    14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K = Array.from(
    { length: 64 },
    (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0,
);

function md5(): Hasher {
    const h = Int32Array.of(0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476);
    const m = new Int32Array(16);
    return hasher({
        block: 64,
        words: h,
        lengthBytes: 8,
        littleEndian: true,
        compress: (view, at) => {
            for (let i = 0; i < 16; i++) m[i] = view.getInt32(at + i * 4, true);
            let a = h[0] ?? 0;
            let b = h[1] ?? 0;
            let c = h[2] ?? 0;
            let d = h[3] ?? 0;
            for (let i = 0; i < 64; i++) {
                let f: number;
                let g: number;
                if (i < 16) {
                    f = (b & c) | (~b & d);
                    g = i;
                } else if (i < 32) {
                    f = (d & b) | (~d & c);
                    g = (5 * i + 1) % 16;
                } else if (i < 48) {
                    f = b ^ c ^ d;
                    g = (3 * i + 5) % 16;
                } else {
                    f = c ^ (b | ~d);
                    g = (7 * i) % 16;
                }
                const sum = (a + f + (MD5_K[i] ?? 0) + (m[g] ?? 0)) | 0;
                const s = MD5_S[i] ?? 0;
                a = d;
                d = c;
                c = b;
                b = (b + ((sum << s) | (sum >>> (32 - s)))) | 0;
            }
            h[0] = ((h[0] ?? 0) + a) | 0;
            h[1] = ((h[1] ?? 0) + b) | 0;
            h[2] = ((h[2] ?? 0) + c) | 0;
            h[3] = ((h[3] ?? 0) + d) | 0;
        },
        out: () => {
            const out = new Uint8Array(16);
            const view = new DataView(out.buffer);
            h.forEach((word, i) => view.setInt32(i * 4, word, true));
            return out;
        },
    });
}

const rotl = (x: number, n: number) => (x << n) | (x >>> (32 - n));
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

function sha1(): Hasher {
    const h = Int32Array.of(0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476, 0xc3d2e1f0 | 0);
    const w = new Int32Array(80);
    return hasher({
        block: 64,
        words: h,
        lengthBytes: 8,
        littleEndian: false,
        compress: (view, at) => {
            for (let i = 0; i < 16; i++) w[i] = view.getInt32(at + i * 4, false);
            for (let i = 16; i < 80; i++)
                w[i] = rotl(
                    (w[i - 3] ?? 0) ^ (w[i - 8] ?? 0) ^ (w[i - 14] ?? 0) ^ (w[i - 16] ?? 0),
                    1,
                );
            let a = h[0] ?? 0;
            let b = h[1] ?? 0;
            let c = h[2] ?? 0;
            let d = h[3] ?? 0;
            let e = h[4] ?? 0;
            for (let i = 0; i < 80; i++) {
                const f =
                    i < 20
                        ? ((b & c) | (~b & d)) + 0x5a827999
                        : i < 40
                          ? (b ^ c ^ d) + 0x6ed9eba1
                          : i < 60
                            ? ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc
                            : (b ^ c ^ d) + 0xca62c1d6;
                const t = (rotl(a, 5) + f + e + (w[i] ?? 0)) | 0;
                e = d;
                d = c;
                c = rotl(b, 30);
                b = a;
                a = t;
            }
            h[0] = ((h[0] ?? 0) + a) | 0;
            h[1] = ((h[1] ?? 0) + b) | 0;
            h[2] = ((h[2] ?? 0) + c) | 0;
            h[3] = ((h[3] ?? 0) + d) | 0;
            h[4] = ((h[4] ?? 0) + e) | 0;
        },
        out: () => bigEndian(h),
    });
}

const bigEndian = (words: Int32Array) => {
    const out = new Uint8Array(words.length * 4);
    const view = new DataView(out.buffer);
    words.forEach((word, i) => view.setInt32(i * 4, word, false));
    return out;
};

const SHA256_K = Int32Array.from(
    [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ],
    (value) => value | 0,
);

function sha256(): Hasher {
    const h = Int32Array.from(
        [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
            0x5be0cd19,
        ],
        (value) => value | 0,
    );
    const w = new Int32Array(64);
    return hasher({
        block: 64,
        words: h,
        lengthBytes: 8,
        littleEndian: false,
        compress: (view, at) => {
            for (let i = 0; i < 16; i++) w[i] = view.getInt32(at + i * 4, false);
            for (let i = 16; i < 64; i++) {
                const x = w[i - 15] ?? 0;
                const y = w[i - 2] ?? 0;
                const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
                const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
                w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) | 0;
            }
            let a = h[0] ?? 0;
            let b = h[1] ?? 0;
            let c = h[2] ?? 0;
            let d = h[3] ?? 0;
            let e = h[4] ?? 0;
            let f = h[5] ?? 0;
            let g = h[6] ?? 0;
            let k = h[7] ?? 0;
            for (let i = 0; i < 64; i++) {
                const t1 =
                    (k +
                        (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) +
                        ((e & f) ^ (~e & g)) +
                        (SHA256_K[i] ?? 0) +
                        (w[i] ?? 0)) |
                    0;
                const t2 =
                    ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                k = g;
                g = f;
                f = e;
                e = (d + t1) | 0;
                d = c;
                c = b;
                b = a;
                a = (t1 + t2) | 0;
            }
            const next = [a, b, c, d, e, f, g, k];
            for (let i = 0; i < 8; i++) h[i] = ((h[i] ?? 0) + (next[i] ?? 0)) | 0;
        },
        out: () => bigEndian(h),
    });
}

const SHA512_K = [
    '428a2f98d728ae22',
    '7137449123ef65cd',
    'b5c0fbcfec4d3b2f',
    'e9b5dba58189dbbc',
    '3956c25bf348b538',
    '59f111f1b605d019',
    '923f82a4af194f9b',
    'ab1c5ed5da6d8118',
    'd807aa98a3030242',
    '12835b0145706fbe',
    '243185be4ee4b28c',
    '550c7dc3d5ffb4e2',
    '72be5d74f27b896f',
    '80deb1fe3b1696b1',
    '9bdc06a725c71235',
    'c19bf174cf692694',
    'e49b69c19ef14ad2',
    'efbe4786384f25e3',
    '0fc19dc68b8cd5b5',
    '240ca1cc77ac9c65',
    '2de92c6f592b0275',
    '4a7484aa6ea6e483',
    '5cb0a9dcbd41fbd4',
    '76f988da831153b5',
    '983e5152ee66dfab',
    'a831c66d2db43210',
    'b00327c898fb213f',
    'bf597fc7beef0ee4',
    'c6e00bf33da88fc2',
    'd5a79147930aa725',
    '06ca6351e003826f',
    '142929670a0e6e70',
    '27b70a8546d22ffc',
    '2e1b21385c26c926',
    '4d2c6dfc5ac42aed',
    '53380d139d95b3df',
    '650a73548baf63de',
    '766a0abb3c77b2a8',
    '81c2c92e47edaee6',
    '92722c851482353b',
    'a2bfe8a14cf10364',
    'a81a664bbc423001',
    'c24b8b70d0f89791',
    'c76c51a30654be30',
    'd192e819d6ef5218',
    'd69906245565a910',
    'f40e35855771202a',
    '106aa07032bbd1b8',
    '19a4c116b8d2d0c8',
    '1e376c085141ab53',
    '2748774cdf8eeb99',
    '34b0bcb5e19b48a8',
    '391c0cb3c5c95a63',
    '4ed8aa4ae3418acb',
    '5b9cca4f7763e373',
    '682e6ff3d6b2b8a3',
    '748f82ee5defb2fc',
    '78a5636f43172f60',
    '84c87814a1f0ab72',
    '8cc702081a6439ec',
    '90befffa23631e28',
    'a4506cebde82bde9',
    'bef9a3f7b2c67915',
    'c67178f2e372532b',
    'ca273eceea26619c',
    'd186b8c721c0c207',
    'eada7dd6cde0eb1e',
    'f57d4f7fee6ed178',
    '06f067aa72176fba',
    '0a637dc5a2c898a6',
    '113f9804bef90dae',
    '1b710b35131c471b',
    '28db77f523047d84',
    '32caab7b40c72493',
    '3c9ebe0a15c9bebc',
    '431d67c49c100d4c',
    '4cc5d4becb3e42b6',
    '597f299cfc657e2a',
    '5fcb6fab3ad6faec',
    '6c44198c4a475817',
];

const pairsOf = (hex: string[]) =>
    Int32Array.from(
        hex.flatMap((value) => [
            parseInt(value.slice(0, 8), 16) | 0,
            parseInt(value.slice(8), 16) | 0,
        ]),
    );

const K512 = pairsOf(SHA512_K);

function sha512(variant: 384 | 512): Hasher {
    const h = pairsOf(
        variant === 512
            ? [
                  '6a09e667f3bcc908',
                  'bb67ae8584caa73b',
                  '3c6ef372fe94f82b',
                  'a54ff53a5f1d36f1',
                  '510e527fade682d1',
                  '9b05688c2b3e6c1f',
                  '1f83d9abfb41bd6b',
                  '5be0cd19137e2179',
              ]
            : [
                  'cbbb9d5dc1059ed8',
                  '629a292a367cd507',
                  '9159015a3070dd17',
                  '152fecd8f70e5939',
                  '67332667ffc00b31',
                  '8eb44a8768581511',
                  'db0c2e0d64f98fa7',
                  '47b5481dbefa4fa4',
              ],
    );
    const w = new Int32Array(160);
    return hasher({
        block: 128,
        words: h,
        lengthBytes: 16,
        littleEndian: false,
        compress: (view, at) => {
            for (let i = 0; i < 32; i++) w[i] = view.getInt32(at + i * 4, false);
            for (let i = 16; i < 80; i++) {
                const xh = w[(i - 15) * 2] ?? 0;
                const xl = w[(i - 15) * 2 + 1] ?? 0;
                const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
                const s0l =
                    ((xl >>> 1) | (xh << 31)) ^
                    ((xl >>> 8) | (xh << 24)) ^
                    ((xl >>> 7) | (xh << 25));
                const yh = w[(i - 2) * 2] ?? 0;
                const yl = w[(i - 2) * 2 + 1] ?? 0;
                const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6);
                const s1l =
                    ((yl >>> 19) | (yh << 13)) ^
                    ((yh >>> 29) | (yl << 3)) ^
                    ((yl >>> 6) | (yh << 26));
                let lo =
                    (s0l >>> 0) +
                    (s1l >>> 0) +
                    ((w[(i - 7) * 2 + 1] ?? 0) >>> 0) +
                    ((w[(i - 16) * 2 + 1] ?? 0) >>> 0);
                const hi =
                    (s0h +
                        s1h +
                        (w[(i - 7) * 2] ?? 0) +
                        (w[(i - 16) * 2] ?? 0) +
                        Math.floor(lo / 2 ** 32)) |
                    0;
                lo = lo | 0;
                w[i * 2] = hi;
                w[i * 2 + 1] = lo;
            }
            const v = Int32Array.from(h);
            for (let i = 0; i < 80; i++) {
                const ah = v[0] ?? 0,
                    al = v[1] ?? 0,
                    bh = v[2] ?? 0,
                    bl = v[3] ?? 0;
                const ch = v[4] ?? 0,
                    cl = v[5] ?? 0,
                    dh = v[6] ?? 0,
                    dl = v[7] ?? 0;
                const eh = v[8] ?? 0,
                    el = v[9] ?? 0,
                    fh = v[10] ?? 0,
                    fl = v[11] ?? 0;
                const gh = v[12] ?? 0,
                    gl = v[13] ?? 0,
                    hh = v[14] ?? 0,
                    hl = v[15] ?? 0;
                const S1h =
                    ((eh >>> 14) | (el << 18)) ^
                    ((eh >>> 18) | (el << 14)) ^
                    ((el >>> 9) | (eh << 23));
                const S1l =
                    ((el >>> 14) | (eh << 18)) ^
                    ((el >>> 18) | (eh << 14)) ^
                    ((eh >>> 9) | (el << 23));
                const chh = (eh & fh) ^ (~eh & gh);
                const chl = (el & fl) ^ (~el & gl);
                let t1l =
                    (hl >>> 0) +
                    (S1l >>> 0) +
                    (chl >>> 0) +
                    ((K512[i * 2 + 1] ?? 0) >>> 0) +
                    ((w[i * 2 + 1] ?? 0) >>> 0);
                const t1h =
                    (hh +
                        S1h +
                        chh +
                        (K512[i * 2] ?? 0) +
                        (w[i * 2] ?? 0) +
                        Math.floor(t1l / 2 ** 32)) |
                    0;
                t1l = t1l | 0;
                const S0h =
                    ((ah >>> 28) | (al << 4)) ^
                    ((al >>> 2) | (ah << 30)) ^
                    ((al >>> 7) | (ah << 25));
                const S0l =
                    ((al >>> 28) | (ah << 4)) ^
                    ((ah >>> 2) | (al << 30)) ^
                    ((ah >>> 7) | (al << 25));
                const mh = (ah & bh) ^ (ah & ch) ^ (bh & ch);
                const ml = (al & bl) ^ (al & cl) ^ (bl & cl);
                let t2l = (S0l >>> 0) + (ml >>> 0);
                const t2h = (S0h + mh + Math.floor(t2l / 2 ** 32)) | 0;
                t2l = t2l | 0;
                v[14] = gh;
                v[15] = gl;
                v[12] = fh;
                v[13] = fl;
                v[10] = eh;
                v[11] = el;
                let nel = (dl >>> 0) + (t1l >>> 0);
                v[8] = (dh + t1h + Math.floor(nel / 2 ** 32)) | 0;
                nel = nel | 0;
                v[9] = nel;
                v[6] = ch;
                v[7] = cl;
                v[4] = bh;
                v[5] = bl;
                v[2] = ah;
                v[3] = al;
                let nal = (t1l >>> 0) + (t2l >>> 0);
                v[0] = (t1h + t2h + Math.floor(nal / 2 ** 32)) | 0;
                nal = nal | 0;
                v[1] = nal;
            }
            for (let i = 0; i < 16; i += 2) {
                const lo = ((h[i + 1] ?? 0) >>> 0) + ((v[i + 1] ?? 0) >>> 0);
                h[i] = ((h[i] ?? 0) + (v[i] ?? 0) + Math.floor(lo / 2 ** 32)) | 0;
                h[i + 1] = lo | 0;
            }
        },
        out: () => bigEndian(variant === 512 ? h : h.subarray(0, 12)),
    });
}

export function createHasher(name: HashName): Hasher {
    if (name === 'MD5') return md5();
    if (name === 'SHA-1') return sha1();
    if (name === 'SHA-256') return sha256();
    return sha512(name === 'SHA-384' ? 384 : 512);
}

export const hexOf = (bytes: Uint8Array) =>
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const hashText = (name: HashName, text: string) => {
    const hash = createHasher(name);
    hash.update(new TextEncoder().encode(text));
    return hexOf(hash.digest());
};

console.assert(
    hashText('MD5', 'abc') === '900150983cd24fb0d6963f7d28e17f72' &&
        hashText('SHA-1', 'abc') === 'a9993e364706816aba3e25717850c26c9cd0d89d' &&
        hashText('SHA-256', '') ===
            'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' &&
        hashText('SHA-384', 'abc').startsWith('cb00753f45a35e8bb5a03d699ac65007') &&
        hashText('SHA-512', 'abc').startsWith('ddaf35a193617abacc417349ae204131'),
    'hashes match the FIPS 180 and RFC 1321 test vectors',
);

const PART = 4 * 1024 * 1024;

export async function hashBlob(
    blob: Blob,
    names: readonly HashName[],
    signal?: AbortSignal,
    onBytes?: (bytes: number) => void,
) {
    const hashers = names.map((name) => createHasher(name));
    for (let start = 0; start < blob.size; start += PART) {
        signal?.throwIfAborted();
        const part = new Uint8Array(await blob.slice(start, start + PART).arrayBuffer());
        for (const hasher of hashers) hasher.update(part);
        onBytes?.(part.length);
    }
    return names.map((name, index) => ({
        name,
        hex: hexOf(hashers[index]?.digest() ?? new Uint8Array()),
    }));
}
