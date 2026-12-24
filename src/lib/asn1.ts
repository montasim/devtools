export type AsnNode = {
    offset: number;
    header: number;
    length: number;
    tag: number;
    tagClass: 'Universal' | 'Application' | 'Context-specific' | 'Private';
    constructed: boolean;
    name: string;
    value: string;
    bytes: Uint8Array;
    children: AsnNode[];
    encapsulated?: boolean;
};

export class AsnError extends Error {}

const UNIVERSAL: Record<number, string> = {
    1: 'BOOLEAN',
    2: 'INTEGER',
    3: 'BIT STRING',
    4: 'OCTET STRING',
    5: 'NULL',
    6: 'OBJECT IDENTIFIER',
    7: 'ObjectDescriptor',
    8: 'EXTERNAL',
    9: 'REAL',
    10: 'ENUMERATED',
    12: 'UTF8String',
    13: 'RELATIVE-OID',
    16: 'SEQUENCE',
    17: 'SET',
    18: 'NumericString',
    19: 'PrintableString',
    20: 'TeletexString',
    21: 'VideotexString',
    22: 'IA5String',
    23: 'UTCTime',
    24: 'GeneralizedTime',
    25: 'GraphicString',
    26: 'VisibleString',
    27: 'GeneralString',
    28: 'UniversalString',
    30: 'BMPString',
};

const CLASSES = ['Universal', 'Application', 'Context-specific', 'Private'] as const;

export const OID_NAMES: Record<string, string> = {
    '1.2.840.113549.1.1.1': 'rsaEncryption',
    '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
    '1.2.840.113549.1.1.10': 'rsassaPss',
    '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
    '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption',
    '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
    '1.2.840.113549.1.9.1': 'emailAddress',
    '1.2.840.113549.1.9.14': 'Extension Request',
    '1.2.840.10045.2.1': 'id-ecPublicKey',
    '1.2.840.10045.3.1.7': 'prime256v1',
    '1.3.132.0.34': 'secp384r1',
    '1.3.132.0.35': 'secp521r1',
    '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
    '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
    '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
    '1.3.101.112': 'ED25519',
    '1.3.101.113': 'ED448',
    '1.3.14.3.2.26': 'sha1',
    '2.16.840.1.101.3.4.2.1': 'sha256',
    '2.16.840.1.101.3.4.2.2': 'sha384',
    '2.16.840.1.101.3.4.2.3': 'sha512',
    '2.5.4.3': 'commonName',
    '2.5.4.5': 'serialNumber',
    '2.5.4.6': 'countryName',
    '2.5.4.7': 'localityName',
    '2.5.4.8': 'stateOrProvinceName',
    '2.5.4.9': 'streetAddress',
    '2.5.4.10': 'organizationName',
    '2.5.4.11': 'organizationalUnitName',
    '2.5.4.12': 'title',
    '2.5.4.17': 'postalCode',
    '2.5.4.42': 'givenName',
    '2.5.4.97': 'organizationIdentifier',
    '2.23.140.1.1': 'Extended Validation',
    '2.23.140.1.2.3': 'Individual Validated',
    '2.5.4.4': 'surname',
    '0.9.2342.19200300.100.1.25': 'domainComponent',
    '0.9.2342.19200300.100.1.1': 'userId',
    '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionCountryName',
    '2.5.4.15': 'businessCategory',
    '2.5.29.14': 'X509v3 Subject Key Identifier',
    '2.5.29.15': 'X509v3 Key Usage',
    '2.5.29.17': 'X509v3 Subject Alternative Name',
    '2.5.29.18': 'X509v3 Issuer Alternative Name',
    '2.5.29.19': 'X509v3 Basic Constraints',
    '2.5.29.30': 'X509v3 Name Constraints',
    '2.5.29.31': 'X509v3 CRL Distribution Points',
    '2.5.29.32': 'X509v3 Certificate Policies',
    '2.5.29.35': 'X509v3 Authority Key Identifier',
    '2.5.29.37': 'X509v3 Extended Key Usage',
    '1.3.6.1.5.5.7.1.1': 'Authority Information Access',
    '1.3.6.1.4.1.11129.2.4.2': 'CT Precertificate SCTs',
    '1.3.6.1.5.5.7.3.1': 'TLS Web Server Authentication',
    '1.3.6.1.5.5.7.3.2': 'TLS Web Client Authentication',
    '1.3.6.1.5.5.7.3.3': 'Code Signing',
    '1.3.6.1.5.5.7.3.4': 'E-mail Protection',
    '1.3.6.1.5.5.7.3.8': 'Time Stamping',
    '1.3.6.1.5.5.7.3.9': 'OCSP Signing',
    '1.3.6.1.5.5.7.48.1': 'OCSP',
    '1.3.6.1.5.5.7.48.2': 'CA Issuers',
    '2.23.140.1.2.1': 'Domain Validated',
    '2.23.140.1.2.2': 'Organization Validated',
    '2.5.29.32.0': 'X509v3 Any Policy',
};

export const oidName = (oid: string) => OID_NAMES[oid];

const MOST_NODES = 20_000;
const MOST_DEPTH = 64;

function oidOf(bytes: Uint8Array) {
    if (!bytes.length) throw new AsnError('An OBJECT IDENTIFIER is empty.');
    if ((bytes[bytes.length - 1] ?? 0) & 0x80)
        throw new AsnError('An OBJECT IDENTIFIER is cut off.');
    const arcs: bigint[] = [];
    let value = 0n;
    for (const byte of bytes) {
        value = (value << 7n) | BigInt(byte & 0x7f);
        if (!(byte & 0x80)) {
            arcs.push(value);
            value = 0n;
        }
    }
    const first = arcs.shift() ?? 0n;
    const root = first < 40n ? 0n : first < 80n ? 1n : 2n;
    return [root, first - root * 40n, ...arcs].join('.');
}

function integerOf(bytes: Uint8Array) {
    if (!bytes.length) throw new AsnError('An INTEGER is empty.');
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) | BigInt(byte);
    if ((bytes[0] ?? 0) & 0x80) value -= 1n << BigInt(bytes.length * 8);
    return value;
}

export const hexText = (bytes: Uint8Array, most = Infinity) =>
    Array.from(bytes.subarray(0, Math.min(bytes.length, most)), (byte) =>
        byte.toString(16).toUpperCase().padStart(2, '0'),
    ).join(' ') + (bytes.length > most ? ' …' : '');

export function timeOf(tag: number, text: string) {
    const match =
        tag === 23
            ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(text)
            : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?Z$/.exec(text);
    if (!match) return undefined;
    const [, y = '', mo = '', d = '', h = '', mi = '', s = '00'] = match;
    const year = tag === 23 ? (Number(y) < 50 ? 2000 : 1900) + Number(y) : Number(y);
    return new Date(Date.UTC(year, Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)));
}

const decoder = (label: string) => new TextDecoder(label, { fatal: true });

function stringOf(tag: number, bytes: Uint8Array) {
    try {
        if (tag === 30) return decoder('utf-16be').decode(bytes);
        if (tag === 28) {
            if (bytes.length % 4) throw new AsnError('A UniversalString isn’t whole characters.');
            const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
            return Array.from({ length: bytes.length / 4 }, (_, at) =>
                String.fromCodePoint(view.getUint32(at * 4)),
            ).join('');
        }
        if (tag === 20) return new TextDecoder('latin1').decode(bytes);
        return decoder('utf-8').decode(bytes);
    } catch (error) {
        if (error instanceof AsnError) throw error;
        throw new AsnError(`A ${UNIVERSAL[tag] ?? 'string'} holds bytes that aren’t text.`);
    }
}

function valueOf(tag: number, bytes: Uint8Array) {
    if (tag === 1) {
        if (bytes.length !== 1) throw new AsnError('A BOOLEAN must be one byte.');
        return bytes[0] ? 'true' : 'false';
    }
    if (tag === 2 || tag === 10) {
        const value = integerOf(bytes);
        return bytes.length > 16 ? `0x${hexText(bytes).replace(/ /g, '')}` : value.toString();
    }
    if (tag === 5) {
        if (bytes.length) throw new AsnError('A NULL must be empty.');
        return '';
    }
    if (tag === 6) {
        const oid = oidOf(bytes);
        const name = oidName(oid);
        return name ? `${oid} (${name})` : oid;
    }
    if (tag === 3) {
        const unused = bytes[0];
        if (unused === undefined || unused > 7)
            throw new AsnError('A BIT STRING has a bad first byte.');
        return `${(bytes.length - 1) * 8 - unused} bits`;
    }
    if (tag === 4) return '';
    if ([12, 18, 19, 20, 22, 25, 26, 27, 28, 30].includes(tag)) return stringOf(tag, bytes);
    if (tag === 23 || tag === 24) {
        const text = stringOf(12, bytes);
        const date = timeOf(tag, text);
        return date ? `${text} (${date.toISOString().replace('.000', '')})` : text;
    }
    return '';
}

export function parseAsn1(bytes: Uint8Array): AsnNode[] {
    if (!bytes.length) throw new AsnError('There are no bytes to read.');
    let count = 0;
    const parse = (start: number, end: number, depth: number): AsnNode[] => {
        if (depth > MOST_DEPTH) throw new AsnError(`Nested more than ${MOST_DEPTH} levels deep.`);
        const nodes: AsnNode[] = [];
        let at = start;
        const read = () => {
            if (at >= end) throw new AsnError(`The data ends early, at byte ${at}.`);
            return bytes[at++] ?? 0;
        };
        while (at < end) {
            if (++count > MOST_NODES)
                throw new AsnError(`More than ${MOST_NODES.toLocaleString('en')} items.`);
            const offset = at;
            const first = read();
            const tagClass = CLASSES[first >> 6] ?? 'Universal';
            const constructed = Boolean(first & 0x20);
            let tag = first & 0x1f;
            if (tag === 0x1f) {
                tag = 0;
                let byte: number;
                do {
                    byte = read();
                    tag = tag * 128 + (byte & 0x7f);
                    if (tag > 0x7fffffff) throw new AsnError('A tag number is too large.');
                } while (byte & 0x80);
            }
            let length = read();
            if (length === 0x80)
                throw new AsnError(
                    `Byte ${offset} uses an indefinite length (BER). Only definite lengths (DER) can be read.`,
                );
            if (length & 0x80) {
                const size = length & 0x7f;
                if (size > 4) throw new AsnError(`Byte ${offset} has a length that is too large.`);
                length = 0;
                for (let index = 0; index < size; index++) length = length * 256 + read();
            }
            const header = at - offset;
            const stop = at + length;
            if (stop > end)
                throw new AsnError(
                    `The item at byte ${offset} says it is ${length.toLocaleString('en')} bytes long, but only ${(end - at).toLocaleString('en')} are left.`,
                );
            if (tagClass === 'Universal' && tag === 0)
                throw new AsnError(`Byte ${offset} is an end-of-contents marker outside BER.`);
            const content = bytes.subarray(at, stop);
            const universal = tagClass === 'Universal';
            let children = constructed ? parse(at, stop, depth + 1) : [];
            let encapsulated = false;
            if (!constructed && universal && (tag === 4 || tag === 3)) {
                const from = tag === 3 ? (content[0] === 0 ? at + 1 : stop) : at;
                if (stop - from > 1 && (bytes[from] ?? 0) & 0x20) {
                    const saved = count;
                    try {
                        children = parse(from, stop, depth + 1);
                        encapsulated = true;
                    } catch {
                        count = saved;
                    }
                }
            }
            nodes.push({
                offset,
                header,
                length,
                tag,
                tagClass,
                constructed,
                name: universal ? (UNIVERSAL[tag] ?? `[UNIVERSAL ${tag}]`) : `[${tag}]`,
                value: universal && !constructed ? valueOf(tag, content) : '',
                bytes: content,
                children,
                ...(encapsulated ? { encapsulated } : {}),
            });
            at = stop;
        }
        return nodes;
    };
    return parse(0, bytes.length, 0);
}

export const oidText = (node: AsnNode | undefined) =>
    node && node.tag === 6 && node.tagClass === 'Universal' ? oidOf(node.bytes) : '';

export const integerText = (node: AsnNode | undefined) => (node ? integerOf(node.bytes) : 0n);

console.assert(
    oidOf(Uint8Array.from([0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b])) ===
        '1.2.840.113549.1.1.11' &&
        oidOf(Uint8Array.from([0x88, 0x37])) === '2.999' &&
        integerOf(Uint8Array.from([0xff])) === -1n &&
        integerOf(Uint8Array.from([0x00, 0x80])) === 128n,
    'OIDs (including 2.999) and signed integers decode',
);
console.assert(
    timeOf(23, '491231235959Z')?.getUTCFullYear() === 2049 &&
        timeOf(23, '500101000000Z')?.getUTCFullYear() === 1950 &&
        timeOf(24, '21261108180745Z')?.toISOString() === '2126-11-08T18:07:45.000Z',
    'UTCTime years 50–99 are 19xx and GeneralizedTime keeps four digits',
);
