import { z } from 'zod';

import { hexOf } from '@/lib/hashes';
import { countOf } from '@/lib/text-tools';
import { ToolError } from '@/tools/define';
import { readBase64, textTool } from '@/tools/dev/text-tool';

type Value = string | number | boolean | null | Value[] | { [key: string]: Value };

class Reader {
    at = 0;
    private readonly view: DataView;

    constructor(readonly bytes: Uint8Array) {
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    take(size: number) {
        if (size > this.bytes.length - this.at)
            throw new ToolError(
                'Unexpected end',
                `Byte ${this.at} needs ${countOf(size, 'more byte')} but only ${this.bytes.length - this.at} are left.`,
            );
        this.at += size;
        return this.at - size;
    }

    uint(size: 1 | 2 | 4 | 8): number | bigint {
        const at = this.take(size);
        if (size === 1) return this.view.getUint8(at);
        if (size === 2) return this.view.getUint16(at);
        if (size === 4) return this.view.getUint32(at);
        return this.view.getBigUint64(at);
    }

    int(size: 1 | 2 | 4 | 8): number | bigint {
        const at = this.take(size);
        if (size === 1) return this.view.getInt8(at);
        if (size === 2) return this.view.getInt16(at);
        if (size === 4) return this.view.getInt32(at);
        return this.view.getBigInt64(at);
    }

    float(size: 4 | 8) {
        const at = this.take(size);
        return size === 4 ? this.view.getFloat32(at) : this.view.getFloat64(at);
    }

    raw(size: number) {
        const at = this.take(size);
        return this.bytes.subarray(at, at + size);
    }

    text(size: number) {
        const at = this.at;
        try {
            return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
                this.raw(size),
            );
        } catch (error) {
            if (error instanceof ToolError) throw error;
            throw new ToolError('Bad text', `The text at byte ${at} isn’t valid UTF-8.`);
        }
    }
}

const whole = (value: number | bigint): Value =>
    typeof value === 'number'
        ? value
        : value >= -(2n ** 53n) && value <= 2n ** 53n
          ? Number(value)
          : value.toString();
const count = (value: number | bigint) => {
    if (Number(value) > 100_000_000)
        throw new ToolError('Not this format', 'A length in the data is far too large to be real.');
    return Number(value);
};
const real = (value: number): Value => (Number.isFinite(value) ? value : String(value));
const keyText = (value: Value) => (typeof value === 'string' ? value : JSON.stringify(value));
const bytesText = (bytes: Uint8Array): Value => ({ $hex: hexOf(bytes) });

const MAX_DEPTH = 200;
const deep = (depth: number) => {
    if (depth > MAX_DEPTH) throw new ToolError('Too deep', `Over ${MAX_DEPTH} levels are nested.`);
};

function collect(reader: Reader, size: number, map: boolean, item: () => Value): Value {
    if (size > reader.bytes.length)
        throw new ToolError(
            'Unexpected end',
            `Byte ${reader.at - 1} starts ${countOf(size, 'item')} but only ${reader.bytes.length - reader.at} bytes are left.`,
        );
    if (!map) return Array.from({ length: size }, item);
    const entries: [string, Value][] = [];
    for (let index = 0; index < size; index += 1) entries.push([keyText(item()), item()]);
    return Object.fromEntries(entries);
}

function msgpack(reader: Reader, depth = 0): Value {
    deep(depth);
    const start = reader.at;
    const lead = Number(reader.uint(1));
    const item = () => msgpack(reader, depth + 1);
    const sized = (base: number) => count(reader.uint([1, 2, 4][lead - base] as 1 | 2 | 4));
    const extension = (size: number): Value => {
        const type = Number(reader.int(1));
        if (type === -1) {
            const view = new Reader(reader.raw(size));
            const nanos =
                size === 12 ? BigInt(view.uint(4)) : size === 8 ? BigInt(view.uint(8)) : 0n;
            const seconds =
                size === 4
                    ? Number(view.uint(4))
                    : size === 8
                      ? Number(nanos & 0x3ffffffffn)
                      : Number(view.int(8));
            const part = size === 8 ? nanos >> 34n : nanos;
            const date = new Date(seconds * 1000 + Number(part) / 1e6);
            return Number.isNaN(date.getTime()) ? String(seconds) : date.toISOString();
        }
        return { $extension: type, $hex: hexOf(reader.raw(size)) };
    };
    if (lead <= 0x7f) return lead;
    if (lead >= 0xe0) return lead - 256;
    if (lead <= 0x8f) return collect(reader, lead & 15, true, item);
    if (lead <= 0x9f) return collect(reader, lead & 15, false, item);
    if (lead <= 0xbf) return reader.text(lead & 31);
    if (lead === 0xc0) return null;
    if (lead === 0xc2 || lead === 0xc3) return lead === 0xc3;
    if (lead >= 0xc4 && lead <= 0xc6) return bytesText(reader.raw(sized(0xc4)));
    if (lead >= 0xc7 && lead <= 0xc9) return extension(sized(0xc7));
    if (lead === 0xca || lead === 0xcb) return real(reader.float(lead === 0xca ? 4 : 8));
    if (lead >= 0xcc && lead <= 0xcf)
        return whole(reader.uint((1 << (lead - 0xcc)) as 1 | 2 | 4 | 8));
    if (lead >= 0xd0 && lead <= 0xd3)
        return whole(reader.int((1 << (lead - 0xd0)) as 1 | 2 | 4 | 8));
    if (lead >= 0xd4 && lead <= 0xd8) return extension(1 << (lead - 0xd4));
    if (lead >= 0xd9 && lead <= 0xdb) return reader.text(sized(0xd9));
    if (lead === 0xdc || lead === 0xdd)
        return collect(reader, count(reader.uint(lead === 0xdc ? 2 : 4)), false, item);
    if (lead === 0xde || lead === 0xdf)
        return collect(reader, count(reader.uint(lead === 0xde ? 2 : 4)), true, item);
    throw new ToolError('Not MessagePack', `Byte ${start} is C1, which MessagePack never uses.`);
}

const BREAK = Symbol('break');

function half(bits: number) {
    const sign = bits & 0x8000 ? -1 : 1;
    const exponent = (bits >> 10) & 31;
    const part = bits & 1023;
    if (exponent === 31) return part ? NaN : sign * Infinity;
    return sign * (exponent ? 2 ** (exponent - 15) * (1 + part / 1024) : 2 ** -14 * (part / 1024));
}

function cbor(reader: Reader, depth = 0): Value {
    const value = cborItem(reader, depth);
    if (value === BREAK) throw new ToolError('Not CBOR', `Byte ${reader.at - 1} ends nothing.`);
    return value as Value;
}

function cborItem(reader: Reader, depth: number): Value | typeof BREAK {
    deep(depth);
    const start = reader.at;
    const lead = Number(reader.uint(1));
    const major = lead >> 5;
    const extra = lead & 31;
    if (lead === 0xff) return BREAK;
    if (major === 7) {
        if (extra === 20 || extra === 21) return extra === 21;
        if (extra === 22 || extra === 23) return null;
        if (extra === 25) return real(half(Number(reader.uint(2))));
        if (extra === 26 || extra === 27) return real(reader.float(extra === 26 ? 4 : 8));
        if (extra === 24) return { $simple: Number(reader.uint(1)) };
        if (extra < 20) return { $simple: extra };
        throw new ToolError('Not CBOR', `Byte ${start} isn’t a value CBOR defines.`);
    }
    const endless = extra === 31;
    if ((extra > 27 && !endless) || (endless && (major < 2 || major > 5)))
        throw new ToolError('Not CBOR', `Byte ${start} isn’t a value CBOR defines.`);
    const size: number | bigint =
        extra < 24 || endless ? extra : reader.uint((1 << (extra - 24)) as 1 | 2 | 4 | 8);
    const until = () => {
        const items: Value[] = [];
        for (;;) {
            const item = cborItem(reader, depth + 1);
            if (item === BREAK) return items;
            items.push(item as Value);
        }
    };
    if (major === 0) return whole(size);
    if (major === 1) return whole(-1n - BigInt(size));
    if (major === 2)
        return endless
            ? {
                  $hex: until()
                      .map((part) => String((part as { $hex?: string }).$hex ?? ''))
                      .join(''),
              }
            : bytesText(reader.raw(count(size)));
    if (major === 3) return endless ? until().join('') : reader.text(count(size));
    if (major === 4)
        return endless
            ? until()
            : collect(reader, count(size), false, () => cbor(reader, depth + 1));
    if (major === 5) {
        if (!endless) return collect(reader, count(size), true, () => cbor(reader, depth + 1));
        const items = until();
        return Object.fromEntries(
            Array.from({ length: Math.floor(items.length / 2) }, (_, index) => [
                keyText(items[index * 2] ?? null),
                items[index * 2 + 1] ?? null,
            ]),
        );
    }
    const value = cbor(reader, depth + 1);
    if (size === 0) return value;
    if (size === 1 && typeof value === 'number') {
        const date = new Date(value * 1000);
        if (!Number.isNaN(date.getTime())) return date.toISOString();
    }
    const hex = (value as { $hex?: string } | null)?.$hex;
    if ((size === 2 || size === 3) && typeof hex === 'string') {
        const big = BigInt(`0x${hex || '0'}`);
        return whole(size === 2 ? big : -1n - big);
    }
    if (size === 55799) return value;
    return { $tag: whole(size), value };
}

function protobuf(bytes: Uint8Array, depth = 0): Value {
    deep(depth);
    const reader = new Reader(bytes);
    const varint = () => {
        let value = 0n;
        for (let shift = 0n; shift < 70n; shift += 7n) {
            const byte = Number(reader.uint(1));
            value |= BigInt(byte & 127) << shift;
            if (byte < 128) return BigInt.asUintN(64, value);
        }
        throw new ToolError('Not Protobuf', `The number at byte ${reader.at - 10} never ends.`);
    };
    const out: Record<string, Value> = {};
    while (reader.at < bytes.length) {
        const start = reader.at;
        const key = varint();
        const field = Number(key >> 3n);
        const wire = Number(key & 7n);
        if (!field || field > 536_870_911 || ![0, 1, 2, 5].includes(wire))
            throw new ToolError('Not Protobuf', `Byte ${start} doesn’t start a valid field.`);
        let value: Value;
        if (wire === 0) value = whole(varint());
        else if (wire === 1) value = real(littleFloat(reader.raw(8)));
        else if (wire === 5) value = real(littleFloat(reader.raw(4)));
        else value = protobufPart(reader.raw(count(varint())), depth);
        const name = String(field);
        const held = out[name];
        out[name] =
            held === undefined ? value : Array.isArray(held) ? [...held, value] : [held, value];
    }
    return out;
}

const littleFloat = (bytes: Uint8Array) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return bytes.length === 4
        ? Number(view.getFloat32(0, true).toPrecision(7))
        : view.getFloat64(0, true);
};

function protobufPart(bytes: Uint8Array, depth: number): Value {
    let text: string | undefined;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        text = undefined;
    }
    if (text !== undefined && !/(?![\t-\r])\p{Cc}/u.test(text)) return text;
    try {
        return protobuf(bytes, depth + 1);
    } catch {
        return text !== undefined && !text.includes('\u0000') ? text : bytesText(bytes);
    }
}

const complete = (read: (reader: Reader) => Value, name: string) => (bytes: Uint8Array) => {
    const reader = new Reader(bytes);
    const value = read(reader);
    if (reader.at < bytes.length)
        throw new ToolError(
            `Not one ${name} value`,
            `The value ends at byte ${reader.at}, but ${bytes.length - reader.at} more follow.`,
        );
    return value;
};

const FORMATS = {
    MessagePack: complete((reader) => msgpack(reader), 'MessagePack'),
    CBOR: complete((reader) => cbor(reader), 'CBOR'),
    Protobuf: (bytes: Uint8Array) => protobuf(bytes),
};
type Format = keyof typeof FORMATS;

export function binaryInput(text: string, as: 'auto' | 'hex' | 'base64') {
    const bare = text
        .trim()
        .replace(/0x|\\x/gi, '')
        .replace(/[\s,:]+/g, '');
    const isHex = /^[0-9a-f]+$/i.test(bare) && bare.length % 2 === 0;
    if (as === 'hex' && !isHex)
        throw new ToolError('Not hex', 'Hex needs pairs of 0–9 and A–F, such as 83 A2 69.');
    return as === 'hex' || (as === 'auto' && isHex)
        ? Uint8Array.from(bare.match(/../g) ?? [], (pair) => parseInt(pair, 16))
        : readBase64(text);
}

const structured = (value: Value) => value !== null && typeof value === 'object';

export function decodeBinary(bytes: Uint8Array, wanted: 'auto' | Format) {
    if (wanted !== 'auto') return { format: wanted, value: FORMATS[wanted](bytes) };
    const read = (Object.keys(FORMATS) as Format[]).flatMap((format) => {
        try {
            return [{ format, value: FORMATS[format](bytes) }];
        } catch {
            return [];
        }
    });
    const best = read.find((item) => structured(item.value)) ?? read[0];
    if (!best)
        throw new ToolError(
            'No format fits',
            'These bytes aren’t complete MessagePack, CBOR or Protobuf. Pick a Format to see where it fails.',
        );
    return best;
}

export const binaryDecoder = textTool({
    id: 'msgpack-cbor-protobuf',
    description:
        'Decode MessagePack, CBOR or Protobuf bytes, given as hex or Base64, into readable JSON.',
    options: {
        as: z.enum(['auto', 'hex', 'base64']).default('auto').describe('How the bytes are written'),
        format: z
            .enum(['auto', 'MessagePack', 'CBOR', 'Protobuf'])
            .default('auto')
            .describe('The format to read; auto takes the first that fits every byte'),
    },
    run: (text, options) =>
        JSON.stringify(decodeBinary(binaryInput(text, options.as), options.format).value, null, 2),
    summary: (_result, options, input) => {
        const bytes = binaryInput(input, options.as);
        const { format } = decodeBinary(bytes, options.format);
        return [
            format,
            countOf(bytes.length, 'byte'),
            ...(format === 'Protobuf' ? ['Names are field numbers: the schema has the names'] : []),
            ...(options.format === 'auto' ? ['Format guessed'] : []),
        ];
    },
    downloads: ['JSON'],
    api: ['binary', 'decode'],
    examples: [
        ['82 A2 69 64 01 A2 6F 6B C3', {}, '{\n  "id": 1,\n  "ok": true\n}'],
        ['A26161016162820203', { format: 'CBOR' }, '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}'],
        ['089601', { format: 'Protobuf' }, '{\n  "1": 150\n}'],
    ],
});
