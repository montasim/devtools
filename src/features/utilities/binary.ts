import type { Json } from '@/features/json/engine';

/**
 * MessagePack, CBOR and schemaless Protobuf, by hand (no dependency).
 *
 * Values that JSON can't hold are written as small marker objects, the same way in and out:
 * `{"$bytes": "hex"}`, `{"$tag": n, "value": v}` (CBOR), `{"$ext": n, "$bytes": "hex"}`
 * (MessagePack), `{"$simple": "undefined" | n}` (CBOR), `{"$float": "NaN" | "Infinity" | "-Infinity"}`
 * and `{"$int": "digits"}` for integers past 2^53 when encoding. Decoded big integers are strings.
 */

export type BinaryFormat = 'msgpack' | 'cbor' | 'protobuf';
export type InputMode = 'auto' | 'hex' | 'base64';

/** Which bytes made which value: `head` bytes of type/length, then the payload, up to `end`. */
export type Span = { start: number; head: number; end: number; path: string; kind: string };
export type Decoded = { value: Json; spans: Span[]; notes: string[]; bytes: number };

const MAX_DEPTH = 256;
const SAFE = BigInt(Number.MAX_SAFE_INTEGER);

// ---------- Text in: hex or base64 ----------

const HEX = /^[0-9a-fA-F]*$/;
const B64 = /^[A-Za-z0-9+/\-_]*={0,2}$/;

/** Hex (spaces, commas, 0x and \x allowed) or base64 (standard or URL-safe) to bytes. */
export function readBytes(
    text: string,
    mode: InputMode = 'auto',
): { bytes: Uint8Array; as: 'hex' | 'base64' } {
    const trimmed = text.trim().replace(/^data:[^,]*,/, '');
    const hex = trimmed.replace(/0x|\\x/gi, '').replace(/[\s,:]/g, '');
    const b64 = trimmed.replace(/\s/g, '');
    const asHex = mode === 'hex' || (mode === 'auto' && HEX.test(hex) && hex.length % 2 === 0);
    if (asHex) {
        if (!HEX.test(hex)) {
            const bad = hex.match(/[^0-9a-fA-F]/)![0];
            throw new Error(`“${bad}” isn’t a hex digit: hex is 0–9 and a–f`);
        }
        if (hex.length % 2)
            throw new Error('Hex needs two digits per byte: one digit is left over');
        const out = new Uint8Array(hex.length / 2);
        for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
        return { bytes: out, as: 'hex' };
    }
    if (!B64.test(b64) || b64.replace(/=+$/, '').length % 4 === 1)
        throw new Error(mode === 'base64' ? 'This isn’t base64' : 'This is neither hex nor base64');
    const std = b64.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(std + '='.repeat((4 - (std.length % 4)) % 4));
    return { bytes: Uint8Array.from(bin, (c) => c.charCodeAt(0)), as: 'base64' };
}

export const toHex = (b: Uint8Array, sep = '') =>
    Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(sep);

export function toBase64(b: Uint8Array) {
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000)
        bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(bin);
}

const fromHex = (hex: string, where: string) => {
    if (typeof hex !== 'string' || !HEX.test(hex) || hex.length % 2)
        throw new Error(`${where}: $bytes must be hex with two digits per byte`);
    return Uint8Array.from({ length: hex.length / 2 }, (_, i) =>
        parseInt(hex.slice(i * 2, i * 2 + 2), 16),
    );
};

// ---------- Decoding ----------

class Reader {
    pos = 0;
    spans: Span[] = [];
    notes = new Set<string>();
    constructor(readonly b: Uint8Array) {}
    need(n: number) {
        if (this.pos + n > this.b.length)
            throw new Error(
                `The data ends early: byte ${this.pos} needs ${n} more byte${n === 1 ? '' : 's'}, ${this.b.length - this.pos} left`,
            );
    }
    u8() {
        this.need(1);
        return this.b[this.pos++];
    }
    view(n: number) {
        this.need(n);
        const v = new DataView(this.b.buffer, this.b.byteOffset + this.pos, n);
        this.pos += n;
        return v;
    }
    take(n: number) {
        this.need(n);
        return this.b.subarray(this.pos, (this.pos += n));
    }
    uint(n: 1 | 2 | 4 | 8): bigint {
        const v = this.view(n);
        return n === 1
            ? BigInt(v.getUint8(0))
            : n === 2
              ? BigInt(v.getUint16(0))
              : n === 4
                ? BigInt(v.getUint32(0))
                : v.getBigUint64(0);
    }
    /** Open a span now; close it with the returned function once the value is read. */
    open(start: number, path: string, kind: string) {
        const span: Span = { start, head: this.pos - start, end: start, path, kind };
        this.spans.push(span);
        return (kind2?: string) => {
            span.end = this.pos;
            if (kind2) span.kind = kind2;
        };
    }
    /** The spans read since `mark` for a map key: label them by the key once it is known. */
    nameKey(mark: number, temp: string, path: string) {
        for (let j = mark; j < this.spans.length; j++)
            this.spans[j].path = this.spans[j].path.replace(temp, () => `${path} (key)`);
    }
    int(v: bigint): Json {
        if (v <= SAFE && v >= -SAFE) return Number(v);
        this.notes.add('Integers past ±2^53 are given as strings, so they aren’t rounded.');
        return v.toString();
    }
    text(b: Uint8Array) {
        try {
            return new TextDecoder('utf-8', { fatal: true }).decode(b);
        } catch {
            this.notes.add('A string wasn’t valid UTF-8; the bad bytes show as �.');
            return new TextDecoder().decode(b);
        }
    }
    float(f: number): Json {
        if (Number.isFinite(f)) return f;
        return { $float: String(f) };
    }
}

const at = (path: string, key: string | number) =>
    typeof key === 'number'
        ? `${path}[${key}]`
        : /^[A-Za-z_$][\w$]*$/.test(key)
          ? `${path}.${key}`
          : `${path}[${JSON.stringify(key)}]`;

/** A map key as an object key: strings stay, everything else is its JSON text. */
function keyOf(r: Reader, k: Json): string {
    if (typeof k === 'string') return k;
    r.notes.add('Map keys that aren’t strings are written as their JSON text (1 → "1").');
    return JSON.stringify(k);
}

function setKey(r: Reader, obj: Record<string, Json>, key: string, v: Json) {
    if (Object.hasOwn(obj, key))
        r.notes.add(`The key ${JSON.stringify(key)} appears twice; the last one is kept.`);
    // defineProperty, so a "__proto__" key is an ordinary key
    Object.defineProperty(obj, key, {
        value: v,
        enumerable: true,
        writable: true,
        configurable: true,
    });
}

/** One value after another (a stream) becomes a list. */
function sequence(r: Reader, one: (path: string, depth: number) => Json): Json {
    const first = one('$', 0);
    if (r.pos === r.b.length) return first;
    const all = [first];
    // Re-label the first value's spans as item 0
    for (const s of r.spans) s.path = s.path.replace(/^\$/, '$[0]');
    while (r.pos < r.b.length) all.push(one(`$[${all.length}]`, 0));
    r.notes.add(`${all.length} values in a row (a stream); shown as a list.`);
    return all;
}

const finish = (r: Reader, value: Json): Decoded => ({
    value,
    spans: r.spans,
    notes: [...r.notes],
    bytes: r.b.length,
});

function guard(depth: number) {
    if (depth > MAX_DEPTH) throw new Error(`Nested more than ${MAX_DEPTH} levels deep`);
}

// MessagePack: https://github.com/msgpack/msgpack/blob/master/spec.md

export function decodeMsgpack(bytes: Uint8Array): Decoded {
    if (!bytes.length) throw new Error('No bytes to decode');
    const r = new Reader(bytes);
    const one = (path: string, depth: number): Json => {
        guard(depth);
        const start = r.pos;
        const t = r.u8();
        const scalar = (kind: string, v: Json) => {
            r.open(start, path, kind)();
            return v;
        };
        if (t <= 0x7f) return scalar('positive fixint', t);
        if (t >= 0xe0) return scalar('negative fixint', t - 0x100);
        if (t >= 0xa0 && t <= 0xbf) return str(t & 0x1f, 'fixstr');
        if (t >= 0x90 && t <= 0x9f) return arr(t & 0x0f, 'fixarray');
        if (t >= 0x80 && t <= 0x8f) return map(t & 0x0f, 'fixmap');
        switch (t) {
            case 0xc0:
                return scalar('nil', null);
            case 0xc2:
                return scalar('false', false);
            case 0xc3:
                return scalar('true', true);
            case 0xc4:
            case 0xc5:
            case 0xc6: {
                const n = Number(r.uint(t === 0xc4 ? 1 : t === 0xc5 ? 2 : 4));
                const close = r.open(start, path, `bin ${n} B`);
                const v = { $bytes: toHex(r.take(n)) };
                close();
                return v;
            }
            case 0xc7:
            case 0xc8:
            case 0xc9:
                return ext(Number(r.uint(t === 0xc7 ? 1 : t === 0xc8 ? 2 : 4)));
            case 0xca:
                return scalar('float 32', r.float(r.view(4).getFloat32(0)));
            case 0xcb:
                return scalar('float 64', r.float(r.view(8).getFloat64(0)));
            case 0xcc:
            case 0xcd:
            case 0xce:
            case 0xcf: {
                const n = (1 << (t - 0xcc)) as 1 | 2 | 4 | 8;
                return scalar(`uint ${n * 8}`, r.int(r.uint(n)));
            }
            case 0xd0:
            case 0xd1:
            case 0xd2:
            case 0xd3: {
                const n = 1 << (t - 0xd0);
                const v = r.view(n);
                const x =
                    n === 1
                        ? BigInt(v.getInt8(0))
                        : n === 2
                          ? BigInt(v.getInt16(0))
                          : n === 4
                            ? BigInt(v.getInt32(0))
                            : v.getBigInt64(0);
                return scalar(`int ${n * 8}`, r.int(x));
            }
            case 0xd4:
            case 0xd5:
            case 0xd6:
            case 0xd7:
            case 0xd8:
                return ext(1 << (t - 0xd4));
            case 0xd9:
            case 0xda:
            case 0xdb:
                return str(
                    Number(r.uint(t === 0xd9 ? 1 : t === 0xda ? 2 : 4)),
                    `str ${t === 0xd9 ? 8 : t === 0xda ? 16 : 32}`,
                );
            case 0xdc:
            case 0xdd:
                return arr(Number(r.uint(t === 0xdc ? 2 : 4)), `array ${t === 0xdc ? 16 : 32}`);
            case 0xde:
            case 0xdf:
                return map(Number(r.uint(t === 0xde ? 2 : 4)), `map ${t === 0xde ? 16 : 32}`);
        }
        throw new Error(`Byte ${start} is 0xc1, which MessagePack never uses`);

        function str(n: number, kind: string) {
            r.need(n);
            const close = r.open(start, path, kind);
            const v = r.text(r.take(n));
            close();
            return v;
        }
        function arr(n: number, kind: string) {
            const close = r.open(start, path, `${kind} · ${n} item${n === 1 ? '' : 's'}`);
            const out: Json[] = [];
            for (let i = 0; i < n; i++) out.push(one(at(path, i), depth + 1));
            close();
            return out;
        }
        function map(n: number, kind: string) {
            const close = r.open(start, path, `${kind} · ${n} key${n === 1 ? '' : 's'}`);
            const out: Record<string, Json> = {};
            for (let i = 0; i < n; i++) {
                const mark = r.spans.length;
                const k = keyOf(r, one(`${path}{key ${i}}`, depth + 1));
                r.nameKey(mark, `${path}{key ${i}}`, at(path, k));
                setKey(r, out, k, one(at(path, k), depth + 1));
            }
            close();
            return out;
        }
        function ext(n: number) {
            const type = r.view(1).getInt8(0);
            const close = r.open(start, path, `ext ${type} · ${n} B`);
            const data = r.take(n);
            close(type === -1 ? 'ext −1 · timestamp' : undefined);
            const v: Record<string, Json> = { $ext: type, $bytes: toHex(data) };
            if (type === -1) v.timestamp = timestamp(data);
            return v;
        }
    };
    return finish(r, sequence(r, one));
}

/** MessagePack's timestamp extension (type −1) as ISO 8601. */
function timestamp(d: Uint8Array): string {
    const v = new DataView(d.buffer, d.byteOffset, d.length);
    let sec: bigint;
    let ns = 0;
    if (d.length === 4) sec = BigInt(v.getUint32(0));
    else if (d.length === 8) {
        const x = v.getBigUint64(0);
        ns = Number(x >> 34n);
        sec = x & 0x3ffffffffn;
    } else if (d.length === 12) {
        ns = v.getUint32(0);
        sec = v.getBigInt64(4);
    } else return 'not a timestamp (4, 8 or 12 bytes expected)';
    return isoFrom(sec, ns);
}

function isoFrom(sec: bigint, ns = 0) {
    const ms = Number(sec) * 1000 + Math.floor(ns / 1e6);
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return `${sec} s (outside the dates JavaScript can show)`;
    const iso = d.toISOString();
    return ns % 1e6 ? iso.replace(/\.\d+Z$/, `.${String(ns).padStart(9, '0')}Z`) : iso;
}

// CBOR: RFC 8949

const CBOR_TAGS: Record<number, string> = {
    0: 'date/time',
    1: 'epoch time',
    2: 'positive bignum',
    3: 'negative bignum',
    4: 'decimal fraction',
    5: 'bigfloat',
    21: 'to base64url',
    22: 'to base64',
    23: 'to hex',
    24: 'embedded CBOR',
    32: 'URI',
    33: 'base64url text',
    34: 'base64 text',
    36: 'MIME message',
    37: 'UUID',
    55799: 'self-described CBOR',
};

function half(h: number) {
    const e = (h >> 10) & 0x1f;
    const m = h & 0x3ff;
    const s = h & 0x8000 ? -1 : 1;
    if (e === 0) return s * 2 ** -14 * (m / 1024);
    if (e === 31) return m ? NaN : s * Infinity;
    return s * 2 ** (e - 15) * (1 + m / 1024);
}

export function decodeCbor(bytes: Uint8Array): Decoded {
    if (!bytes.length) throw new Error('No bytes to decode');
    const r = new Reader(bytes);
    const BREAK = Symbol('break');
    const arg = (info: number, start: number): bigint | null => {
        if (info < 24) return BigInt(info);
        if (info === 24) return r.uint(1);
        if (info === 25) return r.uint(2);
        if (info === 26) return r.uint(4);
        if (info === 27) return r.uint(8);
        if (info === 31) return null;
        throw new Error(`Byte ${start} uses additional info ${info}, which CBOR reserves`);
    };
    const one = (path: string, depth: number): Json | typeof BREAK => {
        guard(depth);
        const start = r.pos;
        const ib = r.u8();
        const major = ib >> 5;
        const info = ib & 0x1f;
        if (ib === 0xff) return BREAK;
        const n = arg(info, start);
        const scalar = (kind: string, v: Json) => {
            r.open(start, path, kind)();
            return v;
        };
        const len = (what: string) => {
            if (n! > BigInt(r.b.length))
                throw new Error(`Byte ${start}: a ${what} of ${n} is longer than the data`);
            return Number(n);
        };
        switch (major) {
            case 0:
                if (n === null) throw new Error(`Byte ${start}: an integer can’t be indefinite`);
                return scalar('unsigned int', r.int(n));
            case 1:
                if (n === null) throw new Error(`Byte ${start}: an integer can’t be indefinite`);
                return scalar('negative int', r.int(-1n - n));
            case 2:
            case 3: {
                const text = major === 3;
                const close = r.open(
                    start,
                    path,
                    n === null
                        ? `${text ? 'text' : 'bytes'} · in chunks`
                        : text
                          ? 'text'
                          : `bytes · ${n} B`,
                );
                const parts: Uint8Array[] = [];
                if (n === null) {
                    for (;;) {
                        const s = r.pos;
                        const c = r.u8();
                        if (c === 0xff) break;
                        if (c >> 5 !== major)
                            throw new Error(
                                `Byte ${s}: a chunk of a ${text ? 'text' : 'byte'} string must be the same type`,
                            );
                        const cn = arg(c & 0x1f, s);
                        if (cn === null)
                            throw new Error(`Byte ${s}: chunks can’t be indefinite themselves`);
                        parts.push(r.take(Number(cn)));
                    }
                } else parts.push(r.take(len('string')));
                const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
                let o = 0;
                for (const p of parts) {
                    all.set(p, o);
                    o += p.length;
                }
                close();
                return text ? r.text(all) : { $bytes: toHex(all) };
            }
            case 4: {
                const close = r.open(
                    start,
                    path,
                    n === null ? 'array · indefinite' : `array · ${n} item${n === 1n ? '' : 's'}`,
                );
                const out: Json[] = [];
                const count = n === null ? Infinity : len('array');
                for (let i = 0; i < count; i++) {
                    const v = one(at(path, i), depth + 1);
                    if (v === BREAK) {
                        if (n !== null)
                            throw new Error(
                                `Byte ${r.pos - 1}: a stop code (0xff) inside a fixed-length array`,
                            );
                        break;
                    }
                    out.push(v);
                }
                close();
                return out;
            }
            case 5: {
                const close = r.open(
                    start,
                    path,
                    n === null ? 'map · indefinite' : `map · ${n} key${n === 1n ? '' : 's'}`,
                );
                const out: Record<string, Json> = {};
                const count = n === null ? Infinity : len('map');
                for (let i = 0; i < count; i++) {
                    const mark = r.spans.length;
                    const kv = one(`${path}{key ${i}}`, depth + 1);
                    if (kv === BREAK) {
                        if (n !== null)
                            throw new Error(
                                `Byte ${r.pos - 1}: a stop code (0xff) inside a fixed-length map`,
                            );
                        break;
                    }
                    const k = keyOf(r, kv);
                    r.nameKey(mark, `${path}{key ${i}}`, at(path, k));
                    const v = one(at(path, k), depth + 1);
                    if (v === BREAK)
                        throw new Error(
                            `Byte ${r.pos - 1}: the map ends between a key and its value`,
                        );
                    setKey(r, out, k, v);
                }
                close();
                return out;
            }
            case 6: {
                if (n === null) throw new Error(`Byte ${start}: a tag can’t be indefinite`);
                const tag = Number(n);
                const about = CBOR_TAGS[tag];
                const close = r.open(start, path, `tag ${tag}${about ? ` · ${about}` : ''}`);
                const v = one(`${path}<tag ${tag}>`, depth + 1);
                if (v === BREAK) throw new Error(`Byte ${r.pos - 1}: a tag with nothing after it`);
                close();
                const out: Record<string, Json> = { $tag: tag, value: v };
                if (about) out.about = about;
                if (tag === 1 && typeof v === 'number')
                    out.date = isoFrom(
                        BigInt(Math.floor(v)),
                        Math.round((v - Math.floor(v)) * 1e9),
                    );
                if ((tag === 2 || tag === 3) && v && typeof v === 'object' && '$bytes' in v) {
                    const big = BigInt(`0x${(v.$bytes as string) || '0'}`);
                    out.number = (tag === 2 ? big : -1n - big).toString();
                }
                return out;
            }
            default: {
                if (info === 20) return scalar('false', false);
                if (info === 21) return scalar('true', true);
                if (info === 22) return scalar('null', null);
                if (info === 23) return scalar('undefined', { $simple: 'undefined' });
                if (info === 24) return scalar('simple', { $simple: Number(n) });
                if (info === 25) return scalar('float 16', r.float(half(Number(n))));
                if (info === 26) {
                    const dv = new DataView(new ArrayBuffer(4));
                    dv.setUint32(0, Number(n));
                    return scalar('float 32', r.float(dv.getFloat32(0)));
                }
                if (info === 27) {
                    const dv = new DataView(new ArrayBuffer(8));
                    dv.setBigUint64(0, n!);
                    return scalar('float 64', r.float(dv.getFloat64(0)));
                }
                if (info < 20) return scalar('simple', { $simple: info });
                throw new Error(`Byte ${start}: 0x${ib.toString(16)} isn’t a CBOR value`);
            }
        }
    };
    const top = (path: string, depth: number): Json => {
        const v = one(path, depth);
        if (v === BREAK)
            throw new Error(`Byte ${r.pos - 1}: a stop code (0xff) with nothing to stop`);
        return v;
    };
    return finish(r, sequence(r, top));
}

// Protobuf without a schema: field numbers and wire types, with strings and nested messages guessed

const WIRE = ['varint', 'fixed64', 'length-delimited', 'group start', 'group end', 'fixed32'];

function varint(r: Reader): bigint {
    let v = 0n;
    for (let shift = 0n; shift < 70n; shift += 7n) {
        const b = r.u8();
        v |= BigInt(b & 0x7f) << shift;
        if (!(b & 0x80)) return v;
    }
    throw new Error(`Byte ${r.pos}: a varint longer than 10 bytes`);
}

const PRINTABLE = /^[^\p{Cc}\p{Cs}�]*$/u;
const isText = (s: string) => PRINTABLE.test(s.replace(/[\t\n\r]/g, ''));

export function decodeProtobuf(bytes: Uint8Array): Decoded {
    if (!bytes.length) throw new Error('No bytes to decode');
    const root = new Reader(bytes);
    let value: Json;
    try {
        value = message(root, bytes.length, '$', 0, null);
    } catch (e) {
        throw new Error(`This isn’t a Protobuf message: ${(e as Error).message}`);
    }
    root.notes.add(
        'Without the .proto, field names and types are unknown: strings and nested messages are guesses, and fixed-width numbers are shown both ways.',
    );
    return finish(root, value);
}

/** Read fields until `end` (or a group's end). Throws if the bytes aren't a message. */
function message(
    r: Reader,
    end: number,
    path: string,
    depth: number,
    group: number | null,
): Record<string, Json> {
    guard(depth);
    const out: Record<string, Json> = {};
    const put = (field: number, v: Json) => {
        const k = String(field);
        if (!Object.hasOwn(out, k)) out[k] = v;
        // Field values are never lists themselves, so a list here means a repeated field
        else if (Array.isArray(out[k])) out[k].push(v);
        else out[k] = [out[k], v];
    };
    const count = (field: number) => {
        const now = out[String(field)];
        return now === undefined ? 0 : Array.isArray(now) ? now.length : 1;
    };
    while (r.pos < end) {
        const start = r.pos;
        const key = varint(r);
        const field = Number(key >> 3n);
        const wire = Number(key & 7n);
        if (field === 0) throw new Error(`Byte ${start}: field number 0 isn’t allowed`);
        if (key >> 3n > 536870911n) throw new Error(`Byte ${start}: field number past 2^29`);
        const i = count(field);
        const p = i === 0 ? `${path}.${field}` : `${path}.${field}[${i}]`;
        if (i === 1)
            for (const s of r.spans)
                if (s.path === `${path}.${field}` || s.path.startsWith(`${path}.${field}.`))
                    s.path = s.path.replace(`${path}.${field}`, `${path}.${field}[0]`);
        switch (wire) {
            case 0: {
                const close = r.open(start, p, 'varint');
                const v = varint(r);
                const zig = (v >> 1n) ^ -(v & 1n);
                const signed = v >= 1n << 63n ? v - (1n << 64n) : v;
                close(
                    `field ${field} · varint${signed < 0n ? ` (as int64: ${signed})` : ''}${zig !== v ? ` · as sint: ${zig}` : ''}`,
                );
                if (signed < 0n) r.notes.add('A 10-byte varint is shown as a negative int64.');
                put(field, r.int(signed));
                break;
            }
            case 1: {
                const close = r.open(start, p, '');
                const dv = r.view(8);
                close(`field ${field} · fixed64`);
                put(field, {
                    fixed64: r.int(dv.getBigUint64(0, true)),
                    double: r.float(dv.getFloat64(0, true)),
                });
                break;
            }
            case 5: {
                const close = r.open(start, p, '');
                const dv = r.view(4);
                close(`field ${field} · fixed32`);
                put(field, {
                    fixed32: dv.getUint32(0, true),
                    float: r.float(dv.getFloat32(0, true)),
                });
                break;
            }
            case 2: {
                const n = varint(r);
                if (n > BigInt(end - r.pos))
                    throw new Error(
                        `Byte ${start}: field ${field} says ${n} bytes, only ${end - r.pos} left`,
                    );
                const close = r.open(start, p, '');
                const body = r.b.subarray(r.pos, r.pos + Number(n));
                const bodyStart = r.pos;
                let v: Json;
                let kind: string;
                let text: string | null = null;
                try {
                    text = new TextDecoder('utf-8', { fatal: true }).decode(body);
                } catch {
                    /* not text */
                }
                if (text !== null && isText(text)) {
                    v = text;
                    kind = body.length ? 'string (guess)' : 'empty: string, bytes or message';
                    r.pos = bodyStart + body.length;
                } else {
                    // Try it as a message on a scratch reader; keep its spans only if it works
                    const sub = new Reader(r.b);
                    sub.pos = bodyStart;
                    try {
                        v = message(sub, bodyStart + body.length, p, depth + 1, null);
                        if (!Object.keys(v).length) throw new Error('empty');
                        r.spans.push(...sub.spans);
                        for (const note of sub.notes) r.notes.add(note);
                        kind = 'message (guess)';
                        r.pos = sub.pos;
                    } catch {
                        v = { $bytes: toHex(body) };
                        kind = `bytes · ${body.length} B`;
                        r.pos = bodyStart + body.length;
                    }
                }
                close(`field ${field} · ${kind}`);
                put(field, v);
                break;
            }
            case 3: {
                const close = r.open(start, p, '');
                const v = message(r, end, p, depth + 1, field);
                close(`field ${field} · group`);
                put(field, v);
                break;
            }
            case 4:
                if (group === field) return out;
                throw new Error(`Byte ${start}: a group end for field ${field} with no group open`);
            default:
                throw new Error(`Byte ${start}: wire type ${wire} doesn’t exist (field ${field})`);
        }
    }
    if (group !== null) throw new Error(`The group for field ${group} never ends`);
    if (r.pos !== end) throw new Error(`The last field runs past the end`);
    return out;
}

export const wireName = (w: number) => WIRE[w] ?? `wire ${w}`;

/** For each of the first `length` bytes, the index of the smallest span holding it (−1 for none). */
export function byteOwners(spans: Span[], length: number) {
    const own = new Int32Array(length).fill(-1);
    const size = (i: number) => spans[i].end - spans[i].start;
    const order = spans.map((_, i) => i).sort((a, b) => size(b) - size(a));
    for (const i of order)
        if (spans[i].start < length) own.fill(i, spans[i].start, Math.min(spans[i].end, length));
    return own;
}

// ---------- Encoding ----------

class Writer {
    parts: number[] = [];
    byte(b: number) {
        this.parts.push(b & 0xff);
    }
    bytes(b: Uint8Array) {
        for (const x of b) this.parts.push(x);
    }
    be(v: bigint, n: number) {
        for (let i = n - 1; i >= 0; i--) this.parts.push(Number((v >> BigInt(i * 8)) & 0xffn));
    }
    // A type byte, then v big-endian in n bytes (BigInt shifts handle negatives as two's complement)
    op(code: number, v: bigint, n: number) {
        this.byte(code);
        this.be(v, n);
    }
    f32(code: number, x: number) {
        this.byte(code);
        const dv = new DataView(new ArrayBuffer(4));
        dv.setFloat32(0, x);
        this.bytes(new Uint8Array(dv.buffer));
    }
    f64(code: number, x: number) {
        this.byte(code);
        const dv = new DataView(new ArrayBuffer(8));
        dv.setFloat64(0, x);
        this.bytes(new Uint8Array(dv.buffer));
    }
    done() {
        return Uint8Array.from(this.parts);
    }
}

type Special =
    | { kind: 'bytes'; bytes: Uint8Array }
    | { kind: 'ext'; type: number; bytes: Uint8Array }
    | { kind: 'tag'; tag: bigint; value: Json }
    | { kind: 'simple'; value: number | 'undefined' }
    | { kind: 'float'; value: number }
    | { kind: 'int'; value: bigint };

const only = (o: object, allowed: string[]) => Object.keys(o).every((k) => allowed.includes(k));

/** A marker object ($bytes, $tag…) or null for an ordinary object. */
function special(o: Record<string, Json>, where: string): Special | null {
    if ('$bytes' in o && '$ext' in o && only(o, ['$ext', '$bytes', 'timestamp'])) {
        const type = o.$ext;
        if (typeof type !== 'number' || !Number.isInteger(type) || type < -128 || type > 127)
            throw new Error(`${where}: $ext must be a whole number from −128 to 127`);
        return { kind: 'ext', type, bytes: fromHex(o.$bytes as string, where) };
    }
    if ('$bytes' in o && only(o, ['$bytes']))
        return { kind: 'bytes', bytes: fromHex(o.$bytes as string, where) };
    if ('$tag' in o && 'value' in o && only(o, ['$tag', 'value', 'about', 'date', 'number'])) {
        const t = o.$tag;
        if (typeof t !== 'number' || !Number.isInteger(t) || t < 0)
            throw new Error(`${where}: $tag must be a whole number, 0 or more`);
        return { kind: 'tag', tag: BigInt(t), value: o.value };
    }
    if ('$simple' in o && only(o, ['$simple'])) {
        const v = o.$simple;
        if (v === 'undefined') return { kind: 'simple', value: v };
        if (
            typeof v !== 'number' ||
            !Number.isInteger(v) ||
            v < 0 ||
            v > 255 ||
            (v >= 20 && v <= 31)
        )
            throw new Error(`${where}: $simple must be "undefined" or 0–19 or 32–255`);
        return { kind: 'simple', value: v };
    }
    if ('$float' in o && only(o, ['$float'])) {
        const f = { NaN: NaN, Infinity: Infinity, '-Infinity': -Infinity }[o.$float as string];
        if (f === undefined)
            throw new Error(`${where}: $float must be "NaN", "Infinity" or "-Infinity"`);
        return { kind: 'float', value: f };
    }
    if ('$int' in o && only(o, ['$int'])) {
        if (typeof o.$int !== 'string' || !/^-?\d+$/.test(o.$int))
            throw new Error(`${where}: $int must be digits in a string`);
        return { kind: 'int', value: BigInt(o.$int) };
    }
    return null;
}

const U64 = (1n << 64n) - 1n;
const utf8 = new TextEncoder();

function checkNumber(x: number, where: string) {
    if (Number.isInteger(x) && !Number.isSafeInteger(x))
        throw new Error(
            `${where}: ${x} is past 2^53 and was already rounded when read: write it as {"$int": "…"} with every digit`,
        );
}

/** JSON text to a JavaScript value, with a readable error. */
export function parseJsonInput(text: string): Json {
    if (!text.trim()) throw new Error('No JSON to encode');
    try {
        return JSON.parse(text) as Json;
    } catch (e) {
        throw new Error(`This isn’t valid JSON: ${(e as Error).message}`);
    }
}

export function encodeMsgpack(value: Json): Uint8Array {
    const w = new Writer();
    const int = (v: bigint, where: string) => {
        if (v >= 0n) {
            if (v > U64) throw new Error(`${where}: ${v} doesn’t fit in 64 bits`);
            if (v < 128n) w.byte(Number(v));
            else if (v < 256n) w.op(0xcc, v, 1);
            else if (v < 65536n) w.op(0xcd, v, 2);
            else if (v < 1n << 32n) w.op(0xce, v, 4);
            else w.op(0xcf, v, 8);
        } else {
            if (v < -(1n << 63n)) throw new Error(`${where}: ${v} doesn’t fit in 64 bits`);
            if (v >= -32n) w.byte(Number(v) & 0xff);
            else if (v >= -128n) w.op(0xd0, v, 1);
            else if (v >= -32768n) w.op(0xd1, v, 2);
            else if (v >= -(1n << 31n)) w.op(0xd2, v, 4);
            else w.op(0xd3, v, 8);
        }
    };
    const float = (x: number) => {
        if (Number.isNaN(x) || Math.fround(x) === x) w.f32(0xca, x);
        else w.f64(0xcb, x);
    };
    const len = (
        n: number,
        fix: number | null,
        fixMax: number,
        codes: [number, number, number | null],
        where: string,
    ) => {
        if (fix !== null && n <= fixMax) w.byte(fix | n);
        else if (codes[0] && n < 256) w.op(codes[0], BigInt(n), 1);
        else if (n < 65536) w.op(codes[1], BigInt(n), 2);
        else if (codes[2] !== null && n < 2 ** 32) w.op(codes[2], BigInt(n), 4);
        else throw new Error(`${where}: too long`);
    };
    const go = (v: Json, where: string, depth: number) => {
        guard(depth);
        if (v === null) return w.byte(0xc0);
        if (v === false) return w.byte(0xc2);
        if (v === true) return w.byte(0xc3);
        if (typeof v === 'number') {
            checkNumber(v, where);
            return Number.isInteger(v) ? int(BigInt(v), where) : float(v);
        }
        if (typeof v === 'string') {
            const b = utf8.encode(v);
            len(b.length, 0xa0, 31, [0xd9, 0xda, 0xdb], where);
            return w.bytes(b);
        }
        if (Array.isArray(v)) {
            len(v.length, 0x90, 15, [0, 0xdc, 0xdd], where);
            return v.forEach((x, i) => go(x, at(where, i), depth + 1));
        }
        const s = special(v, where);
        if (s) {
            switch (s.kind) {
                case 'bytes':
                    len(s.bytes.length, null, 0, [0xc4, 0xc5, 0xc6], where);
                    return w.bytes(s.bytes);
                case 'ext': {
                    const fixed = [1, 2, 4, 8, 16].indexOf(s.bytes.length);
                    if (fixed >= 0) w.byte(0xd4 + fixed);
                    else len(s.bytes.length, null, 0, [0xc7, 0xc8, 0xc9], where);
                    w.byte(s.type);
                    return w.bytes(s.bytes);
                }
                case 'float':
                    return float(s.value);
                case 'int':
                    return int(s.value, where);
                case 'tag':
                    throw new Error(
                        `${where}: MessagePack has no tags ($tag is CBOR); use {"$ext": n, "$bytes": "…"}`,
                    );
                case 'simple':
                    throw new Error(`${where}: MessagePack has no simple values ($simple is CBOR)`);
            }
        }
        const keys = Object.keys(v);
        len(keys.length, 0x80, 15, [0, 0xde, 0xdf], where);
        for (const k of keys) {
            go(k, where, depth + 1);
            go(v[k], at(where, k), depth + 1);
        }
    };
    go(value, '$', 0);
    return w.done();
}

export function encodeCbor(value: Json): Uint8Array {
    const w = new Writer();
    const head = (major: number, n: bigint) => {
        const m = major << 5;
        if (n < 24n) w.byte(m | Number(n));
        else if (n < 256n) w.op(m | 24, n, 1);
        else if (n < 65536n) w.op(m | 25, n, 2);
        else if (n < 1n << 32n) w.op(m | 26, n, 4);
        else w.op(m | 27, n, 8);
    };
    const int = (v: bigint, where: string) => {
        if (v >= 0n) {
            if (v > U64) {
                // Past 64 bits: a bignum (tag 2)
                head(6, 2n);
                const hex = v.toString(16);
                const b = fromHex(hex.length % 2 ? `0${hex}` : hex, where);
                return (head(2, BigInt(b.length)), w.bytes(b));
            }
            return head(0, v);
        }
        const m = -1n - v;
        if (m > U64) {
            head(6, 3n);
            const hex = m.toString(16);
            const b = fromHex(hex.length % 2 ? `0${hex}` : hex, where);
            return (head(2, BigInt(b.length)), w.bytes(b));
        }
        head(1, m);
    };
    const float = (x: number) => {
        if (Number.isNaN(x)) return w.op(0xf9, 0x7e00n, 2);
        if (x === Infinity) return w.op(0xf9, 0x7c00n, 2);
        if (x === -Infinity) return w.op(0xf9, 0xfc00n, 2);
        if (Math.fround(x) === x) return w.f32(0xfa, x);
        w.f64(0xfb, x);
    };
    const go = (v: Json, where: string, depth: number) => {
        guard(depth);
        if (v === null) return w.byte(0xf6);
        if (v === false) return w.byte(0xf4);
        if (v === true) return w.byte(0xf5);
        if (typeof v === 'number') {
            checkNumber(v, where);
            return Number.isInteger(v) && !Object.is(v, -0) ? int(BigInt(v), where) : float(v);
        }
        if (typeof v === 'string') {
            const b = utf8.encode(v);
            head(3, BigInt(b.length));
            return w.bytes(b);
        }
        if (Array.isArray(v)) {
            head(4, BigInt(v.length));
            return v.forEach((x, i) => go(x, at(where, i), depth + 1));
        }
        const s = special(v, where);
        if (s) {
            switch (s.kind) {
                case 'bytes':
                    head(2, BigInt(s.bytes.length));
                    return w.bytes(s.bytes);
                case 'tag':
                    head(6, s.tag);
                    return go(s.value, `${where}<tag ${s.tag}>`, depth + 1);
                case 'simple':
                    if (s.value === 'undefined') return w.byte(0xf7);
                    if (s.value < 24) return w.byte(0xe0 | s.value);
                    return w.op(0xf8, BigInt(s.value), 1);
                case 'float':
                    return float(s.value);
                case 'int':
                    return int(s.value, where);
                case 'ext':
                    throw new Error(
                        `${where}: CBOR has no extensions ($ext is MessagePack); use {"$tag": n, "value": …}`,
                    );
            }
        }
        const keys = Object.keys(v);
        head(5, BigInt(keys.length));
        for (const k of keys) {
            go(k, where, depth + 1);
            go(v[k], at(where, k), depth + 1);
        }
    };
    go(value, '$', 0);
    return w.done();
}

export const DECODERS: Record<BinaryFormat, (b: Uint8Array) => Decoded> = {
    msgpack: decodeMsgpack,
    cbor: decodeCbor,
    protobuf: decodeProtobuf,
};

export const ENCODERS: Record<Exclude<BinaryFormat, 'protobuf'>, (v: Json) => Uint8Array> = {
    msgpack: encodeMsgpack,
    cbor: encodeCbor,
};

export const FORMAT_NAMES: Record<BinaryFormat, string> = {
    msgpack: 'MessagePack',
    cbor: 'CBOR',
    protobuf: 'Protobuf',
};

export const FILE_EXT: Record<BinaryFormat, string> = {
    msgpack: 'msgpack',
    cbor: 'cbor',
    protobuf: 'bin',
};
