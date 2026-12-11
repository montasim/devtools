import { z } from 'zod';

import {
    type BinaryFormat,
    DECODERS,
    ENCODERS,
    FILE_EXT,
    FORMAT_NAMES,
    parseJsonInput,
    readBytes,
    toBase64,
    toHex,
} from '@/features/utilities/binary';

import type { Endpoint } from './endpoint';
import { carrying, dataOf } from './generators-endpoints';

const readAs = z
    .enum(['auto', 'hex', 'base64'])
    .default('auto')
    .describe('How input is written: auto (hex if it can be, else base64), hex or base64');

function decoder(format: BinaryFormat, example: Endpoint['example']): Endpoint {
    const name = FORMAT_NAMES[format];
    return {
        slug: `${format}-decode`,
        task: `${format}-decode`,
        summary: `${name} → JSON`,
        description:
            format === 'protobuf'
                ? 'Protobuf bytes without a .proto: fields by number, with strings and nested messages guessed and fixed-width numbers given both ways. Notes say what was guessed.'
                : `${name} bytes as JSON. Binary values come out as {"$bytes": "hex"}, ${format === 'cbor' ? 'tags as {"$tag": n, "value": …}' : 'extensions as {"$ext": n, "$bytes": "hex"}'}, integers past 2^53 as strings; notes say what JSON couldn’t hold as is.`,
        input: 'text',
        inputAbout: `The ${name} bytes as hex or base64`,
        output: 'json',
        options: z.object({ as: readAs }),
        run: (o, input) => {
            const read = readBytes(input, o.as as 'auto' | 'hex' | 'base64');
            const d = DECODERS[format](read.bytes);
            const output = JSON.stringify(d.value, null, 2);
            return carrying(output, `${format}.json`, {
                value: d.value,
                output,
                notes: d.notes,
                bytes: d.bytes,
                read_as: read.as,
                // For the chat's byte map, like the page's
                spans: d.spans,
                hex: toHex(read.bytes),
            });
        },
        shape: (r) => {
            const {
                spans: _spans,
                hex: _hex,
                ...result
            } = dataOf<{ spans: unknown; hex: string }>(r);
            return result;
        },
        example,
    };
}

function encoder(format: 'msgpack' | 'cbor', example: Endpoint['example']): Endpoint {
    const name = FORMAT_NAMES[format];
    return {
        slug: `${format}-encode`,
        task: `${format}-encode`,
        summary: `JSON → ${name}`,
        description: `JSON as ${name} bytes, in hex and base64 (or the file itself with ?raw=1). {"$bytes": "hex"} writes binary, ${format === 'cbor' ? '{"$tag": n, "value": …} a tag, {"$simple": …} a simple value' : '{"$ext": n, "$bytes": "hex"} an extension'}, {"$int": "digits"} an integer past 2^53.`,
        input: 'json',
        output: 'text',
        options: z.object({
            as: z
                .enum(['hex', 'base64'])
                .default('hex')
                .describe('What output holds: hex or base64'),
        }),
        run: (o, input) => {
            const bytes = ENCODERS[format](parseJsonInput(input));
            const hex = toHex(bytes);
            const base64 = toBase64(bytes);
            const output = o.as === 'base64' ? base64 : hex;
            return carrying(output, `data.${FILE_EXT[format]}`, {
                output,
                hex,
                base64,
                bytes: bytes.length,
                // For the chat's byte map, like the page's
                spans: DECODERS[format](bytes).spans,
            });
        },
        shape: (r) => {
            const { spans: _spans, ...result } = dataOf<{ spans: unknown }>(r);
            return result;
        },
        raw: (r) => {
            const { hex } = dataOf<{ hex: string }>(r);
            return {
                body: Uint8Array.from({ length: hex.length / 2 }, (_, i) =>
                    parseInt(hex.slice(i * 2, i * 2 + 2), 16),
                ),
                mime: 'application/octet-stream',
            };
        },
        example,
    };
}

/** The REST API of MessagePack, CBOR & Protobuf: the page's own encoders and decoders. */
export const BINARY_ENDPOINTS: Endpoint[] = [
    decoder('msgpack', {
        body: { input: '82 a1 61 01 a1 62 92 02 03' },
        result: {
            value: { a: 1, b: [2, 3] },
            output: JSON.stringify({ a: 1, b: [2, 3] }, null, 2),
            notes: [],
            bytes: 9,
            read_as: 'hex',
        },
    }),
    encoder('msgpack', {
        body: { input: { a: 1, b: [2, 3] } },
        result: {
            output: '82a16101a162920203',
            hex: '82a16101a162920203',
            base64: 'gqFhAaFikgID',
            bytes: 9,
        },
    }),
    decoder('cbor', {
        body: { input: 'omFhAWFiggID' },
        result: {
            value: { a: 1, b: [2, 3] },
            output: JSON.stringify({ a: 1, b: [2, 3] }, null, 2),
            notes: [],
            bytes: 9,
            read_as: 'base64',
        },
    }),
    encoder('cbor', {
        body: { input: { a: 1, b: [2, 3] }, options: { as: 'base64' } },
        result: {
            output: 'omFhAWFiggID',
            hex: 'a26161016162820203',
            base64: 'omFhAWFiggID',
            bytes: 9,
        },
    }),
    decoder('protobuf', {
        body: { input: '08 96 01 12 07 74 65 73 74 69 6e 67' },
        result: {
            value: { 1: 150, 2: 'testing' },
            output: JSON.stringify({ 1: 150, 2: 'testing' }, null, 2),
            notes: [
                'Without the .proto, field names and types are unknown: strings and nested messages are guesses, and fixed-width numbers are shown both ways.',
            ],
            bytes: 12,
            read_as: 'hex',
        },
    }),
];
